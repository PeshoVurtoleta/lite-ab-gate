// hostdata.gate.mjs -- FX-5A fixture (A8 control). A Buffer in the lane data, setup() never names Buffer: the data arrives in the
// probe realm as a Uint8Array (only primitives / views cross), so --oracle-only exits 0.
import { makeSpec } from './common.mjs';
export default makeSpec({ setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kInto', data: () => ({ n: 256, buf: Buffer.from([1, 2, 3, 4]) }) });
