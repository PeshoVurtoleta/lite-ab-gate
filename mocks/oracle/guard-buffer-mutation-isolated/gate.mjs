const OPS = 16;
const buf = Buffer.from(Array.from({ length: 16 }, (_, i) => i + 10));
function ref(op, out, off) { out[off] = buf[op & 15]; }
const foldOf = (rec, off) => rec[off] | 0;
const mk = (fn) => ({ source: 'kernel.js', anchor: 'function ' + fn + '(buf, op, out) {', setup: 'function setup(d) { return { buf: d.buf, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const buf = st.buf, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + fn + '(buf, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { ' + fn + '(st.buf, op, st.out); return st.out; }' });
export default {
  name: 'oracle-buf-mut',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '133520b36f92c48d56f42b8e1cfc5edd8ec1cdf11dfefe96516e3abd489acf44' }],
  transform: (_n, t) => t,
  gated: { buf: 'WITHIN' },
  lanes: [{ id: 'buf', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: mk('bufClean'), B: mk('bufMutate'), bend: ['out[0] = v;', 'out[0] = v + 1;'], make: () => ({ data: { buf }, ref, foldOf }) }],
};
