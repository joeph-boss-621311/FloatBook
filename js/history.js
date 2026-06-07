/* history.js — full transaction list with type/period filters + totals */
var PROVIDERS={opay:{label:'OPay',color:'#27C281'},palmpay:{label:'PalmPay',color:'#6C4BE0'},moniepoint:{label:'Moniepoint',color:'#2E7BFF'},paga:{label:'Paga',color:'#E8743B'},baxi:{label:'Baxi',color:'#00A8A8'},other:{label:'Other',color:'#7E8A99'}};
var TYPES=['all','withdrawal','deposit','transfer','airtime','bills'];
var PERIODS=[['today','Today'],['week','This week'],['month','This month'],['all','All time']];
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
function naira(n){return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG');}

var all=[], shown=[], machines={}, fType='all', fPeriod='all', fSearch='';

function inPeriod(iso){
  if(fPeriod==='all') return true;
  var d=new Date(iso), now=new Date();
  if(fPeriod==='today') return d.toDateString()===now.toDateString();
  if(fPeriod==='week'){ var wk=new Date(now); wk.setDate(now.getDate()-7); return d>=wk; }
  if(fPeriod==='month') return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
  return true;
}
function fmtDate(iso){ var d=new Date(iso); return d.toLocaleDateString('en-NG',{day:'numeric',month:'short'})+' · '+d.toLocaleTimeString('en-NG',{hour:'2-digit',minute:'2-digit'}); }

(async function init(){
  var u=await sb.auth.getUser(); var user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var mr=await sb.from('machines').select('id,provider,display_name').eq('user_id',user.id);
  (mr.data||[]).forEach(function(m){ machines[m.id]=m; });
  var tr=await sb.from('transactions').select('*').eq('user_id',user.id).order('occurred_at',{ascending:false});
  all=tr.data||[];
  renderFilters(); render();
})();

function renderFilters(){
  document.getElementById('typeFilter').innerHTML=TYPES.map(function(t){return '<div class="type-chip'+(t===fType?' sel':'')+'" data-t="'+t+'">'+(t==='all'?'All':cap(t))+'</div>';}).join('');
  document.getElementById('periodFilter').innerHTML=PERIODS.map(function(p){return '<div class="type-chip'+(p[0]===fPeriod?' sel':'')+'" data-p="'+p[0]+'">'+p[1]+'</div>';}).join('');
  document.querySelectorAll('#typeFilter [data-t]').forEach(function(c){c.addEventListener('click',function(){fType=c.dataset.t;renderFilters();render();});});
  document.querySelectorAll('#periodFilter [data-p]').forEach(function(c){c.addEventListener('click',function(){fPeriod=c.dataset.p;renderFilters();render();});});
}
document.getElementById('search').addEventListener('input',function(e){ fSearch=e.target.value.trim().toLowerCase(); render(); });

function render(){
  var rows=all.filter(function(t){
    if(fType!=='all'&&t.type!==fType) return false;
    if(!inPeriod(t.occurred_at)) return false;
    if(fSearch&&!((t.customer_name||'').toLowerCase().indexOf(fSearch)>-1)) return false;
    return true;
  });
  var volume=rows.reduce(function(s,t){return s+(Number(t.amount)||0);},0);
  var charges=rows.reduce(function(s,t){return s+(Number(t.charge)||0);},0);
  document.getElementById('summary').innerHTML=
    '<div class="hs-cell"><span>Transactions</span><b>'+rows.length+'</b></div>'+
    '<div class="hs-cell"><span>Volume</span><b>'+naira(volume)+'</b></div>'+
    '<div class="hs-cell"><span>Charges</span><b class="profit">'+naira(charges)+'</b></div>';

  var list=document.getElementById('list');
  if(!rows.length){ list.innerHTML='<div style="text-align:center;color:var(--muted-2);padding:34px 0;font-size:.86rem">No transactions match these filters.</div>'; return; }
  shown=rows;
  list.innerHTML=rows.map(function(t,i){
    var m=machines[t.machine_id]||{}; var pr=PROVIDERS[m.provider]||PROVIDERS.other; var out=(t.type==='withdrawal');
    return '<div class="tx tappable" data-idx="'+i+'"><div class="tx-ic '+(out?'tx-out':'tx-in')+'">'+(out?'↑':'↓')+'</div>'+
      '<div class="tx-mid"><div class="tx-title">'+cap(t.type)+' <span class="tx-chip" style="background:'+pr.color+'">'+(m.display_name||pr.label)+'</span></div>'+
      '<div class="tx-sub">'+(t.customer_name||'Walk-in')+' · '+fmtDate(t.occurred_at)+'</div></div>'+
      '<div class="tx-right"><div class="tx-amt">'+naira(t.amount)+'</div><div class="tx-fee">+'+naira(t.charge)+'</div></div></div>';
  }).join('');
}

document.getElementById('list').addEventListener('click',function(e){
  var row=e.target.closest('.tx'); if(!row||row.dataset.idx==null) return;
  var t=shown[+row.dataset.idx]; if(!t) return;
  window.showTxnModal(t, machines[t.machine_id]);
});
