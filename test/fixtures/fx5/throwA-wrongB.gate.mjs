// throwA-wrongB.gate.mjs -- FX-5A fixture (A1, from the review prototype). A's run() throws in the probe copy (counts as reached, law 7),
// B's run() calls the copy: the STOP must be for lane B, not swallowed by A's throw (kills a catch-break mutant).
import { makeSpec } from './common.mjs';
const thr = makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kInto', check: "if (__out[0] === 0 && __out[1] === 0) throw new Error('entry wrote no record');" });
const wrong = makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kCopyInto' });
export default { ...thr, lanes: [{ ...thr.lanes[0], B: wrong.lanes[0].B }] };
