// rh-wrong.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, family rh: REALM_VIEWS tag Float16Array, B35). Lane 'rv:h' on kt.js: B
// run() calls khCopyInto (not the anchored khInto); both entries read, every op, data.f16, a Float16Array of 9 fractional values
// 2 elements into a 0xa5-filled 14-element buffer (byteOffset != 0, ends before the buffer end). A wrong rebuild makes B's
// neutralized run() miss want1 -> reached -> exit 0. Live: STOP ANCHOR rv:h B; frozen 838cb01e (no probe): exit 0. Float16Array
// is a global only on Node >= 24: make() names it, so the rows using this file are a named NO VERDICT skip without it. The ref is
// independent of kt.js (integer table: x * 1000 is exact for these float16 values). ASCII only.
const OPS = 256;
const F16 = (i) => -7.5 + i * 0.375, F16K = (i) => -7500 + 375 * i;   // exact in float16
const L16 = 9;
function ref(op, out, off) {
    const a = BigInt.asIntN(32, BigInt(op + 1) * 2654435761n);
    out[off] = Number(a);
    out[off + 1] = Number(BigInt.asIntN(32, a ^ BigInt(F16K(op % L16))));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (entry) => Object.freeze({
    source: 'kt.js', anchor: 'function khInto(st, op, out) {',
    setup: 'function setup(d) { return { f16: d.f16 }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { khInto(st, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'rv4-rh', frozen: [{ name: 'kt.js', frozen: 'kt.js', sha256: '7873536aa9cb8c649a9dc40199d326b5bd68521a15ce1d300337712d93f21213' }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'rv:h': 'WITHIN' }),
    lanes: [Object.freeze({ id: 'rv:h', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col('khInto'), B: col('khCopyInto'),
        bend: ['out[1] = (a ^ ((st.f16[', 'out[1] = (a + ((st.f16['],
        make() {
            const ab = new ArrayBuffer((L16 + 5) * 2);
            new Uint8Array(ab).fill(0xa5);
            const f16 = new Float16Array(ab, 4, L16);
            for (let i = 0; i < L16; i++) f16[i] = F16(i);
            return { data: { n: OPS, f16 }, ref, foldOf };
        } })],
});
