// ky.js -- FX-5A retry 4 fixture kernel (C-85 A59 sweep, family ry; compiled per column copy by the tool, `export ` stripped).
// kyInto is the anchored entry, kyCopyInto a correct copy with different bytes. Every op READS every lane data key: st.s (string
// scalar, realm op 's': charCodeAt + length), st.t / st.f (boolean scalars true / false, realm op 'b': branched on), st.buf (a
// Buffer at byteOffset != 0, bytes > 127, arrives in the realm as a Uint8Array), st.u8 (Uint8Array at byteOffset 0, not at its
// buffer end), st.dv (DataView at byteOffset 0 ending AT its buffer end). record [a, mix] with a = imul(op + 1, 2654435761).
// ASCII only.
const __out = new Float64Array(2);
export function kyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (a ^ st.s.charCodeAt(op % st.s.length) ^ (st.t ? 0x1100 : 0x2200) ^ (st.f ? 0x330000 : 0x440000) ^ (st.buf[op % st.buf.length] << 8) ^ (st.u8[op % st.u8.length] << 16) ^ st.dv.getInt32((op % (st.dv.byteLength >> 2)) * 4, true)) | 0;
}
export function kyCopyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (st.dv.getInt32((op % (st.dv.byteLength >> 2)) * 4, true) ^ (st.u8[op % st.u8.length] << 16) ^ (st.buf[op % st.buf.length] << 8) ^ (st.f ? 0x330000 : 0x440000) ^ (st.t ? 0x1100 : 0x2200) ^ st.s.charCodeAt(op % st.s.length) ^ a) | 0;
}
