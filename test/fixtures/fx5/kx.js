// kx.js -- review r3 fixture kernel: reads a scalar (st.m), a view's LENGTH (st.tab.length, tab not at its buffer's end)
// and a DataView (st.dv at byteOffset 8). ASCII only.
const __out = new Float64Array(2);
export function kxInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (st.tab[op % st.tab.length] ^ a ^ st.m ^ st.dv.getInt32((op & 7) * 4, true)) | 0;
}
export function kxCopyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (a ^ st.tab[op % st.tab.length] ^ st.m ^ st.dv.getInt32((op & 7) * 4, true)) | 0;
}
