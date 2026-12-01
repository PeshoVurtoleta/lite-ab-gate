// zs-a.gate.mjs -- FX-5A DELTA-2 (A9). Zero-sum lane: A pre-fills P = 0 (neutralized entry folds 0 = the reference fold over [0, 128)), B pre-fills P = 3.
// A single probe window STOPs A (a false ANCHOR); the second window (op 128 folds -1) clears it.
import { makeZs } from './zs-common.mjs';
export default makeZs({ id: 'fx5:zs', pA: 0, pB: 3 });
