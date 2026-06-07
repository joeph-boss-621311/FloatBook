/* ============================================================
   db.js — FloatBook local database (IndexedDB via Dexie)
   This is the SOURCE OF TRUTH on the device. The UI reads/writes
   here only. Supabase sync (sync.js) pushes/pulls from here later.

   Requires Dexie loaded before this file:
   <script src="https://unpkg.com/dexie@4/dist/dexie.min.js"></script>
   ============================================================ */

const db = new Dexie('floatbook');

db.version(1).stores({
  // profile: single row for the shop
  profile:      'id, shop_name, owner_phone, starting_cash, created_at',

  // machines: one row per POS account (OPay, PalmPay, Moniepoint, custom)
  machines:     'id, provider, display_name, balance, low_balance_threshold, updated_at, synced',

  // transactions: every withdrawal/deposit/transfer/airtime/bills
  transactions: 'id, machine_id, type, amount, charge, customer_name, status, timestamp, updated_at, synced',

  // adjustments: rebalancing + capital injections + profit withdrawals
  adjustments:  'id, kind, machine_id, amount, timestamp, updated_at, synced',

  // expenses: money out (data, rent, transport, light, salary, misc)
  expenses:     'id, amount, category, source, timestamp, updated_at, synced'
});

/* ---- helpers we'll flesh out next step ----
   - uuid()            : client-generated IDs so records work offline
   - addTransaction()  : write tx + apply float effect (see float.js)
   - getBalances()     : compute cash + per-machine + main balance
   - getCapitalProfit(): compute the capital vs profit split
*/

function uuid() {
  return (crypto.randomUUID && crypto.randomUUID()) ||
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

// expose for other scripts
window.fbDB = db;
window.fbUuid = uuid;
