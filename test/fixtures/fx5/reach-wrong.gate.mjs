// reach-wrong.gate.mjs -- FX-5A fixture. B run() calls kCopyInto (a correct copy), never the anchored kInto: P-9 must STOP ANCHOR.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kCopyInto' });
