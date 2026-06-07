/* ============================================================
   loans.js — money lent out / borrowed in
   Loans move a pool (cash or machine) but are tracked separately
   as outstanding balances; repayments settle them back.
   ============================================================ */
function naira(n){ return '₦' + Math.round(Number(n)||0).toLocaleString('en-NG'); }
function fmtDate(iso){ var d=new Date(iso); return d.toLocaleDateString('en-NG',{day:'numeric',month:'short'}); }

var user=null, cash=0, machines=[], loans=[];
var dir='out', filter='all', expandedId=null;

var msgEl=document.getElementById('loan-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var pr=await sb.from('profile').select('starting_cash').eq('user_id',user.id).single();
  cash=Number(pr.data&&pr.data.starting_cash)||0;
  var mr=await sb.from('machines').select('id,display_name,balance,provider').eq('user_id',user.id);
  machines=mr.data||[];
  var lr=await sb.from('loans').select('*').eq('user_id',user.id).order('created_at',{ascending:false});
  if(lr.error){ showMsg('Run loans.sql in Supabase to enable loans.'); loans=[]; }
  else loans=lr.data||[];
  buildSource(); buildFilter(); render();
})();

function buildSource(){
  var s=document.getElementById('source');
  s.innerHTML='<option value="cash">From / to Cash drawer</option>'+
    machines.map(function(m){ return '<option value="'+m.id+'">'+m.display_name+'</option>'; }).join('');
}
function buildFilter(){
  var opts=[['all','All'],['out','Owed to you'],['in','You owe'],['settled','Settled']];
  document.getElementById('filter').innerHTML=opts.map(function(o){ return '<div class="type-chip'+(o[0]===filter?' sel':'')+'" data-f="'+o[0]+'">'+o[1]+'</div>'; }).join('');
  document.querySelectorAll('#filter [data-f]').forEach(function(c){ c.addEventListener('click',function(){ filter=c.dataset.f; buildFilter(); render(); }); });
}

/* new-loan form */
document.getElementById('newBtn').addEventListener('click',function(){ var f=document.getElementById('newForm'); f.hidden=!f.hidden; });
document.getElementById('cancelNew').addEventListener('click',function(){ document.getElementById('newForm').hidden=true; });
document.querySelectorAll('#dirToggle .seg').forEach(function(s){
  s.addEventListener('click',function(){ dir=s.dataset.dir; document.querySelectorAll('#dirToggle .seg').forEach(function(x){x.classList.toggle('sel',x===s);}); });
});

function srcLabel(src){ if(src==='cash') return 'Cash'; var m=machines.find(function(x){return x.id===src;}); return m?m.display_name:'Machine'; }
function adjustPool(src, delta){
  // returns promise updating cash or machine balance
  if(src==='cash'){ cash+=delta; return sb.from('profile').update({starting_cash:cash}).eq('user_id',user.id); }
  var m=machines.find(function(x){return x.id===src;}); m.balance=Number(m.balance)+delta;
  return sb.from('machines').update({balance:m.balance,updated_at:new Date().toISOString()}).eq('id',m.id);
}

document.getElementById('saveNew').addEventListener('click', async function(){
  showMsg('');
  var party=document.getElementById('party').value.trim();
  var phone=document.getElementById('phone').value.trim();
  var amt=Number(document.getElementById('amount').value)||0;
  var src=document.getElementById('source').value;
  var note=document.getElementById('note').value.trim();
  if(!party) return showMsg('Enter the person\u2019s name.');
  if(amt<=0) return showMsg('Enter an amount.');

  // sufficiency for lending out
  if(dir==='out'){
    var have = src==='cash'?cash:Number((machines.find(function(x){return x.id===src;})||{}).balance||0);
    if(have<amt) return showMsg('Not enough in '+srcLabel(src)+' to lend that out.');
  }

  var delta = (dir==='out'? -amt : amt);   // out: money leaves; in: money comes
  var poolRes = await adjustPool(src, delta);
  if(poolRes.error) return showMsg(poolRes.error.message);

  var ins=await sb.from('loans').insert({
    user_id:user.id, direction:dir, counterparty:party, counterparty_phone:phone||null,
    principal:amt, outstanding:amt, source:src, status:'open', note:note||null
  }).select();
  if(ins.error){ await adjustPool(src,-delta); return showMsg(ins.error.message); } // rollback pool
  loans.unshift(ins.data[0]);

  document.getElementById('party').value=''; document.getElementById('phone').value='';
  document.getElementById('amount').value=''; document.getElementById('note').value='';
  document.getElementById('newForm').hidden=true;
  showMsg('Loan saved.',true); render();
});

/* repay */
async function repay(loan, amt){
  amt=Number(amt)||0;
  if(amt<=0) return showMsg('Enter a repayment amount.');
  if(amt>Number(loan.outstanding)) amt=Number(loan.outstanding);
  // out: money comes back to cash; in: you pay from cash
  var delta = (loan.direction==='out'? amt : -amt);
  if(loan.direction==='in' && cash+delta<0) return showMsg('Not enough cash to repay that.');

  var poolRes=await adjustPool('cash', delta);
  if(poolRes.error) return showMsg(poolRes.error.message);

  var newOut=Number(loan.outstanding)-amt;
  var status=newOut<=0?'settled':'open';
  var up=await sb.from('loans').update({outstanding:Math.max(0,newOut),status:status,updated_at:new Date().toISOString()}).eq('id',loan.id);
  if(up.error){ await adjustPool('cash',-delta); return showMsg(up.error.message); }
  loan.outstanding=Math.max(0,newOut); loan.status=status; expandedId=null;
  showMsg('Repayment recorded.',true); render();
}

function render(){
  var owed=loans.filter(function(l){return l.direction==='out'&&l.status==='open';}).reduce(function(s,l){return s+Number(l.outstanding);},0);
  var owe=loans.filter(function(l){return l.direction==='in'&&l.status==='open';}).reduce(function(s,l){return s+Number(l.outstanding);},0);
  document.getElementById('owedToYou').textContent=naira(owed);
  document.getElementById('youOwe').textContent=naira(owe);

  var rows=loans.filter(function(l){
    if(filter==='all') return true;
    if(filter==='settled') return l.status==='settled';
    return l.direction===filter && l.status==='open';
  });

  var list=document.getElementById('loanList');
  if(!rows.length){ list.innerHTML='<div style="text-align:center;color:var(--muted-2);padding:30px 0;font-size:.86rem">No loans here yet.</div>'; return; }
  list.innerHTML=rows.map(function(l){
    var isOut=l.direction==='out';
    var color=isOut?'#27C281':'#E8743B';
    var tag=isOut?'Lent out':'Borrowed';
    var settled=l.status==='settled';
    var expand=(expandedId===l.id);
    return '<div class="loan-row">'+
      '<div class="lr-top">'+
        '<div><div class="lr-name">'+l.counterparty+' <span class="tx-chip" style="background:'+color+'">'+tag+'</span></div>'+
        '<div class="lr-sub">'+(settled?'Settled':'Outstanding '+naira(l.outstanding))+' · '+fmtDate(l.created_at)+(l.note?(' · '+l.note):'')+'</div></div>'+
        '<div class="lr-amt">'+naira(l.principal)+'</div>'+
      '</div>'+
      (settled?'':'<div class="lr-actions">'+(expand?
        '<div class="repay-row"><div class="amt-wrap sm" style="flex:1"><span class="amt-naira">₦</span><input class="dinput amt repay-amt" type="number" inputmode="numeric" placeholder="'+l.outstanding+'"></div>'+
        '<button class="btn btn-primary repay-confirm" style="width:auto;padding:10px 16px">Confirm</button></div>'
        :'<button class="btn btn-ghost repay-open" style="width:auto;padding:9px 16px">Record repayment</button>')+'</div>')+
    '</div>';
  }).join('');

  // wire actions
  list.querySelectorAll('.loan-row').forEach(function(rowEl,i){
    var loan=rows[i];
    var openBtn=rowEl.querySelector('.repay-open');
    if(openBtn) openBtn.addEventListener('click',function(){ expandedId=loan.id; render(); });
    var conf=rowEl.querySelector('.repay-confirm');
    if(conf) conf.addEventListener('click',function(){ var v=rowEl.querySelector('.repay-amt').value; repay(loan, v||loan.outstanding); });
  });
}
