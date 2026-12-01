// k.js -- FX-5A fixture kernel (compiled per column copy by the tool, `export ` stripped). Two entries with the SAME record:
// kInto is the anchored entry, kCopyInto a correct copy with different bytes (so the lane bend text is unique to kInto).
// The state argument is ignored on purpose: a column whose setup() returns a number still runs here (an old build exits 0).
// record [a, a ^ 7] with a = imul(op + 1, 2654435761). ASCII only.
const __out = new Float64Array(2);
export function kInto(n, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    const b = (a ^ 7) | 0;
    out[0] = a;
    out[1] = b;
}
export function kCopyInto(n, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    const b = (7 ^ a) | 0;
    out[0] = a;
    out[1] = b;
}
