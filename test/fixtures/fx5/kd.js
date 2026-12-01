// kd.js -- FX-5A fixture kernel (A6 / A7). kdInto writes the record [a, a ^ 7], a = imul(op + 1, 2654435761), and RETURNS a
// fractional double (never 0): run() stores it in st.last. A probe copy whose entry returns early stores undefined there.
// ASCII only.
const __out = new Float64Array(2);
export function kdInto(n, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = (a ^ 7) | 0;
    return (a & 1023) / 1024 + 0.25;
}
