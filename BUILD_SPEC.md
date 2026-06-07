# FloatBook — Build Spec
*(working name — rename freely)*

A POS agent-banking transaction tracker for Nigerian POS shops. Tracks transactions, manages float across cash + multiple machines, and shows real profit. Offline-first PWA.

---

## 1. What it is (one line)

A digital ledger for a POS agent that keeps a live, always-accurate picture of **cash on hand**, **each machine's balance**, **profit earned**, and **every transaction** — even with no internet.

---

## 2. Core concept — the float model (read this first)

Everything in this app hangs on one idea: **money lives in pools, and every action moves it between pools.**

- **Cash on hand** = ONE shared pool (the physical drawer). All machines share it.
- **Each machine** = its own digital balance (OPay, PalmPay, Moniepoint, + custom).
- **Main balance** = `cash + sum(all machine balances)`. Always computed, never typed.

The agent's two survival questions:
1. *How much cash do I have?* (out of cash → can't do withdrawals)
2. *How much is in each machine?* (out of digital → can't do deposits/transfers)

The app's job is to answer both, live, at a glance.

---

## 3. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Vanilla HTML/CSS/JS as a **PWA** | No framework needed; installs to home screen; works offline |
| Local DB | **IndexedDB** via Dexie.js | Source of truth on the device |
| Backend | **Supabase** (Postgres + Auth + RLS) | No server code; free tier; talks straight to JS |
| Sync | `supabase-js` push/pull | Background sync only |

**The golden rule:** the UI only ever reads/writes **IndexedDB**. Supabase is the *sync target*, never touched directly by the UI. This is what makes the app survive bad network and NEPA.

---

## 4. Project structure (corrected for Linux — lowercase!)

```
new-project/
├── index.html
├── manifest.json          ← PWA manifest (name, icons, theme)
├── service-worker.js      ← must be at root for full-app scope
├── css/
│   └── style.css
├── js/
│   ├── main.js            ← app entry / routing
│   ├── db.js              ← Dexie setup + all local read/write
│   ├── float.js           ← the float logic engine (section 6)
│   ├── sync.js            ← Supabase push/pull
│   └── reports.js         ← summaries + WhatsApp report builder
├── assets/
│   └── icons/             ← PWA icons (192px, 512px)
└── media/                 ← (your "pics-vids")
```

Note: a service worker only controls files at or below its own folder, so keep `service-worker.js` at the root.

---

## 5. Data model

**profile**
- shop_name, owner_phone, starting_cash, created_at

**machines**
- id (uuid), provider (`opay` | `palmpay` | `moniepoint` | `paga` | `baxi` | `other`), display_name, balance, low_balance_threshold

**transactions**
- id (uuid, client-generated), machine_id, type (`withdrawal` | `deposit` | `transfer` | `airtime` | `bills` | `other`), amount, charge, customer_name (optional), customer_phone (optional), note, status (`confirmed` | `pending`), timestamp (auto), updated_at, synced (bool)

**adjustments** (rebalancing / capital movements — no profit)
- id (uuid), kind (`cash_to_machine` | `machine_to_cash` | `bank_in` | `bank_out` | `capital_injection` | `profit_withdrawal`), machine_id (nullable), amount, note, timestamp, updated_at, synced

**expenses**
- id (uuid), amount, category (`data` | `rent` | `transport` | `light_fuel` | `salary` | `misc`), source (`cash` | machine_id), note, timestamp, updated_at, synced

Every syncable record carries: **client-generated `id` (uuid)**, `updated_at`, and a `synced` flag. IDs are made on-device so transactions work fully offline.

---

## 6. The float logic engine (the heart — get this exactly right)

How each action moves the pools. `amt` = amount, `chg` = charge.

| Action | Cash (shared) | Selected machine | Profit effect |
|---|---|---|---|
| **Withdrawal** | − amt | + (amt + chg) | + chg |
| **Deposit** | + (amt + chg) | − amt | + chg |
| **Transfer (send)** | + (amt + chg) | − amt | + chg |
| **Airtime / Bills** | + (amt + chg) | − amt | + chg |
| **Expense (from cash)** | − amt | — | reduces net profit |
| **Expense (from machine)** | — | − amt | reduces net profit |
| **Adjust: cash → machine** | − amt | + amt | none |
| **Adjust: machine → cash** | + amt | − amt | none |
| **Adjust: capital injection** | + amt (or machine) | + amt | none (raises capital) |
| **Adjust: profit withdrawal** | − amt (or machine) | − amt | lowers retained profit |

Why the charge lands where it does: in a **withdrawal** the customer pays you *digitally*, so the charge lands in the machine. In a **deposit/transfer**, the customer pays you in *cash*, so the charge lands in the drawer. The pool math must always net out to: net worth change = + charge (for paid transactions).

**Deleting/editing a transaction must reverse its pool effect first, then re-apply** — or balances drift. Never hard-delete without reversing.

---

## 7. Capital vs profit split

```
gross_profit       = sum(all charges)
total_expenses     = sum(all expenses)
profit_withdrawals = sum(adjustments where kind = profit_withdrawal)
net_profit         = gross_profit - total_expenses - profit_withdrawals   ← retained earnings
total_float        = cash + sum(machine balances)
capital            = total_float - net_profit
```

Dashboard line: *"Float ₦500k → ₦80k profit, ₦420k capital."*
This tells the owner exactly how much they can take out without starving the shop's operating float.

---

## 8. Screens

### First run & auth
1. **Splash** — loads app shell from service-worker cache (works offline).
2. **Sign up** — shop name, phone, email (free Supabase auth), 4-digit PIN.
3. **Setup float** — starting cash on hand, then add machines (provider + balance each).
4. **Login (PIN)** — number pad, opens in < 1s.

### Daily core
5. **Home / Float dashboard** ⭐
   - Main balance (cash + all machines)
   - Cash card (shared drawer)
   - Row of machine cards (OPay / PalmPay / Moniepoint…) each with low-balance warning
   - Today's profit (charges) + transaction count
   - Big **+ New Transaction**
6. **New Transaction** ⭐ — pick machine → type → amount → charge auto-fills (editable) → optional name/phone → confirm. Machine + cash update instantly.
7. **Transaction history** — list, filter by type/date/machine, search by name.
8. **Transaction detail** — full info; edit/delete reverses pool effect first.

### Money management
9. **Add expense** — amount → category → source (cash/machine) → note.
10. **Rebalance / adjustment** — cash↔machine, bank in/out, capital injection, profit withdrawal.
11. **End-of-day reconcile** — count physical cash; app compares to expected and flags any shortfall (catches errors + theft).
12. **Charge tiers (settings)** — define commission bands so charges auto-fill (e.g. ₦0–5k → ₦100).

### Insight & admin
13. **Reports** — Today / Week / Month: volume, profit, count, breakdown by type & machine, busiest hours. One clean chart.
14. **Settings** — profile, charge tiers, machines, sync status + manual sync, export CSV, change PIN, logout.

### Global (every screen)
- **Sync indicator** — green = synced, amber = pending, grey = offline.
- **Offline banner** — subtle "working offline, will sync."
- **Empty states** — friendly first-use prompts on every list.

---

## 9. Features summary

- Multi-machine tracking (OPay, PalmPay, Moniepoint, Paga, Baxi, + custom "Other")
- Auto charge-tier calculator
- Live cash + per-machine balances with low-float warnings
- Capital vs profit split (net of expenses)
- Small expenses log (tied to a pool)
- End-of-day cash reconciliation
- **WhatsApp reports** — daily + weekly, pre-filled message, free:
  - Daily: today's volume, profit, count, per-machine balances
  - Weekly: 7-day totals, profit, busiest day, per-machine
- CSV export / backup

---

## 10. Design principles (UX rules)

1. **Seamless = type the minimum.** User enters machine + type + amount. App does timestamp, both pool updates, charge suggestion, profit — all automatic.
2. **Home = today's truth**, readable in one glance.
3. **New Transaction must feel like 2–3 taps.** Optimize this flow above all else.
4. **Built for a cheap Android** — big thumb targets, high contrast, fast, light.
5. **Trust through visibility** — the sync dot is always there so the owner trusts their data.

---

## 11. Suggested build order

1. Static `index.html` + `style.css` shell with the Home layout (dummy data).
2. `db.js` — Dexie schema for all five stores.
3. `float.js` — the pool logic engine (section 6) with unit-style checks.
4. New Transaction flow → writes to IndexedDB → Home updates live.
5. Machines setup + per-machine cards.
6. Expenses + adjustments + capital/profit math.
7. Reports + reconciliation.
8. PWA layer: `manifest.json` + `service-worker.js` (offline install).
9. `sync.js` — wire up Supabase + Row Level Security (each user sees only their `shop_id`).
10. WhatsApp report builder + CSV export.

Build it fully working **offline-first first**; bolt Supabase sync on at step 9. Don't let the cloud block the local app.

---

## 12. Open decisions (still to confirm)

- **Auth:** real phone-OTP on Supabase needs paid SMS. Cheapest path = email auth (free), phone stored as profile data. Confirm.
- **"Arrival time" / pending transfers:** Optional feature — log incoming customer transfers as `pending` (name + amount + time) until the money reflects, then mark `confirmed` before handing cash. Guards against the "I sent it" scam. The `status` field already supports this; decide if it ships in v1.
- **App name** — FloatBook is a placeholder.
