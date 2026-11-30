const OPS = 16;
const x = new Float64Array(OPS);
for (let i = 0; i < OPS; i++) x[i] = i === 5 ? 0 : i + 1;
function ref(op, out, off) { const v = x[op]; out[off] = v === 0 ? -0 : v; }
const foldOf = (rec, off) => rec[off] | 0;
const mk = (fn) => ({ source: 'kernel.js', anchor: 'function ' + fn + '(x, op, out) {', setup: 'function setup(d) { return { x: d.x, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + fn + '(x, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { ' + fn + '(st.x, op, st.out); return st.out; }' });
export default {
  name: 'oracle-neg-zero',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '4b3fdb38ff5dfd724a5bb995140267edcb6dc214fb3ef5a1affeabb04baddeaa' }],
  transform: (_n, t) => t,
  gated: { zero: 'WITHIN' },
  lanes: [{ id: 'zero', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: mk('signedZeroA'), B: mk('signedZeroB'), bend: ['v === 0 ? 0 : v', 'v === 0 ? 1 : v'], make: () => ({ data: { x }, ref, foldOf }) }],
};
