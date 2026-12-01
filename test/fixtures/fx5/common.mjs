// common.mjs -- FX-5A fixture builder (imported by the four *.gate.mjs files). One lane 'fx5:lane', frozen-only kernel k.js.
// Options: setup = the column setup() text, bEntry = the entry B's run() calls ('kInto' = the anchored one, 'kCopyInto' = a copy),
// data = an optional factory for make().data (default { n: OPS }),
// check = an optional statement run() executes after each entry call (both columns; default none).
// ASCII only.
const K_SHA = '39c9b1d89b0e81de1d191deaa9024c6112797d46f4b284005a24fcda876a6193';
const OPS = 256;
function ref(op, out, off) {
    // independent of k.js: BigInt modular arithmetic
    const a = Number(BigInt.asIntN(32, BigInt(op + 1) * 2654435761n));
    out[off] = a;
    out[off + 1] = Number(BigInt.asIntN(32, BigInt(a) ^ 7n));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (setup, entry, check) => Object.freeze({
    source: 'k.js',
    anchor: 'function kInto(n, op, out) {',
    setup,
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' +
        entry + '(st, i, __out); ' + check + 'acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { kInto(st, op, __out); return __out; }',
});
export function makeSpec({ setup, bEntry, check = '', data = null }) {
    const A = col(setup, 'kInto', check === '' ? '' : check + ' '), B = col(setup, bEntry, check === '' ? '' : check + ' ');
    return Object.freeze({
        name: 'fx5-fixture',
        frozen: [{ name: 'k.js', frozen: 'k.js', sha256: K_SHA }],
        transform: (name, text) => text.replace(/^export /gm, ''),
        gated: Object.freeze({ 'fx5:lane': 'WITHIN' }),
        lanes: [Object.freeze({
            id: 'fx5:lane', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A, B,
            bend: ['const b = (a ^ 7) | 0;', 'const b = (a + 7) | 0;'],
            make() { return { data: data === null ? { n: OPS } : data(), ref, foldOf }; },
        })],
    });
}
