/* move.js — rebalance pools: fund/cash-out a machine, add capital, withdraw profit */
function naira(n){ return '₦' + Math.round(Number(n)||0).toLocaleString('en-NG'); }
function fmtDate(iso){ var d=new Date(iso); return d.toLocaleDateString('en-NG',{day:'numeric',month:'short'})+' · '+d.toLocaleTimeString('en-NG',{hour:'2-digit',minute:'2-digit'}); }

var ACTIONS={
  fund:    {label:'Fund a machine', icon:'🔼', kind:'cash_to_machine', selLabel:'To which machine?', pools:'machines'},
  cashout: {label:'Cash out machine',icon:'🔽', kind:'machine_to_cash', selLabel:'From which machine?', pools:'machines'},
  capital: {label:'Add capital',     icon:'➕', kind:'capital_injection', selLabel:'Into which pool?', pools:'all'},
  profit:  {label:'Withdraw profit', icon:'💰', kind:'profit_withdrawal', selLabel:'From which pool?', pools:'all'}
};
var KINDLABEL={cash_to_machine:'Funded machine',machine_to_cash:'Cashed out',capital_injection:'Added capital',profit_withdrawal:'Withdrew profit'};

var user=null, cash=0, machines=[], adjustments=[], action='fund';
var msgEl=document.getElementById('move-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var pr=await sb.from('profile').select('starting_cash').eq('user_id',user.id).single();
  cash=Number(pr.data&&pr.data.starting_cash)||0;
  var mr=await sb.from('machines').select('id,display_name,balance').eq('user_id',user.id);
  machines=mr.data||[];
  var ar=await sb.from('adjustments').select('*').eq('user_id',user.id).order('occurred_at',{ascending:false}).limit(20);
  adjustments=ar.data||[];
  renderActions(); renderSel(); updatePreview(); renderList();
})();

function renderActions(){
  document.getElementById('actGrid').innerHTML=Object.keys(ACTIONS).map(function(k){
    var a=ACTIONS[k];
    return '<div class="act-card'+(k===action?' sel':'')+'" data-a="'+k+'"><span class="act-ic">'+a.icon+'</span>'+a.label+'</div>';
  }).join('');
  document.querySelectorAll('#actGrid [data-a]').forEach(function(c){ c.addEventListener('click',function(){ action=c.dataset.a; renderActions(); renderSel(); updatePreview(); }); });
}
function renderSel(){
  var a=ACTIONS[action];
  document.getElementById('selLabel').textContent=a.selLabel;
  var sel=document.getElementById('sel'); var opts='';
  if(a.pools==='all') opts+='<option value="cash">Cash drawer</option>';
  opts+=machines.map(function(m){ return '<option value="'+m.id+'">'+m.display_name+'</option>'; }).join('');
  sel.innerHTML=opts || '<option value="">No machines — add one first</option>';
  sel.onchange=updatePreview;
}
function effect(amt){
  var sel=document.getElementById('sel').value;
  if(action==='fund')    return {cash:-amt, mid:sel, m:+amt};
  if(action==='cashout') return {cash:+amt, mid:sel, m:-amt};
  if(action==='capital'){ return sel==='cash'?{cash:+amt,mid:null,m:0}:{cash:0,mid:sel,m:+amt}; }
  return sel==='cash'?{cash:-amt,mid:null,m:0}:{cash:0,mid:document.getElementById('sel').value,m:-amt}; // profit
}
function poolName(id){ if(id==='cash'||id==null) return 'Cash'; var m=machines.find(function(x){return x.id===id;}); return m?m.display_name:'Machine'; }

function updatePreview(){
  var amt=Number(document.getElementById('amount').value)||0;
  var eff=effect(amt);
  var rowB=document.getElementById('pvBrow');
  if(eff.cash!==0){
    document.getElementById('pvAName').textContent='Cash';
    document.getElementById('pvA').textContent=(eff.cash>=0?'+':'−')+naira(Math.abs(eff.cash));
    document.getElementById('pvA').parentNode.className='pv-row '+(eff.cash>=0?'pv-up':'pv-down');
  } else { document.getElementById('pvAName').textContent=poolName(eff.mid); document.getElementById('pvA').textContent=(eff.m>=0?'+':'−')+naira(Math.abs(eff.m)); document.getElementById('pvA').parentNode.className='pv-row '+(eff.m>=0?'pv-up':'pv-down'); }
  if(eff.cash!==0 && eff.m!==0){
    rowB.style.display='flex';
    document.getElementById('pvBName').textContent=poolName(eff.mid);
    document.getElementById('pvB').textContent=(eff.m>=0?'+':'−')+naira(Math.abs(eff.m));
    rowB.className='pv-row '+(eff.m>=0?'pv-up':'pv-down');
  } else { rowB.style.display='none'; }
}
document.getElementById('amount').addEventListener('input',updatePreview);

document.getElementById('confirm').addEventListener('click', async function(){
  showMsg('');
  var amt=Number(document.getElementById('amount').value)||0;
  if(amt<=0) return showMsg('Enter an amount.');
  var sel=document.getElementById('sel').value;
  if(ACTIONS[action].pools==='machines' && !sel) return showMsg('Add a machine first.');
  var eff=effect(amt);

  // sufficiency
  if(eff.cash<0 && cash+eff.cash<0) return showMsg('Not enough cash for this.');
  if(eff.m<0){ var mm=machines.find(function(x){return x.id===eff.mid;}); if(mm && Number(mm.balance)+eff.m<0) return showMsg('Not enough balance in '+mm.display_name+'.'); }

  var btn=this; btn.disabled=true; btn.textContent='Working…';
  var now=new Date().toISOString();

  if(eff.cash!==0){ cash+=eff.cash; var c=await sb.from('profile').update({starting_cash:cash}).eq('user_id',user.id); if(c.error){btn.disabled=false;btn.textContent='Confirm move';return showMsg(c.error.message);} }
  if(eff.mid && eff.m!==0){ var m=machines.find(function(x){return x.id===eff.mid;}); m.balance=Number(m.balance)+eff.m; var r=await sb.from('machines').update({balance:m.balance,updated_at:now}).eq('id',m.id); if(r.error){btn.disabled=false;btn.textContent='Confirm move';return showMsg(r.error.message);} }

  var ins=await sb.from('adjustments').insert({user_id:user.id,kind:ACTIONS[action].kind,machine_id:eff.mid||null,amount:amt,note:document.getElementById('note').value.trim()||null,occurred_at:now}).select();
  if(ins.error){ btn.disabled=false; btn.textContent='Confirm move'; return showMsg(ins.error.message); }
  adjustments.unshift(ins.data[0]);

  document.getElementById('amount').value=''; document.getElementById('note').value='';
  btn.disabled=false; btn.textContent='Confirm move';
  showMsg('Done — money moved.',true); updatePreview(); renderList();
});

function renderList(){
  var list=document.getElementById('moveList');
  if(!adjustments.length){ list.innerHTML='<div style="text-align:center;color:var(--muted-2);padding:24px 0;font-size:.86rem">No moves yet.</div>'; return; }
  list.innerHTML=adjustments.slice(0,12).map(function(a){
    var where=a.machine_id?(' · '+poolName(a.machine_id)):'';
    return '<div class="tx"><div class="tx-ic tx-in" style="background:var(--surface-2);color:var(--muted)">⇄</div>'+
      '<div class="tx-mid"><div class="tx-title">'+(KINDLABEL[a.kind]||a.kind)+'</div>'+
      '<div class="tx-sub">'+fmtDate(a.occurred_at)+where+(a.note?(' · '+a.note):'')+'</div></div>'+
      '<div class="tx-right"><div class="tx-amt">'+naira(a.amount)+'</div></div></div>';
  }).join('');
}
