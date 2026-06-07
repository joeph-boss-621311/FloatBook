/* ============================================================
   service-worker.js — FloatBook offline app shell
   Caches core files so the app opens instantly with no network.
   Bump CACHE when you change cached files.
   ============================================================ */

const CACHE = 'floatbook-v23';
const SHELL = [
  'index.html',
  'home.html',
  'setup.html',
  'transaction.html',
  'history.html',
  'tiers.html',
  'more.html',
  'loans.html',
  'expenses.html',
  'move.html',
  'reports.html',
  'css/style.css',
  'js/auth.js',
  'js/setup.js',
  'js/transaction.js',
  'js/history.js',
  'js/tiers.js',
  'js/loans.js',
  'js/expenses.js',
  'js/move.js',
  'js/reports.js',
  'js/modal.js',
  'machines.html',
  'js/machines.js',
  'reconcile.html',
  'js/reconcile.js',
  'profile.html',
  'js/profile.js',
  'wareport.html',
  'js/wareport.js',
  'export.html',
  'js/export.js',
  'js/supabase.js',
  'js/cache.js',
  'js/bankcharges.js',
  'js/main.js',
  'js/db.js',
  'js/float.js',
  'js/sync.js',
  'js/reports.js',
  'js/modal.js',
  'machines.html',
  'js/machines.js',
  'reconcile.html',
  'js/reconcile.js',
  'profile.html',
  'js/profile.js',
  'wareport.html',
  'js/wareport.js',
  'export.html',
  'js/export.js',
  'manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// cache-first for shell, network fallback (let Supabase/API calls pass through)
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // don't cache cross-origin (fonts, Supabase)
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).catch(() =>
      caches.match('index.html')
    ))
  );
});
