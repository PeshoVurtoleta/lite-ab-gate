// reach-throw.gate.mjs -- FX-5A fixture (law 7). Both columns' run() throw when the entry wrote no record (out still [0, 0]); kInto
// never writes [0, 0] (a = imul(op + 1, 2654435761) is never 0 for op + 1 in 1..256), so only the P-9 probe copy (entry returns
// early) throws: a run() throw in the probe counts as reached, never a STOP -> --oracle-only exit 0.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kInto', check: "if (__out[0] === 0 && __out[1] === 0) throw new Error('entry wrote no record');" });
