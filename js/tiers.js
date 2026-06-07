/* tiers.js — manage charge bands, saved to profile.charge_tiers (jsonb) */
function naira(n){return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG');}
var tiers=[], user=null;
var listEl=document.getElementById('tierList'), msgEl=document.getElementById('tiers-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var r=await sb.from('profile').select('charge_tiers').eq('user_id',user.id).single();
  if(r.error){ showMsg('Tip: run the one-line SQL I gave you to enable saving tiers.'); tiers=[]; }
  else tiers=(r.data&&r.data.charge_tiers)||[];
  render();
})();

function sortT(){ tiers.sort(function(a,b){return a.min-b.min;}); }
function render(){
  sortT();
  if(!tiers.length){ listEl.innerHTML='<div style="color:var(--muted-2);font-size:.85rem;padding:6px 2px 14px">No bands yet. Add one below, or load common defaults.</div>'; return; }
  listEl.innerHTML=tiers.map(function(t,i){
    var range=naira(t.min)+' – '+(t.max==null?'and up':naira(t.max));
    return '<div class="tier-row"><div><div class="tr-range">'+range+'</div><div class="tr-charge">charge '+naira(t.charge)+'</div></div>'+
      '<button class="rm" data-i="'+i+'">&times;</button></div>';
  }).join('');
  listEl.querySelectorAll('[data-i]').forEach(function(b){ b.addEventListener('click',function(){ tiers.splice(+b.dataset.i,1); render(); }); });
}

document.getElementById('addTier').addEventListener('click',function(){
  var min=Number(document.getElementById('tMin').value)||0;
  var maxRaw=document.getElementById('tMax').value;
  var max=maxRaw===''?null:Number(maxRaw);
  var charge=Number(document.getElementById('tCharge').value)||0;
  if(max!=null&&max<min) return showMsg('"to" must be higher than "from".');
  tiers.push({min:min,max:max,charge:charge});
  document.getElementById('tMin').value=''; document.getElementById('tMax').value=''; document.getElementById('tCharge').value='';
  showMsg(''); render();
});

document.getElementById('loadDefaults').addEventListener('click',function(){
  tiers=[{min:0,max:5000,charge:100},{min:5001,max:10000,charge:200},{min:10001,max:20000,charge:300},{min:20001,max:40000,charge:500},{min:40001,max:null,charge:700}];
  render(); showMsg('Loaded — edit or save.',true);
});

document.getElementById('save').addEventListener('click',async function(){
  showMsg('Saving…',true);
  var r=await sb.from('profile').update({charge_tiers:tiers}).eq('user_id',user.id);
  if(r.error) return showMsg('Could not save. Run the charge_tiers SQL first. ('+r.error.message+')');
  showMsg('Saved! Charges will now auto-fill.',true);
});

document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });
