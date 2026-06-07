/* export.js — download tables as CSV (client-side) */
var user=null;
var msgEl=document.getElementById('exp-msg');
function showMsg(t,ok){ msgEl.textContent=t||''; msgEl.style.color=ok?'var(--mint)':'var(--danger)'; }
document.getElementById('back').addEventListener('click',function(){ window.location.href='more.html'; });

(async function init(){ var u=await sb.auth.getUser(); user=u.data&&u.data.user; if(!user) window.location.href='index.html'; })();

function csvCell(v){ if(v==null) return ''; if(typeof v==='object') v=JSON.stringify(v); v=String(v); if(/[",\n]/.test(v)) v='"'+v.replace(/"/g,'""')+'"'; return v; }
function toCSV(rows){ var keys=Object.keys(rows[0]); var lines=[keys.join(',')]; rows.forEach(function(r){ lines.push(keys.map(function(k){return csvCell(r[k]);}).join(',')); }); return lines.join('\n'); }
function download(name,text){ var blob=new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8;'}); var url=URL.createObjectURL(blob); var a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(url);},1000); }

document.querySelectorAll('[data-export]').forEach(function(el){
  el.addEventListener('click', async function(){
    var table=el.dataset.export;
    showMsg('Preparing '+table+'…',true);
    var r=await sb.from(table).select('*').eq('user_id',user.id);
    if(r.error) return showMsg('Could not export '+table+' ('+r.error.message+').');
    if(!r.data||!r.data.length) return showMsg('No '+table+' to export yet.');
    download('floatbook-'+table+'-'+new Date().toISOString().slice(0,10)+'.csv', toCSV(r.data));
    showMsg(table+' downloaded — '+r.data.length+' rows.',true);
  });
});
