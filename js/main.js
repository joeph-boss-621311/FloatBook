/* ============================================================
   main.js — FloatBook home dashboard
   Light offline: renders from local cache when there is no
   network, refreshes + re-caches when online.
   ============================================================ */

var PROVIDERS = {
  opay:{label:'OPay',short:'O',color:'#27C281'}, palmpay:{label:'PalmPay',short:'P',color:'#6C4BE0'},
  moniepoint:{label:'Moniepoint',short:'M',color:'#2E7BFF'}, paga:{label:'Paga',short:'Pg',color:'#E8743B'},
  baxi:{label:'Baxi',short:'B',color:'#00A8A8'}, other:{label:'Other',short:'+',color:'#7E8A99'}
};
function naira(n){ return '₦' + Math.round(Number(n)||0).toLocaleString('en-NG'); }
function isToday(iso){ var d=new Date(iso), t=new Date(); return d.toDateString()===t.toDateString(); }

function tick(){
  var d=new Date(); var el=document.getElementById('clock');
  if(el) el.textContent = d.toLocaleDateString('en-NG',{weekday:'short',day:'numeric',month:'short'})+' · '+d.toLocaleTimeString('en-NG',{hour:'2-digit',minute:'2-digit'});
}
tick(); setInterval(tick,30000);

document.getElementById('avatar').addEventListener('click', async function(){
  if(confirm('Sign out of FloatBook?')){ await sb.auth.signOut(); window.location.href='index.html'; }
});

/* ---- fetch all dashboard data ---- */
async function fetchData(user){
  var results = await Promise.all([
    sb.from('profile').select('shop_name,starting_cash').eq('user_id',user.id).single(),
    sb.from('machines').select('*').eq('user_id',user.id),
    sb.from('transactions').select('charge,amount,type,machine_id,customer_name,occurred_at,provider_cost').eq('user_id',user.id).order('occurred_at',{ascending:false}),
    sb.from('expenses').select('amount').eq('user_id',user.id),
    sb.from('adjustments').select('amount,kind').eq('user_id',user.id)
  ]);
  return {
    profile: results[0].data || {shop_name:'',starting_cash:0},
    machines: results[1].data || [],
    txns: results[2].data || [],
    expenses: results[3].data || [],
    adjustments: results[4].data || []
  };
}

/* ---- render everything from a data object ---- */
function renderAll(d){
  var profile=d.profile, machines=d.machines, txns=d.txns, expenses=d.expenses, adjustments=d.adjustments;

  var h=new Date().getHours();
  var part = h<12?'morning':h<17?'afternoon':'evening';
  var shop = (profile.shop_name||'there').split(' ')[0];
  document.getElementById('greeting').textContent = 'Good '+part+', '+shop;
  document.getElementById('avatar').textContent = (profile.shop_name||'FB').substring(0,2).toUpperCase();

  var cash = Number(profile.starting_cash)||0;
  var machineTotal = machines.reduce(function(s,m){ return s + (Number(m.balance)||0); },0);
  var main = cash + machineTotal;

  var grossProfit = txns.reduce(function(s,t){ return s + (Number(t.charge)||0); },0);
  var bankCostTotal = txns.reduce(function(s,t){ return s + (Number(t.provider_cost)||0); },0);
  var totalExpenses = expenses.reduce(function(s,e){ return s + (Number(e.amount)||0); },0);
  var profitWithdrawals = adjustments.filter(function(a){return a.kind==='profit_withdrawal';}).reduce(function(s,a){ return s + (Number(a.amount)||0); },0);
  var netProfit = grossProfit - bankCostTotal - totalExpenses - profitWithdrawals;
  var capital = main - netProfit;

  var todayTx = txns.filter(function(t){ return isToday(t.occurred_at); });
  var todayProfit = todayTx.reduce(function(s,t){ return s + (Number(t.charge)||0) - (Number(t.provider_cost)||0); },0);

  document.getElementById('mainBal').textContent = naira(main);
  document.getElementById('heroSub').innerHTML = 'Cash <b>+ '+machines.length+' machine'+(machines.length===1?'':'s')+'</b> · all accounts combined';
  document.getElementById('cashBal').innerHTML = naira(cash);
  document.getElementById('todayProfit').textContent = naira(todayProfit);
  document.getElementById('todayCount').textContent = todayTx.length;

  var proPct = main>0 ? Math.max(0,Math.min(100, (netProfit/main)*100)) : 0;
  document.getElementById('splitPro').style.width = proPct+'%';
  document.getElementById('splitCap').style.width = (100-proPct)+'%';
  document.getElementById('capVal').textContent = naira(capital);
  document.getElementById('proVal').textContent = naira(netProfit);

  var mWrap = document.getElementById('machines');
  if(!machines.length){
    mWrap.innerHTML = '<div class="m-card" style="min-width:auto;width:100%;text-align:center;color:var(--muted)">No machines yet. <span style="color:var(--mint);font-weight:700">Add one</span></div>';
  } else {
    mWrap.innerHTML = machines.map(function(m){
      var pr = PROVIDERS[m.provider] || PROVIDERS.other;
      var low = (Number(m.low_balance_threshold)>0 && Number(m.balance)<=Number(m.low_balance_threshold));
      return '<div class="m-card tappable'+(low?' low':'')+'">'+
        '<div class="glow" style="background:'+pr.color+'"></div>'+
        '<div class="m-top"><span class="m-ic" style="background:'+pr.color+'">'+pr.short+'</span><span class="m-name">'+m.display_name+'</span></div>'+
        '<div class="m-bal">'+naira(m.balance)+'</div>'+
        '<div class="m-foot">'+(low?'<span class="warn-dot"></span>Running low — top up':'Digital balance')+'</div>'+
      '</div>';
    }).join('');
  }

  var rWrap = document.getElementById('recent');
  if(!txns.length){
    rWrap.innerHTML = '<div style="text-align:center;color:var(--muted-2);padding:26px 0;font-size:.86rem">No transactions yet — tap + to log your first.</div>';
  } else {
    window.__txns=txns; window.__machines=machines;
    rWrap.innerHTML = txns.slice(0,6).map(function(t,i){
      var pr = PROVIDERS[(machines.find(function(m){return m.id===t.machine_id;})||{}).provider] || PROVIDERS.other;
      var isOut = (t.type==='withdrawal');
      var when = timeAgo(t.occurred_at);
      return '<div class="tx tappable" data-idx="'+i+'">'+
        '<div class="tx-ic '+(isOut?'tx-out':'tx-in')+'">'+(isOut?'↑':'↓')+'</div>'+
        '<div class="tx-mid"><div class="tx-title">'+cap(t.type)+' <span class="tx-chip" style="background:'+pr.color+'">'+pr.label+'</span></div>'+
        '<div class="tx-sub">'+(t.customer_name||'Walk-in')+' · '+when+'</div></div>'+
        '<div class="tx-right"><div class="tx-amt">'+naira(t.amount)+'</div><div class="tx-fee">+'+naira(t.charge)+'</div></div>'+
      '</div>';
    }).join('');
  }
}

/* ---- load: offline-aware ---- */
(async function load(){
  var ures = await sb.auth.getUser();
  var user = ures.data && ures.data.user;
  if(!user){ window.location.href='index.html'; return; }

  var cached = fbCache.get('home_'+user.id);

  if(!navigator.onLine){
    if(cached) renderAll(cached);
    else { document.getElementById('greeting').textContent='Offline'; document.getElementById('mainBal').textContent='—'; }
    return;
  }
  try{
    var d = await fetchData(user);
    fbCache.set('home_'+user.id, d);
    renderAll(d);
  }catch(e){
    if(cached) renderAll(cached);
  }
})();

function cap(s){ return (s||'').charAt(0).toUpperCase()+(s||'').slice(1); }
function timeAgo(iso){
  var s=Math.floor((Date.now()-new Date(iso).getTime())/1000);
  if(s<60) return 'just now';
  if(s<3600) return Math.floor(s/60)+' min ago';
  if(s<86400) return Math.floor(s/3600)+' hr ago';
  return Math.floor(s/86400)+' d ago';
}

if('serviceWorker' in navigator){ window.addEventListener('load',function(){ navigator.serviceWorker.register('service-worker.js').catch(function(){}); }); }

/* ---- UX: tappable groups + flash toast ---- */
(function(){
  var m=document.getElementById('machines'); if(m) m.addEventListener('click',function(){ window.location.href='move.html'; });
  var r=document.getElementById('recent'); if(r) r.addEventListener('click',function(e){ var row=e.target.closest('.tx'); if(!row||row.dataset.idx==null) return; var t=(window.__txns||[])[+row.dataset.idx]; if(!t) return; var mm=(window.__machines||[]).find(function(x){return x.id===t.machine_id;}); window.showTxnModal(t,mm); });
  var f=sessionStorage.getItem('fb_flash');
  if(f){ sessionStorage.removeItem('fb_flash'); var t=document.getElementById('toast'); if(t){ t.textContent=f; t.hidden=false; setTimeout(function(){ t.hidden=true; },1900); } }
})();
