// zs-common.mjs -- FX-5A DELTA-2 fixture builder (plan-FX5A-v2-delta TASK 16). One lane 'fx5:zs' (or 'fx5:ze' / 'fx5:lane'), kernel kz.js,
// ops 256 (NQ 128), recLen 2. run() pre-fills __out with [P, 0] per op, then calls the entry: with the anchored entry neutralized
// the fold is P x n (P = 0 gives the reference fold over ops [0, 128), which is 0).
// opts: id, aEntry / bEntry (entry names run() calls), anchor (the anchored entry's head), pA / pB (the pre-fill P),
//   refFn (the reference record), bend (the lane bend pair), leak (true: run() adds k per call, see below).
// leak (rg-wrong): k = 0 when the realm's globalThis.__fx5k is unset, else 1; k is read once per run() call, __fx5k is set to 1 after.
//   Deviation from the plan literal "per op": a per-op read makes the first probe window (n ops) fold want + n - 1, a pure
//   "reached" read; one read per call keeps the first (fresh-realm) window equal to want, and a REUSED realm shifts the second
//   window by n + 1. The k term is guarded by `typeof Buffer === 'undefined'` (the probe realm has ECMAScript globals only,
//   C-85 / A52), so the main realm's oracle never adds k. That detection RESTS on A52 (ECMAScript globals only in the probe realm):
//   if A52 changes (the probe realm gains Buffer or any host global), the leak fixture (rg-wrong) and its A13 rows must be re-derived.
//   ASCII only.
const K_SHA = (await import('node:crypto')).createHash('sha256').update((await import('node:fs')).readFileSync(new URL('./kz.js', import.meta.url))).digest('hex');
const OPS = 256;
const one = (entry) => 'function one(st, op) { ' + entry + '(st, op, __out); return __out; }';
const col = (anchor, entry, P, leak) => Object.freeze({
    source: 'kz.js',
    anchor,
    setup: 'function setup(d) { return { n: d.n }; }',
    run: leak
        ? 'function run(st, start, n, reps) { const k = (typeof Buffer === \'undefined\' && globalThis.__fx5k !== undefined) ? 1 : 0; let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { __out[0] = ' + P + '; __out[1] = 0; ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1] + k) | 0; } if (typeof Buffer === \'undefined\') globalThis.__fx5k = 1; return acc; }'
        : 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { __out[0] = ' + P + '; __out[1] = 0; ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: one(anchor.slice(9, anchor.indexOf('('))),
});
const refZs = (op, out, off) => { out[off] = (op & 1) ? 1 : -1; out[off + 1] = 0; };
const refZe = (op, out, off) => { out[off] = op === 128 ? 0 : (op & 1) ? 1 : -1; out[off + 1] = 0; };
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
export function makeZs({ id, anchor = 'function kZs(n, op, out) {', aEntry = 'kZs', bEntry = 'kZs', pA = 3, pB = 0, ze = false, leak = false, bend = ['out[0] = (op & 1) ? 1 : -1;', 'out[0] = (op & 1) ? 2 : -1;'] }) {
    return Object.freeze({
        name: 'fx5-zs-fixture',
        frozen: [{ name: 'kz.js', frozen: 'kz.js', sha256: K_SHA }],
        transform: (name, text) => text.replace(/^export /gm, ''),
        gated: Object.freeze({ [id]: 'WITHIN' }),
        lanes: [Object.freeze({
            id, ops: OPS, minWindow: 64, spin: 16, recLen: 2,
            A: col(anchor, aEntry, pA, false), B: col(anchor, bEntry, pB, leak),
            bend,
            make() { return { data: { n: OPS }, ref: ze ? refZe : refZs, foldOf }; },
        })],
    });
}
