// go-ec.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, go path B11 'Ec'). setup() text lacks its closing brace, so the column text
// does not compile. Nothing compiles a column before the reach probe, so the first STOP is the probe realm's compile:
// STOP HARNESS "fx5:lane A reach-probe: the column compile threw in the probe realm (SyntaxError ...", pre-clock. ASCII only.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; ', bEntry: 'kInto' });
