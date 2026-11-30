const OPS = 64;
const x = new Int32Array(OPS * 4);
let s = 0x9e3779b9;
for (let i = 0; i < x.length; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; x[i] = s | 0; }
function ref(op, out, off) {
  let sum = 0n, h = 0n;
  for (let j = 0; j < 4; j++) {
    const v = BigInt(x[op * 4 + j]);
    sum += v;
    h = BigInt.asIntN(32, BigInt.asIntN(32, h ^ v) * 16777619n);
  }
  out[off] = Number(BigInt.asIntN(32, sum));
  out[off + 1] = Number(h);
}
const SETUP = 'function setup(d) { return { x: d.x, out: new Float64Array(2) }; }';
export default {
  name: 'cli-two-lane',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '6606c0cfb0d68e66263e6a0e189b3cbaf483380520ffd7ab5e4e3eb957e4e8f1' }],
  transform: (_n, t) => t,
  gated: { a: 'WITHIN', b: 'WITHIN' },
  lanes: [
    { id: 'a', ops: OPS, minWindow: 8, spin: 16, recLen: 2, A: { source: 'kernel.js', anchor: 'function sumMix(x, op, out) {', setup: SETUP, run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { sumMix(x, i, out); acc = (acc + out[0] + out[1]) | 0; } return acc; }', one: 'function one(st, op) { sumMix(st.x, op, st.out); return st.out; }' }, B: { source: 'kernel.js', anchor: 'function sumMix(x, op, out) {', setup: SETUP, run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { sumMix(x, i, out); acc = (acc + out[0] + out[1]) | 0; } return acc; }', one: 'function one(st, op) { sumMix(st.x, op, st.out); return st.out; }' }, bend: ['s = (s + v) | 0;', 's = (s - v) | 0;'], make: () => ({ data: { x, n: OPS }, ref, foldOf: (rec, off) => (rec[off] + rec[off + 1]) | 0 }) },
    { id: 'b', ops: OPS, minWindow: 8, spin: 16, recLen: 2, A: { source: 'kernel.js', anchor: 'function sumMix(x, op, out) {', setup: SETUP, run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { sumMix(x, i, out); acc = (acc + out[0] + out[1]) | 0; } return acc; }', one: 'function one(st, op) { sumMix(st.x, op, st.out); return st.out; }' }, B: { source: 'kernel.js', anchor: 'function sumMix(x, op, out) {', setup: SETUP, run: 'function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { sumMix(x, i, out); acc = (acc + out[0] + out[1]) | 0; } return acc; }', one: 'function one(st, op) { sumMix(st.x, op, st.out); return st.out; }' }, bend: ['s = (s + v) | 0;', 's = (s - v) | 0;'], make: () => ({ data: { x, n: OPS }, ref, foldOf: (rec, off) => (rec[off] + rec[off + 1]) | 0 }) },
  ],
};