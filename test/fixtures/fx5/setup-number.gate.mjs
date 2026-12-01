// setup-number.gate.mjs -- FX-5A fixture. Column setup() { return 64; } (a number state): M17 must STOP HARNESS.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup() { return 64; }', bEntry: 'kInto' });
