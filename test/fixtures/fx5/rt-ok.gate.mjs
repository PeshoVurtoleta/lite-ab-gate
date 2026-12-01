// rt-ok.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep) control for rt-wrong.gate.mjs: the same lane rv:t, data and ref,
// but B run() calls the anchored ktInto, so the probe never matches want1 (live: exit 0, no STOP, -> clean) while the
// main-realm oracle reads every rt view through the per-copy copies (the kind is accepted and the ref is valid). ASCII only.
const OPS = 256;
const I8 = (i) => ((i * 29 + 100) & 255) - 128, C8 = (i) => (i * 41 + 150) & 255;
const I16 = (i) => ((i * 7919 + 40000) & 0xffff) - 0x8000, U16 = (i) => (i * 7919 + 33000) & 0xffff;
const U32 = (i) => Number(BigInt.asUintN(32, BigInt(i) * 2654435761n + 0x80000000n));
const F32 = (i) => -20.25 + i * 0.625, F32K = (i) => -20250 + 625 * i;   // exact in float32: x * 1000 is the integer F32K
const F64 = (i) => -9.875 + i * 1.5, F64K = (i) => -9875 + 1500 * i;
const B64 = (i) => -(BigInt(i + 1) * 0x123456789abn) - 5n;
const BU64 = (i) => BigInt.asUintN(64, (1n << 63n) + BigInt(i) * 0x9e3779b97f4a7c1n + 0x89abcdefn);
const LEN = { i8: 11, c8: 13, i16: 9, u16: 10, u32: 7, f32: 6, f64: 5, b64: 8, bu64: 3 };
function ref(op, out, off) {
    const a = BigInt.asIntN(32, BigInt(op + 1) * 2654435761n);
    const at = (k) => op % LEN[k];
    out[off] = Number(a);
    out[off + 1] = Number(BigInt.asIntN(32, a ^ BigInt(I8(at('i8'))) ^ (BigInt(C8(at('c8'))) << 3n) ^ (BigInt(I16(at('i16'))) << 5n) ^
        (BigInt(U16(at('u16'))) << 7n) ^ BigInt.asIntN(32, BigInt(U32(at('u32')))) ^ BigInt(F32K(at('f32'))) ^ BigInt(F64K(at('f64'))) ^
        BigInt.asIntN(32, B64(at('b64'))) ^ BigInt.asIntN(32, BU64(at('bu64')))));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (entry) => Object.freeze({
    source: 'kt.js', anchor: 'function ktInto(st, op, out) {',
    setup: 'function setup(d) { return { i8: d.i8, c8: d.c8, i16: d.i16, u16: d.u16, u32: d.u32, f32: d.f32, f64: d.f64, b64: d.b64, bu64: d.bu64 }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { ktInto(st, op, __out); return __out; }',
});
// a view of L elements, 2 elements into a buffer of L + 5 elements whose every byte is first 0xa5
function view(T, L, val) {
    const ab = new ArrayBuffer((L + 5) * T.BYTES_PER_ELEMENT);
    new Uint8Array(ab).fill(0xa5);
    const v = new T(ab, 2 * T.BYTES_PER_ELEMENT, L);
    for (let i = 0; i < L; i++) v[i] = val(i);
    return v;
}
export default Object.freeze({
    name: 'rv4-rt', frozen: [{ name: 'kt.js', frozen: 'kt.js', sha256: '7873536aa9cb8c649a9dc40199d326b5bd68521a15ce1d300337712d93f21213' }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'rv:t': 'WITHIN' }),
    lanes: [Object.freeze({ id: 'rv:t', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col('ktInto'), B: col('ktInto'),
        bend: ['out[1] = (a ^ st.i8[', 'out[1] = (a + st.i8['],
        make() {
            const data = { n: OPS, i8: view(Int8Array, LEN.i8, I8), c8: view(Uint8ClampedArray, LEN.c8, C8), i16: view(Int16Array, LEN.i16, I16),
                u16: view(Uint16Array, LEN.u16, U16), u32: view(Uint32Array, LEN.u32, U32), f32: view(Float32Array, LEN.f32, F32),
                f64: view(Float64Array, LEN.f64, F64), b64: view(BigInt64Array, LEN.b64, B64), bu64: view(BigUint64Array, LEN.bu64, BU64) };
            return { data, ref, foldOf };
        } })],
});
