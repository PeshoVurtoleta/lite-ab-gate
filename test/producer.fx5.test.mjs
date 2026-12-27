// test/producer.fx5.test.mjs -- FX-5A batch B3 (plan-FX5A-v1 ASSERTIONS A1 / A2 / A3; SPEC C-85 / A48, C-77 P-9, C-70 M17, M22). MIT (c) Zahary Shinikchiev.
// DETERMINISTIC: every child is --oracle-only, --selftest-untimed, or a timed run under test/fixtures/workfloor/clock-trap.mjs
// (performance.now throws at the first read), so no timed number is read. A3 slices word / wordP / fmt / AA_LO / AA_HI from the tool SOURCE text.
// The tool under test is env AB_GATE_TOOL (default <repo>/ABGate.js): run it against the frozen build for the red check.
// Expected values are the plan ASSERTIONS' LITERALS and the STOP texts of plan TASKS 1-2, never a run of the implementation.
// Rows marked (control) pass on the frozen pre-FX5 build too; every other row is red there (no todo row: FX-5A landed).
// Fixtures: test/fixtures/fx5/ (k.js: kInto = anchored entry, kCopyInto = a correct copy; the state arg is ignored, so an old build exits 0).
// Red / green record: green on ABGate.js 624cae14, every non-control row red on the frozen 838cb01e (AB_GATE_TOOL=test/fixtures/fx5/frozen-838cb01e/ABGate.js):
// .handoff/evidence/fx5/b2-fx5-live.log / b2-fx5-frozen.log.
// The judge pair of A3 (verdictOf on a synthetic log) is NOT written: the log builders in the judge suites are file-local, not exported.
// FX-TF B2 (plan-FXTF-v1-delta1 TASK 9, A8; C-89): the frozen 838cb01e build hard-codes TF_BIT = 32, which is not the TurboFan bit of
// V8 < 14.1 (node 22 / 24), so there its armNatives STOPs CLASSIFIER before any lane. frozenTfSkip makes each frozen-control row a
// named NO VERDICT skip ONLY when all three hold: the child printed exactly one STOP line and it is the TF_BIT self-check STOP; this
// V8's forced-TF status word (test/fixtures/fxtf/v8fact.mjs, read once at load) has 0x40 set and 0x20 clear; the frozen file holds
// exactly one `const TF_BIT = 32;`. Any condition false (or an unknown fact) -> the row's own assertions run. Node 26 never skips.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { facts } from './fixtures/fxtf/common.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const FX5 = join(ROOT, 'test', 'fixtures', 'fx5');
const g = (n) => join(FX5, n + '.gate.mjs');
const TRAP = pathToFileURL(join(ROOT, 'test', 'fixtures', 'workfloor', 'clock-trap.mjs')).href;
const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];
const LANE = 'fx5:lane';
const SRC = readFileSync(TOOL, 'utf8');

const cleanEnv = () => { const e = { ...process.env }; delete e.AB_GATE_INJECT; delete e.GITHUB_ACTIONS; delete e.QUIET_LOCK_HOST; return e; };
function cli(gate, args, trap = false) {
    const pre = trap ? ['--import', TRAP] : [];
    const r = spawnSync(process.execPath, [...FLAGS, ...pre, TOOL, gate, ...args], { encoding: 'utf8', env: cleanEnv(), timeout: 300000 });
    return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const stops = (out) => out.split('\n').filter((l) => l.startsWith('STOP '));
// preClock = no HEADER rung= / PROV start / WINDOW lane= line, and no CLOCK-TRAP / CRASH (same notion as producer.contract.test.mjs)
function assertPreClock(r, what) {
    assert.ok(!/^(HEADER rung=|PROV start |CONTROL gc-window|WINDOW lane=)/m.test(r.out), what + ': a clock-side line was printed: ' + r.out.slice(0, 300));
    assert.ok(!/CLOCK-TRAP|^CRASH/m.test(r.out), what + ': clock read / CRASH: ' + r.out.slice(0, 300));
}
const ANCHOR_RE = new RegExp('^STOP ANCHOR: ' + LANE + ' B: run\\(\\) returned the reference fold');
function assertReach(r, what) {
    assert.equal(r.status, 1, what + ': ' + r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, what + ': exactly one STOP line: ' + JSON.stringify(s));
    assert.match(s[0], ANCHOR_RE);
    assertPreClock(r, what);
}

// ============================================================ A1 (P-9, C-77)
test('A1 P-9: reach-wrong, --oracle-only -> exit 1, one STOP ANCHOR "<lane> B: run() returned the reference fold", preClock', () => {
    assertReach(cli(g('reach-wrong'), ['--oracle-only']), '--oracle-only');
});
test('A1 P-9: reach-wrong, --run <lane> timed under the clock trap -> same STOP before any clock read', () => {
    assertReach(cli(g('reach-wrong'), ['--run', LANE], true), '--run under trap');
});
test('A1 P-9: reach-wrong, --selftest-untimed (takes a gate file, no other flag) -> same STOP, exit 1', () => {
    assertReach(cli(g('reach-wrong'), ['--selftest-untimed']), '--selftest-untimed');
});
// law 7: a run() throw in the probe copy is reached, never a STOP (control on the frozen build too; kills a 'throw = not reached' mutant)
test('A1 P-9 law 7: reach-throw (run() throws only when the entry wrote no record, i.e. only in the probe) --oracle-only -> exit 0, no STOP', () => {   // (control)
    const r = cli(g('reach-throw'), ['--oracle-only']);
    assert.equal(r.status, 0, r.out.slice(0, 500));
    assert.equal(stops(r.out).length, 0);
    assert.match(r.out, /-> clean$/m);
});
test('A1 P-9 control: reach-ok (B run() calls the anchored entry) --oracle-only -> exit 0, no STOP', () => {   // (control)
    const r = cli(g('reach-ok'), ['--oracle-only']);
    assert.equal(r.status, 0, r.out.slice(0, 500));
    assert.equal(stops(r.out).length, 0);
    assert.match(r.out, /-> clean$/m);
});

// ============================================================ A2 (M17, C-70)
// the probe's text (pre-clock, first setup() call of column A) and buildEntry's backstop text (<col>#<copy>) differ, so each row names its site
const M17_PROBE = 'STOP HARNESS: ' + LANE + ' A reach-probe: setup() returned a number (64); return an object holding it';
const M17_COPY_RE = new RegExp('^STOP HARNESS: ' + LANE + ' (A|B|AA|SLOW|AB)#\\d+: setup\\(\\) returned a number \\(64\\); return an object holding it$');
function assertM17(r, what) {
    assert.equal(r.status, 1, what + ': ' + r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, what + ': exactly one STOP line: ' + JSON.stringify(s));
    assert.equal(s[0], M17_PROBE);
    assertPreClock(r, what);
}
test('A2 M17: setup() { return 64; } --oracle-only -> exit 1, STOP HARNESS "setup() returned a number (64)", preClock', () => {
    assertM17(cli(g('setup-number'), ['--oracle-only']), '--oracle-only');
});
test('A2 M17: setup() { return 64; } --run <lane> under the clock trap -> same STOP HARNESS before any clock read', () => {
    assertM17(cli(g('setup-number'), ['--run', LANE], true), '--run under trap');
});
// backstop: the number appears on the 5th setup call only (global counter). --oracle-only calls setup() twice in the P-9 probe (A, B)
// before any buildEntry, so call 5 is a buildEntry copy: only the backstop sees it, and its STOP names <col>#<copy>, never
// 'reach-probe'. It fires after the HEADER (oracleLane), so no preClock assertion here (--oracle-only reads no clock anyway).
test('A2 M17 backstop: setup returns a number on its 5th call only -> exit 1, STOP HARNESS "<lane> <col>#<copy>: setup() returned a number (64)" from buildEntry', () => {
    const r = cli(g('setup-late-number'), ['--oracle-only']);
    assert.equal(r.status, 1, r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, 'exactly one STOP line: ' + JSON.stringify(s));
    assert.match(s[0], M17_COPY_RE);
    assert.ok(!s[0].includes('reach-probe'), s[0]);
});

// ============================================================ A3 (M22): word / wordP sliced from the tool source
const count = (t, s) => t.split(s).length - 1;
function block(head) {   // a top-level function text from its head to the closing '\n}\n'
    assert.equal(count(SRC, head), 1, head + ' found ' + count(SRC, head) + ' times (want 1)');
    const a = SRC.indexOf(head), z = SRC.indexOf('\n}\n', a);
    assert.ok(z > a, head + ' must close');
    return SRC.slice(a, z + 2);
}
function oneLine(name) {   // [export ]const <name> = ...; on one line
    const m = new RegExp('^(?:export )?(const ' + name + ' = .*;)$', 'm').exec(SRC);
    assert.ok(m !== null, 'const ' + name + ' one-liner not found');
    return m[1];
}
function wordPFn() {
    assert.ok(/\bwordP\b/.test(SRC), 'wordP does not exist in the tool source');
    const def = SRC.includes('function wordP(') ? block('function wordP(s) {') : oneLine('wordP');
    return new Function('"use strict";\n' + oneLine('AA_LO') + '\n' + oneLine('AA_HI') + '\n' + oneLine('fmt') + '\n' +
        block('function word(s) {') + '\n' + def + '\nreturn wordP;')();
}
// [med, q1, q3, word]: the printed 3-decimal text decides, so a median that PRINTS 1.050 / 0.950 is on the edge (WITHIN).
// AA_LO 0.95, AA_HI 1.05 (C-5). One row per comparator edge (law 8).
const WP_ROWS = [
    [1.0502, 1.02, 1.06, 'WITHIN'],   // prints 1.050: not > 1.05
    [1.0506, 1.02, 1.06, 'SLOWER'],   // prints 1.051
    [0.9496, 0.90, 0.98, 'WITHIN'],   // prints 0.950: not < 0.95
    [0.9494, 0.90, 0.98, 'FASTER'],   // prints 0.949
    [1.06, 1.0004, 1.07, 'WITHIN'],   // q1 prints 1.000: not > 1 (med 1.06 is outside the band)
    [0.94, 0.93, 0.9996, 'WITHIN'],   // q3 prints 1.000: not < 1 (med 0.94 is outside the band)
];
for (const [med, q1, q3, want] of WP_ROWS) {
    test('A3 M22 wordP(' + med + ', ' + q1 + ', ' + q3 + ') = ' + want, () => {
        assert.equal(wordPFn()({ med, q1, q3 }), want);
    });
}
test('A3 M22 source: runLane holds 0 bare word( calls and >= 1 wordP(', () => {
    const a = SRC.indexOf('async function runLane(');
    assert.ok(a >= 0, 'runLane not found');
    const z = SRC.indexOf('\n}\n', a);
    assert.ok(z > a);
    // line comments are dropped first: the frozen body has a comment that mentions '(the SAME word())', which is not a call
    const body = SRC.slice(a, z + 2).replace(/\/\/[^\n]*/g, '');
    const bare = body.match(/(?<![A-Za-z_$.])word\(/g) || [];
    assert.equal(bare.length, 0, 'bare word( calls in runLane: ' + bare.length);
    assert.ok(count(body, 'wordP(') >= 1, 'no wordP( call in runLane');
});

// ============================================================ C-80 (FX-5A TASK 5): the producer HEADER rule names the tier scope
const TIER = " Tier scope: run() of every column and the tool's timedRounds were in TurboFan; a kernel entry that is not inlined into run() is not tier-checked.";
test('C-80: the HEADER rule line holds the tier-scope sentence exactly once, right before " NO VERDICT is never a PASS."', () => {
    const r = cli(g('reach-ok'), ['--oracle-only']);
    assert.equal(r.status, 0, r.out.slice(0, 500));
    const rule = r.out.split('\n').filter((l) => l.startsWith('HEADER rule: '));
    assert.equal(rule.length, 1);
    assert.equal(rule[0].split(TIER).length - 1, 1, rule[0]);
    assert.ok(rule[0].endsWith(TIER + ' NO VERDICT is never a PASS.'), rule[0].slice(-300));
});

// ============================================================ FX-5A retry B3 (plan-FX5A-v2-delta TASK 8: A1 amended, A6, A8; SPEC C-77 / C-85, A51, A52)
const FROZEN = join(FX5, 'frozen-838cb01e', 'ABGate.js');   // 838cb01e, the pre-FX5 build (controls: exit 0); a tracked copy, never a .handoff/ path
test('frozen 838cb01e fixture copy: sha256 starts 838cb01e (a mismatch FAILS, never skips)', () => {   // (control)
    const sha = createHash('sha256').update(readFileSync(FROZEN)).digest('hex');
    assert.equal(sha.slice(0, 8), '838cb01e', sha);
});
// FX-TF B2 (delta1 TASK 9): the frozen-control skip. The V8 facts are read once at load; an erroring probe = null = never a skip.
const FROZEN_TEXT = readFileSync(FROZEN, 'utf8');
const TF_SELF_STOP = 'STOP CLASSIFIER: TF_BIT self-check failed';
function v8Facts() { try { return facts(); } catch { return null; } }
const V8F = v8Facts();
/** Pure: the named skip text for frozen row `row` when ALL three hold (out has exactly 1 STOP line = the TF_BIT self-check STOP; the
 *  facts' forced-TF word has 0x40 set and 0x20 clear; frozenText holds exactly one `const TF_BIT = 32;`), else null. */
function frozenTfSkipWhy(row, out, f, frozenText, version) {
    const s = stops(out);
    if (s.length !== 1 || s[0] !== TF_SELF_STOP) return null;
    if (f === null || typeof f !== 'object' || !Number.isInteger(f.tf) || (f.tf & 0x40) === 0 || (f.tf & 0x20) !== 0) return null;
    if (count(frozenText, 'const TF_BIT = 32;') !== 1) return null;
    return row + ' NO VERDICT: frozen 838cb01e TF_BIT = 32 is not this V8\'s TurboFan bit (V8 ' + f.v8 + ', forced-TF status 0x' + f.tf.toString(16) +
        '), so its armNatives STOPs CLASSIFIER; node ' + version;
}
/** Called right after a frozen child returns: true (and t.skip) when frozenTfSkipWhy names a skip, else false (the row's assertions run). */
function frozenTfSkip(t, r, row) {
    const why = frozenTfSkipWhy(row, r.out, V8F, FROZEN_TEXT, process.version);
    if (why === null) return false;
    t.skip(why);
    return true;
}
const FTS_OUT = TF_SELF_STOP + '\nVERDICT NO VERDICT (STOP CLASSIFIER) no spec loaded\n';
const FTS_F22 = { v8: '12.4.254.21-node.57', maglev: false, tf: 0x51 };
const FTS_FROZEN = 'let a = 1;\nconst TF_BIT = 32;\nlet b = 2;\n';
const FTS_ROWS = [
    ['both facts (one TF_BIT self-check STOP; tf 0x51: 0x40 set, 0x20 clear) -> skip', FTS_OUT, FTS_F22,
        "two-lane NO VERDICT: frozen 838cb01e TF_BIT = 32 is not this V8's TurboFan bit (V8 12.4.254.21-node.57, forced-TF status 0x51), so its armNatives STOPs CLASSIFIER; node v22.23.5"],
    ['tf 0x29 (node 26: 0x20 set) -> no skip', FTS_OUT, { v8: '14.6.202.34-node.28', maglev: true, tf: 0x29 }, null],
    ['another STOP (STOP ANCHOR) -> no skip', 'STOP ANCHOR: fx5:wrong B: run() returned the reference fold\n', FTS_F22, null],
    ['no STOP -> no skip', 'ORACLE-ONLY ALL: lanes=2 records-checked=2048 -> clean\n', FTS_F22, null],
    // review b2 r1 blocker 1: one row per clause, each expecting null (5th column = frozenText; undefined -> FTS_FROZEN)
    ['tf 0x69 (0x40 set, 0x20 set) -> no skip', FTS_OUT, { ...FTS_F22, tf: 0x69 }, null],
    ['tf 0x11 (0x40 clear, 0x20 clear) -> no skip', FTS_OUT, { ...FTS_F22, tf: 0x11 }, null],
    ['two STOP lines (the self-check STOP + STOP ANCHOR) -> no skip', FTS_OUT + 'STOP ANCHOR: x\n', FTS_F22, null],
    ['facts null (unknown) -> no skip', FTS_OUT, null, null],
    ['tf a string (\'81\') -> no skip', FTS_OUT, { ...FTS_F22, tf: '81' }, null],
    ['frozen text holds 0 `const TF_BIT = 32;` -> no skip', FTS_OUT, FTS_F22, null, FTS_FROZEN.replace('const TF_BIT = 32;\n', 'const TF_BIT = 64;\n')],
    ['frozen text holds 2 `const TF_BIT = 32;` -> no skip', FTS_OUT, FTS_F22, null, FTS_FROZEN + 'const TF_BIT = 32;\n'],
];
for (const [what, out, f, want, ft] of FTS_ROWS) {
    test('FX-TF A8 frozenTfSkipWhy: ' + what, () => {
        assert.equal(frozenTfSkipWhy('two-lane', out, f, ft === undefined ? FTS_FROZEN : ft, 'v22.23.5'), want);
    });
}
function cliTool(tool, gate, args, extraFlags = [], timeout = 300000) {
    const r = spawnSync(process.execPath, [...FLAGS, ...extraFlags, tool, gate, ...args], { encoding: 'utf8', env: cleanEnv(), timeout });
    return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), error: r.error };
}
const WRONG_B_PREFIX = 'STOP ANCHOR: fx5:wrong B: run() returned the reference fold';
function assertTwoLane(r, what) {
    assert.equal(r.error, undefined, what + ': spawn error / timeout: ' + (r.error && r.error.message));
    assert.equal(r.status, 1, what + ': ' + r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.filter((l) => l.startsWith(WRONG_B_PREFIX)).length, 1, what + ': exactly one wrong-B STOP ANCHOR: ' + JSON.stringify(s));
    assert.equal(s.filter((l) => l.includes('fx5:ok')).length, 0, what + ': a STOP for the reaching lane: ' + JSON.stringify(s));
    assertPreClock(r, what);
}
// A1: lane fx5:ok reaches, lane fx5:wrong's B does not: one STOP for B of fx5:wrong in every mode, none for fx5:ok, pre-clock
test('A1 two-lane --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: fx5:wrong B: run() returned the reference fold", 0 fx5:ok STOPs, preClock', () => {
    assertTwoLane(cli(g('two-lane'), ['--oracle-only']), '--oracle-only');
});
test('A1 two-lane --selftest-untimed -> same STOP (exit 1, preClock)', () => {
    assertTwoLane(cli(g('two-lane'), ['--selftest-untimed']), '--selftest-untimed');
});
// --selftest is deterministic here: the STOP is pre-clock. 30000 ms spawn timeout; a timeout is a FAIL (error set, status null)
test('A1 two-lane --selftest (30000 ms timeout, timeout = FAIL) -> same STOP before any clock line', () => {
    assertTwoLane(cliTool(TOOL, g('two-lane'), ['--selftest'], [], 30000), '--selftest');
});
test('A1 throwA-wrongB --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: fx5:lane B:" (A throws = reached, B still STOPs)', () => {
    const r = cli(g('throwA-wrongB'), ['--oracle-only']);
    assert.equal(r.status, 1, r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, JSON.stringify(s));
    assert.ok(s[0].startsWith('STOP ANCHOR: fx5:lane B:'), s[0]);
    assertPreClock(r, 'throwA-wrongB');
});
// controls on the frozen 838cb01e build: it has no reach probe, so every new fixture exits 0 (also guards the fixtures themselves)
for (const name of ['two-lane', 'throwA-wrongB', 'reach-ok', 'double-field', 'hostglobal', 'hostdata']) {
    test('A1 / A8 control: frozen 838cb01e --oracle-only on ' + name + ' -> exit 0, no STOP', (t) => {   // (control)
        const r = cliTool(FROZEN, g(name), ['--oracle-only']);
        if (frozenTfSkip(t, r, name)) return;
        assert.equal(r.status, 0, name + ': ' + r.out.slice(0, 500));
        assert.equal(stops(r.out).length, 0, r.out.slice(0, 500));
    });
}
test('A1 control: double-field --oracle-only -> exit 0 (the A6 / A7 fixture itself is valid on the live tool)', () => {   // (control)
    const r = cli(g('double-field'), ['--oracle-only']);
    assert.equal(r.status, 0, r.out.slice(0, 500));
    assert.equal(stops(r.out).length, 0);
});

// ============================================================ A8 (Q-FX5A-HOSTG (a)): ECMAScript globals only in the probe realm
test('A8 hostglobal (setup() uses Buffer.alloc) --oracle-only -> exit 1, exactly 1 "STOP HARNESS: fx5:lane A reach-probe: setup() threw in the probe realm (ReferenceError", preClock', () => {
    const r = cli(g('hostglobal'), ['--oracle-only']);
    assert.equal(r.status, 1, r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, JSON.stringify(s));
    assert.ok(s[0].startsWith('STOP HARNESS: fx5:lane A reach-probe: setup() threw in the probe realm (ReferenceError'), s[0]);
    assertPreClock(r, 'hostglobal');
});
test('A8 control: a Buffer in the lane data, setup() never names Buffer -> exit 0 (arrives as a Uint8Array), no STOP', () => {   // (control)
    const r = cli(g('hostdata'), ['--oracle-only']);
    assert.equal(r.status, 0, r.out.slice(0, 500));
    assert.equal(stops(r.out).length, 0);
});

// ============================================================ A6 (C-85, A51): the probe's `st.last = undefined` must not generalize the timed Double field
// The plan wrote A6 on %HaveSameMap(ref0, ref1). On Node 26 the Double -> Tagged generalization is IN PLACE on the shared map, so
// %HaveSameMap stays true on the same-realm r1 build too (observed on 624cae14: same01 true, probeN 2): the check is blind. The row
// therefore keeps the map checks (same01, timedSame, probeN = 0) AND reads V8's own --trace-generalization lines:
//   `last:d{..}->d{..}` (the main-realm field stayed Double) must appear; the must-see control `z:d{..}->t{..}` (two new Function
//   copies, the second stores undefined: the child's own generalization) must appear, else the row is blind -> FAIL (law 3).
// The child's JSON line comes on fd 3: on hosted CI (ubuntu node 26) no stdout line started with it (.handoff/ci-fix/FINDING-C2.md).
// Neither an interleave with the V8 trace nor a truncation reproduced on LinuxRepro, so the cause is NOT proven; fd 3 avoids both,
// and maxBuffer + the r.error check make a truncation a named FAIL (ENOBUFS).
const REALM_MAP = join(FX5, 'realm-map.mjs');
function realmMap(tool) {
    const r = spawnSync(process.execPath, [...FLAGS, '--trace-generalization', REALM_MAP, tool, g('double-field')],
        { encoding: 'utf8', env: cleanEnv(), timeout: 300000, stdio: ['ignore', 'pipe', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
    const out = (r.stdout || '') + (r.stderr || '');
    const fd3 = r.output && typeof r.output[3] === 'string' ? r.output[3] : '';
    const err = r.error === undefined ? 'none' : r.error.code || String(r.error);
    const diag = 'stdout=' + (r.stdout || '').length + ' stderr=' + (r.stderr || '').length + ' fd3=' + fd3.length + ' status=' + r.status +
        ' signal=' + r.signal + ' error=' + err + ' fd3 text: ' + fd3.slice(0, 300);
    assert.equal(r.error, undefined, 'realm-map spawn error ' + err + ' (ENOBUFS = truncated): ' + diag);
    assert.equal(r.status, 0, 'realm-map child: ' + diag + ' | out: ' + out.slice(0, 500));
    const lines = fd3.split('\n').filter((l) => l !== '');
    const js = lines.filter((l) => l.startsWith('{"code"'));
    assert.equal(js.length, 1, 'one JSON line on fd 3: ' + diag);
    assert.equal(lines.length, 1, 'no other non-empty line on fd 3: ' + diag);
    return { j: JSON.parse(js[0]), out };
}
function assertRealmMap(tool, what) {
    const { j, out } = realmMap(tool);
    assert.equal(j.code, 0, what + ': runGate code ' + j.code);
    assert.ok(j.timedN >= 2, what + ': the main-realm hook saw ' + j.timedN + ' timed states (want >= 2): blind');
    assert.equal(j.probeN, 0, what + ': the main-realm hook saw ' + j.probeN + ' probe states (want 0: the probe is in its own realm)');
    assert.equal(j.same01, true, what + ': %HaveSameMap(ref0, ref1)');
    assert.equal(j.timedSame, true, what + ': %HaveSameMap(ref0, every timed state)');
    assert.ok(/^\[generalizing\]z:d\{[^}]*\}->t\{/m.test(out), what + ': must-see control (z Double -> Tagged) not seen in the trace: the row is blind');
    assert.ok(/^\[generalizing\]last:d\{[^}]*\}->d\{/m.test(out), what + ': the timed field `last` did not stay Double (no last:d->d line)');
}
// Q-FX5A-MAPROW (a), SPEC A53: the trace format is node 26's; on any other Node major the row is NO VERDICT (a named skip), never PASS.
// A child that prints neither the last d->d line nor the must-see z d->t line on node 26 FAILS (blind), never skips.
const NODE_MAJOR = Number(process.versions.node.split('.')[0]);
const a6skip = (t) => { if (NODE_MAJOR === 26) return false; t.skip('A6 NO VERDICT: --trace-generalization format pinned to node 26, running node ' + NODE_MAJOR); return true; };
test('A6 realm-map child on double-field --oracle-only: probe states 0 in the main realm, maps equal, `last` stays Double, must-see control seen', (t) => {
    if (a6skip(t)) return;
    assertRealmMap(TOOL, 'live tool');
});
test('A6 control: the frozen 838cb01e (no probe) reads the same way (the child and the controls are sound)', (t) => {   // (control)
    if (a6skip(t)) return;
    assertRealmMap(FROZEN, '838cb01e');
});

// ============================================================ FX-5A retry B3b (plan-FX5A-v2-delta DELTA-2 TASK 16, A9-A13; SPEC C-85 A54): the second probe window
// Expected values are the plan's: zs-a / zs-b / zs-wrong / ze / rg-wrong, STOP texts of TASK 15. Live-tool rows were todo until B1b
// (reachProbe second window, 9f4a02ca) landed; the old-code side (d9e48ff7 / 624cae14 STOP ANCHOR) is cross-build evidence in
// .handoff/evidence/fx5a-retry/b3b-oldcode.log, not an npm test row (no shipped frozen build of those shas). Controls on 838cb01e are rows.
// A9 / A10 / A12 are red on d9e48ff7 / 624cae14; A11 / A13 are green there too (the old single window already STOPs B): regression pins that kill X5-20 / X5-19 once B2' adds them.
const MODES = [['--oracle-only'], ['--selftest-untimed']];
function stopsFor(name, mode) { return cli(g(name), mode); }
for (const mode of MODES) {
    test('A9 zs-a ' + mode[0] + ' -> exit 0, 0 STOP (the second window clears A)', () => {
        const r = stopsFor('zs-a', mode);
        assert.equal(r.status, 0, r.out.slice(0, 500));
        assert.equal(stops(r.out).length, 0, JSON.stringify(stops(r.out)));
    });
    test('A10 zs-b ' + mode[0] + ' -> exit 0, 0 STOP (mirror of zs-a)', () => {
        const r = stopsFor('zs-b', mode);
        assert.equal(r.status, 0, r.out.slice(0, 500));
        assert.equal(stops(r.out).length, 0, JSON.stringify(stops(r.out)));
    });
    test('A11 zs-wrong ' + mode[0] + ' -> exit 1, exactly 1 "STOP ANCHOR: fx5:zs B:" (want1 0, want2 -1), preClock', () => {
        const r = stopsFor('zs-wrong', mode);
        assert.equal(r.status, 1, r.out.slice(0, 500));
        const s = stops(r.out);
        assert.equal(s.length, 1, JSON.stringify(s));
        assert.ok(s[0].startsWith('STOP ANCHOR: fx5:zs B: run() returned the reference fold'), s[0]);
        assertPreClock(r, 'zs-wrong');
    });
    test('A12 ze ' + mode[0] + ' -> exit 1, exactly 1 "STOP HARNESS: fx5:ze A reach-probe: probe cannot discriminate (C-85 A54)", 0 STOP ANCHOR, preClock', () => {
        const r = stopsFor('ze', mode);
        assert.equal(r.status, 1, r.out.slice(0, 500));
        const s = stops(r.out);
        assert.equal(s.length, 1, JSON.stringify(s));
        assert.ok(s[0].startsWith('STOP HARNESS: fx5:ze A reach-probe: probe cannot discriminate (C-85 A54)'), s[0]);
        assert.equal(s.filter((l) => l.startsWith('STOP ANCHOR')).length, 0);
        assertPreClock(r, 'ze');
    });
    test('A13 rg-wrong ' + mode[0] + ' -> exit 1, exactly 1 "STOP ANCHOR: fx5:lane B:" (a fresh realm per window; a reused realm would give 0)', () => {
        const r = stopsFor('rg-wrong', mode);
        assert.equal(r.status, 1, r.out.slice(0, 500));
        const s = stops(r.out);
        assert.equal(s.length, 1, JSON.stringify(s));
        assert.ok(s[0].startsWith('STOP ANCHOR: fx5:lane B:'), s[0]);
        assertPreClock(r, 'rg-wrong');
    });
}
// controls: 838cb01e has no reach probe, so every DELTA-2 fixture exits 0 with no STOP (also guards the fixtures themselves)
for (const name of ['zs-a', 'zs-b', 'zs-wrong', 'ze', 'rg-wrong']) {
    test('A9-A13 control: frozen 838cb01e --oracle-only on ' + name + ' -> exit 0, no STOP', (t) => {   // (control)
        const r = cliTool(FROZEN, g(name), ['--oracle-only']);
        if (frozenTfSkip(t, r, name)) return;
        assert.equal(r.status, 0, name + ': ' + r.out.slice(0, 500));
        assert.equal(stops(r.out).length, 0, r.out.slice(0, 500));
        assert.match(r.out, /-> clean$/m);
    });
}

// ============================================================ FX-5A retry 3 (review r2 BLOCKER 1; SPEC C-85 A51 / A52): the realm data path
// rd-wrong / rd-ok (kernel kv.js): both entries read data.tab, an Int32Array at byteOffset 64 over a buffer pre-filled 0x5555, so the
// probe realm must rebuild exactly the view's own bytes. A wrong encoder (whole buffer, MU1) or a zeroed rebuild (MU2) corrupts tab:
// B's neutralized run() misses want1, reads reached, exit 0. Red on 838cb01e (no probe: rd-wrong exit 0), .handoff/evidence/b27/.
test('A1 realm data: rd-wrong (B run() calls kvCopyInto; tab = Int32Array at byteOffset 64) --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: rv:d B:", preClock', () => {
    const r = cli(g('rd-wrong'), ['--oracle-only']);
    assert.equal(r.status, 1, r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, JSON.stringify(s));
    assert.ok(s[0].startsWith('STOP ANCHOR: rv:d B:'), s[0]);
    assertPreClock(r, 'rd-wrong');
});
test('A1 realm data control: rd-ok (B run() calls the anchored kvInto) --oracle-only -> exit 0, no STOP', () => {   // (control)
    const r = cli(g('rd-ok'), ['--oracle-only']);
    assert.equal(r.status, 0, r.out.slice(0, 500));
    assert.equal(stops(r.out).length, 0, JSON.stringify(stops(r.out)));
    assert.match(r.out, /-> clean$/m);
});

// ============================================================ FX-5A retry 4 (review r3 LITERAL + SPEC C-85 A59 sweep): every realm data branch READ
// Branch ids: .handoff/evidence/b28/SWEEP-A59.md (ABGate.js 74c91a33). Each *-wrong fixture's B run() calls a copy entry, and its
// kernel reads every lane data key every op, so a wrong realm rebuild of any key moves B's neutralized fold off want1 (reached, exit
// 0): the row is red under the mutation. Every *-wrong fixture is red on the frozen 838cb01e (no probe: exit 0; FROZEN rows below).
const anchorRow = (name, lane) => {
    const r = cli(g(name), ['--oracle-only']);
    assert.equal(r.status, 1, name + ': ' + r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, name + ': ' + JSON.stringify(s));
    assert.ok(s[0].startsWith('STOP ANCHOR: ' + lane + ' B:'), s[0]);
    assertPreClock(r, name);
};
const cleanRow = (name, env = null, tool = TOOL) => {
    assertCleanRun(name, env === null ? cliTool(tool, g(name), ['--oracle-only']) : cliEnv(tool, g(name), ['--oracle-only'], env));
};
// cleanRow's asserts on a child result (the frozen rows run the child first, then frozenTfSkip, then these)
const assertCleanRun = (name, r) => {
    assert.equal(r.error, undefined, name + ': spawn error / timeout: ' + (r.error && r.error.message));
    assert.equal(r.status, 0, name + ': ' + r.out.slice(0, 500));
    assert.equal(stops(r.out).length, 0, JSON.stringify(stops(r.out)));
    assert.match(r.out, /-> clean$/m);
};
function cliEnv(tool, gate, args, env) {
    const r = spawnSync(process.execPath, [...FLAGS, tool, gate, ...args], { encoding: 'utf8', env: { ...cleanEnv(), ...env }, timeout: 300000 });
    return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), error: r.error };
}
// Float16Array is a global on Node >= 24 only: the rh rows are a named NO VERDICT skip without it, never a PASS
const f16skip = (t) => { if (typeof globalThis.Float16Array === 'function') return false; t.skip('rh NO VERDICT: no global Float16Array on node ' + process.version); return true; };
// r3 exact fix (B2 op 'n' / B26, B8 DataView at byteOffset 8, B34 byteLength: tab ends before its buffer end); kills X5-24 MY1, X5-25 MY4, X5-26 MY3
test('A59 rx-wrong (kx.js: m scalar, tab Int32Array at 64 not at its buffer end, dv DataView at 8) --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: rv:x B:", preClock', () => {
    anchorRow('rx-wrong', 'rv:x');
});
test('A59 rx-ok (B calls the anchored kxInto) --oracle-only -> exit 0, no STOP, -> clean', () => {   // (control)
    cleanRow('rx-ok');
});
// ry: B3 / B27 string, B4 / B28 booleans true and false, B30 Buffer at byteOffset >= 8 (bytes > 127: B7), B32 / B34 Uint8Array at
// byteOffset 0, B31 / B8 DataView at byteOffset 0 ending at its buffer end; kills X5-27..X5-35
test('A59 ry-wrong (ky.js: string, true, false, Buffer at offset, Uint8Array at 0, DataView to its end) --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: rv:y B:", preClock', () => {
    anchorRow('ry-wrong', 'rv:y');
});
test('A59 ry-ok --oracle-only -> exit 0, no STOP, -> clean', () => {   // (control)
    cleanRow('ry-ok');
});
// rt: B35 tags Int8 / Uint8Clamped / Int16 / Uint16 / Uint32 / Float32 / Float64 / BigInt64 / BigUint64 (B9 G[tag], B32, B34 offset
// and end, B7 bytes > 127); kills X5-37 (and X5-33 / X5-34 / X5-35 again)
test('A59 rt-wrong (kt.js: 9 typed-array tags, each at byteOffset != 0 ending before its buffer end) --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: rv:t B:", preClock', () => {
    anchorRow('rt-wrong', 'rv:t');
});
test('A59 rt-ok --oracle-only -> exit 0, no STOP, -> clean', () => {   // (control)
    cleanRow('rt-ok');
});
// rh: B35 tag Float16Array (byteOffset 4, ends before its buffer end)
test('A59 rh-wrong (kt.js: Float16Array at byteOffset 4) --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: rv:h B:", preClock', (t) => {
    if (f16skip(t)) return;
    anchorRow('rh-wrong', 'rv:h');
});
test('A59 rh-ok --oracle-only -> exit 0, no STOP, -> clean', (t) => {   // (control)
    if (f16skip(t)) return;
    cleanRow('rh-ok');
});
// rq (FX-5A retry 5, review r4 BLOCKER 1, SPEC C-85 A60): the identity oracle over the whole realm data boundary. kq.js setup()
// folds every key's order, typeof, exact value (Float64 bytes, char codes, boolean), view tag, length, byteLength and every byte;
// the data holds every accepted kind (-0, NaN, 1.375, '', false, a Buffer at offset, a DataView, every REALM_VIEWS tag with
// sign-sensitive values; Float16Array where the global exists, so the rows never skip). Kills X5-42..X5-52 (X5-52 on node 26: STOP HARNESS data.f16).
test('A60 rq-wrong (kq.js identity checksum over every data key; B calls kqCopyInto) --oracle-only -> exit 1, exactly 1 "STOP ANCHOR: rv:q B:", preClock', () => {
    anchorRow('rq-wrong', 'rv:q');
});
test('A60 rq-ok (B calls the anchored kqInto) --oracle-only -> exit 0, no STOP, -> clean', () => {   // (control)
    cleanRow('rq-ok');
});
// FROZEN 838cb01e controls: no probe, so every wrong fixture (and go-et, whose top-level Buffer read only the probe realm refuses)
// exits 0 clean there: the rows above are red on the old code, and the fixtures themselves are valid
for (const name of ['rx-wrong', 'ry-wrong', 'rt-wrong', 'rh-wrong', 'rq-wrong', 'go-et']) {
    test('A59 control: frozen 838cb01e --oracle-only on ' + name + ' -> exit 0, no STOP, -> clean', (t) => {   // (control)
        if (name === 'rh-wrong' && f16skip(t)) return;
        const r = cliTool(FROZEN, g(name), ['--oracle-only']);
        if (frozenTfSkip(t, r, name)) return;
        assertCleanRun(name, r);
    });
}
// refused kinds (B29 / B33): realmData is the first check that sees lane data (copyData runs in buildEntry, after the probe), so each
// is one STOP HARNESS pre-clock; kills X5-36. Red on 838cb01e: there copyData gives the same text but only after the HEADER (not
// pre-clock), and for xdv copyView calls v.slice on a foreign DataView: CRASH TypeError (pre-existing, masked on this build by B33).
const RF = 'STOP HARNESS: lane data.x: only typed arrays and scalars are copied per copy';
for (const kind of ['null', 'undefined', 'object', 'array', 'bigint', 'symbol', 'function', 'arraybuffer', 'sab', 'xdv']) {
    test('A59 refused kind ' + kind + ' (rf.gate.mjs FX5_RF=' + kind + ') --oracle-only -> exit 1, exactly 1 "' + RF + '", preClock', () => {
        const r = cliEnv(TOOL, g('rf'), ['--oracle-only'], { FX5_RF: kind });
        assert.equal(r.status, 1, kind + ': ' + r.out.slice(0, 500));
        const s = stops(r.out);
        assert.deepEqual(s, [RF], kind);
        assertPreClock(r, 'rf ' + kind);
    });
}
// go path: B11 'Ec' (the probe realm's compile is the first compile of a column: kills X5-39; 838cb01e: CRASH SyntaxError), B11 'Et'
// (kills X5-38; 838cb01e: exit 0 clean, FROZEN row above), B14 'T' and B16 'R' -> B23 reached (law 7; kill X5-40 / X5-41)
const goStop = (name, phase, err) => {
    const r = cli(g(name), ['--oracle-only']);
    assert.equal(r.status, 1, name + ': ' + r.out.slice(0, 500));
    const s = stops(r.out);
    assert.equal(s.length, 1, JSON.stringify(s));
    assert.ok(s[0].startsWith('STOP HARNESS: fx5:lane A reach-probe: ' + phase + ' threw in the probe realm (' + err), s[0]);
    assert.ok(s[0].endsWith('; the probe realm has ECMAScript globals only (C-85)'), s[0]);
    assertPreClock(r, name);
};
test('A59 go-ec (setup() text does not compile) --oracle-only -> exit 1, exactly 1 "STOP HARNESS: fx5:lane A reach-probe: the column compile threw in the probe realm (SyntaxError", preClock', () => {
    goStop('go-ec', 'the column compile', 'SyntaxError');
});
test('A59 go-et (top-level code reads Buffer) --oracle-only -> exit 1, exactly 1 "STOP HARNESS: fx5:lane A reach-probe: the column top-level code threw in the probe realm (ReferenceError", preClock', () => {
    goStop('go-et', 'the column top-level code', 'ReferenceError');
});
test('A59 go-t (run() throws only in the probe realm, wrong B) --oracle-only -> exit 0, no STOP, -> clean (law 7: reached)', () => {   // (control: green on 838cb01e too; a regression pin)
    cleanRow('go-t');
});
test('A59 go-r (run() returns a string only in the probe realm, wrong B) --oracle-only -> exit 0, no STOP, -> clean (no number: reached)', () => {   // (control: green on 838cb01e too; a regression pin)
    cleanRow('go-r');
});
// review r3 nit: the A7 timed fixture, untimed, so a broken double-keep shows in npm test and not only in a strict hold
test('A7 double-keep --oracle-only on the live tool -> exit 0, no STOP, -> clean', () => {   // (control)
    cleanRow('double-keep');
});
