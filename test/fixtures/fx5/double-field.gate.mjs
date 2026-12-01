// double-field.gate.mjs -- FX-5A fixture (A6 / A7), lane fx5:dbl. setup() = { n, last: 0.5 } (a Double field); run() does
// st.last = entry(..) with a fractional double. A same-realm probe (entry returns undefined) would generalize the field to Tagged
// for the timed states of the same shape (boxing a HeapNumber per write); a probe in its own realm cannot.
const K_SHA = 'a5e6d1e53950f9075220030f77b6ac0a75585a8c8e4b662c3ff578bbac74bc92';
const OPS = 256;
function ref(op, out, off) {
    // independent of kd.js: BigInt modular arithmetic
    const a = Number(BigInt.asIntN(32, BigInt(op + 1) * 2654435761n));
    out[off] = a;
    out[off + 1] = Number(BigInt.asIntN(32, BigInt(a) ^ 7n));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = () => Object.freeze({
    source: 'kd.js',
    anchor: 'function kdInto(n, op, out) {',
    setup: 'function setup(d) { return { n: d.n, last: 0.5 }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' +
        'st.last = kdInto(st.n, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { st.last = kdInto(st.n, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'fx5-dbl-fixture',
    frozen: [{ name: 'kd.js', frozen: 'kd.js', sha256: K_SHA }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'fx5:dbl': 'WITHIN' }),
    lanes: [Object.freeze({
        id: 'fx5:dbl', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col(), B: col(),
        bend: ['out[1] = (a ^ 7) | 0;', 'out[1] = (a + 7) | 0;'],
        make() { return { data: { n: OPS }, ref, foldOf }; },
    })],
});
