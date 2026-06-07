/* profile.js — edit shop name + phone */
var user=null;
var msgEl=document.getElementById('prof-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });
(async function init(){
  var u=await sb.auth.getUser(); user=u.data&&u.data.user;
  if(!user){ window.location.href='index.html'; return; }
  var r=await sb.from('profile').select('shop_name,owner_phone').eq('user_id',user.id).single();
  if(r.data){ document.getElementById('shop').value=r.data.shop_name||''; document.getElementById('phone').value=r.data.owner_phone||''; }
})();
document.getElementById('save').addEventListener('click', async function(){
  var shop=document.getElementById('shop').value.trim();
  var phone=document.getElementById('phone').value.trim();
  if(!shop) return showMsg('Shop name cannot be empty.');
  showMsg('Saving…',true);
  var r=await sb.from('profile').update({shop_name:shop,owner_phone:phone||null}).eq('user_id',user.id);
  if(r.error) return showMsg(r.error.message);
  showMsg('Saved.',true);
});
