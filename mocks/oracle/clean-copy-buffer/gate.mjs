const OPS = 16;
const v = Buffer.from(Array.from({ length: 16 }, (_, i) => i * 7 + 3));
function ref(op, out, off) { out[off] = ((op & 15) * 7 + 3) & 255; }
const foldOf = (rec, off) => rec[off] | 0;
const COL = { source: 'kernel.js', anchor: 'function rd(v, op, out) {', setup: 'function setup(d) { return { v: d.v, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const v = st.v, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { rd(v, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { rd(st.v, op, st.out); return st.out; }' };
export default {
  name: 'clean-copy-buffer',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: 'c03d7a4c2a60846c06dedde9b31d188d7ee7dadc3c96f70f2bc6fb862a1a87a2' }],
  transform: (_n, t) => t,
  gated: { v: 'WITHIN' },
  lanes: [{ id: 'v', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: COL, B: COL, bend: ['out[0] = v[op & 15];', 'out[0] = (v[op & 15]) + 1;'], make: () => ({ data: { v }, ref, foldOf }) }],
};
