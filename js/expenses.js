/* expenses.js — log money out; reduces a pool + your net profit */
function naira(n){ return '₦' + Math.round(Number(n)||0).toLocaleString('en-NG'); }
function fmtDate(iso){ var d=new Date(iso); return d.toLocaleDateString('en-NG',{day:'numeric',month:'short'})+' · '+d.toLocaleTimeString('en-NG',{hour:'2-digit',minute:'2-digit'}); }

var CATS=[
  {key:'data',label:'Data/Airtime',icon:'📶'},{key:'rent',label:'Rent',icon:'🏠'},
  {key:'transport',label:'Transport',icon:'🚗'},{key:'light_fuel',label:'Light/Fuel',icon:'⚡'},
  {key:'salary',label:'Salary',icon:'👤'},{key:'misc',label:'Other',icon:'📦'}
];
function catOf(k){ for(var i=0;i<CATS.length;i++) if(CATS[i].key===k) return CATS[i]; return CATS[5]; }

var user=null, cash=0, machines=[], expenses=[], selCat='data', filter='month';
var msgEl=document.getElementById('exp-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var pr=await sb.from('profile').select('starting_cash').eq('user_id',user.id).single();
  cash=Number(pr.data&&pr.data.starting_cash)||0;
  var mr=await sb.from('machines').select('id,display_name,balance').eq('user_id',user.id);
  machines=mr.data||[];
  var er=await sb.from('expenses').select('*').eq('user_id',user.id).order('occurred_at',{ascending:false});
  expenses=er.data||[];
  buildSource(); buildCats(); buildFilter(); render();
})();

function buildSource(){
  document.getElementById('source').innerHTML='<option value="cash">Paid from Cash drawer</option>'+
    machines.map(function(m){ return '<option value="'+m.id+'">Paid from '+m.display_name+'</option>'; }).join('');
}
function buildCats(){
  document.getElementById('catChips').innerHTML=CATS.map(function(c){
    return '<div class="type-chip'+(c.key===selCat?' sel':'')+'" data-c="'+c.key+'">'+c.icon+' '+c.label+'</div>';
  }).join('');
  document.querySelectorAll('#catChips [data-c]').forEach(function(el){ el.addEventListener('click',function(){ selCat=el.dataset.c; buildCats(); }); });
}
function buildFilter(){
  var opts=[['today','Today'],['week','Week'],['month','Month'],['all','All']];
  document.getElementById('filter').innerHTML=opts.map(function(o){ return '<div class="type-chip'+(o[0]===filter?' sel':'')+'" data-f="'+o[0]+'">'+o[1]+'</div>'; }).join('');
  document.querySelectorAll('#filter [data-f]').forEach(function(c){ c.addEventListener('click',function(){ filter=c.dataset.f; buildFilter(); render(); }); });
}
function inPeriod(iso){
  if(filter==='all') return true;
  var d=new Date(iso), now=new Date();
  if(filter==='today') return d.toDateString()===now.toDateString();
  if(filter==='week'){ var wk=new Date(now); wk.setDate(now.getDate()-7); return d>=wk; }
  if(filter==='month') return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
  return true;
}
function srcLabel(src){ if(src==='cash') return 'Cash'; var m=machines.find(function(x){return x.id===src;}); return m?m.display_name:'Machine'; }

document.getElementById('newBtn').addEventListener('click',function(){ var f=document.getElementById('newForm'); f.hidden=!f.hidden; });
document.getElementById('cancelNew').addEventListener('click',function(){ document.getElementById('newForm').hidden=true; });

document.getElementById('saveNew').addEventListener('click', async function(){
  showMsg('');
  var amt=Number(document.getElementById('amount').value)||0;
  var src=document.getElementById('source').value;
  var note=document.getElementById('note').value.trim();
  if(amt<=0) return showMsg('Enter an amount.');
  var have = src==='cash'?cash:Number((machines.find(function(x){return x.id===src;})||{}).balance||0);
  if(have<amt) return showMsg('Not enough in '+srcLabel(src)+' for this expense.');

  // reduce the pool
  var poolRes;
  if(src==='cash'){ cash-=amt; poolRes=await sb.from('profile').update({starting_cash:cash}).eq('user_id',user.id); }
  else { var m=machines.find(function(x){return x.id===src;}); m.balance=Number(m.balance)-amt; poolRes=await sb.from('machines').update({balance:m.balance,updated_at:new Date().toISOString()}).eq('id',m.id); }
  if(poolRes.error) return showMsg(poolRes.error.message);

  var ins=await sb.from('expenses').insert({user_id:user.id,amount:amt,category:selCat,source:src,note:note||null}).select();
  if(ins.error) return showMsg(ins.error.message);
  expenses.unshift(ins.data[0]);

  document.getElementById('amount').value=''; document.getElementById('note').value='';
  document.getElementById('newForm').hidden=true;
  showMsg('Expense recorded.',true); render();
});

function render(){
  var rows=expenses.filter(function(e){ return inPeriod(e.occurred_at); });
  var total=rows.reduce(function(s,e){ return s+Number(e.amount); },0);
  document.getElementById('totLabel').textContent={today:'Today',week:'This week',month:'This month',all:'All time'}[filter];
  document.getElementById('totVal').textContent=naira(total);

  var list=document.getElementById('expList');
  if(!rows.length){ list.innerHTML='<div style="text-align:center;color:var(--muted-2);padding:30px 0;font-size:.86rem">No expenses here yet.</div>'; return; }
  list.innerHTML=rows.map(function(e){
    var c=catOf(e.category);
    return '<div class="tx"><div class="tx-ic tx-out">'+c.icon+'</div>'+
      '<div class="tx-mid"><div class="tx-title">'+c.label+'</div>'+
      '<div class="tx-sub">'+srcLabel(e.source)+' · '+fmtDate(e.occurred_at)+(e.note?(' · '+e.note):'')+'</div></div>'+
      '<div class="tx-right"><div class="tx-amt" style="color:var(--danger)">−'+naira(e.amount)+'</div></div></div>';
  }).join('');
}
