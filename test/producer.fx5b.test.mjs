// test/producer.fx5b.test.mjs -- FX-5B batch B3a, REAL-HEAP slice rows (plan-FX5B-v1 TASK 6 + ASSERTIONS A1 / A2; plan-FX5B-v2-delta
// ASSERTIONS A1, DELTA-4 items 2 / 3, DELTA-5 items 5 / 6 / 7). MIT (c) Zahary Shinikchiev.
// DETERMINISTIC: no clock read. The tool under test is env AB_GATE_TOOL (default <repo>/ABGate.js); the frozen "before" build is
// test/fixtures/fx5b/frozen-dd97de33/ABGate.js (a copy of .handoff/frozen/pre-FX5B-48873fc/ABGate.js, dd97de33): run this file with
// AB_GATE_TOOL=<that copy> for the red check.
// Expected values are the plan's LITERALS (1/64 floor, 8.01171875 / 0.01171875, the f315b9fe PEAK table categories, 0 / 1 voids, 31 /
// NaN), never a run of the implementation. Pin categories (0 / Infinity / finite >= 1/64), not byte values, except the A1f literals.
// The A1f literals and the A1d teeth table are NODE-26 pins (PIN: major exactly 26). Any other major runs an invariant instead, never a
// skip (Q-CIFIX-FX5B (c), 2026-12-27): A1f ab === ab-swap, ab - ab-swap-ctl === 8 exactly, 0 < ab-swap-ctl <= 1/64; A1d teeth >= 1 of the
// 32 PEAK cells finite >= 1/64 or Infinity. Why: CI run 52033352218 (node v22.24.0) read ab = ab-swap = 8.0107421875, ab-swap-ctl = 0.0107421875, and on
// macos the PEAK cell `b64 s1=0 k=2` = 0 (table: inf).
// Children run under the tool's REQUIRED_FLAGS (without them real-heap rows read Infinity / +2.67 B/op under parallel load, b39).
// Children: test/fixtures/fx5b/slice.mjs under the tool's REQUIRED_FLAGS: it slices newSpaceUsed .. allocBop out of the
// build and runs it on the REAL getHeapSpaceStatistics / GCProfiler. Stubbed-stats A1b rows (negative window, bN < b1, miss-T0, w0 /
// gc) belong to the sibling B3s file; "term grown alone" rows are stubbed there too (the real-heap terms are covered here by the
// Array(20000) -> new_large_object_space row and the ArrayBuffer -> arrayBuffers row).
// Rows (id: expectation on the shipped build; frozen = red unless marked control):
//   A1a zero 0 (control) | n0 Infinity (frozen NaN) | Array(20000) per 16384 ops >= 1/64 (frozen < 1/64) | ArrayBuffer(65536) per 8192
//   ops >= 1/64 | start > 0 only: s1 64 >= 1/64, s1 0 reads 0 (control)
//   A1c Symbol() per op >= 1/64 (frozen 0)
//   A1d 32 cells b64 / b160 x s1 {0, 1} x k 0..7 all 0 on the shipped build (control: frozen reads 0 too, delta-4 item 2); teeth: the
//       in-test PEAK variant reads the f315b9fe table on node 26, >= 1 finite-or-inf cell on any other major (no frozen must-fail: the PEAK variant anchor is absent -> red)
//   A1f node 26: ab 8.01171875 / ab-swap 8.01171875 / ab-swap-ctl 0.01171875; any other major: ab === ab-swap === ctl + 8, ctl in (0, 1/64]
//       (frozen: all three equal (node 26: 0.01171875), difference 0: ab and ab-swap red under both pins, ab-swap-ctl control)
//   A2  push slice: win.bytes {0, -0} -> 0 voids; {1, -8, NaN, 120} -> 1 (frozen: anchor absent); verdictOf on a clean synthetic log +
//       RETAINED before / after PROV end -> 0; control: a RESULT copy after PROV end -> 2. The judge log builders in the other suites are
//       file-local, so the minimal one-lane log is built here from the line grammar of ABGate.js (HEADER / PROV / SETTLE / WINDOW / RESULT / RAW / WARM).
//   A2b the two RETAINED read lines sliced at their single-match anchors: stub [1, 2, 4, 8, 16] returning 0 -> 31; [-1, 7, -1, 9, 11]
//       returning -1 -> NaN (frozen: anchor count 0)
//   A2c (DELTA-5 follow-up, REVIEW-B2b-r1 s1Call): the runLane B/op loop (`const bop = {};` .. the bop max line, holding
//       `const b = allocBop(e, n, starts[1]);`, count 1): a recording stub sees s1 401 and n 1024 for both entries, starts [7, 401, 9]
//       (frozen: s1 undefined, then anchor count 0); roundStart(L, 0) >= 1 and
//       = 39313 & (NQ - 1) for NQ 2^1 .. 2^20, NQ 512 -> 401 (frozen: control, same line)
// Red / green record: .handoff/evidence/fx5b/b3/b3a-live.r{1,2,3}.log (green on 699cac7f), b3a-frozen.log (frozen dd97de33); b2c: .handoff/evidence/fx5b/b2c/{live.r1,live.r2,frozen}.log.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const SLICE = join(ROOT, 'test', 'fixtures', 'fx5b', 'slice.mjs');
const { REQUIRED_FLAGS: FLAGS } = await import(pathToFileURL(TOOL).href);
const SRC = readFileSync(TOOL, 'utf8');
const FLOOR = 1 / 64;   // ALLOC_MAX
const NODE_MAJOR = Number(process.versions.node.split('.')[0]);
const PIN = NODE_MAJOR === 26;   // the A1f literals and the A1d teeth table; any other major (27 too) runs the invariants
const OFF = ' (off node 26: invariant pin, Q-CIFIX-FX5B (c))';

const cleanEnv = () => { const e = { ...process.env }; delete e.AB_GATE_INJECT; delete e.GITHUB_ACTIONS; delete e.QUIET_LOCK_HOST; return e; };
const count = (t, s) => t.split(s).length - 1;
function sliceRows(toolPath) {
    const r = spawnSync(process.execPath, [...FLAGS, SLICE, toolPath], { encoding: 'utf8', env: cleanEnv(), timeout: 120000 });
    const rows = new Map();
    for (const l of (r.stdout || '').split('\n')) {
        if (!l.startsWith('@@MS ')) continue;
        const o = JSON.parse(l.slice(5));
        rows.set(o.row, o.bop === 'Infinity' ? Infinity : (o.bop === 'NaN' ? NaN : o.bop));
    }
    assert.ok((r.stdout || '').includes('@@MS-END'), 'slice child did not finish (status ' + r.status + '): ' + (r.stderr || '').slice(0, 600));
    return rows;
}
const main = sliceRows(TOOL);   // one child for every shipped-build row
const row = (m, k) => { assert.ok(m.has(k), 'row ' + k + ' missing'); return m.get(k); };
const cat = (v) => (v === 0 ? 'zero' : v === Infinity ? 'inf' : (Number.isFinite(v) && v >= FLOOR ? 'finite' : 'other:' + v));

// ============================================================ A1a (DETERMINISTIC)
test('A1a zero: a non-allocating entry reads exactly 0', () => {   // (control)
    assert.equal(row(main, 'zero'), 0);
});
test('A1a n0: allocBop(e, 0, 0) on the zero entry -> Infinity (never NaN; DELTA-5 item 7)', () => {
    assert.equal(row(main, 'n0'), Infinity);
});
test('A1a new Array(20000) per 16384 op-calls (every window) reads >= 1/64', () => {
    const v = row(main, 'arr20000');
    assert.ok(Number.isFinite(v) && v >= FLOOR, 'arr20000 = ' + v);
});
test('A1a new ArrayBuffer(65536) per 8192 op-calls reads >= 1/64 (arrayBuffers term)', () => {
    const v = row(main, 'abuf');
    assert.ok(Number.isFinite(v) && v >= FLOOR, 'abuf = ' + v);
});
test('A1a allocates only when start > 0: starts {0, 64} read >= 1/64', () => {
    const v = row(main, 'start-s64');
    assert.ok(Number.isFinite(v) && v >= FLOOR, 'start-s64 = ' + v);
});
test('A1a allocates only when start > 0: starts [0] alone read exactly 0', () => {   // (control)
    assert.equal(row(main, 'start-s0'), 0);
});

// ============================================================ A1c
test('A1c Symbol() per op reads >= 1/64', () => {
    const v = row(main, 'sym');
    assert.ok(Number.isFinite(v) && v >= FLOOR, 'sym = ' + v);
});

// ============================================================ A1d (Q-S5-PEAK (b) boundary row, 32 cells)
const CELLS = [];
for (const b of ['b64', 'b160']) for (const s1 of [0, 1]) for (let k = 0; k < 8; k++) CELLS.push({ key: 'cell ' + b + ' s1=' + s1 + ' k=' + k, b, s1, k });
test('A1d (' + CELLS.length + ' cells b64 / b160 x s1 {0, 1} x k 0..7): every cell reads 0 (the MIN reader: a period-8 burst misses >= 3 of the 4 valid windows)', () => {   // (control: the frozen build reads 0 too)
    assert.equal(CELLS.length, 32);
    const bad = CELLS.filter((c) => row(main, c.key) !== 0).map((c) => c.key + ' = ' + main.get(c.key));
    assert.deepEqual(bad, []);
});
// f315b9fe table (plan-FX5B-v2-delta DELTA-4 item 2): s1 = 0 finite at k {0, 6, 7}, Infinity at {2, 3, 4}, 0 at {1, 5};
// s1 = 1 finite at {0, 1, 6, 7}, Infinity at {2, 3, 4, 5}
const PEAK_WANT = (s1, k) => (s1 === 0 ? ([0, 6, 7].includes(k) ? 'finite' : [2, 3, 4].includes(k) ? 'inf' : 'zero') : ([0, 1, 6, 7].includes(k) ? 'finite' : 'inf'));
test('A1d teeth: the in-test PEAK variant (`if (d > min) min = d;`) reads ' + (PIN ? 'the f315b9fe table in all 32 cells (node 26 table)' : 'finite >= 1/64 or Infinity in >= 1 of the 32 cells' + OFF), () => {
    const anchor = 'if (min < 0 || d < min) min = d;';
    assert.equal(count(SRC, anchor), 1, 'MIN line anchor found ' + count(SRC, anchor) + ' times (want 1)');
    const dir = mkdtempSync(join(tmpdir(), 'fx5b-peak-'));
    try {
        const f = join(dir, 'ABGate.peak.js');
        writeFileSync(f, SRC.replace(anchor, 'if (d > min) min = d;'));
        const peak = sliceRows(f);
        if (!PIN) {
            const hot = CELLS.filter((c) => { const k = cat(row(peak, c.key)); return k === 'finite' || k === 'inf'; });   // NaN / sub-floor never count
            assert.ok(hot.length >= 1, 'no PEAK cell reads finite >= 1/64 or Infinity; read: ' + CELLS.map((c) => c.key + ' = ' + cat(peak.get(c.key))).join(', '));
            return;
        }
        const bad = CELLS.filter((c) => cat(row(peak, c.key)) !== PEAK_WANT(c.s1, c.k)).map((c) => c.key + ' = ' + peak.get(c.key) + ' (want ' + PEAK_WANT(c.s1, c.k) + ')');
        assert.deepEqual(bad, []);
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ============================================================ A1f (Q-FX5B-MEMU (a))
const a1f = () => ({ ab: row(main, 'ab'), swap: row(main, 'ab-swap'), ctl: row(main, 'ab-swap-ctl') });
const a1fRead = (v) => 'read ab = ' + v.ab + ', ab-swap = ' + v.swap + ', ab-swap-ctl = ' + v.ctl;
test('A1f ab: ArrayBuffer row reads ' + (PIN ? '8.01171875 (8 B/op + the ArrayBuffer object, 96 B / 8192; node 26 literal)' : 'ctl + 8 exactly' + OFF), () => {
    const v = a1f();
    if (PIN) assert.equal(v.ab, 8.01171875, a1fRead(v));
    else assert.equal(v.ab - v.ctl, 8, 'ab - ab-swap-ctl = ' + (v.ab - v.ctl) + ' (want 8); ' + a1fRead(v));
});
test('A1f ab-swap: process.memoryUsage swapped AFTER the slice is evaluated still reads ' + (PIN ? '8.01171875 (node 26 literal)' : 'ab, = ctl + 8 exactly' + OFF), () => {
    const v = a1f();
    if (PIN) assert.equal(v.swap, 8.01171875, a1fRead(v));
    else {
        assert.equal(v.swap, v.ab, 'ab-swap !== ab; ' + a1fRead(v));
        assert.equal(v.swap - v.ctl, 8, 'ab-swap - ab-swap-ctl = ' + (v.swap - v.ctl) + ' (want 8); ' + a1fRead(v));
    }
});
test('A1f ab-swap-ctl: the slice evaluated AFTER the swap captures the stub and reads ' + (PIN ? '0.01171875 (node 26 literal)' : 'in (0, 1/64]' + OFF), () => {   // (control)
    const v = a1f();
    if (PIN) assert.equal(v.ctl, 0.01171875, a1fRead(v));
    else assert.ok(Number.isFinite(v.ctl) && v.ctl > 0 && v.ctl <= FLOOR, 'ab-swap-ctl = ' + v.ctl + ' (want 0 < ctl <= 1/64); ' + a1fRead(v));
});

// ============================================================ A2 (push slice, DELTA-5 item 5)
function lineAt(anchor) {   // the whole source line holding the single-match anchor
    assert.equal(count(SRC, anchor), 1, 'anchor ' + JSON.stringify(anchor) + ' found ' + count(SRC, anchor) + ' times (want 1)');
    const i = SRC.indexOf(anchor), a = SRC.lastIndexOf('\n', i) + 1, z = SRC.indexOf('\n', i);
    return SRC.slice(a, z < 0 ? SRC.length : z).trim();
}
function voidsFor(bytes) {
    const voids = [];
    new Function('win', 'voids', lineAt("voids.push('WINDOW-BYTES")).call(null, { bytes }, voids);
    return voids;
}
for (const b of [0, -0]) test('A2 push slice: win.bytes ' + (Object.is(b, -0) ? '-0' : '0') + ' -> 0 voids', () => {
    assert.equal(voidsFor(b).length, 0);
});
for (const b of [1, -8, NaN, 120]) test('A2 push slice: win.bytes ' + b + ' -> exactly 1 void', () => {
    const v = voidsFor(b);
    assert.equal(v.length, 1, JSON.stringify(v));
    assert.ok(v[0].startsWith('WINDOW-BYTES '), v[0]);
});

// verdictOf on a clean one-lane synthetic log (x:w gated WITHIN, K = 11, C = 3), written from ABGate.js's line grammar
const { judgeSpec, verdictOf } = await import(pathToFileURL(TOOL).href);
const K = 11, C = 3, ID = 'x:w', SHA = 'ab'.repeat(32);
const SP = () => judgeSpec({ laneIds: [ID], gated: { [ID]: 'WITHIN' }, shape: [['ops', '1024'], ['minWindow', '64']], K, C, laneSha: SHA });
const prov = (tag) => 'PROV ' + tag + ' 2026-01-01T00:00:00.000Z load 0.00 0.00 0.00 busy-node [] quiet-lock synthetic';
const BA = '1.000[0.990..1.010]', AA = '1.000[0.990..1.010]', SLOW = '2.000[1.900..2.100]';
const rawFor = (t) => { const m = /^([\d.]+)\[([\d.]+)\.\.([\d.]+)\]$/.exec(t); const i1 = Math.floor((K - 1) / 4) + 1, i3 = Math.floor(3 * (K - 1) / 4);
    return Array.from({ length: K }, (_, i) => Number(i <= i1 ? m[2] : i >= i3 ? m[3] : m[1]).toFixed(4)).join(','); };
const RESULT = 'RESULT lane=' + ID + ' (gated) A=1.00[1.00..1.00] B=1.00[1.00..1.00] ns/op B/A=' + BA + ' word=WITHIN B-A=0.00[0.00..0.00]ns aa=' + AA + ' slow=' + SLOW +
    ' ab=n/a B/AB=n/a wordAB=n/a bop=A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000 win=1 reps=A:1,B:1 spin=16 warm=1';
const RETAINED = 'RETAINED lane=' + ID + ' bytes=0';
const CLEAN = () => [
    'HEADER rung=ALL TIMED node v0.0.0 arch synthetic v8 0.0 cpu Synthetic CPU K=' + K + ' C=' + C + ' ops=1024 minWindow=64 inject=null',
    'HEADER spec synth lane-file synthetic lane-sha256=' + SHA + ' transform=k.js:edited | tool synthetic sha256 00000000',
    'HEADER frozen k.js synthetic sha256 00000000 ok; live not bound (frozen only)',
    'HEADER GATED ' + ID + '=WITHIN; every other lane REPORTED',
    prov('start'), 'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok',
    'SETTLE lane=' + ID + ' passes=1 pass-bytes=0 settled=yes', 'WINDOW lane=' + ID + ' tool-bytes=0 scavenges=0', RESULT,
    'RAW lane=' + ID + ' B/A=' + rawFor(BA) + ' AA=' + rawFor(AA) + ' SLOW=' + rawFor(SLOW),
    'WARM lane=' + ID + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0000 AA/A=1.0000 SLOW/A=2.0000',
    prov('end')];
test('A2 judge: the clean synthetic log reads exit 0 (the log builder is sound)', () => {   // (control)
    const v = verdictOf(SP(), CLEAN());
    assert.equal(v.code, 0, v.text);
});
test('A2 judge: a RETAINED line before PROV end reads exit 0', () => {
    const c = CLEAN(); c.splice(c.length - 1, 0, RETAINED);
    const v = verdictOf(SP(), c);
    assert.equal(v.code, 0, v.text);
});
test('A2 judge: a RETAINED line after PROV end reads exit 0', () => {
    const v = verdictOf(SP(), [...CLEAN(), RETAINED]);
    assert.equal(v.code, 0, v.text);
});
test('A2 judge control: a RESULT copy after PROV end reads exit 2 (run shape)', () => {   // (control)
    const v = verdictOf(SP(), [...CLEAN(), RESULT]);
    assert.equal(v.code, 2, v.text);
});

// ============================================================ A2b (DELTA-5 item 6): the two RETAINED read lines
function retRead(anchor, pre, post, T, rv) {
    const body = pre + lineAt(anchor) + post;
    return new Function('heapAllUsed', 'RET_T', 'ret0', body)((t) => { for (let j = 0; j < 5; j++) t[j] = T[j]; return rv; }, new Float64Array(5), new Float64Array(1));
}
const ENTRY = 'ret0[0] = heapAllUsed(RET_T)', EXIT = 'const ret1 = heapAllUsed(RET_T)';
for (const [name, anchor, pre, post] of [['entry', ENTRY, '', '\nreturn ret0[0];'], ['exit', EXIT, '', '\nreturn ret1;']]) {
    test('A2b RETAINED ' + name + ' read: stub writes [1, 2, 4, 8, 16] and returns 0 -> 31', () => {
        assert.equal(retRead(anchor, pre, post, [1, 2, 4, 8, 16], 0), 31);
    });
    test('A2b RETAINED ' + name + ' read: stub writes [-1, 7, -1, 9, 11] and returns -1 -> NaN', () => {
        assert.ok(Number.isNaN(retRead(anchor, pre, post, [-1, 7, -1, 9, 11], -1)));
    });
}

// ============================================================ A2c (DELTA-5 follow-up, REVIEW-B2b-r1 s1Call option (a)): the runLane B/op loop
// passes starts[1] (the first timed round's start) to allocBop, never 0. Block = the `const bop = {};` line .. the line after the bop max
// line (both anchors single-match, present in every build, so the s1 mutant and the frozen build are evaluated, not refused); the row
// asserts the recorded s1 FIRST (mutant: 0, frozen dd97de33: undefined -> red on that assertion), then the starts[1] anchor count (1).
const BOP_HEAD = 'const bop = {};', BOP_CALL = 'const b = allocBop(e, n, starts[1]);', BOP_MAX = 'if (!(e.col in bop) || b > bop[e.col]) bop[e.col] = b;';
function bopBlock() {
    for (const a of [BOP_HEAD, BOP_MAX]) assert.equal(count(SRC, a), 1, 'anchor ' + JSON.stringify(a) + ' found ' + count(SRC, a) + ' times (want 1)');
    const s = SRC.lastIndexOf('\n', SRC.indexOf(BOP_HEAD)) + 1, m = SRC.indexOf('\n', SRC.indexOf(BOP_MAX)) + 1, z = SRC.indexOf('\n', m);
    const block = SRC.slice(s, z);
    assert.equal(count(block, 'allocBop('), 1, 'the block holds exactly one allocBop call');
    assert.equal(block.slice(block.lastIndexOf('\n') + 1).trim(), '}', 'the line after the bop max line closes the loop');
    return block;
}
test('A2c B/op loop: allocBop sees s1 = starts[1] = 401 (starts [7, 401, 9]) and n 1024 for both live entries', () => {
    const calls = [];
    const stub = (e, n, s1) => { calls.push([e.col, n, s1]); return e.col === 'A' ? 0.5 : 0.25; };
    const bop = new Function('allocBop', 'live', 'n', 'starts', bopBlock() + '\nreturn bop;')(stub, [{ col: 'A' }, { col: 'B' }], 1024, Int32Array.of(7, 401, 9));
    assert.deepEqual(calls, [['A', 1024, 401], ['B', 1024, 401]]);
    assert.deepEqual(bop, { A: 0.5, B: 0.25 });
    assert.equal(count(SRC, BOP_CALL), 1, 'anchor ' + JSON.stringify(BOP_CALL) + ' found ' + count(SRC, BOP_CALL) + ' times (want 1)');
    assert.equal(count(bopBlock(), BOP_CALL), 1, 'the starts[1] call is inside the B/op block');
});
test('A2c roundStart(L, 0) >= 1 for NQ = 2^1 .. 2^20 (39313 is odd), = 39313 & (NQ - 1); NQ 512 -> 401 (control: green on frozen)', () => {   // (frozen: control, same line)
    const roundStart = new Function(lineAt('const roundStart = ') + '\nreturn roundStart;')();
    for (let k = 1; k <= 20; k++) {
        const NQ = 2 ** k, s1 = roundStart({ NQ }, 0);
        assert.ok(s1 >= 1, 'NQ ' + NQ + ': ' + s1);
        assert.equal(s1, 39313 & (NQ - 1), 'NQ ' + NQ);
    }
    assert.equal(roundStart({ NQ: 2 }, 0), 1);
    assert.equal(roundStart({ NQ: 512 }, 0), 401);
});
