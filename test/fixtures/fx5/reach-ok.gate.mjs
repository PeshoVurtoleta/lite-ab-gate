// reach-ok.gate.mjs -- FX-5A fixture. Control twin: B run() calls the anchored kInto: --oracle-only exit 0.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kInto' });
