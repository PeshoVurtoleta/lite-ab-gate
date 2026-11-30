const OPS = 4096;
const x = new Int32Array(OPS * 8);
let seed = 0x13579bdf;
for (let i = 0; i < x.length; i++) { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; x[i] = seed | 0; }
function ref(op, out, off) {
  let sum = 0n, h = 0n;
  for (let j = 0; j < 8; j++) {
    const v = BigInt(x[op * 8 + j]);
    sum += v;
    h = BigInt.asIntN(32, BigInt.asIntN(32, h ^ v) * 16777619n);
  }
  out[off] = Number(BigInt.asIntN(32, sum));
  out[off + 1] = Number(h);
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
export default {
  name: 'timed-change-closure-alloc-void',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '48572321e68a709aae73eabec3105ca4605d5624d2d363ea5e33de708d75c12c' }],
  transform: (_n, t) => t,
  gated: { 'closure': 'WITHIN' },
  lanes: [{
    id: 'closure', ops: OPS, minWindow: 64, spin: 48, recLen: 2,
    A: {source:'kernel.js',anchor:'function kOnce(x, op, out) {',setup:'function setup(d) { return { x: d.x, out: new Float64Array(2), ring: new Array(64).fill(null) }; }',run:'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { kOnce(x, i, out, st); acc = (acc + out[0] + out[1]) | 0; } return acc; }',one:'function one(st, op) { kOnce(st.x, op, st.out, st); return st.out; }'},
    B: {source:'kernel.js',anchor:'function kClosureAlloc(x, op, out, st) {',setup:'function setup(d) { return { x: d.x, out: new Float64Array(2), ring: new Array(64).fill(null) }; }',run:'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { kClosureAlloc(x, i, out, st); acc = (acc + out[0] + out[1]) | 0; } return acc; }',one:'function one(st, op) { kClosureAlloc(st.x, op, st.out, st); return st.out; }'},
    bend: ['const fn = () => s;','const fn = () => (s ^ 1);'],
    make() { return { data: { x, n: OPS }, ref, foldOf }; },
  }],
};
