/* ============================================================
   setup.js — FloatBook setup wizard (single page, 5 steps)
   0 Welcome · 1 Cash · 2 Machines · 3 Expenses(intro) · 4 Done
   On finish: save starting_cash to profile + insert machines -> home
   ============================================================ */

var PROVIDERS = {
  opay:       { label: 'OPay',       short: 'O',  color: '#27C281' },
  palmpay:    { label: 'PalmPay',    short: 'P',  color: '#6C4BE0' },
  moniepoint: { label: 'Moniepoint', short: 'M',  color: '#2E7BFF' },
  paga:       { label: 'Paga',       short: 'Pg', color: '#E8743B' },
  baxi:       { label: 'Baxi',       short: 'B',  color: '#00A8A8' },
  other:      { label: 'Other',      short: '+',  color: '#7E8A99' }
};

var TOTAL = 5;
var step = 0;

var stepsEls   = document.querySelectorAll('.wiz-step');
var progSegs   = document.querySelectorAll('#progress .pseg');
var backBtn    = document.getElementById('backBtn');
var nextBtn    = document.getElementById('nextBtn');
var msgEl      = document.getElementById('wiz-msg');

var provChips  = document.getElementById('provChips');
var mList      = document.getElementById('mList');
var mEmpty     = document.getElementById('mEmpty');
var cashInput  = document.getElementById('startCash');

function naira(n){ return '₦' + (Number(n)||0).toLocaleString('en-NG'); }
function showMsg(t){ msgEl.textContent = t || ''; }

/* ---- guard + greet ---- */
(async function init(){
  var res = await sb.auth.getUser();
  if (!res.data || !res.data.user) { window.location.href = 'index.html'; return; }
  var p = await sb.from('profile').select('shop_name').eq('user_id', res.data.user.id).single();
  if (p.data && p.data.shop_name) {
    document.getElementById('welcomeName').textContent = ', ' + p.data.shop_name.split(' ')[0];
  }
})();

/* ---- provider chips ---- */
Object.keys(PROVIDERS).forEach(function(key){
  var pr = PROVIDERS[key];
  var chip = document.createElement('div');
  chip.className = 'prov-chip';
  chip.innerHTML = '<span class="ci" style="background:'+pr.color+'">'+pr.short+'</span>'+pr.label;
  chip.addEventListener('click', function(){ addMachine(key); });
  provChips.appendChild(chip);
});

function addMachine(key){
  var pr = PROVIDERS[key];
  mEmpty.style.display = 'none';
  var row = document.createElement('div');
  row.className = 'm-row';
  row.dataset.provider = key;
  var nameHtml = (key === 'other')
    ? '<div class="m-name"><input type="text" placeholder="Account name" maxlength="24"></div>'
    : '<div class="m-name">'+pr.label+'</div>';
  row.innerHTML =
    '<span class="ci" style="background:'+pr.color+'">'+pr.short+'</span>'+nameHtml+
    '<div class="bal-wrap"><span class="nn">₦</span><input class="bal" type="number" inputmode="numeric" placeholder="0"></div>'+
    '<button class="rm" type="button" title="Remove">&times;</button>';
  row.querySelector('.rm').addEventListener('click', function(){
    row.remove();
    if (!mList.children.length) mEmpty.style.display = 'block';
  });
  mList.appendChild(row);
  row.querySelector('.bal').focus();
}

/* ---- wizard navigation ---- */
function render(){
  stepsEls.forEach(function(s,i){ s.classList.toggle('active', i === step); });
  progSegs.forEach(function(seg,i){ seg.classList.toggle('done', i <= step); });
  backBtn.hidden = (step === 0);
  nextBtn.textContent = (step === 0) ? "Let's go" : (step === TOTAL-1 ? 'Finish setup →' : 'Next');
  if (step === TOTAL-1) renderSummary();
  showMsg('');
}

function renderSummary(){
  var cash = Number(cashInput.value) || 0;
  var total = cash, count = 0;
  mList.querySelectorAll('.m-row .bal').forEach(function(b){ total += Number(b.value)||0; count++; });
  document.getElementById('sumCash').textContent = naira(cash);
  document.getElementById('sumMachines').textContent = count;
  document.getElementById('sumTotal').textContent = naira(total);
}

nextBtn.addEventListener('click', function(){
  if (step === TOTAL-1) return finish();
  step++; render();
});
backBtn.addEventListener('click', function(){ if (step>0){ step--; render(); } });

/* ---- finish: save to Supabase ---- */
async function finish(){
  nextBtn.disabled = true; showMsg('');
  var res = await sb.auth.getUser();
  var user = res.data && res.data.user;
  if (!user) { window.location.href = 'index.html'; return; }

  var startingCash = Number(cashInput.value) || 0;
  var rows = [].slice.call(mList.querySelectorAll('.m-row'));
  var machines = [];
  for (var i=0;i<rows.length;i++){
    var row = rows[i], key = row.dataset.provider;
    var nameInput = row.querySelector('.m-name input');
    var name = nameInput ? nameInput.value.trim() : PROVIDERS[key].label;
    if (key === 'other' && !name){ nextBtn.disabled=false; return showMsg('Give your custom machine a name.'); }
    machines.push({ user_id:user.id, provider:key, display_name:name,
      balance:Number(row.querySelector('.bal').value)||0, low_balance_threshold:0 });
  }

  var up = await sb.from('profile').update({ starting_cash: startingCash }).eq('user_id', user.id);
  if (up.error){ nextBtn.disabled=false; return showMsg(up.error.message); }

  if (machines.length){
    var ins = await sb.from('machines').insert(machines);
    if (ins.error){ nextBtn.disabled=false; return showMsg(ins.error.message); }
  }
  window.location.href = 'home.html';
}

render();
