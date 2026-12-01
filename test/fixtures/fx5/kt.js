// kt.js -- FX-5A retry 4 fixture kernel (C-85 A59 sweep, families rt / rh; compiled per column copy by the tool, `export `
// stripped). ktInto (anchored) / ktCopyInto (a correct copy, other bytes) READ, every op, one element of each of Int8Array,
// Uint8ClampedArray, Int16Array, Uint16Array, Uint32Array, Float32Array, Float64Array, BigInt64Array and BigUint64Array (lane rt),
// each at byteOffset != 0 and ending before its buffer end, indexed op % length, folded into int32 (floats * 1000 | 0, BigInt
// through BigInt.asIntN(32, x)). khInto / khCopyInto read a Float16Array the same way (lane rh: Float16Array is a global only
// on Node >= 24, so it has its own lane; this file names it inside function bodies only). record [a, mix], a = imul(op + 1,
// 2654435761). ASCII only.
const __out = new Float64Array(2);
export function ktInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (a ^ st.i8[op % st.i8.length] ^ (st.c8[op % st.c8.length] << 3) ^ (st.i16[op % st.i16.length] << 5) ^ (st.u16[op % st.u16.length] << 7) ^ (st.u32[op % st.u32.length] | 0) ^
        ((st.f32[op % st.f32.length] * 1000) | 0) ^ ((st.f64[op % st.f64.length] * 1000) | 0) ^ Number(BigInt.asIntN(32, st.b64[op % st.b64.length])) ^ Number(BigInt.asIntN(32, st.bu64[op % st.bu64.length]))) | 0;
}
export function ktCopyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (Number(BigInt.asIntN(32, st.bu64[op % st.bu64.length])) ^ Number(BigInt.asIntN(32, st.b64[op % st.b64.length])) ^ ((st.f64[op % st.f64.length] * 1000) | 0) ^ ((st.f32[op % st.f32.length] * 1000) | 0) ^
        (st.u32[op % st.u32.length] | 0) ^ (st.u16[op % st.u16.length] << 7) ^ (st.i16[op % st.i16.length] << 5) ^ (st.c8[op % st.c8.length] << 3) ^ st.i8[op % st.i8.length] ^ a) | 0;
}
export function khInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (a ^ ((st.f16[op % st.f16.length] * 1000) | 0)) | 0;
}
export function khCopyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (((st.f16[op % st.f16.length] * 1000) | 0) ^ a) | 0;
}
