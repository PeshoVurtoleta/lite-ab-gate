// go-t.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, go path B14 'T' -> probeOnce B23). run() throws ONLY in the probe realm (typeof
// Buffer === 'undefined' there, never in the main realm); B calls kCopyInto (a wrong B): law 7, a run() throw is reached, never a
// STOP -> --oracle-only exit 0, no STOP, -> clean. ASCII only.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kCopyInto', check: "if (typeof Buffer === 'undefined') throw new Error('probe realm');" });
