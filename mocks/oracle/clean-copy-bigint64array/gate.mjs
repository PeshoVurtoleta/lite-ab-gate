const OPS = 16;
const v = new BigInt64Array(16);
for (let i = 0; i < 16; i++) v[i] = BigInt(i * 1000 + 17);
function ref(op, out, off) { out[off] = ((op & 15) * 1000 + 17) & 0xffff; }
const foldOf = (rec, off) => rec[off] | 0;
const COL = { source: 'kernel.js', anchor: 'function rd(v, op, out) {', setup: 'function setup(d) { return { v: d.v, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const v = st.v, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { rd(v, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { rd(st.v, op, st.out); return st.out; }' };
export default {
  name: 'clean-copy-bigint64array',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '3ff5f87a68e4fb9bc3c1f67ac62610a0b4da4a5b691ae1f78431d20fe860b6d5' }],
  transform: (_n, t) => t,
  gated: { v: 'WITHIN' },
  lanes: [{ id: 'v', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: COL, B: COL, bend: ['out[0] = Number(v[op & 15] & 0xffffn);', 'out[0] = (Number(v[op & 15] & 0xffffn)) + 1;'], make: () => ({ data: { v }, ref, foldOf }) }],
};
