const OPS = 16;
const x = new Int32Array([3, 5, 7, 11, 13, 17, 19, 23]);
function ref(_op, out, off) { out[off] = 98; }
const foldOf = (rec, off) => rec[off] | 0;
const COL = { source: 'kernel.js', anchor: 'function wholeSum(x, op, out) {', setup: 'function setup(d) { return { x: d.x, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { wholeSum(x, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { wholeSum(st.x, op, st.out); return st.out; }' };
export default {
  name: 'oracle-const-ok',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '8464f38bde0a77209d69decefefc386d270aff352edd8f467e291166164e3354' }],
  transform: (_n, t) => t,
  gated: { whole: 'WITHIN' },
  lanes: [{ id: 'whole', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: COL, B: COL, bend: ['s = (s + x[i]) | 0;', 's = (s - x[i]) | 0;'], make: () => ({ data: { x }, ref, foldOf }) }],
};
