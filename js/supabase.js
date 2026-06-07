/* ============================================================
   supabase.js — FloatBook backend client
   These two values are safe to expose in client-side code.
   Load order in HTML: supabase-js CDN → this file → page script.
   ============================================================ */

const SUPABASE_URL = 'https://mrugpnhgtwxdkfvznuam.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MaCLIawWdHjV4I4cJAjvQA_kk37y6Pl';

const { createClient } = window.supabase;        // from the CDN script
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
window.sb = sb;                                   // share with other scripts
