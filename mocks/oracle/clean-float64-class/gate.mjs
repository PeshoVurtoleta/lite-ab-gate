const OPS = 64;
const vals = new Float64Array(OPS * 4);
for (let i = 0; i < vals.length; i++) vals[i] = ((i * 37) % 101) - 50.25;
vals[0] = -0; vals[1] = -0; vals[2] = -0; vals[3] = -0;
vals[4] = -Infinity; vals[5] = Infinity;
function ref(op, out, off) {
  const base = op << 2;
  let lo = vals[base], hi = lo;
  for (let j = 1; j < 4; j++) {
    const v = vals[base + j];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  out[off] = lo; out[off + 1] = hi;
}
const foldOf = (rec, off) => ((Number.isFinite(rec[off]) ? Math.trunc(rec[off] * 4) : 13) + (Number.isFinite(rec[off + 1]) ? Math.trunc(rec[off + 1] * 4) : 29)) | 0;
const COL = { source: 'kernel.js', anchor: 'scan(op, out) {', setup: 'function setup(d) { return { sc: new RangeScanner(d.vals), out: new Float64Array(2) }; }', run: 'function run(st, start, n, reps) { const sc = st.sc, out = st.out; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { sc.scan(i, out); acc = (acc + (Number.isFinite(out[0]) ? Math.trunc(out[0] * 4) : 13) + (Number.isFinite(out[1]) ? Math.trunc(out[1] * 4) : 29)) | 0; } return acc; }', one: 'function one(st, op) { st.sc.scan(op, st.out); return st.out; }' };
export default {
  name: 'oracle-class-f64',
  frozen: [{ name: 'kernel.js', frozen: 'kernel.js', sha256: '68de8a648b2c322932c9c028a47527870e9a9a5bcd4ea7ec4c871fb3bab30bfb' }],
  transform: (_n, t) => t,
  gated: { range: 'WITHIN' },
  lanes: [{ id: 'range', ops: OPS, minWindow: 8, spin: 16, recLen: 2, A: COL, B: COL, bend: ['if (v < lo) lo = v;', 'if (v > lo) lo = v;'], make: () => ({ data: { vals }, ref, foldOf }) }],
};
