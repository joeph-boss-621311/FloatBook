/* ============================================================
   sync.js — Supabase sync (offline-first)
   The UI never touches Supabase directly. This module:
     1. PUSH: send local records where synced = false
     2. PULL: fetch server records changed since last sync
     3. Conflict resolution: last-write-wins by updated_at
   Wired in a later step. Needs supabase-js + project keys.
   ============================================================ */

// TODO: init Supabase client, pushDirty(), pull(), scheduleSync()
