// test/producer.fx5b.stub.test.mjs -- FX-5B batch B3s (plan-FX5B-v2 ASSERTIONS A1 (b) / A6, DELTA-3 A1g, DELTA-4 items 3 / 4, DELTA-5 Models + items 2 / 3 / 9).
// MIT (c) Zahary Shinikchiev. The STUBBED-STATS rows: the cold slice newSpaceUsed .. allocBop is cut from the tool SOURCE (as teeth.test T5
// does) and evaluated in-process against a stubbed GCProfiler / getHeapSpaceStatistics / forceOpt / process.memoryUsage / gc
// (test/fixtures/fx5b/stub.mjs, model S). DETERMINISTIC: nothing is timed, nothing reads the real heap.
// The tool under test is env AB_GATE_TOOL (default <repo>/ABGate.js); run it against the frozen build for the red check.
// Expected values are the plan's literals or hand arithmetic written next to each row (never a copy of an implementation run);
// model: n 1024, reps 1, s1 0, 21 reads per allocWindow (6 settle + 15 window), read k = 1..63, window w of allocWindow c = run
// call 3 + 5c + w = GCProfiler instance 1 + 5c + w; b1 = allocWindow c 1 (reads 22..42), bN = c 2 (reads 43..63); bytes/op = (bN - b1) / (3 n).
// Rows marked (control) pass on the frozen dd97de33 too (reason given); every other row is red there.
// Red / green record: .handoff/evidence/fx5b/b3/b3s-live.r{1,2,3}.log (green on ABGate.js 699cac7f), b3s-frozen.log (AB_GATE_TOOL=dd97de33 build); fix round r1 (A1a-abnull, 27 rows): b3s-fix.*.log (red on frozen and on the `: 0` guard mutant).
//
// Row ids: A1a-missing, A1a-abneg, A1a-abnull, A1b-neg-all, A1b-neg-one-old, A1b-neg-one-new, A1b-term-x5, A1b-bN-lt-b1, A1b-w0, A1b-gc, A1b-gc-ctl,
// A1b-missT0, A1g-a, A1g-b (63 cells), A1g-c flip-settle + law-8 companion + never-settles, A1g-d (63 cells), A1g-e, A6-run, A6-ghs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cell, readSrc, C0 } from './fixtures/fx5b/stub.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const SRC = readSrc(TOOL);
const N = 1024, DEN = 3 * N;   // (ALLOC_REPS - 1) * n * reps with reps 1
// the model (DEN, window numbering) assumes the tool's ALLOC_REPS 4 / ALLOC_WINDOWS 5 (stub.mjs reads them from the source)
test('stub model consts: the tool source has ALLOC_REPS 4 and ALLOC_WINDOWS 5', () => {
    assert.match(SRC, /^const ALLOC_REPS = 4;/m);
    assert.match(SRC, /^const ALLOC_WINDOWS = 5;/m);
});
const run = (sc, n = N, s1 = 0) => cell(SRC, sc, n, s1);
const val = (sc) => { const r = run(sc); assert.equal(r.err, null, 'threw: ' + (r.err && r.err.message)); return r.v; };
// a run that allocates `rate` B/op into one term of the model state, in every window (so MIN cannot hide it)
const grow = (term, rate) => (call, st, n, reps, S) => { S[term] += rate * n * reps; };

// ============================================================ A1a (stubbed missing / bad term)
test('A1a: old_space missing from every read -> Infinity (frozen reads new_space only: 0)', () => {
    assert.equal(val({ miss: () => true }), Infinity);
});
test('A1a (ab-neg): arrayBuffers -8 on every read -> Infinity (kills `j < 4` on the term check)', () => {
    assert.equal(val({ ab: () => -8 }), Infinity);
});
test('A1a (ab-null): arrayBuffers null on every read -> Infinity', () => { assert.equal(val({ ab: () => null }), Infinity); });
test('A1a (control): the zero stub reads exactly 0 (harness sanity; frozen reads 0 too)', () => {
    assert.equal(val({}), 0);
});

// ============================================================ A1b (stubbed negative / per-term rows)
test('A1b: a negative old_space delta in EVERY window -> every window invalid -> Infinity (frozen never reads old_space: 0)', () => {
    assert.equal(val({ run: (c, s, n, reps, S) => { S.old -= 64; } }), Infinity);
});
test('A1b: one window (run call 10 = b1 window 2) with a negative old_space delta is skipped; result finite and exactly 8 (the baseline) (control: frozen never reads old_space, so reads 8 too)', () => {
    // every run call allocates 8 B/op into new_space: b1 = 8192 in each valid window, bN = 32768; (32768 - 8192) / 3072 = 8.
    // Shrink check dropped: the call-10 window sums to 8192 - 4096 = 4096, min b1 = 4096 -> (32768 - 4096) / 3072 != 8.
    const v = val({ run: (c, s, n, reps, S) => { S.nw += 8 * n * reps; if (c === 10) S.old -= 4096; } });
    assert.equal(v, 8);
});
test('A1b: the LAST valid b1 window (call 12) with a negative NEW-space term (run frees 20000 B, nets 8192 - 20000 < 0) is skipped -> exactly 8; frozen has no shrink check and reads 14.5', () => {
    // frozen: b1 = -11808 (its `min < 0` sentinel forgets a negative min only when a LATER window follows; call 12 is the last), (32768 + 11808) / 3072 = 14.5.
    // (An earlier negative window, e.g. call 10, is overwritten by the next window in frozen: that placement would be a control.)
    const v = val({ run: (c, s, n, reps, S) => { S.nw += 8 * n * reps; if (c === 12) S.nw -= 20000; } });
    assert.equal(v, 8);
});
for (const [term, ctl] of [['nw', true], ['old', false], ['nlo', false], ['lo', false], ['ab', false]]) {
    test('A1b: term ' + term + ' grown alone by 8 B/op in every window reads exactly 8 (>= 1/64)' + (ctl ? ' (control: frozen reads new_space)' : ' (frozen does not read it: 0)'), () => {
        // (4 * 8 n - 8 n) / (3 n) = 8.
        assert.equal(val({ run: grow(term, 8) }), 8);
    });
}
test('A1b: bN < b1 steady (every b1 window nets 64 B old_space, every bN window 0) -> Infinity (frozen reads 0)', () => {
    assert.equal(val({ run: (c, s, n, reps, S) => { if (reps === 1) S.old += 64; } }), Infinity);
});
test('A1b (w0): run allocates 1 B/op except on calls 3, 8, 13 (window 0 of each allocWindow, quiet) -> exactly 1 (window 0 is skipped) (control: frozen skips w0 too)', () => {
    // valid windows 1..4 allocate 1024 (b1) / 4096 (bN): (4096 - 1024) / 3072 = 1. w0 joined: both minima 0 -> 0.
    assert.equal(val({ run: (c, s, n, reps, S) => { if (c !== 3 && c !== 8 && c !== 13) S.nw += n * reps; } }), 1);
});
test('A1b (gc): quiet on calls 4, 9, 14 and the profiler stub reports 1 GC on instances 2, 7, 12 -> those windows invalid -> exactly 1 (control: frozen has the gc check too)', () => {
    assert.equal(val({ run: (c, s, n, reps, S) => { if (c !== 4 && c !== 9 && c !== 14) S.nw += n * reps; }, gc: (i) => (i === 2 || i === 7 || i === 12 ? 1 : 0) }), 1);
});
test('A1b (gc-ctl): the same quiet calls 4, 9, 14 with no GC reported -> the quiet window is the MIN -> 0 (control: frozen reads 0 too)', () => {
    assert.equal(val({ run: (c, s, n, reps, S) => { if (c !== 4 && c !== 9 && c !== 14) S.nw += n * reps; } }), 0);
});
test('A1b (miss-T0): old_space missing at k 31, 34, 37 (the T0 reads of b1 windows 1, 2, 3) -> < 2 valid windows -> Infinity (frozen reads 0)', () => {
    // b1 = c 1: reads 22..27 settle, windows 28-30 (w0), 31-33, 34-36, 37-39, 40-42; T0 of w1, w2, w3 = 31, 34, 37 -> only w4 valid.
    assert.equal(val({ miss: (k) => k === 31 || k === 34 || k === 37 }), Infinity);
});

// ============================================================ A1g (stub reader, DELTA-3 / DELTA-4 / DELTA-5)
const K63 = Array.from({ length: 63 }, (_, i) => i + 1);
test('A1g (a) MIN: a +16 B level step (permanent) or a +16 B transient spike at each of the 63 read positions -> all 63 read 0', () => {
    // one event invalidates or shifts at most one window per allocWindow; the other windows read the quiet value 0 (law: MIN).
    const step = K63.map((K) => val({ bump: (k) => (k === K ? 16 : 0) }));
    const spike = K63.map((K) => val({ blip: (k) => (k === K ? 16 : 0) }));
    assert.deepEqual(step, K63.map(() => 0));
    assert.deepEqual(spike, K63.map(() => 0));
});
// (b) reader-cost step: cost C0 + 16 at read k and every later read. Derivation: HEAP_C is fixed at the end of each allocWindow's settle (reads 22-27
// for b1, 43-48 for bN, pair 1 when the cost is steady); a step at a window read k makes T2 - T1 = C0 + 16 != HEAP_C in every window with T1 >= k
// or T2 >= k (inv-cost); a step inside the settle block only shifts the settle by one pair (still 0). b1 / bN need >= 2 valid windows of w1..w4:
// the step at window-read index 1..9 (k 28..36, k 49..57) leaves < 2 valid -> null -> Infinity; any other k leaves >= 2 -> min 0.
const INF_B = new Set([...Array.from({ length: 9 }, (_, i) => 28 + i), ...Array.from({ length: 9 }, (_, i) => 49 + i)]);
test('A1g (b): reader-cost step at each of the 63 positions: pin ALL 63 cells (45 read 0, 18 read Infinity: k 28..36 and 49..57); k 26, 27 = 0, k 28 = Infinity', () => {
    const got = K63.map((K) => val({ cost: (k) => C0 + (k >= K ? 16 : 0) }));
    const want = K63.map((K) => (INF_B.has(K) ? Infinity : 0));
    assert.deepEqual(got, want);
    assert.equal(got[26 - 1], 0); assert.equal(got[27 - 1], 0); assert.equal(got[28 - 1], Infinity);
    assert.equal(INF_B.size, 18);
});
// flip-settle (DELTA-5 item 2): q = reads since forceOpt(heapAllUsed) last ran; pair p = reads q 2p+1, 2p+2, its cost c = the cost of read q 2p+2.
test('A1g (flip-settle): cost C0 + 16 at q in {2, 6, 10, 14}, else C0 -> pair costs alternate, never two equal in a row -> never settles -> Infinity', () => {
    assert.equal(val({ cost: (k, q) => C0 + (q === 2 || q === 6 || q === 10 || q === 14 ? 16 : 0) }), Infinity);
});
test('A1g (law-8 companion) (control: frozen has no settle, reads 0): cost C0 + 16 except at q in {4, 8, 12} -> pair 6 and pair 7 both cost C0 + 16 -> settles at pair 7 (the last allowed) -> 0', () => {
    assert.equal(val({ cost: (k, q) => C0 + (q === 4 || q === 8 || q === 12 ? 0 : 16) }), 0);
});
test('A1g (c): a reader that never settles (cost C0 + 16 q) -> Infinity', () => {
    assert.equal(val({ cost: (k, q) => C0 + 16 * q }), Infinity);
});
// (d) fail-open row: the run allocates r = 1/32 B/op (n / 32 = 32 B per rep) into new_space; a -16 B permanent dip at read k.
// Hand model: truth = (4 * 32 - 32) / 3072 = 96 / 3072 = 1/32. A dip at a b1 T1 read (k 32, 35, 38, 41: w1..w4) lowers that window's b1 by 16 and the MIN
// keeps the other windows, but the dipped window's own T2 - T1 is unchanged -> it is the min: b1 = 16 and bN - b1 = 112. A dip at a bN T1 read (k 53, 56, 59, 62)
// lowers bN by 16 -> 80. Any other position leaves 96 (the dip lands in a skipped / invalid / settle read). Kill rule (DELTA-4 item 4): every position finite >= 1/64 = 48 / 3072.
test('A1g (d): fail-open row, r = 1/32 and a -16 B dip swept over all 63 positions: every position finite >= 1/64; pinned 96 / 3072 except 112 at b1 T1 and 80 at bN T1', () => {
    const rate = (call, st, n, reps, S) => { S.nw += (n * reps) / 32; };
    const B1T1 = new Set([32, 35, 38, 41]), BNT1 = new Set([53, 56, 59, 62]);
    const got = K63.map((K) => val({ run: rate, bump: (k) => (k === K ? -16 : 0) }));
    for (let i = 0; i < 63; i++) assert.ok(Number.isFinite(got[i]) && got[i] >= 1 / 64, 'k ' + (i + 1) + ' = ' + got[i]);
    assert.deepEqual(got, K63.map((K) => (B1T1.has(K) ? 112 : BNT1.has(K) ? 80 : 96) / DEN));
});
test('A1g (e) (control: frozen never reads arrayBuffers): arrayBuffers +8 B on every read alone -> the reader cost is settled per term, 0 (kills `j < 4` in the settle loop)', () => {
    assert.equal(val({ ab: (k) => 4096 + 8 * k }), 0);
});

// ============================================================ A6 (C-94 (8)): a throw never leaves a profiler running
function countThrow(sc, name) {
    const r = run(sc);
    assert.ok(r.err instanceof Error && r.err.message === name, name + ': the same error is rethrown, got ' + (r.err && r.err.message));
    return r;
}
test('A6: e.run throws in window 2 (calls 5, 10, 15) -> rethrown, starts - stops = 0 (frozen leaves 1)', () => {
    for (const c of [5, 10, 15]) {
        const r = countThrow({ throwRun: (call) => call === c }, 'run-boom-' + c);
        assert.ok(r.starts >= 1, 'a profiler was started');
        assert.equal(r.starts - r.stops, 0, 'call ' + c);
    }
});
test('A6: getHeapSpaceStatistics throws on its 2nd call -> rethrown, starts - stops = 0 (shipped: before any profiler; frozen: inside the first window, leaves 1)', () => {
    const r = countThrow({ throwGhs: (k) => k === 2 }, 'ghs-boom-2');
    assert.equal(r.starts - r.stops, 0);
});
test('A6: getHeapSpaceStatistics throws on a read inside a window (k 8 = T1 of window 0, k 24) -> rethrown, starts - stops = 0 (frozen leaves 1)', () => {
    for (const K of [8, 24]) {
        const r = countThrow({ throwGhs: (k) => k === K }, 'ghs-boom-' + K);
        assert.ok(r.starts >= 1, 'a profiler was started');
        assert.equal(r.starts - r.stops, 0, 'k ' + K);
    }
});
