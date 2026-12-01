// ry-wrong.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, family ry: scalars + Buffer + DataView edge). Lane 'rv:y' on ky.js: B run()
// calls kyCopyInto (not the anchored kyInto); both entries read, every op, data.s (string scalar: realmData B27 -> realm op 's' B3),
// data.t / data.f (booleans true / false: B28 -> op 'b' B4), data.buf (a Buffer at byteOffset >= 8, not at its buffer end, bytes
// > 127: B30 tag Uint8Array, B34, B7 byte loop), data.u8 (Uint8Array at byteOffset 0, not at its buffer end: B32, B34, B9) and
// data.dv (DataView at byteOffset 0 ending AT its 32-byte buffer end: B31, B8). A probe realm that rebuilds any key wrong makes
// B's neutralized run() miss want1 -> reached -> exit 0. Live: STOP ANCHOR rv:y B; frozen 838cb01e (no probe): exit 0.
// The ref below is independent of ky.js (BigInt arithmetic over the value tables make() writes). ASCII only.
const OPS = 256;
const S = 'probe-realm string scalar 0123456789';
const BV = (i) => (i * 37 + 131) & 255, UV = (i) => (i * 53 + 200) & 255;
const DVV = (j) => Number(BigInt.asIntN(32, BigInt(j) * 0x2468ACE1n + 0x80000001n));
const BL = 24, UL = 20, DL = 8;
function ref(op, out, off) {
    const a = BigInt.asIntN(32, BigInt(op + 1) * 2654435761n);
    out[off] = Number(a);
    out[off + 1] = Number(BigInt.asIntN(32, a ^ BigInt(S.charCodeAt(op % S.length)) ^ 0x1100n ^ 0x440000n ^ (BigInt(BV(op % BL)) << 8n) ^
        (BigInt(UV(op % UL)) << 16n) ^ BigInt(DVV(op % DL))));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (entry) => Object.freeze({
    source: 'ky.js', anchor: 'function kyInto(st, op, out) {',
    setup: 'function setup(d) { return { s: d.s, t: d.t, f: d.f, buf: d.buf, u8: d.u8, dv: d.dv }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { kyInto(st, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'rv4-ry', frozen: [{ name: 'ky.js', frozen: 'ky.js', sha256: '7859912c1e7458043b40496afdde51d5ee2dc7608fd17654776f7e70f40f7d5d' }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'rv:y': 'WITHIN' }),
    lanes: [Object.freeze({ id: 'rv:y', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col('kyInto'), B: col('kyCopyInto'),
        bend: ['out[1] = (a ^ st.s.charCodeAt(op % st.s.length)', 'out[1] = (a + st.s.charCodeAt(op % st.s.length)'],
        make() {
            const buf = Buffer.allocUnsafe(64).fill(0xa5).subarray(8, 8 + BL);
            for (let i = 0; i < BL; i++) buf[i] = BV(i);
            const u8 = new Uint8Array(40).fill(0xee).subarray(0, UL);
            for (let i = 0; i < UL; i++) u8[i] = UV(i);
            const dv = new DataView(new ArrayBuffer(DL * 4));
            for (let j = 0; j < DL; j++) dv.setInt32(j * 4, DVV(j), true);
            return { data: { n: OPS, s: S, t: true, f: false, buf, u8, dv }, ref, foldOf };
        } })],
});
