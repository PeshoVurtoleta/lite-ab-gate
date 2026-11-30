const OPS = 64;
const x = new Int32Array(OPS * 4);
for (let i = 0; i < x.length; i++) x[i] = i + 1;
function ref(op, out, off) {
  let sum = 0n, h = 0n;
  for (let j = 0; j < 4; j++) { const v = BigInt(x[op * 4 + j]); sum += v; h = BigInt.asIntN(32, BigInt.asIntN(32, h ^ v) * 16777619n); }
  out[off] = Number(BigInt.asIntN(32, sum)); out[off + 1] = Number(h);
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const mk = (fn) => ({ source: 'kernel.js', anchor: 'function ' + fn + '(x, op, out) {', setup: 'function setup(d) { return { x: d.x, out: new Float64Array(2) }; }', run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + fn + '(x, i, out); acc = (acc + out[0] + out[1]) | 0; } return acc; }', one: 'function one(st, op) { ' + fn + '(st.x, op, st.out); return st.out; }' });
export default {
  name: 'oracle-teeth',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: 'd02726cdc9504d491551f58746a062056fcc5e3013cde184e830c35070fefd19' }],
  transform: (_n, t) => t,
  gated: { a: 'WITHIN' },
  lanes: [{ id: 'a', ops: OPS, minWindow: 8, spin: 16, recLen: 2, A: mk('sumMix'), B: mk('sumMixBad'), bend: ['s = (s - v) | 0;', 's = (s + v) | 0;'], make: () => ({ data: { x }, ref, foldOf }) }],
};
