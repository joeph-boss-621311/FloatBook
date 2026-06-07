/* reports.js — metrics + CSS charts from transactions & expenses */
var PROVIDERS={opay:{label:'OPay',color:'#27C281'},palmpay:{label:'PalmPay',color:'#6C4BE0'},moniepoint:{label:'Moniepoint',color:'#2E7BFF'},paga:{label:'Paga',color:'#E8743B'},baxi:{label:'Baxi',color:'#00A8A8'},other:{label:'Other',color:'#7E8A99'}};
function naira(n){ return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG'); }
function cap(s){ return (s||'').charAt(0).toUpperCase()+(s||'').slice(1); }

var txns=[], expenses=[], machines={}, period='month';

function inPeriod(iso){
  if(period==='all') return true;
  var d=new Date(iso), now=new Date();
  if(period==='today') return d.toDateString()===now.toDateString();
  if(period==='week'){ var wk=new Date(now); wk.setDate(now.getDate()-7); return d>=wk; }
  if(period==='month') return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
  return true;
}

(async function init(){
  var u=await sb.auth.getUser(); var user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var mr=await sb.from('machines').select('id,provider,display_name').eq('user_id',user.id);
  (mr.data||[]).forEach(function(m){ machines[m.id]=m; });
  var tr=await sb.from('transactions').select('amount,charge,type,machine_id,occurred_at,provider_cost').eq('user_id',user.id);
  txns=tr.data||[];
  var er=await sb.from('expenses').select('amount,occurred_at').eq('user_id',user.id);
  expenses=er.data||[];
  buildPeriod(); render();
})();

function buildPeriod(){
  var opts=[['today','Today'],['week','Week'],['month','Month'],['all','All']];
  document.getElementById('period').innerHTML=opts.map(function(o){ return '<div class="type-chip'+(o[0]===period?' sel':'')+'" data-p="'+o[0]+'">'+o[1]+'</div>'; }).join('');
  document.querySelectorAll('#period [data-p]').forEach(function(c){ c.addEventListener('click',function(){ period=c.dataset.p; buildPeriod(); render(); }); });
}

function render(){
  var t=txns.filter(function(x){return inPeriod(x.occurred_at);});
  var e=expenses.filter(function(x){return inPeriod(x.occurred_at);});
  var volume=t.reduce(function(s,x){return s+Number(x.amount);},0);
  var charges=t.reduce(function(s,x){return s+Number(x.charge);},0);
  var bank=t.reduce(function(s,x){return s+(Number(x.provider_cost)||0);},0);
  var exp=e.reduce(function(s,x){return s+Number(x.amount);},0);
  var net=charges-bank-exp;

  document.getElementById('sub').textContent=t.length+' transactions';
  document.getElementById('metrics').innerHTML=
    '<div class="metric hero"><div class="ml">Net profit</div><div class="mv">'+naira(net)+'</div></div>'+
    '<div class="metric"><div class="ml">Volume</div><div class="mv">'+naira(volume)+'</div></div>'+
    '<div class="metric"><div class="ml">Charges earned</div><div class="mv">'+naira(charges)+'</div></div>'+
    '<div class="metric"><div class="ml">Bank charges</div><div class="mv" style="color:var(--gold)">'+naira(bank)+'</div></div>'+
    '<div class="metric"><div class="ml">Expenses</div><div class="mv" style="color:var(--danger)">'+naira(exp)+'</div></div>'+
    '<div class="metric"><div class="ml">Transactions</div><div class="mv">'+t.length+'</div></div>';

  // 7-day trend (last 7 days, net profit/day)
  var days=[]; var now=new Date();
  for(var i=6;i>=0;i--){ var d=new Date(now); d.setDate(now.getDate()-i); days.push(d); }
  var dayCharges=days.map(function(d){ return txns.filter(function(x){ return new Date(x.occurred_at).toDateString()===d.toDateString(); }).reduce(function(s,x){return s+Number(x.charge)-(Number(x.provider_cost)||0);},0); });
  var maxC=Math.max.apply(null,dayCharges.concat([1]));
  var wd=['Su','Mo','Tu','We','Th','Fr','Sa'];
  document.getElementById('trend').innerHTML=days.map(function(d,i){ var h=Math.round((dayCharges[i]/maxC)*100); return '<div class="vbar"><div class="bar" style="height:'+Math.max(h,2)+'%"></div></div>'; }).join('');
  document.getElementById('trendLabels').innerHTML=days.map(function(d){ return '<span>'+wd[d.getDay()]+'</span>'; }).join('');

  // by type (net profit)
  var typeMap={};
  t.forEach(function(x){ typeMap[x.type]=(typeMap[x.type]||0)+Number(x.charge)-(Number(x.provider_cost)||0); });
  renderH('byType', Object.keys(typeMap).map(function(k){ return {label:cap(k), val:typeMap[k], color:'#34E5A8'}; }));

  // by machine (net profit)
  var mMap={};
  t.forEach(function(x){ var id=x.machine_id; mMap[id]=(mMap[id]||0)+Number(x.charge)-(Number(x.provider_cost)||0); });
  renderH('byMachine', Object.keys(mMap).map(function(id){ var m=machines[id]||{}; var pr=PROVIDERS[m.provider]||PROVIDERS.other; return {label:m.display_name||pr.label, val:mMap[id], color:pr.color}; }));
}

function renderH(elId, items){
  var el=document.getElementById(elId);
  items=items.filter(function(i){return i.val>0;}).sort(function(a,b){return b.val-a.val;});
  if(!items.length){ el.innerHTML='<div style="color:var(--muted-2);font-size:.84rem;text-align:center;padding:10px 0">No data for this period.</div>'; return; }
  var max=Math.max.apply(null,items.map(function(i){return i.val;}).concat([1]));
  el.innerHTML=items.map(function(i){
    var w=Math.round((i.val/max)*100);
    return '<div class="hbar"><div class="hb-top"><span>'+i.label+'</span><b>'+naira(i.val)+'</b></div>'+
      '<div class="hb-track"><div class="hb-fill" style="width:'+w+'%;background:'+i.color+'"></div></div></div>';
  }).join('');
}
