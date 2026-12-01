// test/producer.contract.test.mjs -- FX-2 H1 (plan-FX2-v1 ASSERTIONS 1-4; SPEC C-83 / A42). DETERMINISTIC: every run is --oracle-only
// (no clock), runs under test/fixtures/workfloor/clock-trap.mjs (performance.now throws at the first read), or is in-process
// defineGate. No timed number is read. The tool under test is env AB_GATE_TOOL (default <repo>/ABGate.js) so a frozen copy can be targeted.
// Expected values come from the plan ASSERTIONS / SPEC, never from a run of the implementation.
// preClock = the run is under the clock trap AND the output has no `HEADER rung=` and no `PROV start` line (nor CLOCK-TRAP / CRASH).
// Rows marked CONTROL pass on the frozen build too (they pin behaviour that must NOT change); every other row is red on the frozen build.
//   A1  M5 copyData: Buffer real copy, DataView, NaN scalar
//   A2  M16 / M15: frozen names, shape, lane id __proto__, inherited workFloor; inherited live / K / C (review r1 B2)
//   A3  M18 rung / ORACLE-ONLY name, M31 QUIET_LOCK_HOST / os.cpus
//   A4  M8 workFloor reason charset + ']', M21 constant foldOf (oracle-only and timed route; records differing at the last op only); FX-5A A49:
//       the identical-record M21 shape with a fold-blind run() is STOP ANCHOR (P-9), its twin whose fold reads the entry output is clean
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const TOY = join(ROOT, 'test', 'fixtures', 'toy');
const TOY_GATE = join(TOY, 'toy-lane.mjs');
const FX = join(ROOT, 'test', 'fixtures');
const TRAP = pathToFileURL(join(FX, 'workfloor', 'clock-trap.mjs')).href;
const PROTO_WF = pathToFileURL(join(FX, 'contract', 'proto-workfloor.mjs')).href;
const CPUS_EMPTY = pathToFileURL(join(FX, 'contract', 'cpus-empty.mjs')).href;
const PROTO_OPT = pathToFileURL(join(FX, 'contract', 'proto-optional.mjs')).href;
const FROZEN_ONLY = join(FX, 'judge-lane', 'frozen-only.gate.mjs');
const CLI_LOG = join(FX, 'golden', 'cli.log');
const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];

const tool = await import(pathToFileURL(TOOL).href);
const { default: toy } = await import(pathToFileURL(TOY_GATE).href);

const tmps = [];
after(() => { for (const d of tmps) rmSync(d, { recursive: true, force: true }); });
const cleanEnv = () => { const e = { ...process.env }; delete e.AB_GATE_INJECT; delete e.GITHUB_ACTIONS; delete e.QUIET_LOCK_HOST; return e; };

function rep(text, from, to) {
    const i = text.indexOf(from);
    assert.ok(i >= 0 && text.indexOf(from, i + 1) < 0, 'gate edit needs exactly one match: ' + from);
    return text.slice(0, i) + to + text.slice(i + from.length);
}
/** A temp copy of the toy gate; edit(text) -> new text. Returns the gate path. */
function variant(edit) {
    const dir = mkdtempSync(join(tmpdir(), 'lite-ab-gate-pc-'));
    tmps.push(dir);
    mkdirSync(join(dir, 'frozen')); mkdirSync(join(dir, 'live'));
    copyFileSync(join(TOY, 'frozen', 'k.js'), join(dir, 'frozen', 'k.js'));
    copyFileSync(join(TOY, 'live', 'k.js'), join(dir, 'live', 'k.js'));
    const gate = join(dir, 'toy-lane.mjs');
    writeFileSync(gate, edit(readFileSync(TOY_GATE, 'utf8')));
    return gate;
}
const withFloor = (reasonLit) => variant((t) => rep(t, 'recLen: REC, A, B, bend,', 'recLen: REC, A, B, bend, workFloor: () => ' + reasonLit + ','));
// a constant foldOf c: the column run folds the same constant per op (acc + c), so an old build that does not refuse it runs clean
const withFold = (c) => variant((t) => rep(rep(t, 'const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;', 'const foldOf = () => ' + c + ';'),
    "(x, i, out); acc = (acc + out[0] + out[1]) | 0;", "(x, i, out); acc = (acc + " + c + ") | 0;"));
const ONE_LANE = (t) => rep(t, "        lane('toy:unrolled', CLEAN, UNROLLED, UNROLLED_BEND),\n", '');

function cli(gate, args, o = {}) {
    const pre = (o.imports || []).flatMap((u) => ['--import', u]);
    const env = { ...cleanEnv(), ...(o.env || {}) };
    const r = spawnSync(process.execPath, [...FLAGS, ...pre, TOOL, gate, ...args], { encoding: 'utf8', env, timeout: 300000 });
    return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const trap = { imports: [TRAP] };
const stopLine = (out) => out.split('\n').find((l) => l.startsWith('STOP ')) || '';
function assertPreClock(r, what) {
    assert.ok(!/^HEADER rung=/m.test(r.out), what + ': no HEADER rung= line');
    assert.ok(!/^PROV start /m.test(r.out), what + ': no PROV start line');
    assert.ok(!/CLOCK-TRAP|^CRASH/m.test(r.out), what + ': no clock read / CRASH: ' + r.out.slice(0, 300));
}

// ============================================================ A1 (M5)
test('A1 M5: --oracle-only, a Buffer written by the column setup -> STOP ORACLE data.buf (after the oracle pass) at byte 0, exit 1', () => {
    const gate = variant((t) => {
        t = rep(t, 'data: { x: elems(), n: OPS }', 'data: { x: elems(), n: OPS, buf: Buffer.from([1, 2, 3, 4]) }');
        return rep(t, 'function setup(d) { return {', 'function setup(d) { d.buf[0] ^= 1; return {');
    });
    const r = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 1, r.out.slice(0, 400));
    assert.match(stopLine(r.out), /^STOP ORACLE: .*data\.buf \(after the oracle pass\).* at byte 0$/);
});
test('A1 M5: --oracle-only, a DataView in the lane data -> exit 0, every ORACLE line has an integer data-elements-compared', () => {
    const gate = variant((t) => rep(t, 'data: { x: elems(), n: OPS }', 'data: { x: elems(), n: OPS, dv: new DataView(new ArrayBuffer(8)) }'));
    const r = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 0, r.out.slice(0, 400));
    const lines = r.out.split('\n').filter((l) => l.startsWith('ORACLE lane='));
    assert.equal(lines.length, 1);
    assert.match(lines[0], / data-elements-compared=\d+ ok$/);
});
test('A1 M5: --oracle-only, a NaN scalar in the lane data -> exit 0 (NaN is the same value as NaN), -> clean', () => {
    const gate = variant((t) => rep(t, 'data: { x: elems(), n: OPS }', 'data: { x: elems(), n: NaN }'));
    const r = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 0, r.out.slice(0, 400));
    assert.match(r.out, /-> clean$/m);
});

// ============================================================ A2 (M16 / M15)
const isHarness = (e) => e instanceof Error && e.reason === 'HARNESS';
const renamed = (name) => ({ ...toy, frozen: [{ ...toy.frozen[0], name }], lanes: toy.lanes.map((l) => ({ ...l, A: { ...l.A, source: name }, B: { ...l.B, source: name } })) });
test('A2 M16: defineGate throws .reason === HARNESS for a repeated frozen name', () => {
    assert.throws(() => tool.defineGate({ ...toy, frozen: [toy.frozen[0], { ...toy.frozen[0] }] }), isHarness);
});
for (const bad of ['', 'a b', '__proto__']) {
    test('A2 M16: defineGate throws .reason === HARNESS for the frozen name ' + JSON.stringify(bad), () => {
        assert.throws(() => tool.defineGate(renamed(bad)), (e) => isHarness(e) && /frozen name/.test(e.message));
    });
}
test('A2 M16 (control of the harness): a clean frozen name still passes defineGate', () => {   // CONTROL
    assert.doesNotThrow(() => tool.defineGate(renamed('other.js')));
});
test('A2 M16 child: a repeated frozen name -> --oracle-only exit 1 STOP HARNESS preClock (under the clock trap, timed)', () => {
    const gate = variant((t) => rep(t, "frozen: [{ name: 'k.js', frozen: 'frozen/k.js', sha256: K_SHA, live: 'live/k.js' }],",
        "frozen: [{ name: 'k.js', frozen: 'frozen/k.js', sha256: K_SHA, live: 'live/k.js' }, { name: 'k.js', frozen: 'frozen/k.js', sha256: K_SHA, live: 'live/k.js' }],"));
    const r = cli(gate, ['--run', 'toy:clean'], trap);
    assert.equal(r.status, 1, r.out.slice(0, 400));
    assert.match(stopLine(r.out), /^STOP HARNESS: spec: /);
    assertPreClock(r, 'repeated name');
    const o = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(o.status, 1, '--oracle-only: ' + o.out.slice(0, 300));
    assert.match(stopLine(o.out), /^STOP HARNESS: spec: /);
});
test('A2 M16: defineGate throws HARNESS for a shape value that is not a non-blank string', () => {
    assert.throws(() => tool.defineGate({ ...toy, shape: [['x', 5]] }), isHarness);
});
test('A2 M16: defineGate throws HARNESS for a repeated shape key', () => {
    assert.throws(() => tool.defineGate({ ...toy, shape: [['x', '1'], ['x', '2']] }), isHarness);
});
test('A2 M16: defineGate throws HARNESS for a shape key that is a HEADER token (cpu)', () => {
    assert.throws(() => tool.defineGate({ ...toy, shape: [['cpu', '1']] }), isHarness);
});
test('A2 M16 control: a legal shape entry still passes defineGate', () => {   // CONTROL
    assert.doesNotThrow(() => tool.defineGate({ ...toy, shape: [['mode', 'x1']] }));
});
test('A2 M16 child: shape key cpu -> --oracle-only exit 1 STOP HARNESS preClock', () => {
    const gate = variant((t) => rep(t, "    gated: Object.freeze({ 'toy:clean': 'WITHIN' }),", "    gated: Object.freeze({ 'toy:clean': 'WITHIN' }), shape: [['cpu', '1']],"));
    const r = cli(gate, ['--run', 'toy:clean'], trap);
    assert.equal(r.status, 1, r.out.slice(0, 400));
    assert.match(stopLine(r.out), /^STOP HARNESS: spec: /);
    assertPreClock(r, 'shape cpu');
});
test('A2 M15: defineGate throws HARNESS for the lane id __proto__', () => {
    const gated = JSON.parse('{"__proto__":"WITHIN"}');
    const spec = { ...toy, lanes: [{ ...toy.lanes[0], id: '__proto__' }], gated };
    assert.throws(() => tool.defineGate(spec), (e) => isHarness(e) && /__proto__/.test(e.message));
});
test('A2 M15: an inherited Object.prototype.workFloor is not read: --oracle-only exit 0 (never VOID LOW-WORK / exit 2)', () => {
    const r = cli(TOY_GATE, ['--oracle-only'], { imports: [PROTO_WF] });
    assert.equal(r.status, 0, r.out.slice(0, 600));
    assert.ok(!/LOW-WORK/.test(r.out), 'no LOW-WORK VOID');
    assert.match(r.out, /-> clean$/m);
});
// review r1 B2: inherited Object.prototype.live / .K / .C (non-enumerable) are never read. The frozen-only judge-lane gate
// declares no live, no K and no C: the run is frozen only with the default K = 11 and C = 3 (ABGate.js header contract).
test('A2 M15: inherited Object.prototype.live / K / C, frozen-only gate --oracle-only --run jl:clean -> exit 0, K=11 C=3, every HEADER frozen line frozen only', () => {
    const r = cli(FROZEN_ONLY, ['--oracle-only', '--run', 'jl:clean'], { imports: [PROTO_OPT] });
    assert.equal(r.status, 0, r.out.slice(0, 600));
    const rung = r.out.split('\n').filter((l) => l.startsWith('HEADER rung='));
    assert.equal(rung.length, 1, 'one HEADER rung= line');
    assert.ok(rung[0].includes(' K=11 C=3 '), rung[0]);
    const fz = r.out.split('\n').filter((l) => l.startsWith('HEADER frozen '));
    assert.ok(fz.length >= 1, 'a HEADER frozen line');
    for (const l of fz) assert.ok(l.endsWith('live not bound (frozen only)'), l);
});
test('A2 M15: inherited Object.prototype.live / K / C, frozen-only gate --selftest-untimed -> exit 0', () => {
    const r = cli(FROZEN_ONLY, ['--selftest-untimed'], { imports: [PROTO_OPT] });
    assert.equal(r.status, 0, r.out.slice(-1500));
});

// ============================================================ A3 (M18 / M31)
test('A3 M18: a 1-lane gate, --oracle-only --run <id> -> HEADER rung=<id> and ORACLE-ONLY <id>:', () => {
    const gate = variant(ONE_LANE);
    const r = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 0, r.out.slice(0, 400));
    assert.match(r.out, /^HEADER rung=toy:clean ORACLE-ONLY /m);
    assert.match(r.out, /^ORACLE-ONLY toy:clean: lanes=1 /m);
    assert.ok(!/^HEADER rung=ALL/m.test(r.out), 'no rung=ALL');
});
test('A3 M18: the toy, --run listing every lane id -> rung=<ids>, never ALL', () => {
    const r = cli(TOY_GATE, ['--oracle-only', '--run', 'toy:clean,toy:unrolled']);
    assert.equal(r.status, 0, r.out.slice(0, 400));
    assert.match(r.out, /^HEADER rung=toy:clean,toy:unrolled ORACLE-ONLY /m);
    assert.match(r.out, /^ORACLE-ONLY toy:clean,toy:unrolled: lanes=2 /m);
});
test('A3 M18 control: the literal --run ALL and no --run both stay rung=ALL', () => {   // CONTROL
    for (const args of [['--oracle-only', '--run', 'ALL'], ['--oracle-only']]) {
        const r = cli(TOY_GATE, args);
        assert.equal(r.status, 0, r.out.slice(0, 400));
        assert.match(r.out, /^HEADER rung=ALL ORACLE-ONLY /m);
        assert.match(r.out, /^ORACLE-ONLY ALL: lanes=2 /m);
    }
});
test("A3 M31: QUIET_LOCK_HOST='a b' -> --oracle-only exit 1 STOP CLI, no HEADER rung= / PROV start", () => {
    const r = cli(TOY_GATE, ['--oracle-only'], { env: { QUIET_LOCK_HOST: 'a b' } });
    assert.equal(r.status, 1, r.out.slice(0, 400));
    assert.match(stopLine(r.out), /^STOP CLI: /);
    assert.ok(!/^HEADER rung=/m.test(r.out) && !/^PROV start /m.test(r.out));
});
test("A3 M31: QUIET_LOCK_HOST='a b', timed run under the clock trap -> STOP CLI preClock (not a CRASH)", () => {
    const r = cli(TOY_GATE, ['--run', 'toy:clean'], { imports: [TRAP], env: { QUIET_LOCK_HOST: 'a b' } });
    assert.equal(r.status, 1, r.out.slice(0, 400));
    assert.match(stopLine(r.out), /^STOP CLI: /);
    assertPreClock(r, 'QUIET_LOCK_HOST');
});
test('A3 M31 control: a one-token QUIET_LOCK_HOST is accepted and printed (--oracle-only exit 0, quiet-lock host)', () => {   // CONTROL
    const r = cli(TOY_GATE, ['--oracle-only'], { env: { QUIET_LOCK_HOST: 'host1' } });
    assert.equal(r.status, 0, r.out.slice(0, 400));
    assert.match(r.out, /quiet-lock host1$/m);
});
test('A3 M31: os.cpus() = [] -> exit 1 STOP HARNESS, no HEADER rung= line (oracle-only and timed under the trap)', () => {
    for (const [args, imports] of [[['--oracle-only'], [CPUS_EMPTY]], [['--run', 'toy:clean'], [CPUS_EMPTY, TRAP]]]) {
        const r = cli(TOY_GATE, args, { imports });
        assert.equal(r.status, 1, r.out.slice(0, 400));
        assert.match(stopLine(r.out), /^STOP HARNESS: /);
        assertPreClock(r, args.join(' '));
    }
});
test('A3 M31 control: --verdict-file is unaffected by a bad QUIET_LOCK_HOST and by os.cpus() = []', () => {   // CONTROL
    const base = cli(TOY_GATE, ['--verdict-file', CLI_LOG]);
    assert.match(base.out, /^VERDICT-FILE /m);
    const bad = cli(TOY_GATE, ['--verdict-file', CLI_LOG], { env: { QUIET_LOCK_HOST: 'a b' }, imports: [CPUS_EMPTY] });
    assert.equal(bad.status, base.status);
    assert.equal(bad.out, base.out);
});

// ============================================================ A4 (M8 / M21)
const REASONS = [
    ['newline', "'LOW-WORK a\\nb'"],
    ['carriage return', "'LOW-WORK a\\rb'"],
    ['tab', "'LOW-WORK a\\tb'"],
    ["'; ' separator", "'LOW-WORK x; NAN A'"],
    ["']' bracket", "'LOW-WORK x]'"],
];
for (const [what, lit] of REASONS) {
    test('A4 M8: workFloor reason with a ' + what + ' -> exit 1 STOP HARNESS preClock (oracle-only and timed under the trap)', () => {
        const gate = withFloor(lit);
        const o = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
        assert.equal(o.status, 1, '--oracle-only: ' + o.out.slice(0, 400));
        assert.match(stopLine(o.out), /^STOP HARNESS: spec: /);
        assert.ok(!/^HEADER rung=/m.test(o.out));
        const t = cli(gate, ['--run', 'toy:clean'], trap);
        assert.equal(t.status, 1, 'timed: ' + t.out.slice(0, 400));
        assert.match(stopLine(t.out), /^STOP HARNESS: spec: /);
        assertPreClock(t, what);
    });
}
test("A4 M8 control: reason 'LOW-WORK plain' stays a VOID LOW-WORK, exit 2", () => {   // CONTROL
    const r = cli(withFloor("'LOW-WORK plain'"), ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 2, r.out.slice(0, 400));
    assert.match(r.out, /^VOID LOW-WORK lane=toy:clean: /m);
});
for (const c of [0, 7]) {
    test('A4 M21: foldOf () => ' + c + ' (constant ' + c + ') -> exit 1 STOP HARNESS naming the constant, 1024 ops and ref-records-differ, oracle-only and timed preClock', () => {
        const gate = withFold(c);
        const o = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
        assert.equal(o.status, 1, '--oracle-only: ' + o.out.slice(0, 400));
        assert.equal(stopLine(o.out), 'STOP HARNESS: toy:clean: foldOf is constant (' + c + ') over 1024 ops but its ref records differ');
        const t = cli(gate, ['--run', 'toy:clean'], trap);
        assert.equal(t.status, 1, 'timed: ' + t.out.slice(0, 400));
        assert.equal(stopLine(t.out), 'STOP HARNESS: toy:clean: foldOf is constant (' + c + ') over 1024 ops but its ref records differ');
        assertPreClock(t, 'foldOf ' + c);
    });
}
// review r1 B3: the records differ at the LAST op only (field 1 of op 1023), so a narrowed foldBlind (only field 0, or only
// op 1) misses it. ref and one() agree (no ORACLE stop), the run folds + 7 per op as foldOf: an old build runs clean.
test('A4 M21: foldOf () => 7 over records that differ only at op 1023 field 1 -> exit 1 STOP HARNESS (oracle-only and timed preClock)', () => {
    const gate = variant((t) => {
        t = rep(t, 'function ref(op, out, off) {', 'function ref(op, out, off) { out[off] = 5; out[off + 1] = op === OPS - 1 ? 3 : 2; return;');
        t = rep(t, 'const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;', 'const foldOf = () => 7;');
        t = rep(t, '(st.x, op, st.out); return st.out; }', '(st.x, op, st.out); st.out[0] = 5; st.out[1] = op === 1023 ? 3 : 2; return st.out; }');
        return rep(t, '(x, i, out); acc = (acc + out[0] + out[1]) | 0;', '(x, i, out); acc = (acc + 7) | 0;');
    });
    const want = 'STOP HARNESS: toy:clean: foldOf is constant (7) over 1024 ops but its ref records differ';
    const o = cli(gate, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(o.status, 1, '--oracle-only: ' + o.out.slice(0, 400));
    assert.equal(stopLine(o.out), want);
    const t = cli(gate, ['--run', 'toy:clean'], trap);
    assert.equal(t.status, 1, 'timed: ' + t.out.slice(0, 400));
    assert.equal(stopLine(t.out), want);
    assertPreClock(t, 'last-op records');
});
test('A4 M21 control: the unmodified toy (non-constant foldOf) stays --oracle-only exit 0, -> clean', () => {   // CONTROL
    const r = cli(TOY_GATE, ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 0, r.out.slice(0, 400));
    assert.match(r.out, /-> clean$/m);
});
// FX-5A (SPEC A49 Q-FX5-P9BLIND (a)): the A43-legal M21 shape -- every op's record is [5, 2] (ref and the kernel's one()),
// foldOf = () => 7 = 5 + 2, the run folds + 7 and never reads the entry output -- cannot prove reach, so C-77 P-9 refuses it
// (STOP ANCHOR, pre-clock). A43 still holds for M21: foldBlind does NOT fire (no STOP HARNESS line). Red on the frozen build (exit 0).
const identicalRecords = (runFold) => variant((t) => {
    t = rep(t, 'function ref(op, out, off) {', 'function ref(op, out, off) { out[off] = 5; out[off + 1] = 2; return;');
    t = rep(t, 'const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;', 'const foldOf = () => 7;');
    t = rep(t, '(st.x, op, st.out); return st.out; }', '(st.x, op, st.out); st.out[0] = 5; st.out[1] = 2; return st.out; }');
    return rep(t, '(x, i, out); acc = (acc + out[0] + out[1]) | 0;', '(x, i, out); acc = (acc + ' + runFold + ') | 0;');
});
test('A4 M21 (Q-FX2-BLIND) x P-9 (A49): identical records, constant foldOf, a run() fold that never reads the entry output -> exit 1 STOP ANCHOR preClock, no STOP HARNESS', () => {
    const r = cli(identicalRecords('7'), ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    assert.equal(stopLine(r.out), 'STOP ANCHOR: toy:clean A: run() returned the reference fold while its anchored entry returns at "function kInto(x, op, out) {" (run() must call the anchored entry for every op and rep)');
    assert.ok(!/^STOP HARNESS/m.test(r.out), 'M21 (foldBlind) must not fire on identical records (A43): ' + r.out.slice(0, 400));
    const t = cli(identicalRecords('7'), ['--run', 'toy:clean'], trap);
    assert.equal(t.status, 1, 'timed: ' + t.out.slice(0, 400));
    assert.match(stopLine(t.out), /^STOP ANCHOR: toy:clean A: run\(\) returned the reference fold /);
    assertPreClock(t, 'fold-blind run');
});
// the twin: the same identical-record shape (records [5, 2], foldOf () => 7), but the run folds 7 only for an op whose entry
// wrote a record (out not [0, 0]), so its fold reads the entry output and the P-9 probe (entry returns early) sees 0, not 7 x n
test('A4 M21 control (Q-FX2-BLIND, A49 twin): identical records, constant foldOf, a run() fold that reads the entry output -> --oracle-only exit 0, -> clean', () => {   // CONTROL
    const r = cli(identicalRecords('(out[0] !== 0 || out[1] !== 0 ? 7 : 0)'), ['--oracle-only', '--run', 'toy:clean']);
    assert.equal(r.status, 0, r.out.slice(0, 600));
    assert.equal(stopLine(r.out), '');
    assert.match(r.out, /-> clean$/m);
});
