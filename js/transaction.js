/* ============================================================
   transaction.js — FloatBook New Transaction (float engine)
   Applies pool effects per spec §6, auto-fills charge from tiers,
   writes the transaction + updated balances to Supabase -> home.
   ============================================================ */

var PROVIDERS = {
  opay:{label:'OPay',short:'O',color:'#27C281'}, palmpay:{label:'PalmPay',short:'P',color:'#6C4BE0'},
  moniepoint:{label:'Moniepoint',short:'M',color:'#2E7BFF'}, paga:{label:'Paga',short:'Pg',color:'#E8743B'},
  baxi:{label:'Baxi',short:'B',color:'#00A8A8'}, other:{label:'Other',short:'+',color:'#7E8A99'}
};
var TYPES = ['withdrawal','deposit','transfer','airtime','bills'];
function cap(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
function naira(n){ return '₦' + Math.round(Number(n)||0).toLocaleString('en-NG'); }

var machines = [], cash = 0, user = null, tiers = [], chargeTouched = false;
var selMachineId = null, selType = 'withdrawal';

var machineChips = document.getElementById('machineChips');
var typeChips    = document.getElementById('typeChips');
var amountEl     = document.getElementById('amount');
var chargeEl     = document.getElementById('charge');
var chargeHint   = document.getElementById('chargeHint');
var customerEl   = document.getElementById('customer');
var msgEl        = document.getElementById('txn-msg');
var recordBtn    = document.getElementById('record');

function showMsg(t){ msgEl.textContent = t || ''; }
document.getElementById('back').addEventListener('click', function(){ history.length>1 ? history.back() : (window.location.href='home.html'); });

function effect(type, amt, chg, cost){
  amt = Number(amt)||0; chg = Number(chg)||0; cost = Number(cost)||0;
  // bank takes its cut from the machine wallet; your real profit = charge - cost
  if (type === 'withdrawal') return { cash:-amt, machine:amt+chg-cost };
  return { cash:amt+chg, machine:-(amt+cost) };
}

function matchTier(amt){
  for (var i=0;i<tiers.length;i++){ var t=tiers[i]; if (amt>=t.min && (t.max==null || amt<=t.max)) return t; }
  return null;
}
function autoCharge(){
  if (chargeTouched) return;
  var amt = Number(amountEl.value)||0;
  var t = matchTier(amt);
  if (t){ chargeEl.value = t.charge; chargeHint.textContent = '✦ auto-filled from your charge tiers'; }
  else { chargeHint.textContent = ''; }
}

(async function init(){
  var ures = await sb.auth.getUser();
  user = ures.data && ures.data.user;
  if (!user){ window.location.href='index.html'; return; }

  var pr = await sb.from('profile').select('starting_cash').eq('user_id',user.id).single();
  cash = Number(pr.data && pr.data.starting_cash) || 0;

  var tr = await sb.from('profile').select('charge_tiers').eq('user_id',user.id).single();
  tiers = (!tr.error && tr.data && tr.data.charge_tiers) || [];
  tiers.sort(function(a,b){ return a.min-b.min; });

  var mr = await sb.from('machines').select('*').eq('user_id',user.id);
  machines = mr.data || [];

  if (!machines.length){
    machineChips.innerHTML = '<div style="color:var(--muted);font-size:.85rem">No machines yet — <a href="setup.html" style="color:var(--mint);font-weight:700">add one first</a>.</div>';
    recordBtn.disabled = true;
  } else {
    selMachineId = machines[0].id;
    renderMachineChips();
  }
  renderTypeChips();
  renderPresets();
  updatePreview();
})();

function renderMachineChips(){
  machineChips.innerHTML = machines.map(function(m){
    var p = PROVIDERS[m.provider] || PROVIDERS.other;
    return '<div class="sel-chip'+(m.id===selMachineId?' sel':'')+'" data-mid="'+m.id+'">'+
      '<span class="ci" style="background:'+p.color+'">'+p.short+'</span>'+m.display_name+'</div>';
  }).join('');
  machineChips.querySelectorAll('[data-mid]').forEach(function(c){
    c.addEventListener('click', function(){ selMachineId=c.dataset.mid; renderMachineChips(); updatePreview(); });
  });
}
function renderTypeChips(){
  typeChips.innerHTML = TYPES.map(function(t){
    return '<div class="type-chip'+(t===selType?' sel':'')+'" data-type="'+t+'">'+cap(t)+'</div>';
  }).join('');
  typeChips.querySelectorAll('[data-type]').forEach(function(c){
    c.addEventListener('click', function(){ selType=c.dataset.type; renderTypeChips(); updatePreview(); });
  });
}
function renderPresets(){
  var presets=[100,200,500,1000];
  var box=document.getElementById('presets');
  box.innerHTML = presets.map(function(v){ return '<div class="preset" data-v="'+v+'">₦'+v+'</div>'; }).join('');
  box.querySelectorAll('[data-v]').forEach(function(p){
    p.addEventListener('click', function(){ chargeEl.value=p.dataset.v; chargeTouched=true; chargeHint.textContent=''; updatePreview(); });
  });
}

amountEl.addEventListener('input', function(){ autoCharge(); updatePreview(); });
chargeEl.addEventListener('input', function(){ chargeTouched=true; chargeHint.textContent=''; updatePreview(); });

function updatePreview(){
  var amt=Number(amountEl.value)||0, chg=Number(chargeEl.value)||0;
  var m = machines.find(function(x){return x.id===selMachineId;});
  var cost = m ? bankCost(bankConfig(m), selType, amt) : 0;
  var eff=effect(selType, amt, chg, cost);
  var cashRow=document.getElementById('pvCash'), machRow=document.getElementById('pvMachine');
  document.getElementById('pvMachineName').textContent = m ? m.display_name : 'Machine';
  cashRow.textContent  = (eff.cash>=0?'+':'−') + naira(Math.abs(eff.cash));
  machRow.textContent  = (eff.machine>=0?'+':'−') + naira(Math.abs(eff.machine));
  cashRow.parentNode.className = 'pv-row ' + (eff.cash>=0?'pv-up':'pv-down');
  machRow.parentNode.className = 'pv-row ' + (eff.machine>=0?'pv-up':'pv-down');
  document.getElementById('pvBank').textContent = '−' + naira(cost);
  document.getElementById('pvProfit').textContent = naira(chg-cost);
}

recordBtn.addEventListener('click', async function(){
  showMsg('');
  var amt=Number(amountEl.value)||0, chg=Number(chargeEl.value)||0;
  var m = machines.find(function(x){return x.id===selMachineId;});
  if (!m) return showMsg('Pick a machine.');
  if (amt<=0) return showMsg('Enter an amount greater than zero.');

  var cost = bankCost(bankConfig(m), selType, amt);
  var eff = effect(selType, amt, chg, cost);
  if (selType==='withdrawal' && cash + eff.cash < 0) return showMsg('Not enough cash in your drawer for this withdrawal.');
  if (selType!=='withdrawal' && Number(m.balance) + eff.machine < 0) return showMsg('Not enough balance in '+m.display_name+' for this.');

  recordBtn.disabled = true; recordBtn.textContent = 'Recording…';
  var newCash = cash + eff.cash;
  var newMachineBal = Number(m.balance) + eff.machine;
  var now = new Date().toISOString();

  var ins = await sb.from('transactions').insert({
    user_id:user.id, machine_id:m.id, type:selType, amount:amt, charge:chg,
    customer_name: customerEl.value.trim() || null, provider_cost:cost, status:'confirmed', occurred_at:now
  });
  if (ins.error){ recordBtn.disabled=false; recordBtn.textContent='Record transaction'; return showMsg(ins.error.message); }

  var um = await sb.from('machines').update({ balance:newMachineBal, updated_at:now }).eq('id',m.id);
  if (um.error){ recordBtn.disabled=false; recordBtn.textContent='Record transaction'; return showMsg(um.error.message); }

  var up = await sb.from('profile').update({ starting_cash:newCash }).eq('user_id',user.id);
  if (up.error){ recordBtn.disabled=false; recordBtn.textContent='Record transaction'; return showMsg(up.error.message); }

  sessionStorage.setItem('fb_flash','Transaction recorded \u2713');
  window.location.href = 'home.html';
});
