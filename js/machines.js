/* machines.js — add / rename / set alert / remove machines */
var PROVIDERS={opay:{label:'OPay',short:'O',color:'#27C281'},palmpay:{label:'PalmPay',short:'P',color:'#6C4BE0'},moniepoint:{label:'Moniepoint',short:'M',color:'#2E7BFF'},paga:{label:'Paga',short:'Pg',color:'#E8743B'},baxi:{label:'Baxi',short:'B',color:'#00A8A8'},other:{label:'Other',short:'+',color:'#7E8A99'}};
function naira(n){ return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG'); }

var user=null, machines=[], expandedId=null, selProvider='opay';
var listEl=document.getElementById('mList'), msgEl=document.getElementById('mach-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var mr=await sb.from('machines').select('*').eq('user_id',user.id).order('created_at',{ascending:true});
  machines=mr.data||[];
  buildChips(); render();
})();

function buildChips(){
  document.getElementById('provChips').innerHTML=Object.keys(PROVIDERS).map(function(k){
    var p=PROVIDERS[k];
    return '<div class="prov-chip'+(k===selProvider?' sel':'')+'" data-k="'+k+'"><span class="ci" style="background:'+p.color+'">'+p.short+'</span>'+p.label+'</div>';
  }).join('');
  document.querySelectorAll('#provChips [data-k]').forEach(function(c){
    c.addEventListener('click',function(){ selProvider=c.dataset.k; buildChips();
      var nm=document.getElementById('mName'); if(selProvider!=='other'&&!nm.value) nm.value=PROVIDERS[selProvider].label; });
  });
}

function render(){
  if(!machines.length){ listEl.innerHTML='<div style="text-align:center;color:var(--muted-2);padding:24px 0;font-size:.86rem">No machines yet. Add your first below.</div>'; return; }
  listEl.innerHTML=machines.map(function(m){
    var p=PROVIDERS[m.provider]||PROVIDERS.other;
    var ex=expandedId===m.id;
    var cc=bankConfig(m);
    var alert=Number(m.low_balance_threshold)>0?('Low alert at '+naira(m.low_balance_threshold)):'No low-balance alert';
    return '<div class="mach-row">'+
      '<div class="mach-head" data-toggle="'+m.id+'">'+
        '<span class="ci" style="background:'+p.color+'">'+p.short+'</span>'+
        '<div class="mach-info"><div class="mach-name">'+m.display_name+'</div><div class="mach-sub">'+alert+'</div></div>'+
        '<div class="mach-bal">'+naira(m.balance)+'</div></div>'+
      (ex?('<div class="mach-edit">'+
        '<label class="txn-label">Name</label><input class="dinput" data-name="'+m.id+'" value="'+(m.display_name||'').replace(/"/g,'&quot;')+'">'+
        '<label class="txn-label" style="margin-top:10px">Low-balance alert (₦)</label><input class="dinput" data-thresh="'+m.id+'" type="number" inputmode="numeric" value="'+(Number(m.low_balance_threshold)||0)+'">'+
        '<div class="txn-label" style="margin-top:14px">Bank charges — what '+(PROVIDERS[m.provider]?p.label:'this provider').replace(/<[^>]*>/g,'')+' takes</div>'+
        '<div class="bank-grid">'+
          '<div><label>Withdrawal %</label><input class="dinput" data-wpct="'+m.id+'" type="number" step="0.01" value="'+(Number(cc.withdrawal&&cc.withdrawal.pct)||0)+'"></div>'+
          '<div><label>Withdrawal cap ₦</label><input class="dinput" data-wcap="'+m.id+'" type="number" value="'+(Number(cc.withdrawal&&cc.withdrawal.cap)||0)+'"></div>'+
          '<div><label>Transfer flat ₦</label><input class="dinput" data-tflat="'+m.id+'" type="number" value="'+(Number(cc.transfer&&cc.transfer.flat)||0)+'"></div>'+
          '<div><label>Deposit flat ₦</label><input class="dinput" data-dflat="'+m.id+'" type="number" value="'+(Number(cc.deposit&&cc.deposit.flat)||0)+'"></div>'+
          '<div><label>Airtime %</label><input class="dinput" data-apct="'+m.id+'" type="number" step="0.01" value="'+(Number(cc.airtime&&cc.airtime.pct)||0)+'"></div>'+
          '<div><label>Bills flat ₦</label><input class="dinput" data-bflat="'+m.id+'" type="number" value="'+(Number(cc.bills&&cc.bills.flat)||0)+'"></div>'+
        '</div>'+
        '<div style="display:flex;gap:10px;margin-top:12px"><button class="btn btn-ghost" data-remove="'+m.id+'">Remove</button><button class="btn btn-primary" data-save="'+m.id+'">Save</button></div>'+
      '</div>'):'')+
    '</div>';
  }).join('');

  listEl.querySelectorAll('[data-toggle]').forEach(function(h){ h.addEventListener('click',function(){ expandedId=(expandedId===h.dataset.toggle)?null:h.dataset.toggle; render(); }); });
  listEl.querySelectorAll('[data-save]').forEach(function(b){ b.addEventListener('click',function(){ saveMachine(b.dataset.save); }); });
  listEl.querySelectorAll('[data-remove]').forEach(function(b){ b.addEventListener('click',function(){ removeMachine(b.dataset.remove); }); });
}

async function saveMachine(id){
  var name=document.querySelector('[data-name="'+id+'"]').value.trim();
  var thr=Number(document.querySelector('[data-thresh="'+id+'"]').value)||0;
  if(!name) return showMsg('Name cannot be empty.');
  function num(k){ var el=document.querySelector('[data-'+k+'="'+id+'"]'); return el?(Number(el.value)||0):0; }
  var cc={
    withdrawal:{pct:num('wpct'),cap:num('wcap'),flat:0},
    deposit:{pct:0,cap:0,flat:num('dflat')},
    transfer:{pct:0,cap:0,flat:num('tflat')},
    airtime:{pct:num('apct'),cap:0,flat:0},
    bills:{pct:0,cap:0,flat:num('bflat')}
  };
  var r=await sb.from('machines').update({display_name:name,low_balance_threshold:thr,cost_config:cc,updated_at:new Date().toISOString()}).eq('id',id);
  if(r.error) return showMsg(r.error.message);
  var m=machines.find(function(x){return x.id===id;}); m.display_name=name; m.low_balance_threshold=thr; m.cost_config=cc;
  expandedId=null; showMsg('Saved.',true); render();
}
async function removeMachine(id){
  var m=machines.find(function(x){return x.id===id;});
  if(!confirm('Remove '+m.display_name+'? Its balance of '+naira(m.balance)+' will be taken out of your float.')) return;
  var r=await sb.from('machines').delete().eq('id',id);
  if(r.error) return showMsg(r.error.message);
  machines=machines.filter(function(x){return x.id!==id;}); expandedId=null; showMsg('Machine removed.',true); render();
}

document.getElementById('newBtn').addEventListener('click',function(){ var f=document.getElementById('newForm'); f.hidden=!f.hidden; if(!f.hidden && !document.getElementById('mName').value && selProvider!=='other') document.getElementById('mName').value=PROVIDERS[selProvider].label; });
document.getElementById('cancelNew').addEventListener('click',function(){ document.getElementById('newForm').hidden=true; });
document.getElementById('saveNew').addEventListener('click', async function(){
  showMsg('');
  var name=document.getElementById('mName').value.trim()||PROVIDERS[selProvider].label;
  var bal=Number(document.getElementById('mBal').value)||0;
  var thr=Number(document.getElementById('mThresh').value)||0;
  if(selProvider==='other'&&!document.getElementById('mName').value.trim()) return showMsg('Give your machine a name.');
  var ins=await sb.from('machines').insert({user_id:user.id,provider:selProvider,display_name:name,balance:bal,low_balance_threshold:thr,cost_config:bankDefault(selProvider)}).select();
  if(ins.error) return showMsg(ins.error.message);
  machines.push(ins.data[0]);
  document.getElementById('mName').value=''; document.getElementById('mBal').value=''; document.getElementById('mThresh').value='';
  document.getElementById('newForm').hidden=true; showMsg('Machine added.',true); render();
});
