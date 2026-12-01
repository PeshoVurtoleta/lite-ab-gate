// rx-ok.gate.mjs -- FX-5A retry 4 (review r3 BLOCKER 1, C-85 A59) control for rx-wrong: B run() calls the anchored kxInto, so
// the probe never matches want1 (exit 0, no STOP) while the main-realm oracle reads m / tab / dv through the copies.
// Reviewer fixture .handoff/fx5a-review/r3/fx (byte copy below this header). ASCII only.
const OPS = 256, M = 0x1234;
const TV = (i) => (i * 7 + 3) | 0, DVV = (j) => (j * 1000 + 17) | 0;
function ref(op, out, off) {
    const a = Number(BigInt.asIntN(32, BigInt(op + 1) * 2654435761n));
    out[off] = a;
    out[off + 1] = Number(BigInt.asIntN(32, BigInt(TV(op % 48)) ^ BigInt(a) ^ BigInt(M) ^ BigInt(DVV(op & 7))));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (entry) => Object.freeze({
    source: 'kx.js', anchor: 'function kxInto(st, op, out) {',
    setup: 'function setup(d) { return { tab: d.tab, m: d.m, dv: d.dv }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { kxInto(st, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'rv3-data', frozen: [{ name: 'kx.js', frozen: 'kx.js', sha256: '1e4c8c1e6b8804d3477522af3c33c86021f2bcf7c6d167d1b59fa52a319e6907' }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'rv:x': 'WITHIN' }),
    lanes: [Object.freeze({ id: 'rv:x', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col('kxInto'), B: col('kxInto'),
        bend: ['out[1] = (st.tab[op % st.tab.length] ^ a ^ st.m ^ st.dv.getInt32((op & 7) * 4, true)) | 0;', 'out[1] = (st.tab[op % st.tab.length] + a ^ st.m ^ st.dv.getInt32((op & 7) * 4, true)) | 0;'],
        make() {
            const buf = new Int32Array(96).fill(0x5555), tab = new Int32Array(buf.buffer, 64, 48);
            for (let i = 0; i < 48; i++) tab[i] = TV(i);
            const db = new Uint8Array(48).fill(0x77), dv = new DataView(db.buffer, 8, 32);
            for (let j = 0; j < 8; j++) dv.setInt32(j * 4, DVV(j), true);
            return { data: { n: OPS, m: M, tab, dv }, ref, foldOf };
        } })],
});
