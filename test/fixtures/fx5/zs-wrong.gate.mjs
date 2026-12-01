// zs-wrong.gate.mjs -- FX-5A DELTA-2 (A11). Zero-sum lane whose B run() calls kZsCopy (never the anchored kZs), P = 0 both:
// window 1 folds 0 = want1, window 2 folds -1 = want2 -> exactly one STOP ANCHOR fx5:zs B.
import { makeZs } from './zs-common.mjs';
export default makeZs({ id: 'fx5:zs', bEntry: 'kZsCopy' });
