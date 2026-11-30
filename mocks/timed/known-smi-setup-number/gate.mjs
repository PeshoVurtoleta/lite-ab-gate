const OPS = 4096;
function ref(op, out, off) {
  const a = Number(BigInt.asIntN(32, BigInt(op + 1) * 2654435761n));
  out[off] = a;
  out[off + 1] = Number(BigInt.asIntN(32, BigInt(a) ^ BigInt(OPS)));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const COL = { source: 'kernel.js', anchor: 'function kSmi(n, op, out) {', setup: 'function setup(d) { return d.n; }', run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { kSmi(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }', one: 'function one(st, op) { kSmi(st, op, __out); return __out; }' };
export default {
  name: 'timed-smi-state',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '001d6984cdbb4d9fd1aa45d3254c93e95203b86ba61dd1ed6304779f127abfdd' }],
  transform: (_n, t) => t,
  gated: { smi: 'WITHIN' },
  lanes: [{ id: 'smi', ops: OPS, minWindow: 64, spin: 48, recLen: 2, A: COL, B: COL, bend: ['const b = (a ^ n) | 0;', 'const b = (a + n) | 0;'], make: () => ({ data: { n: OPS }, ref, foldOf }) }],
};
