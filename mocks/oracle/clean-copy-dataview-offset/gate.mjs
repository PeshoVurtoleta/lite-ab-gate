const OPS = 16;
const raw = new Uint8Array(32);
for (let i = 0; i < 32; i++) raw[i] = i + 1;
const v = new DataView(raw.buffer, 8, 16);
function ref(op, out, off) { out[off] = ((op & 15) + 9) + (((op + 1) & 15) + 9) * 256; }
const foldOf = (rec, off) => rec[off] | 0;
const COL = { source: 'kernel.js', anchor: 'function rd(v, op, out) {', setup: 'function setup(d) { return { v: d.v, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const v = st.v, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { rd(v, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { rd(st.v, op, st.out); return st.out; }' };
export default {
  name: 'clean-copy-dataview-offset',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '2f4679ab2a051241365b4d984140f0fdead0f39026b209996641ad205bccde13' }],
  transform: (_n, t) => t,
  gated: { v: 'WITHIN' },
  lanes: [{ id: 'v', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: COL, B: COL, bend: ['out[0] = v.getUint8(op & 15) + v.getUint8((op + 1) & 15) * 256;', 'out[0] = (v.getUint8(op & 15) + v.getUint8((op + 1) & 15) * 256) + 1;'], make: () => ({ data: { v }, ref, foldOf }) }],
};
