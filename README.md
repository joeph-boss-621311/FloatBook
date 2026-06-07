# FloatBook
POS shop float, transaction & profit tracker. Offline-first PWA (vanilla HTML/CSS/JS + Supabase).

## Run it
1. Open this folder in VS Code.
2. Right-click `index.html` → **Open with Live Server** (or any local server).
3. `index.html` is the **auth page**. A valid form routes to `home.html` (the dashboard).

> Use a local server, not file://, so the service worker + PWA install work.

## File map
| File | Job | Status |
|---|---|---|
| `index.html` | Auth page (sign in / create account) | ✅ built (UI) |
| `home.html` | Float dashboard | ✅ built (dummy data) |
| `css/style.css` | Shared design system + all components | ✅ |
| `js/auth.js` | Auth UX (tabs, PIN, submit) | ✅ stub logic |
| `js/main.js` | Dashboard UX (clock, nav, FAB) | ✅ |
| `js/db.js` | IndexedDB schema (Dexie) | ⏳ ready, not wired |
| `js/float.js` | Float logic engine (spec §6) | ⏳ to build |
| `js/sync.js` | Supabase sync | ⏳ to build |
| `js/reports.js` | Summaries + WhatsApp reports | ⏳ to build |
| `manifest.json` / `service-worker.js` | PWA + offline shell | ✅ |
| `BUILD_SPEC.md` | Full plan / blueprint | 📖 |

## Done in Phase 1
- Project scaffold + PWA setup
- Auth page (mobile + desktop split layout)
- Dashboard refactored into shared css/js

## Next
1. Setup-float screen (after sign up)
2. Wire Dexie (`db.js`) → dashboard reads real local data
3. New Transaction flow + `float.js` engine
4. Expenses, adjustments, reconcile, reports
5. Supabase sync + Row Level Security
6. Desktop dashboard layout (sidebar grid)

## Notes
- Filenames/folders are lowercase (Linux is case-sensitive).
- Auth is currently stubbed — real Supabase auth comes with the sync step.
