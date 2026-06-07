/* reconcile.js — end of day: count actual cash/machines, catch shortfalls */
var PROVIDERS={opay:{short:'O',color:'#27C281'},palmpay:{short:'P',color:'#6C4BE0'},moniepoint:{short:'M',color:'#2E7BFF'},paga:{short:'Pg',color:'#E8743B'},baxi:{short:'B',color:'#00A8A8'},other:{short:'+',color:'#7E8A99'}};
function naira(n){ return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG'); }
function signed(n){ return (n>=0?'+':'−')+naira(Math.abs(n)); }

var user=null, pools=[];
var msgEl=document.getElementById('rec-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var pr=await sb.from('profile').select('starting_cash').eq('user_id',user.id).single();
  var mr=await sb.from('machines').select('*').eq('user_id',user.id).order('created_at',{ascending:true});
  pools=[{id:'cash',name:'Cash drawer',color:'#F5B544',short:'₦',expected:Number(pr.data&&pr.data.starting_cash)||0}];
  (mr.data||[]).forEach(function(m){ var p=PROVIDERS[m.provider]||PROVIDERS.other; pools.push({id:m.id,name:m.display_name,color:p.color,short:p.short,expected:Number(m.balance)||0}); });
  render(); recompute();
})();

function render(){
  document.getElementById('recList').innerHTML=pools.map(function(p){
    return '<div class="rec-row"><div class="rec-top"><span class="ci" style="background:'+p.color+'">'+p.short+'</span>'+
      '<span class="rec-name">'+p.name+'</span><span class="rec-diff" id="d-'+p.id+'">₦0</span></div>'+
      '<div class="rec-fields"><div class="rec-f"><label>Expected</label><div class="rec-exp">'+naira(p.expected)+'</div></div>'+
      '<div class="rec-f"><label>Counted</label><div class="amt-wrap sm"><span class="amt-naira">₦</span><input class="dinput amt rec-input" data-id="'+p.id+'" type="number" inputmode="numeric" value="'+p.expected+'"></div></div></div></div>';
  }).join('');
  document.querySelectorAll('.rec-input').forEach(function(i){ i.addEventListener('input',recompute); });
}

function recompute(){
  var totExp=0,totCount=0;
  pools.forEach(function(p){
    var inp=document.querySelector('.rec-input[data-id="'+p.id+'"]');
    var counted=Number(inp.value)||0;
    var diff=counted-p.expected;
    totExp+=p.expected; totCount+=counted;
    var d=document.getElementById('d-'+p.id);
    d.textContent=diff===0?'OK':signed(diff);
    d.style.color=diff===0?'var(--mint)':(diff<0?'var(--danger)':'var(--gold)');
  });
  document.getElementById('totExp').textContent=naira(totExp);
  document.getElementById('totCount').textContent=naira(totCount);
  var td=totCount-totExp;
  var el=document.getElementById('totDiff');
  el.textContent=td===0?'All matches ✓':signed(td);
  el.style.color=td===0?'var(--mint)':(td<0?'var(--danger)':'var(--gold)');
}

document.getElementById('apply').addEventListener('click', async function(){
  showMsg(''); var btn=this; btn.disabled=true; btn.textContent='Updating…';
  var now=new Date().toISOString(), changes=0, err=null;
  for(var i=0;i<pools.length;i++){
    var p=pools[i];
    var counted=Number(document.querySelector('.rec-input[data-id="'+p.id+'"]').value)||0;
    var diff=counted-p.expected;
    if(diff===0) continue;
    changes++;
    var r = p.id==='cash'
      ? await sb.from('profile').update({starting_cash:counted}).eq('user_id',user.id)
      : await sb.from('machines').update({balance:counted,updated_at:now}).eq('id',p.id);
    if(r.error){ err=r.error.message; break; }
    await sb.from('adjustments').insert({user_id:user.id,kind:'reconcile',machine_id:p.id==='cash'?null:p.id,amount:diff,note:'End-of-day reconcile',occurred_at:now});
    p.expected=counted;
  }
  btn.disabled=false; btn.textContent='Match my records to this count';
  if(err) return showMsg(err);
  render(); recompute();
  showMsg(changes?('Records updated to match your count ('+changes+' adjusted).'):'Everything already matched — nothing to change.',true);
});
