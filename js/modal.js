/* modal.js — shared transaction detail bottom-sheet. Defines window.showTxnModal(txn, machine). */
(function(){
  var PROVIDERS={opay:{label:'OPay',color:'#27C281'},palmpay:{label:'PalmPay',color:'#6C4BE0'},moniepoint:{label:'Moniepoint',color:'#2E7BFF'},paga:{label:'Paga',color:'#E8743B'},baxi:{label:'Baxi',color:'#00A8A8'},other:{label:'Other',color:'#7E8A99'}};
  function naira(n){ return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG'); }
  function cap(s){ return (s||'').charAt(0).toUpperCase()+(s||'').slice(1); }
  function fmtFull(iso){ var d=new Date(iso); return d.toLocaleDateString('en-NG',{weekday:'short',day:'numeric',month:'short',year:'numeric'})+' · '+d.toLocaleTimeString('en-NG',{hour:'2-digit',minute:'2-digit'}); }
  function effect(type,amt,chg,cost){ amt=Number(amt)||0; chg=Number(chg)||0; cost=Number(cost)||0; if(type==='withdrawal') return {cash:-amt,machine:amt+chg-cost}; return {cash:amt+chg,machine:-(amt+cost)}; }

  var overlay=document.createElement('div');
  overlay.className='modal-overlay'; overlay.hidden=true;
  overlay.innerHTML='<div class="modal-sheet"><button class="modal-close" type="button">&times;</button><div class="modal-body"></div></div>';
  document.body.appendChild(overlay);
  var body=overlay.querySelector('.modal-body');
  function close(){ overlay.hidden=true; document.body.style.overflow=''; }
  overlay.addEventListener('click',function(e){ if(e.target===overlay) close(); });
  overlay.querySelector('.modal-close').addEventListener('click',close);
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!overlay.hidden) close(); });

  function row(label,val,color){
    var c=color==='mint'?'color:var(--mint)':color==='red'?'color:var(--danger)':'';
    return '<div class="ms-row"><span>'+label+'</span><b style="'+c+'">'+val+'</b></div>';
  }
  window.showTxnModal=function(t,m){
    if(!t) return;
    var pr=PROVIDERS[(m&&m.provider)]||{color:'#7E8A99'};
    var mname=(m&&m.display_name)||pr.label||'Machine';
    var isOut=t.type==='withdrawal';
    var cost=Number(t.provider_cost)||0;
    var eff=effect(t.type,t.amount,t.charge,cost);
    body.innerHTML=
      '<div class="ms-top"><span class="ms-ic '+(isOut?'tx-out':'tx-in')+'">'+(isOut?'↑':'↓')+'</span>'+
        '<div><div class="ms-type">'+cap(t.type)+' <span class="tx-chip" style="background:'+pr.color+'">'+mname+'</span></div>'+
        '<div class="ms-date">'+fmtFull(t.occurred_at)+'</div></div></div>'+
      '<div class="ms-amt">'+naira(t.amount)+'</div>'+
      '<div class="ms-rows">'+
        row('Charge collected','+'+naira(t.charge),'mint')+
        (cost>0?row('Bank charge','−'+naira(cost),'red'):'')+
        row('Your profit',naira(Number(t.charge)-cost),'mint')+
        row('Cash',(eff.cash>=0?'+':'−')+naira(Math.abs(eff.cash)),eff.cash>=0?'mint':'red')+
        row(mname,(eff.machine>=0?'+':'−')+naira(Math.abs(eff.machine)),eff.machine>=0?'mint':'red')+
        row('Status',cap(t.status||'confirmed'),'')+
        (t.customer_name?row('Customer',t.customer_name,''):'')+
        (t.customer_phone?row('Phone',t.customer_phone,''):'')+
        (t.note?row('Note',t.note,''):'')+
      '</div>';
    overlay.hidden=false; document.body.style.overflow='hidden';
  };
})();
