const OPS = 64;
const x = new Int32Array(OPS);
// independent reference: the fold value of op i, written without the kernel
function ref(op, out, off) { out[off] = (op % 2 === 1) ? -1 : 1; }
const SETUP = 'function setup(d) { return { rec: new Float64Array(1) }; }';
const COL = { source: 'kernel.js', anchor: 'function put(rec, op) {', setup: SETUP, run: 'function run(st, start, n, reps) { const rec = st.rec; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { put(rec, i); acc = (acc + rec[0]) | 0; } return acc; }', one: 'function one(st, op) { put(st.rec, op); return st.rec; }' };
export default {
  name: 'oracle-clean-anchor-reach-zero-sum',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '128e0c6a7d6a8f8f8ae550c8dec834252f604ec0c1b9b73568a85057d9d36bab' }],
  transform: (_n, t) => t,
  gated: { a: 'WITHIN' },
  lanes: [
    {
      id: 'a', ops: OPS, minWindow: 8, spin: 16, recLen: 1,
      A: COL, B: COL,
      bend: ['rec[0] = v;', 'rec[0] = -v;'],
      make() { return { data: { x, n: OPS }, ref, foldOf: (rec, off) => rec[off] | 0 }; },
    },
  ],
};
