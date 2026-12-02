// test/teeth.test.mjs -- FX-1 TEETH (MERGE.md section 3, "FX-1 TEETH on today's behaviour"): rows for the mutants the D-XAUDIT-1
// cross audit found surviving every untimed file (M19 / M25 / M26). DETERMINISTIC (C-3): no timed number is read. Every child
// is --oracle-only (no clock) and also runs under test/fixtures/workfloor/clock-trap.mjs (performance.now throws), or reads
// ABGate.js source text only (the C-60 G1 slice technique, as test/settle.test.mjs), or calls verdictOf on a synthetic log.
// Expected values come from the SPEC (C-4 / C-5 / C-13 / C-14, ABGate.js header contract) and from independent arithmetic
// written in the comments, never from a run of the implementation. Today's behaviour only: every T0-T6 row is green on 9863cc6
// (the T3 int32-boundary rows vary foldOf past op 0 since FX-2, C-83 M21); T7 pins FX-2 checks and is red on 9863cc6.
// Gate variants are generated in a temp dir from the TEXT below (the kernel is pinned by a sha256 computed here).
//   T1 flags       each of the 6 REQUIRED_FLAGS omitted -> STOP FLAGS (kills D6a / OM16)
//   T2 isolation   a B that writes its copied typed-array / scalar data -> STOP ORACLE (kills D4g / OM15)
//   T3 oracle      a record differing from the reference in the HIGH word only (D2n) / the LOW word only; anchors; minWindow; foldOf
//   T4 stats       summarize quartiles (OM5 / D2k) and the word() edges, by source slice
//   T5 allocBop    on windows that are not 65536 (OM7), by source slice in a flagged child
//   T6 judge edges verdictOf rows just inside / just outside each word edge, both sides (OM18 / OM19)
//   T7 FX-2        the copyView shared-buffer belt reached from a gate (own slice() override); judgeSpec lane id __proto__ (C-83)
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { judgeSpec, verdictOf, REQUIRED_FLAGS, AA_LO, AA_HI } from '../ABGate.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ABGATE = join(ROOT, 'ABGate.js');
const SRC = readFileSync(ABGATE, 'utf8');
const TRAP = pathToFileURL(join(ROOT, 'test', 'fixtures', 'workfloor', 'clock-trap.mjs')).href;
// the package.json "torture" node flags, as literals (the 6 flags the SPEC names), NOT read from the source
const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];

const tmps = [];
after(() => { for (const d of tmps) rmSync(d, { recursive: true, force: true }); });
const cleanEnv = () => { const e = { ...process.env }; delete e.AB_GATE_INJECT; delete e.GITHUB_ACTIONS; delete e.NODE_OPTIONS; delete e.NODE_TEST_CONTEXT; return e; };
function cli(gate, args, flags = FLAGS) {
    const r = spawnSync(process.execPath, [...flags, '--import', TRAP, ABGATE, gate, ...args], { encoding: 'utf8', env: cleanEnv(), timeout: 300000 });
    return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const stopLine = (out) => out.split('\n').find((l) => l.startsWith('STOP ')) || '';

// ---------------------------------------------------------------- the mini gate generator
// kernel: record [out0, out1] = [op, X[op & 7]] with X = 0..7 (small integers: their Float64 low words are all 0, which is
// what makes a high-word-only difference possible). ops = 64, so one --oracle-only run is a few ms.
const KERNEL = (bBody) => 'export function kA(x, op, out) { out[0] = op; out[1] = x[op & 7]; }\n' +
    'export function kB(x, op, out) { ' + bBody + ' }\n';
const B_SAME = 'out[0] = op; out[1] = x[op & 7];';
/** o: bBody (kB's text), aAnchor, bSetup (text run inside B's setup on the copy's data d), ops, minWindow, foldOf (expression
 *  of rec, off), dataExtra (extra `data` members, text). Returns the gate path. */
function miniGate(o = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'lite-ab-gate-teeth-'));
    tmps.push(dir);
    mkdirSync(join(dir, 'frozen')); mkdirSync(join(dir, 'live'));
    const k = KERNEL(o.bBody ?? B_SAME);
    writeFileSync(join(dir, 'frozen', 'k.js'), k);
    writeFileSync(join(dir, 'live', 'k.js'), k);
    const sha = createHash('sha256').update(k).digest('hex');
    const ops = o.ops ?? 64;
    const col = (fn, anchor, extra) => '{ source: \'k.js\', anchor: ' + JSON.stringify(anchor) + ',' +
        ' setup: ' + JSON.stringify('function setup(d) { ' + extra + ' return { x: d.x, out: new Float64Array(2) }; }') + ',' +
        ' run: ' + JSON.stringify('function run(st, start, n, reps) { const x = st.x, out = st.out; let acc = 0; const end = start + n; ' +
            'for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + fn + '(x, i, out); acc = (acc + out[0] + out[1]) | 0; } return acc; }') + ',' +
        ' one: ' + JSON.stringify('function one(st, op) { ' + fn + '(st.x, op, st.out); return st.out; }') + ' }';
    const gate = 'const X = new Int32Array([0, 1, 2, 3, 4, 5, 6, 7]);\n' +
        'const ref = (op, out, off) => { out[off] = op; out[off + 1] = X[op & 7]; };\n' +
        'const foldOf = (rec, off) => ' + (o.foldOf ?? '(rec[off] + rec[off + 1]) | 0') + ';\n' +
        'export default Object.freeze({ name: \'teeth-mini\',\n' +
        '  frozen: [{ name: \'k.js\', frozen: \'frozen/k.js\', sha256: \'' + sha + '\', live: \'live/k.js\' }],\n' +
        '  transform: (name, text) => text.replace(/^export /gm, \'\'),\n' +
        '  gated: Object.freeze({ \'mini:a\': \'WITHIN\' }),\n' +
        '  lanes: [{ id: \'mini:a\', ops: ' + ops + ', minWindow: ' + (o.minWindow ?? 8) + ', spin: 4, recLen: 2,\n' +
        '    A: ' + col('kA', o.aAnchor ?? 'function kA(x, op, out) {', '') + ',\n' +
        '    B: ' + col('kB', 'function kB(x, op, out) {', o.bSetup ?? '') + ',\n' +
        '    bend: [\'out[0] = op;\', \'out[0] = op + 1;\'],\n' +
        '    make() { return { data: { x: X, n: ' + ops + (o.dataExtra ? ', ' + o.dataExtra : '') + ' }, ref, foldOf }; } }] });\n';
    const path = join(dir, 'mini.mjs');
    writeFileSync(path, gate);
    return path;
}
const oracle = (gate, flags) => cli(gate, ['--oracle-only'], flags);

// ---------------------------------------------------------------- T0 control: the generator's clean gate is clean
test('T0 control: the clean mini gate --oracle-only exits 0 under the clock trap (the rows below can go green)', () => {
    const r = oracle(miniGate());
    assert.equal(r.status, 0, r.out.slice(-1500));
    assert.ok(!/^STOP /m.test(r.out), r.out.slice(-800));
    assert.ok(!/CLOCK-TRAP/.test(r.out), '--oracle-only must not read the clock');
});

// ---------------------------------------------------------------- T1 M19: each of the 6 REQUIRED_FLAGS omitted -> STOP FLAGS
test('T1 the flag list is the 6 SPEC flags (literal list == REQUIRED_FLAGS)', () => {
    assert.deepEqual([...REQUIRED_FLAGS], FLAGS);
    assert.equal(FLAGS.length, 6);
});
for (const omitted of FLAGS) {
    test('T1 M19 / OM16 / D6a: without ' + omitted + ' -> exit 1, STOP FLAGS naming it, no PROV / RESULT (pre-clock)', () => {
        const r = oracle(miniGate(), FLAGS.filter((f) => f !== omitted));
        assert.equal(r.status, 1, r.out.slice(-800));
        assert.ok(stopLine(r.out).startsWith('STOP FLAGS: needs ' + omitted), JSON.stringify(stopLine(r.out)));
        assert.ok(r.out.includes('VERDICT NO VERDICT (STOP FLAGS)'), r.out.slice(-600));
        assert.ok(!/^(RESULT|RAW|PROV) /m.test(r.out), 'no timed or provenance line');
        assert.ok(!/CLOCK-TRAP/.test(r.out), 'the STOP is before any clock read');
    });
}

// ---------------------------------------------------------------- T2 typed-array / scalar copy isolation (today's copyData behaviour)
// each copy gets its own slice of every typed array; a B that writes its copy leaves the lane data untouched, so checkArr
// reads the difference: STOP ORACLE ... data.<k> ... differs from the lane data at byte <i>.
test('T2 control: a B whose setup only READS its copied data is clean', () => {
    const r = oracle(miniGate({ dataExtra: 'y: new Float64Array(4)', bSetup: 'const s = d.y[1] + d.n;' }));
    assert.equal(r.status, 0, r.out.slice(-800));
});
const WRITES = [
    // [name, dataExtra, bSetup, the data member checkArr must name, a regex for the rest]
    ['Int32Array w', 'w: new Int32Array(4)', 'd.w[2] = -1;', 'w'],
    ['Float64Array y', 'y: new Float64Array(4)', 'd.y[1] = 3.5;', 'y'],
    ['Uint8Array z', 'z: new Uint8Array(16)', 'd.z[15] = 255;', 'z'],
];
for (const [name, extra, setup, key] of WRITES) {
    test('T2 D4g / OM15 / M-D4-COPYDATA-ALIAS: B writes its copied ' + name + ' -> STOP ORACLE data.' + key, () => {
        const r = oracle(miniGate({ dataExtra: extra, bSetup: setup }));
        assert.equal(r.status, 1, r.out.slice(-800));
        assert.match(stopLine(r.out), new RegExp('^STOP ORACLE: mini:a B#\\d+ data\\.' + key + ' \\(after the oracle pass\\) differs from the lane data at byte \\d+$'));
    });
}
test('T2 a B that rewrites a copied SCALAR (data.n) -> STOP ORACLE data.n (today: scalars are compared by ===)', () => {
    const r = oracle(miniGate({ bSetup: 'd.n = d.n + 1;' }));
    assert.equal(r.status, 1, r.out.slice(-800));
    assert.match(stopLine(r.out), /^STOP ORACLE: mini:a B#\d+ data\.n \(after the oracle pass\) differs from the lane data \(scalar 65 vs 64\)$/);
});

// ---------------------------------------------------------------- T3 oracle bits, anchors, minWindow, foldOf
// D2n: the oracle compares ALL 64 bits. Record field 0 of op k is the integer k: want = Float64(k). A B that returns k + 1
// differs from it in the HIGH word only (every integer below 2^21 has an all-zero low word); k * (1 + 2^-52) differs in the
// LOW word only (the last mantissa bit). Both are STOP ORACLE at the first op where they differ.
test('T3 D2n: a record differing in the HIGH 32 bits only (out[0] = op + 1) -> STOP ORACLE op 0 field 0', () => {
    const r = oracle(miniGate({ bBody: 'out[0] = op + 1; out[1] = x[op & 7];' }));
    assert.equal(r.status, 1, r.out.slice(-800));
    assert.match(stopLine(r.out), /^STOP ORACLE: mini:a B#\d+ \([^)]*\) op 0 field 0 got 1 want 0$/);
});
test('T3 D2n: a record differing in the LOW 32 bits only (out[0] = op * (1 + 2^-52)) -> STOP ORACLE op 1 field 0', () => {
    const r = oracle(miniGate({ bBody: 'out[0] = op * (1 + 2 ** -52); out[1] = x[op & 7];' }));
    assert.equal(r.status, 1, r.out.slice(-800));
    assert.match(stopLine(r.out), /^STOP ORACLE: mini:a B#\d+ \([^)]*\) op 1 field 0 got 1\.0000000000000002 want 1$/);   // 1 + 2^-52 prints as 1.0000000000000002 (they differ at bit 0 only)
});
test('T3 D2n: field 1 (the second field) is compared too (out[1] one off, high word only)', () => {
    const r = oracle(miniGate({ bBody: 'out[0] = op; out[1] = (x[op & 7]) + 1;' }));
    assert.equal(r.status, 1, r.out.slice(-800));
    assert.match(stopLine(r.out), /^STOP ORACLE: mini:a B#\d+ \([^)]*\) op 0 field 1 got 1 want 0$/);
});

test('T3 D4f: an anchor that occurs TWICE in the frozen text -> STOP ANCHOR ... not unique (control: a unique anchor is clean)', () => {
    // an anchor must end with "{"; '(x, op, out) {' ends both kA's and kB's declaration, so it occurs twice in k.js
    const r = oracle(miniGate({ aAnchor: '(x, op, out) {' }));
    assert.equal(r.status, 1, r.out.slice(-800));
    assert.match(stopLine(r.out), /^STOP ANCHOR: .*A anchor: "\(x, op, out\) \{" not unique$/);
    const ok = oracle(miniGate({ aAnchor: 'function kA(x, op, out) {' }));
    assert.equal(ok.status, 0, ok.out.slice(-600));
});
test('T3 D4f: an anchor that occurs ZERO times -> STOP ANCHOR ... not unique', () => {
    const r = oracle(miniGate({ aAnchor: 'function kNope(x, op, out) {' }));
    assert.equal(r.status, 1, r.out.slice(-800));
    assert.match(stopLine(r.out), /^STOP ANCHOR: .*not unique$/);
});

// D4k: minWindow is an integer in [1, ops / 2] (ABGate.js header contract). ops = 64: 32 is the last legal value.
const HARNESS_MW = /^STOP HARNESS: spec: mini:a\.minWindow must be an integer in \[1, ops \/ 2\]$/;
for (const mw of [1, 31, 32]) {
    test('T3 D4k: ops 64, minWindow ' + mw + ' (inside [1, 32]) is accepted', () => {
        const r = oracle(miniGate({ minWindow: mw }));
        assert.equal(r.status, 0, r.out.slice(-800));
    });
}
for (const mw of [0, 33, 48, 64, 65]) {
    test('T3 D4k: ops 64, minWindow ' + mw + ' (outside [1, 32]) -> STOP HARNESS', () => {
        const r = oracle(miniGate({ minWindow: mw }));
        assert.equal(r.status, 1, r.out.slice(-800));
        assert.match(stopLine(r.out), HARNESS_MW);
    });
}

// D4l: foldOf must return an int32 (C-4 fold). The STOP is raised while the lane is built, before any run.
const NOT_INT32 = /^STOP HARNESS: mini:a: foldOf\(op 0\) = \S+ is not an int32$/;
for (const [name, expr] of [['a fraction (1.5)', '1.5'], ['2^31 (one above int32)', '2147483648'], ['-2^31 - 1 (one below int32)', '-2147483649'],
    ['2^32 + 5 (|0 wraps to 5)', '4294967301'], ['NaN', 'NaN']]) {
    test('T3 D4l: foldOf returning ' + name + ' -> STOP HARNESS ... is not an int32', () => {
        const r = oracle(miniGate({ foldOf: expr }));
        assert.equal(r.status, 1, r.out.slice(-800));
        assert.match(stopLine(r.out), NOT_INT32);
    });
}
// op 0 folds to the boundary value, every other op to its own field 0 (= op): the fold is not constant over ops, so the C-83
// M21 blind-foldOf STOP (a constant fold while the ref records differ) is not what stops the run.
for (const [name, expr] of [['2^31 - 1 (the largest int32)', '2147483647'], ['-2^31 (the smallest int32)', '-2147483648']]) {
    test('T3 D4l: foldOf returning ' + name + ' at op 0 (op k > 0 folds to k) is NOT refused as a non-int32 (it is a legal int32)', () => {
        const r = oracle(miniGate({ foldOf: '(rec[off] === 0 ? ' + expr + ' : rec[off] | 0)' }));
        assert.match(stopLine(r.out), /^STOP ORACLE: mini:a AA#\d+ fold \(oracle-only fold\): got -?\d+ want -?\d+$/, r.out.slice(-800));   // positive proof: past the int32 check, stopped at the later fold check
    });
}

// ---------------------------------------------------------------- T4 statistics + word edges, by source slice (C-60 G1)
const count = (t, s) => t.split(s).length - 1;
function fnText(head) {
    assert.equal(count(SRC, head), 1, head + ' found ' + count(SRC, head) + ' times (want 1)');
    const a = SRC.indexOf(head), z = SRC.indexOf('\n}\n', a);
    assert.ok(z > a, head + ' must close');
    return SRC.slice(a, z + 2);
}
const STATS = new Function('"use strict";\n' + fnText('function quant(sorted, p) {') + '\n' + fnText('function summarize(arr) {') + '\nreturn { quant, summarize };')();
// type-7 linear interpolation, h = (n - 1) p: q = s[floor h] + (h - floor h) (s[floor h + 1] - s[floor h]); worked by hand per row.
const Q_ROWS = [
    // [name, input, med, q1, q3]
    ['n = 11 (K) sorted 1..11: h = 5 / 2.5 / 7.5', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 6, 3.5, 8.5],
    ['n = 11 unsorted (reversed 11..1) sorts first', [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 6, 3.5, 8.5],
    ['n = 4 [1,2,3,4]: h = 1.5 / 0.75 / 2.25', [1, 2, 3, 4], 2.5, 1.75, 3.25],
    ['n = 5 unsorted [5,1,4,2,3]: h = 2 / 1 / 3', [5, 1, 4, 2, 3], 3, 2, 4],
    ['n = 5 skewed [1,1,1,1,100]: h = 2 / 1 / 3 (q3 is NOT the median, the max is NOT q3)', [1, 1, 1, 1, 100], 1, 1, 1],
    ['n = 5 [1,2,3,4,100]: q3 = 4, med = 3, q1 = 2', [1, 2, 3, 4, 100], 3, 2, 4],
    ['n = 1 [7]', [7], 7, 7, 7],
    ['n = 2 [10,20]: h = 0.5 / 0.25 / 0.75', [10, 20], 15, 12.5, 17.5],
    ['n = 3 [0,10,30]: h = 1 / 0.5 / 1.5', [0, 10, 30], 10, 5, 20],
];
for (const [name, input, med, q1, q3] of Q_ROWS) {
    test('T4 OM5 / D2k summarize: ' + name, () => {
        const s = STATS.summarize(input);
        assert.deepEqual([s.med, s.q1, s.q3], [med, q1, q3]);
    });
}
test('T4 summarize: a non-finite or non-number element -> all three NaN (fail closed); an empty input -> NaN', () => {
    for (const bad of [[1, NaN, 3], [1, Infinity], [1, '2', 3], [1, null], [1, undefined]]) {
        const s = STATS.summarize(bad);
        assert.ok(Number.isNaN(s.med) && Number.isNaN(s.q1) && Number.isNaN(s.q3), JSON.stringify(bad));
    }
    const e = STATS.summarize([]);
    assert.ok(Number.isNaN(e.med) && Number.isNaN(e.q1) && Number.isNaN(e.q3));
});
test('T4 summarize does not reorder its input', () => {
    const a = [3, 1, 2];
    STATS.summarize(a);
    assert.deepEqual(a, [3, 1, 2]);
});
test('T4 the band constants are the SPEC literals (C-5: lo 0.95, hi 1.05)', () => {
    assert.equal(AA_LO, 0.95);
    assert.equal(AA_HI, 1.05);
});
// C-5: FASTER = median < 0.95 AND q3 < 1; SLOWER = median > 1.05 AND q1 > 1; else WITHIN; a non-finite median is NONE.
// [med, q1, q3, word]: every comparator gets a row just inside and just outside, on the median and on the quartile.
const WORD_ROWS = [
    [1.0501, 1.0001, 1.2, 'SLOWER'], [1.05, 1.0001, 1.2, 'WITHIN'], [1.0499, 1.0001, 1.2, 'WITHIN'], [1.08, 1.01, 1.15, 'SLOWER'], [1.5, 1.2, 1.9, 'SLOWER'],
    [1.2, 1.0001, 1.3, 'SLOWER'], [1.2, 1, 1.3, 'WITHIN'], [1.2, 0.9999, 1.3, 'WITHIN'], [1.2, 1.01, 1.3, 'SLOWER'], [1.2, 1.0199, 1.3, 'SLOWER'],
    [0.9499, 0.8, 0.9999, 'FASTER'], [0.95, 0.8, 0.9999, 'WITHIN'], [0.9501, 0.8, 0.9999, 'WITHIN'], [0.92, 0.89, 0.99, 'FASTER'], [0.5, 0.4, 0.6, 'FASTER'],
    [0.9, 0.8, 0.9999, 'FASTER'], [0.93, 0.8, 0.9999, 'FASTER'],
    [0.9, 0.8, 1, 'WITHIN'], [0.9, 0.8, 1.0001, 'WITHIN'], [0.9, 0.8, 0.99, 'FASTER'],
    [1, 0.99, 1.01, 'WITHIN'], [NaN, 1, 1, 'NONE'], [Infinity, 1, 1, 'SLOWER'],
];
for (const fn of ['word', 'wordG']) {
    const f = new Function('AA_LO', 'AA_HI', '"use strict";\n' + fnText('function ' + fn + '(s) {') + '\nreturn ' + fn + ';')(0.95, 1.05);
    for (const [med, q1, q3, want] of WORD_ROWS) {
        if (med === Infinity) continue;   // +Infinity is not a measurement; not pinned
        test('T4 OM18 / OM19 ' + fn + '(med ' + med + ', q1 ' + q1 + ', q3 ' + q3 + ') = ' + want, () => {
            assert.equal(f({ med, q1, q3 }), want);
        });
    }
}

// ---------------------------------------------------------------- T5 allocBop on windows that are not 65536 (OM7)
// (MIN vs PEAK over the windows is pinned by producer.fx5b A1d, not here.)
// A child with the torture flags evaluates the sliced newSpaceUsed .. allocBop (heapAllUsed, HEAP_T0 .. HEAP_C / MEMU, SELF_CAP,
// allocWindow, allocBop(e, n, s1)) with its own consts; every call passes s1 = 0 (start 0 only). There is no clamp (FX-5B, C-90
// (2)): bN < b1 or a null window set reads Infinity, never 0. A run that only writes an Int32Array allocates nothing: the MIN
// whole-heap window of both reps counts is the same, so bytes per op = exactly 0 (bN - b1 = 0). A run that builds one
// 4-element array per op allocates at least the 4 element slots = 16 bytes per op (4 slots of at least 4 bytes each,
// with or without pointer compression: the bound used is 16). The result is
// per op, so it must not depend on the window n or on reps: n = 700 x reps 1, 1500 x reps 2 and 2100 x reps 3 agree within 10%.
const ALLOC_SLICE = SRC.slice(SRC.indexOf('function newSpaceUsed() {'), SRC.indexOf('\n}\n', SRC.indexOf('function allocBop(e, n, s1) {')) + 2);
const ALLOC_CONSTS = ['ALLOC_REPS', 'ALLOC_WINDOWS'].map((k) => { const m = new RegExp('^const ' + k + ' = (\\d+);', 'm').exec(SRC); assert.ok(m !== null, k); return 'const ' + k + ' = ' + m[1] + ';'; }).join('\n');
const ALLOC_CHILD = `
import { GCProfiler, getHeapSpaceStatistics } from 'node:v8';
const forceOpt = new Function('f', '%PrepareFunctionForOptimization(f); %OptimizeFunctionOnNextCall(f);');
const slice = JSON.parse(process.argv[1]);
const allocBop = new Function('GCProfiler', 'getHeapSpaceStatistics', 'forceOpt', slice.consts + '\\n' + slice.text + '\\nreturn allocBop;')(GCProfiler, getHeapSpaceStatistics, forceOpt);
const quiet = (st) => ({ run(s, start, n, reps) { let acc = 0; for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { s.a[i & 7] = i; acc = (acc + s.a[i & 7]) | 0; } return acc; }, state: { a: new Int32Array(8) }, reps: st });
const heavy = (st) => ({ run(s, start, n, reps) { for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { s.keep = [i, i + 1, i + 2, i + 3]; } return s.keep.length; }, state: { keep: null }, reps: st });
allocBop(heavy(1), 700, 0);   // warm-up, unrecorded: the first heavy call runs at a lower tier
const out = { quiet1000: allocBop(quiet(1), 1000, 0), quiet3000x2: allocBop(quiet(2), 3000, 0), heavy700x1: allocBop(heavy(1), 700, 0), heavy1500x2: allocBop(heavy(2), 1500, 0), heavy2100x3: allocBop(heavy(3), 2100, 0) };
process.stdout.write('@@ALLOC ' + JSON.stringify(out) + '\\n');
`;
test('T5 OM7 allocBop: 0 for a non-allocating run, >= 16 B/op for a 4-slot array per op, independent of n and reps', () => {
    assert.ok(ALLOC_SLICE.startsWith('function newSpaceUsed') && ALLOC_SLICE.includes('function heapAllUsed') && ALLOC_SLICE.includes('const SELF_CAP')
        && ALLOC_SLICE.includes('function allocWindow') && ALLOC_SLICE.includes('function allocBop(e, n, s1) {'), 'the slice holds the whole allocation block');
    const r = spawnSync(process.execPath, [...FLAGS, '--import', TRAP, '--input-type=module', '-e', ALLOC_CHILD, JSON.stringify({ consts: ALLOC_CONSTS, text: ALLOC_SLICE })],
        { encoding: 'utf8', env: cleanEnv(), timeout: 120000 });
    const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@ALLOC '));
    assert.ok(line !== undefined, 'child gave no result (status ' + r.status + '): ' + (r.stderr || '').slice(0, 600));
    const o = JSON.parse(line.slice(8).replace(/null/g, '"inf"'));
    assert.equal(o.quiet1000, 0, 'a non-allocating run reads exactly 0 B/op');
    assert.equal(o.quiet3000x2, 0);
    for (const k of ['heavy700x1', 'heavy1500x2', 'heavy2100x3']) {
        assert.ok(typeof o[k] === 'number' && o[k] >= 16 && o[k] < 4096, k + ' = ' + o[k] + ' B/op (want >= 16, a 4-slot array per op)');
    }
    for (const k of ['heavy1500x2', 'heavy2100x3']) assert.ok(Math.abs(o[k] - o.heavy700x1) <= 0.1 * o.heavy700x1, k + ' = ' + o[k] + ' vs heavy700x1 = ' + o.heavy700x1 + ' (per-op, window-independent)');
});

// ---------------------------------------------------------------- T6 judge word edges (OM18 / OM19), both sides of each edge
// A synthetic TOOL log, K = 11, C = 3 (as test/judge.rows.test.mjs): x:f gated FASTER, x:s gated SLOWER, x:w gated WITHIN. Each
// row sets ONE lane's printed B/A quartiles and its printed word; the rest of the log is the clean PASS log.
const K = 11, C = 3, IDS = ['x:f', 'x:s', 'x:w'];
const GATED = { 'x:f': 'FASTER', 'x:s': 'SLOWER', 'x:w': 'WITHIN' };
const SHAPE = [['ops', '1024,1024,1024'], ['minWindow', '64,64,64']];
const SHA = 'ab'.repeat(32);
const SPEC = () => judgeSpec({ laneIds: IDS, gated: GATED, shape: SHAPE, K, C, laneSha: SHA });
const head = 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6.202.34-node.28 cpu Synthetic CPU K=' + K + ' C=' + C +
    SHAPE.map(([k, v]) => ' ' + k + '=' + v).join('') + ' inject=null';
const specLine = 'HEADER spec synth-spec lane-file /synthetic/lane.mjs lane-sha256=' + SHA + ' transform=k.js:edited | tool /synthetic/ABGate.js sha256 ' +
    createHash('sha256').update(readFileSync(ABGATE)).digest('hex').slice(0, 8);   // FX-4B (C-75): the tool's own sha, read here
// FX-4B (C-75): the one HEADER GATED line, as runGate prints it (spec order), after the HEADER spec / HEADER frozen lines
const GATED_LINE = 'HEADER GATED ' + Object.keys(GATED).map((id) => id + '=' + GATED[id]).join(' ') + '; every other lane REPORTED';
const FROZEN = 'HEADER frozen k.js /synthetic/frozen/k.js sha256 00000000 ok; live not bound (frozen only)';
const CONTROL = 'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok';
const PROV_S = 'PROV start 2026-11-24T05:59:30.367Z load 1.61 1.63 1.79 busy-node [] quiet-lock quiet';
const PROV_E = 'PROV end 2026-11-24T05:59:31.075Z load 1.61 1.63 1.79 busy-node [] quiet-lock quiet';
const BOP4 = 'A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000';
// FX-4B (C-74): K RAW values whose type-7 med / q1 / q3 ARE the RESULT stat text's, by construction (never ABGate's quantiles):
// type 7 reads sorted x[floor(h)], x[floor(h) + 1], h = (n - 1) p; K = 11 -> q1 on x0..x3 (h = 2.5), med x4..x6 (h = 5), q3 x7..x10
// (h = 7.5). Every EDGE_ROWS / CLEAN stat is finite and ordered, so the RAW columns agree with RESULT on every row
const blocks = (t, n) => {
    const [med, q1, q3] = /^(\d+\.\d+)\[(\d+\.\d+)\.\.(\d+\.\d+)\]$/.exec(t).slice(1).map(Number);
    const i1 = Math.floor((n - 1) / 4) + 1, i3 = Math.floor(3 * (n - 1) / 4);
    return Array.from({ length: n }, (_, i) => (i <= i1 ? q1 : i >= i3 ? q3 : med).toFixed(4)).join(',');
};
function laneLines(id, ba, word) {
    const lead = Number(ba.slice(0, ba.indexOf('[')));
    return ['SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes', 'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0',   // FX-4 (C-73)
        'RESULT lane=' + id + (GATED[id] ? ' (gated)' : ' (reported)') + ' A=1.00[1.00..1.00] B=1.00[1.00..1.00] ns/op B/A=' + ba +
        ' word=' + word + ' B-A=0.00[0.00..0.00]ns aa=1.000[0.990..1.010] slow=2.000[1.900..2.100] ab=n/a B/AB=n/a wordAB=n/a bop=' + BOP4 +
        ' win=1 reps=A:1,B:1 spin=16 warm=1',
    'RAW lane=' + id + ' B/A=' + blocks(ba, K) + ' AA=' + blocks('1.000[0.990..1.010]', K) + ' SLOW=' + blocks('2.000[1.900..2.100]', K),
    'WARM lane=' + id + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=' + lead.toFixed(4) + ' AA/A=1.0000 SLOW/A=2.0000'];
}
const CLEAN = { 'x:f': ['0.500[0.490..0.510]', 'FASTER'], 'x:s': ['1.500[1.490..1.510]', 'SLOWER'], 'x:w': ['1.000[0.990..1.010]', 'WITHIN'] };
const log = (id, ba, word) => [head, specLine, FROZEN, GATED_LINE, PROV_S, CONTROL, ...IDS.flatMap((i) => laneLines(i, ...(i === id ? [ba, word] : CLEAN[i]))), PROV_E];
test('T6 control: the clean synthetic log reads PASS (exit 0), so every row below can go green', () => {
    const v = verdictOf(SPEC(), log('x:w', ...CLEAN['x:w']));
    assert.equal(v.code, 0, v.text);
    assert.ok(v.text.startsWith('VERDICT PASS gated=3/3'), v.text);
});
// [lane, B/A text, printed word, exit code, verdict prefix]. C-5 words per edge; a printed word that disagrees with the judge's
// own recomputation is NO VERDICT (C-54); a clean lane whose word is not its GATED word is a FINDING (C-15, exit 3).
const PASS = [0, 'VERDICT PASS gated=3/3'], FIND = [3, 'VERDICT FINDING'], NOV = [2, 'VERDICT NO VERDICT'];
const EDGE_ROWS = [
    // FASTER edge on the median (0.95): just inside 0.949, just outside 0.951 (and 0.92 / 0.93, between the real edge and OM19's 0.90)
    ['x:f', '0.949[0.900..0.990]', 'FASTER', ...PASS],
    ['x:f', '0.930[0.900..0.990]', 'FASTER', ...PASS],
    ['x:f', '0.920[0.890..0.990]', 'FASTER', ...PASS],
    ['x:f', '0.951[0.900..0.990]', 'WITHIN', ...FIND],
    ['x:f', '0.951[0.900..0.990]', 'FASTER', ...NOV],
    ['x:f', '0.949[0.900..0.990]', 'WITHIN', ...NOV],
    ['x:w', '0.951[0.900..0.990]', 'WITHIN', ...PASS],
    ['x:w', '0.949[0.900..0.990]', 'FASTER', ...FIND],
    // FASTER edge on q3 (1): just inside 0.999, just outside 1.001
    ['x:f', '0.920[0.890..0.999]', 'FASTER', ...PASS],
    ['x:f', '0.920[0.890..1.001]', 'WITHIN', ...FIND],
    ['x:f', '0.920[0.890..1.001]', 'FASTER', ...NOV],
    ['x:w', '0.920[0.890..1.001]', 'WITHIN', ...PASS],
    // SLOWER edge on the median (1.05): just inside 1.051, just outside 1.049 (and 1.08, between the edge and OM18's q1 1.02 rows)
    ['x:s', '1.051[1.010..1.200]', 'SLOWER', ...PASS],
    ['x:s', '1.080[1.010..1.150]', 'SLOWER', ...PASS],
    ['x:s', '1.049[1.010..1.200]', 'WITHIN', ...FIND],
    ['x:s', '1.049[1.010..1.200]', 'SLOWER', ...NOV],
    ['x:w', '1.049[1.010..1.200]', 'WITHIN', ...PASS],
    ['x:w', '1.051[1.010..1.200]', 'SLOWER', ...FIND],
    // SLOWER edge on q1 (1): just inside 1.001 and 1.010 (OM18 moves the edge to 1.02), just outside 0.999
    ['x:s', '1.080[1.001..1.150]', 'SLOWER', ...PASS],
    ['x:s', '1.080[1.010..1.150]', 'SLOWER', ...PASS],
    ['x:s', '1.080[0.999..1.150]', 'WITHIN', ...FIND],
    ['x:s', '1.080[0.999..1.150]', 'SLOWER', ...NOV],
    ['x:s', '1.080[1.010..1.150]', 'WITHIN', ...NOV],
    ['x:w', '1.080[0.999..1.150]', 'WITHIN', ...PASS],
    ['x:w', '1.080[1.010..1.150]', 'SLOWER', ...FIND],
];
for (const [id, ba, word, code, pre] of EDGE_ROWS) {
    test('T6 OM18 / OM19 judge row: ' + id + ' (gated ' + GATED[id] + ') B/A ' + ba + ' printed ' + word + ' -> exit ' + code, () => {
        const v = verdictOf(SPEC(), log(id, ba, word));
        assert.equal(v.code, code, v.text);
        assert.ok(v.text.startsWith(pre), v.text);
    });
}

// ---------------------------------------------------------------- T7 FX-2 (C-83): checks a mutant must reach through a row
// M5 belt: copyView copies every view and STOPs a copy that still shares the lane data's ArrayBuffer. A correct copy never
// shares, so the belt is reached from a gate whose data member's OWN slice() returns the source itself (or a view of it): the
// tool's v.slice() then hands back shared memory. Expected (SPEC C-83 / ABGate.js copyView comment): STOP HARNESS naming the
// member, before any clock read. On 9863cc6 (no belt) the shared copy is used silently: exit 0 (red there, an FX-2 row).
const BELT = /^STOP HARNESS: lane data\.y: the per-copy copy shares the lane data's buffer \(no copy made\)$/;
for (const [name, slice] of [['returns the source itself', 'function () { return this; }'], ['returns a subarray (a view of the same buffer)', 'function () { return this.subarray(0); }']]) {
    test('T7 M5 belt: a Float64Array data member whose own slice() ' + name + ' -> exit 1 STOP HARNESS data.y shares the buffer', () => {
        const r = oracle(miniGate({ dataExtra: 'y: Object.defineProperty(new Float64Array(4), \'slice\', { value: ' + slice + ' })' }));
        assert.equal(r.status, 1, r.out.slice(-800));
        assert.match(stopLine(r.out), BELT);
        assert.ok(!/CLOCK-TRAP/.test(r.out), 'no clock read');
    });
}
test('T7 M5 belt control: a Float64Array data member with the built-in slice() is clean (the belt does not fire on a real copy)', () => {
    const r = oracle(miniGate({ dataExtra: 'y: new Float64Array(4)' }));
    assert.equal(r.status, 0, r.out.slice(-800));
});
// M15: judgeSpec refuses the lane id __proto__ (a gated / per-lane map keyed by it would write the prototype slot).
const JSPEC = (ids, gated) => ({ laneIds: ids, gated, shape: [['ops', ids.map(() => 1024).join(',')], ['minWindow', ids.map(() => 64).join(',')]], K: 11, C: 3, laneSha: SHA });
test('T7 M15: judgeSpec throws for the lane id __proto__ (own gated key, JSON-parsed), naming the id', () => {
    assert.throws(() => judgeSpec(JSPEC(['__proto__'], JSON.parse('{"__proto__":"WITHIN"}'))), /lane id "__proto__" bad or duplicated/);
    assert.throws(() => judgeSpec(JSPEC(['x:a', '__proto__'], { 'x:a': 'WITHIN' })), /lane id "__proto__" bad or duplicated/);
});
test('T7 M15 control: judgeSpec accepts a lane id that merely contains proto (x:__proto__x)', () => {
    assert.doesNotThrow(() => judgeSpec(JSPEC(['x:__proto__x'], { 'x:__proto__x': 'WITHIN' })));
});
