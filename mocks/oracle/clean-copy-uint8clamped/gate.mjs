const OPS = 16;
const v = new Uint8ClampedArray(16);
for (let i = 0; i < 16; i++) v[i] = i * 40;
function ref(op, out, off) { out[off] = Math.min((op & 15) * 40, 255) + 1; }
const foldOf = (rec, off) => rec[off] | 0;
const COL = { source: 'kernel.js', anchor: 'function rd(v, op, out) {', setup: 'function setup(d) { return { v: d.v, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const v = st.v, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { rd(v, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { rd(st.v, op, st.out); return st.out; }' };
export default {
  name: 'clean-copy-uint8clamped',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '9c3f8dd3b656e45341085c81dc0e5b3248f210f85eb97e2cc0a922243f86f98e' }],
  transform: (_n, t) => t,
  gated: { v: 'WITHIN' },
  lanes: [{ id: 'v', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: COL, B: COL, bend: ['out[0] = v[op & 15] + 1;', 'out[0] = (v[op & 15] + 1) + 1;'], make: () => ({ data: { v }, ref, foldOf }) }],
};
