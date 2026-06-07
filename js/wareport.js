/* wareport.js — build a daily/weekly summary + share via WhatsApp */
function naira(n){ return '\u20A6'+Math.round(Number(n)||0).toLocaleString('en-NG'); }
var user=null, profile={}, machines=[], txns=[], expenses=[], cash=0, period='today';
var msgEl=document.getElementById('wa-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

function inPeriod(iso){ var d=new Date(iso), now=new Date(); if(period==='today') return d.toDateString()===now.toDateString(); var wk=new Date(now); wk.setDate(now.getDate()-7); return d>=wk; }

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var pr=await sb.from('profile').select('shop_name,owner_phone,starting_cash').eq('user_id',user.id).single();
  profile=pr.data||{}; cash=Number(profile.starting_cash)||0;
  if(profile.owner_phone) document.getElementById('to').value=profile.owner_phone;
  var mr=await sb.from('machines').select('display_name,balance,provider').eq('user_id',user.id); machines=mr.data||[];
  var tr=await sb.from('transactions').select('amount,charge,occurred_at,provider_cost').eq('user_id',user.id); txns=tr.data||[];
  var er=await sb.from('expenses').select('amount,occurred_at').eq('user_id',user.id); expenses=er.data||[];
  buildPeriod(); render();
})();

function buildPeriod(){
  var opts=[['today','Today'],['week','This week']];
  document.getElementById('period').innerHTML=opts.map(function(o){ return '<div class="type-chip'+(o[0]===period?' sel':'')+'" data-p="'+o[0]+'">'+o[1]+'</div>'; }).join('');
  document.querySelectorAll('#period [data-p]').forEach(function(c){ c.addEventListener('click',function(){ period=c.dataset.p; buildPeriod(); render(); }); });
}

function buildMessage(){
  var t=txns.filter(function(x){return inPeriod(x.occurred_at);});
  var e=expenses.filter(function(x){return inPeriod(x.occurred_at);});
  var vol=t.reduce(function(s,x){return s+Number(x.amount);},0);
  var ch=t.reduce(function(s,x){return s+Number(x.charge);},0);
  var bank=t.reduce(function(s,x){return s+(Number(x.provider_cost)||0);},0);
  var ex=e.reduce(function(s,x){return s+Number(x.amount);},0);
  var net=ch-bank-ex;
  var mtotal=machines.reduce(function(s,m){return s+Number(m.balance);},0);
  var when=period==='today'?new Date().toLocaleDateString('en-NG',{weekday:'long',day:'numeric',month:'short'}):'Last 7 days';
  var lines=[];
  lines.push('\uD83C\uDFEA '+(profile.shop_name||'My shop')+' \u2014 '+(period==='today'?'Daily':'Weekly')+' report');
  lines.push(when);
  lines.push('');
  lines.push('Transactions: '+t.length);
  lines.push('Volume: '+naira(vol));
  lines.push('Charges earned: '+naira(ch));
  lines.push('Bank charges: '+naira(bank));
  lines.push('Expenses: '+naira(ex));
  lines.push('Net profit: '+naira(net));
  lines.push('');
  lines.push('Balances now:');
  lines.push('Cash: '+naira(cash));
  machines.forEach(function(m){ lines.push(m.display_name+': '+naira(m.balance)); });
  lines.push('Total float: '+naira(cash+mtotal));
  lines.push('');
  lines.push('via FloatBook');
  return lines.join('\n');
}

function render(){ document.getElementById('preview').textContent=buildMessage(); }

function waNumber(raw){ var d=(raw||'').replace(/\D/g,''); if(!d) return ''; if(d.charAt(0)==='0') d='234'+d.slice(1); return d; }

document.getElementById('sendBtn').addEventListener('click',function(){
  var num=waNumber(document.getElementById('to').value);
  var text=encodeURIComponent(buildMessage());
  var url=num?('https://wa.me/'+num+'?text='+text):('https://wa.me/?text='+text);
  window.open(url,'_blank');
});
document.getElementById('copyBtn').addEventListener('click',function(){
  var txt=buildMessage();
  if(navigator.clipboard){ navigator.clipboard.writeText(txt).then(function(){ showMsg('Copied to clipboard.',true); },function(){ showMsg('Could not copy.'); }); }
  else showMsg('Copy not supported here.');
});
