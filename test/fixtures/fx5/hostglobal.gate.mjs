// hostglobal.gate.mjs -- FX-5A fixture (A8, Q-FX5A-HOSTG (a)). setup() uses Buffer.alloc, a host (not ECMAScript) global:
// the probe realm has no Buffer -> STOP HARNESS pre-clock. A build with no realm (838cb01e) runs it fine.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n, buf: Buffer.alloc(4) }; }', bEntry: 'kInto' });
