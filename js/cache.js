/* cache.js — light offline support: tiny local cache + offline banner */
(function(){
  window.fbCache={
    set:function(k,v){ try{ localStorage.setItem('fb_'+k, JSON.stringify(v)); }catch(e){} },
    get:function(k){ try{ var s=localStorage.getItem('fb_'+k); return s?JSON.parse(s):null; }catch(e){ return null; } }
  };
  function build(){
    if(document.getElementById('fb-offline')) return;
    var bar=document.createElement('div');
    bar.id='fb-offline'; bar.className='offline-bar';
    bar.textContent='You\u2019re offline — showing your last saved data';
    bar.hidden=true;
    document.body.appendChild(bar); upd();
  }
  function upd(){ var b=document.getElementById('fb-offline'); if(b) b.hidden=navigator.onLine; }
  window.addEventListener('online',upd);
  window.addEventListener('offline',upd);
  if(document.body) build(); else document.addEventListener('DOMContentLoaded',build);
})();
