// double-keep.gate.mjs -- FX-5A A7 timed must-fail fixture (SPEC C-85, A57 / A58), lane fx5:dbl; kernel kd.js (shared with
// double-field.gate.mjs, byte-identical). = double-field.gate.mjs plus KEEP, a module-level object of the setup() shape
// { n: <Smi>, last: <double> } read by make(). Why the keeper: in the --run path the probe runs pre-clock, then gcControl's
// full gc() runs BEFORE the timed copies are built; with no live object of that shape the probe's map (last generalized
// Double -> Tagged in place) dies at that gc() and every timed setup() gets a fresh Double map, so a same-realm probe reads
// 0 B/op (double-field: 0 VOID ALLOC on 624cae14, A57). KEEP holds the map across the gc(), so a same-realm probe that
// stores undefined in last reaches the timed copies (16 B/op, VOID ALLOC; the settle passes read the same box: VOID
// TIER-SETTLE), while a probe in its own realm (9f4a02ca) cannot. Burst-27 strict hold: A7DIAG WINNER VK
// (.handoff/research/fx5a-a7/, rule settle-alloc). ASCII only.
const K_SHA = 'a5e6d1e53950f9075220030f77b6ac0a75585a8c8e4b662c3ff578bbac74bc92';
const OPS = 256;
const KEEP = { n: 1, last: 0.5 };
function ref(op, out, off) {
    // independent of kd.js: BigInt modular arithmetic
    const a = Number(BigInt.asIntN(32, BigInt(op + 1) * 2654435761n));
    out[off] = a;
    out[off + 1] = Number(BigInt.asIntN(32, BigInt(a) ^ 7n));
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = () => Object.freeze({
    source: 'kd.js',
    anchor: 'function kdInto(n, op, out) {',
    setup: 'function setup(d) { return { n: d.n, last: 0.5 }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' +
        'st.last = kdInto(st.n, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { st.last = kdInto(st.n, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'fx5-dbl-keep',
    frozen: [{ name: 'kd.js', frozen: 'kd.js', sha256: K_SHA }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'fx5:dbl': 'WITHIN' }),
    lanes: [Object.freeze({
        id: 'fx5:dbl', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col(), B: col(),
        bend: ['out[1] = (a ^ 7) | 0;', 'out[1] = (a + 7) | 0;'],
        make() { if (KEEP.n !== 1) throw new Error('double-keep: KEEP changed'); return { data: { n: OPS }, ref, foldOf }; },
    })],
});
