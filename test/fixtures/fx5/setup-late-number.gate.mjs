// setup-late-number.gate.mjs -- FX-5A fixture. setup() returns an object except on its 5th call (global counter), then 64:
// only a per-copy check (buildEntry) can see it. Any STOP HARNESS with the M17 text satisfies the row.
import { makeSpec } from './common.mjs';
globalThis.__fx5SetupCalls = 0;
export default makeSpec({ setup: 'function setup(d) { return ++globalThis.__fx5SetupCalls === 5 ? 64 : { n: d.n }; }', bEntry: 'kInto' });
