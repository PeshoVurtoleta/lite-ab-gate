// kq.js -- FX-5A retry 5 identity oracle kernel (SPEC C-85 A60; compiled per column copy by the tool, `export ` stripped).
// kqCheck(d) folds EVERY lane data key by identity into one int32 (FNV-1a style word hash, Math.imul): the key count, then per
// key in Object.keys order its name (length + char codes), its typeof (length + char codes) and its value: a number as the 8
// bytes of its Float64 (so -0, NaN, 0 and 1.375 all differ), a string as length + char codes, a boolean as 1 / 0 (typeof
// already tells it from a number), a view as its Object.prototype.toString tag, its length (-1 for a DataView), its byteLength
// and every byte (a Uint8Array over v.buffer at v.byteOffset, v.byteLength; the probe realm rebuilds each view on a fresh
// buffer, so its byteOffset is never read on its own). setup() keeps the checksum as st.ck; kqInto (anchored) / kqCopyInto (a
// correct copy, other bytes) fold st.ck into every record [a, mix], a = imul(op + 1, 2654435761). ASCII only.
const __out = new Float64Array(2);
const __kqF = new Float64Array(1), __kqB = new Uint8Array(__kqF.buffer);
function kqW(h, w) { return Math.imul(h ^ w, 0x01000193); }
function kqS(h, s) {
    h = kqW(h, s.length);
    for (let i = 0; i < s.length; i++) h = kqW(h, s.charCodeAt(i));
    return h;
}
export function kqCheck(d) {
    const keys = Object.keys(d);
    let h = kqW(0x811c9dc5 | 0, keys.length);
    for (let i = 0; i < keys.length; i++) {
        const k = keys[i], v = d[k], t = typeof v;
        h = kqS(kqS(h, k), t);
        if (t === 'number') {
            __kqF[0] = v;
            for (let j = 0; j < 8; j++) h = kqW(h, __kqB[j]);
        } else if (t === 'string') h = kqS(h, v);
        else if (t === 'boolean') h = kqW(h, v ? 1 : 0);
        else if (ArrayBuffer.isView(v)) {
            h = kqS(h, Object.prototype.toString.call(v));
            h = kqW(kqW(h, v.length === undefined ? -1 : v.length), v.byteLength);
            const u = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
            for (let j = 0; j < u.length; j++) h = kqW(h, u[j]);
        } else h = kqW(h, -2);
    }
    return h;
}
export function kqInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = Math.imul(a ^ st.ck, 0x27d4eb2d) ^ st.ck;
}
export function kqCopyInto(st, op, out) {
    const a = Math.imul((op + 1) | 0, 2654435761) | 0;
    out[0] = a;
    out[1] = st.ck ^ Math.imul(st.ck ^ a, 0x27d4eb2d);
}
