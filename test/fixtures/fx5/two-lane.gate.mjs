// two-lane.gate.mjs -- FX-5A fixture (A1, from the review prototype). Lane fx5:ok reaches the anchored entry; lane fx5:wrong's B
// run() calls the copy kCopyInto. Exactly one STOP ANCHOR (fx5:wrong B), none for fx5:ok, in every mode.
import { makeSpec } from './common.mjs';
const ok = makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kInto' });
const wrong = makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kCopyInto' });
export default { ...ok, gated: { 'fx5:ok': 'WITHIN' }, lanes: [{ ...ok.lanes[0], id: 'fx5:ok' }, { ...wrong.lanes[0], id: 'fx5:wrong' }] };
