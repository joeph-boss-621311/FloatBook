/* ============================================================
   auth.js — FloatBook auth (Supabase) + UI behaviour
   - mode switch (sign in <-> create account)
   - show/hide password eye toggles
   - live password strength meter
   - repeat-password validation
   - forgot password (sends reset email)
   ============================================================ */

var titleEl  = document.getElementById('authTitle');
var subEl    = document.getElementById('authSubtitle');
var msgEl    = document.getElementById('auth-msg');
var switchBtn   = document.getElementById('switchBtn');
var switchLabel = document.getElementById('switchLabel');

var COPY = {
  signin: { title: 'Sign in',        sub: 'Welcome back — access your shop dashboard.', label: 'New here?',          link: 'Create account' },
  signup: { title: 'Create account', sub: 'Set up FloatBook in under a minute.',         label: 'Have an account?',  link: 'Sign in' }
};

function showMsg(text, ok) { msgEl.textContent = text || ''; msgEl.style.color = ok ? 'var(--mint-ink)' : 'var(--danger)'; }

function setMode(mode) {
  document.querySelectorAll('.form').forEach(function (f) { f.classList.remove('active'); });
  document.getElementById('form-' + mode).classList.add('active');
  titleEl.textContent = COPY[mode].title;
  subEl.textContent   = COPY[mode].sub;
  switchLabel.textContent = COPY[mode].label;
  switchBtn.textContent   = COPY[mode].link;
  switchBtn.dataset.mode  = mode;
  showMsg('');
}
switchBtn.dataset.mode = 'signin';
switchBtn.addEventListener('click', function () {
  setMode(switchBtn.dataset.mode === 'signin' ? 'signup' : 'signin');
});

/* ---- eye toggles ---- */
var EYE = '<svg viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>';
var EYE_OFF = '<svg viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/></svg>';
document.querySelectorAll('[data-eye]').forEach(function (btn) {
  btn.innerHTML = EYE;
  btn.addEventListener('click', function () {
    var input = btn.parentNode.querySelector('input');
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = show ? EYE_OFF : EYE;
  });
});

/* ---- password strength meter ---- */
var meter = document.getElementById('meter');
var meterLabel = document.getElementById('meterLabel');
var LEVELS = [
  { t: '', c: 'var(--ink-2)' },
  { t: 'Weak',   c: 'var(--danger)' },
  { t: 'Fair',   c: 'var(--gold)' },
  { t: 'Good',   c: '#3FB6E0' },
  { t: 'Strong', c: 'var(--mint-ink)' }
];
function scorePw(p) {
  if (!p) return 0;
  var s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 10) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(s, 4);
}
document.getElementById('su-pass').addEventListener('input', function (e) {
  var lvl = scorePw(e.target.value);
  meter.setAttribute('data-level', lvl);
  meterLabel.textContent = LEVELS[lvl].t;
  meterLabel.style.color = LEVELS[lvl].c;
});

/* ---- forgot password ---- */
document.getElementById('forgot').addEventListener('click', async function () {
  var email = document.getElementById('si-email').value.trim();
  if (!email) return showMsg('Type your email above first, then tap forgot password.');
  var res = await sb.auth.resetPasswordForEmail(email);
  if (res.error) return showMsg(res.error.message);
  showMsg('Password reset link sent to your email.', true);
});

/* ---- sign in ---- */
document.getElementById('form-signin').addEventListener('submit', async function (e) {
  e.preventDefault();
  var email = document.getElementById('si-email').value.trim();
  var password = document.getElementById('si-pass').value;
  if (!email || !password) return showMsg('Enter your email and password.');
  showMsg('Signing in…', true);
  var res = await sb.auth.signInWithPassword({ email: email, password: password });
  if (res.error) return showMsg(res.error.message);
  window.location.href = 'home.html';
});

/* ---- sign up ---- */
document.getElementById('form-signup').addEventListener('submit', async function (e) {
  e.preventDefault();
  var shop  = document.getElementById('su-shop').value.trim();
  var phone = document.getElementById('su-phone').value.trim();
  var email = document.getElementById('su-email').value.trim();
  var pass  = document.getElementById('su-pass').value;
  var pass2 = document.getElementById('su-pass2').value;
  if (!shop)  return showMsg('Enter your shop name.');
  if (!phone) return showMsg('Enter your phone number.');
  if (!email) return showMsg('Enter your email.');
  if (pass.length < 6) return showMsg('Password must be at least 6 characters.');
  if (pass !== pass2)  return showMsg('Passwords do not match.');

  showMsg('Creating your account…', true);
  var res = await sb.auth.signUp({ email: email, password: pass });
  if (res.error) return showMsg(res.error.message);

  var user = res.data.user;
  if (!user) return showMsg('Check your email to confirm, then sign in. (Or turn off email confirmation in Supabase for testing.)', true);

  var pRes = await sb.from('profile').insert({
    user_id: user.id, shop_name: shop, owner_phone: phone, starting_cash: 0
  });
  if (pRes.error) return showMsg('Account made, but profile failed: ' + pRes.error.message);

  window.location.href = 'setup.html';
});

/* ---- service worker ---- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('service-worker.js').catch(function () {});
  });
}
