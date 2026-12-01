// rd-wrong.gate.mjs -- FX-5A retry 3 (review r2 BLOCKER 1, C-85 A51 / A52). Lane 'rv:d' on kv.js: B run() calls kvCopyInto (not the
// anchored kvInto); both entries read data.tab, an Int32Array at byteOffset 64 over a buffer pre-filled 0x5555. The probe realm
// must rebuild tab from exactly its own bytes (realmData encoder: byteOffset / byteLength; REALM_PROBE: new <tag>(u.buffer)):
// then B's neutralized run() matches want1 and want2 -> STOP ANCHOR rv:d B. A wrong rebuild (MU1 whole buffer, MU2 a zeroed
// view) corrupts tab, run() misses want1, reads reached -> exit 0. Reviewer fixture .handoff/fx5a-review/r2/rv2/fx (kv.js sha
// re-pinned to the tracked copy with its header). ASCII only.
const OPS = 256;
const TV = (i) => (i * 7 + 3) | 0;
function ref(op, out, off) {
    const a = Number(BigInt.asIntN(32, BigInt(op + 1) * 2654435761n));
    out[off] = a;
    out[off + 1] = Number(BigInt.asIntN(32, BigInt(TV(op & 63)) ^ BigInt(a)));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (entry) => Object.freeze({
    source: 'kv.js', anchor: 'function kvInto(st, op, out) {',
    setup: 'function setup(d) { return { tab: d.tab }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { kvInto(st, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'rv2-data', frozen: [{ name: 'kv.js', frozen: 'kv.js', sha256: '5e72ce8ccd34fb7f870b425d7582c3ce1a50649853b30562a4507a2c427dbfa7' }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'rv:d': 'WITHIN' }),
    lanes: [Object.freeze({ id: 'rv:d', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col('kvInto'), B: col('kvCopyInto'),
        bend: ['out[1] = (st.tab[op & 63] ^ a) | 0;', 'out[1] = (st.tab[op & 63] + a) | 0;'],
        make() { const buf = new Int32Array(80).fill(0x5555); const tab = new Int32Array(buf.buffer, 64, 64); for (let i = 0; i < 64; i++) tab[i] = TV(i); return { data: { n: OPS, tab }, ref, foldOf }; } })],
});
