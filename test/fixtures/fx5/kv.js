// kv.js -- FX-5A retry 3 fixture kernel (review r2 BLOCKER 1; compiled per column copy by the tool, `export ` stripped).
// kvInto is the anchored entry, kvCopyInto a correct copy with different bytes. Both READ lane data: st.tab[op & 63], an
// Int32Array view at byteOffset 64 (rd-wrong / rd-ok), so a probe realm that rebuilds the view wrong sees other values.
// record [a, tab[op & 63] ^ a] with a = imul(op + 1, 2654435761). ASCII only.
const __out = new Float64Array(2);
export function kvInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (st.tab[op & 63] ^ a) | 0;
}
export function kvCopyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (a ^ st.tab[op & 63]) | 0;
}
