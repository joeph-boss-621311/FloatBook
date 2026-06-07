/* ============================================================
   float.js — THE FLOAT LOGIC ENGINE (the heart of FloatBook)
   Applies the pool effects of every action. See Build Spec §6.

   amt = amount, chg = charge. cash = shared drawer.
   machine = the selected POS account balance.

   | Action               | Cash        | Machine        | Profit |
   | Withdrawal           | - amt       | + (amt + chg)  | + chg  |
   | Deposit              | + (amt+chg) | - amt          | + chg  |
   | Transfer (send)      | + (amt+chg) | - amt          | + chg  |
   | Airtime / Bills      | + (amt+chg) | - amt          | + chg  |
   | Expense (from cash)  | - amt       | --             | -profit|
   | Expense (from mach.) | --          | - amt          | -profit|
   | Adjust cash->machine | - amt       | + amt          | none   |
   | Adjust machine->cash | + amt       | - amt          | none   |
   | Capital injection    | + amt       | (+ amt)        | none   |
   | Profit withdrawal    | - amt       | (- amt)        | -profit|

   RULE: editing/deleting a transaction must REVERSE its effect
   before re-applying — or balances drift.
   ============================================================ */

// TODO (next step): implement applyEffect(tx) / reverseEffect(tx)
// and the balance + capital/profit calculators, reading from fbDB.
