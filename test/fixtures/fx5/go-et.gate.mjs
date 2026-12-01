// go-et.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, go path B11 'Et'). The setup() text is followed by a TOP-LEVEL statement that
// reads Buffer, a host global the probe realm lacks (ECMAScript globals only): the column compiles, its top-level code throws
// there -> STOP HARNESS "fx5:lane A reach-probe: the column top-level code threw in the probe realm (ReferenceError ...", pre-clock.
// The main realm has Buffer, so a build with no probe realm (838cb01e) runs it clean. ASCII only.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }\nconst __host = typeof Buffer.alloc;', bEntry: 'kInto' });
