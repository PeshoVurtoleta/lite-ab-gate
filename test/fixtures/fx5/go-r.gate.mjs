// go-r.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, go path B16 'R' -> probeOnce B23). run() returns a string ONLY in the probe realm
// (typeof Buffer === 'undefined' there, never in the main realm); B calls kCopyInto (a wrong B): run() returned no number, which
// never equals a want -> reached, no STOP -> --oracle-only exit 0, -> clean. ASCII only.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kCopyInto', check: "if (typeof Buffer === 'undefined') return 'probe realm';" });
