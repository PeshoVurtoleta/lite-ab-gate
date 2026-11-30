const OPS = 16;
const raw = new ArrayBuffer(32);
new Uint8Array(raw).set(Array.from({ length: 32 }, (_, i) => i + 1));
const dv = new DataView(raw, 8, 16);
function ref(op, out, off) { out[off] = dv.getUint8(op & 15); }
const foldOf = (rec, off) => rec[off] | 0;
const mk = (fn) => ({ source: 'kernel.js', anchor: 'function ' + fn + '(dv, op, out) {', setup: 'function setup(d) { return { dv: d.dv, out: new Float64Array(1) }; }', run: 'function run(st, start, n, reps) { const dv = st.dv, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + fn + '(dv, i, out); acc = (acc + (out[0] | 0)) | 0; } return acc; }', one: 'function one(st, op) { ' + fn + '(st.dv, op, st.out); return st.out; }' });
export default {
  name: 'oracle-dv-mut',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '888da7ac8a90046e9440ac6659b0289e95d0b483be2ef8593cce78c679304dde' }],
  transform: (_n, t) => t,
  gated: { dv: 'WITHIN' },
  lanes: [{ id: 'dv', ops: OPS, minWindow: 4, spin: 16, recLen: 1, A: mk('dvClean'), B: mk('dvMutate'), bend: ['out[0] = v;', 'out[0] = v + 1;'], make: () => ({ data: { dv }, ref, foldOf }) }],
};
