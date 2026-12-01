// rg-wrong.gate.mjs -- FX-5A DELTA-2 (A13). Lane 'fx5:lane' on kz.js: B run() calls kZsCopy (not the anchored entry) and adds k
// (0 in a fresh realm, 1 once the realm's globalThis.__fx5k is set; probe realm only). A fresh realm per probe window: both windows
// equal want -> STOP ANCHOR B. A REUSED realm (mutant X5-19): window 2 sees k = 1, differs -> 0 STOP.
// The probe realm is detected by `typeof Buffer === 'undefined'` (zs-common.mjs), which rests on C-85 A52 (ECMAScript globals only
// in the probe realm): if A52 changes (e.g. the realm gains Buffer or other host globals), re-derive this fixture and the A13 rows.
import { makeZs } from './zs-common.mjs';
export default makeZs({ id: 'fx5:lane', bEntry: 'kZsCopy', leak: true });
