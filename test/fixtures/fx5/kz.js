// kz.js -- FX-5A DELTA-2 fixture kernel (compiled per column copy by the tool, `export ` stripped). Zero-sum records.
// kZs: record [(op & 1) ? 1 : -1, 0]; over ops [0, 128) the fold sums to 0 (64 x +1, 64 x -1); op 128 folds -1.
// kZsCopy: the same record with different bytes (so the lane bend text is unique to kZs).
// kZe: like kZs but op 128 -> [0, 0] (fold 0): the second probe window cannot discriminate. ASCII only.
const __out = new Float64Array(2);
export function kZs(n, op, out) {
    out[0] = (op & 1) ? 1 : -1;
    out[1] = 0;
}
export function kZsCopy(n, op, out) {
    out[0] = (op & 1) === 1 ? 1 : -1;
    out[1] = 0;
}
export function kZe(n, op, out) {
    out[0] = op === 128 ? 0 : (op & 1) ? 1 : -1;
    out[1] = 0;
}
