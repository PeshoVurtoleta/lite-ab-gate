// test/adversarial.boundary.test.mjs -- hostile-JS input at the API boundary (defineGate / judgeSpec / runGate).
// TH-1 landing (SPEC C-94 (1), ruling Q-THR-GREEN (a)) of the test-hardening research draft (REVIEW-tests.md L1 rows).
// DETERMINISTIC, untimed, no child process, no V8 flag, no env seed. Every row is GREEN on ABGate.js dd97de33:
// these are pins of the documented contract, not fixes. The rows that need a fix are FX-6J's gates (REVIEW-tests.md).
// Expected values come from the JSDoc contracts (defineGate: "a validated, deep-frozen copy ... Invalid -> throws an
// Error whose .reason === 'HARNESS'"; judgeSpec: own keys only, plain objects only; runGate: "A bad option is STOP CLI
// (exit 1, printed); only an `out` without write(s) throws") and from SPEC M15 / C-84 HASOWN, never from running the tool.
// Phase tags (test262 negative-phase idea): API = throws before any gate function runs; CLI = STOP CLI before any spec
// loads ("no spec loaded"). A SENTINEL in every gate-author function proves the refusal came before it could run.
// Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js), the suite's revert-check convention.
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const { defineGate, judgeSpec, runGate, K_ROUNDS, C_COPIES } = await import(pathToFileURL(TOOL).href);

const SHA64 = 'a'.repeat(64);
let reached = 0;   // SENTINEL counter: a gate-author function that runs during defineGate is a phase violation
const sentinel = (what) => () => { reached++; throw new Error('SENTINEL should not reach ' + what); };

const col = () => ({
    source: 'k',
    anchor: 'function work(x) {',
    setup: 'function setup(d) { return { d }; }',
    run: 'function run(st, start, n, reps) { return 0; }',
    one: 'function one(st, op) { return new Float64Array(1); }',
});
const lane = (o = {}) => ({
    id: 'l:0', ops: 16, minWindow: 4, spin: 8, recLen: 1, A: col(), B: col(), bend: ['x + 1', 'x + 2'],
    make: sentinel('make'), workFloor: sentinel('workFloor'), ...o,
});
const spec = (o = {}) => ({
    name: 'adv-gate',
    frozen: [{ name: 'k', frozen: './k.js', sha256: SHA64 }],
    transform: sentinel('transform'),
    gated: { 'l:0': 'WITHIN' },
    lanes: [lane()],
    harnessControls: sentinel('harnessControls'),
    ...o,
});
const judge = (o = {}) => ({ laneIds: ['x:f', 'x:r'], gated: { 'x:f': 'FASTER' }, laneSha: SHA64, ...o });
/** -> the HARNESS Error defineGate threw (API phase), failing if it returned, threw anything else, or ran a SENTINEL. */
function harness(raw, re) {
    const r0 = reached;
    let err = null;
    try { defineGate(raw); } catch (e) { err = e; }
    assert.ok(err !== null, 'defineGate must refuse (API phase)');
    assert.equal(reached, r0, 'a gate-author function ran before the refusal (phase violation)');
    assert.doesNotMatch(String(err.message), /SENTINEL/);
    assert.equal(err.reason, 'HARNESS', 'reason must be HARNESS, got ' + err.reason + ': ' + err.message);
    assert.match(err.message, re);
    return err;
}
/** Run fn with Object.prototype carrying `props` (own, configurable), always restored. */
async function polluted(props, fn) {
    const keys = Object.keys(props);
    for (const k of keys) assert.equal(Object.hasOwn(Object.prototype, k), false, 'Object.prototype.' + k + ' already set');
    for (const k of keys) Object.defineProperty(Object.prototype, k, { value: props[k], configurable: true, writable: true, enumerable: false });
    try { return await fn(); } finally { for (const k of keys) delete Object.prototype[k]; }
}
const cap = () => { const buf = []; return { buf, out: { write(s) { buf.push(s); } } }; };

test('AB-1 control: the base spec is valid, defineGate runs no gate-author function, and the result is a deep-frozen copy', () => {
    const r0 = reached;
    const raw = spec();
    const g = defineGate(raw);
    assert.equal(reached, r0, 'defineGate must never call make / transform / workFloor / harnessControls');
    assert.notEqual(g, raw);
    assert.notEqual(g.lanes[0], raw.lanes[0]);
    for (const o of [g, g.frozen, g.frozen[0], g.gated, g.lanes, g.lanes[0], g.lanes[0].A, g.lanes[0].bend]) assert.ok(Object.isFrozen(o));
    assert.equal(g.lanes[0].make, raw.lanes[0].make, 'functions are kept by reference');
    raw.lanes[0].ops = 3;
    raw.gated['l:0'] = 'CORRUPT';
    assert.equal(g.lanes[0].ops, 16, 'a later edit of the input never reaches the copy');
    assert.equal(g.gated['l:0'], 'WITHIN');
});

test('AB-2 getter TOCTOU: defineGate reads each getter once and validates that one snapshot', () => {
    let nReads = 0, opsReads = 0;
    const raw = spec();
    Object.defineProperty(raw, 'name', { enumerable: true, get() { return ++nReads === 1 ? 'snap-ok' : '!!BAD!!'; } });
    Object.defineProperty(raw.lanes[0], 'ops', { enumerable: true, get() { return ++opsReads === 1 ? 16 : 7; } });
    const g = defineGate(raw);
    assert.equal(nReads, 1);
    assert.equal(opsReads, 1);
    assert.equal(g.name, 'snap-ok');
    assert.equal(g.lanes[0].ops, 16);
    // the reverse flip: bad on the first read -> refused, whatever a second read would give
    let r2 = 0;
    const bad = spec();
    Object.defineProperty(bad.lanes[0], 'ops', { enumerable: true, get() { return ++r2 === 1 ? 7 : 16; } });
    harness(bad, /ops must be a power of two/);
    assert.equal(r2, 1);
});

test('AB-3 Proxy: the copy reads the Proxy once per key; a sibling mutated mid-copy is validated in the copy', () => {
    let reads = 0;
    const back = spec();
    const flip = new Proxy(back.lanes[0], { get(t, p, r) { if (p === 'ops') return ++reads === 1 ? 16 : 7; return Reflect.get(t, p, r); } });
    const g = defineGate(spec({ lanes: [flip] }));
    assert.equal(reads, 1);
    assert.equal(g.lanes[0].ops, 16);
    assert.equal(Object.getPrototypeOf(g.lanes[0]), Object.prototype, 'the copy is a plain object, not the Proxy');
    const backing = spec();
    const trap = new Proxy(backing, { get(t, p, r) { if (p === 'name') backing.lanes[0].ops = 7; return Reflect.get(t, p, r); } });
    harness(trap, /l:0\.ops must be a power of two/);
});

test('AB-4 every defineGate refusal is API phase: HARNESS, no gate-author function ran (table)', () => {
    const L = (o) => spec({ lanes: [lane(o)] });
    const rows = [
        ['unknown top key', spec({ extra: 1 }), /unknown key spec\.extra/],
        ['bad name', spec({ name: 'has space' }), /spec: name/],
        ['ops 7', L({ ops: 7 }), /ops must be a power of two/],
        ['minWindow 0', L({ minWindow: 0 }), /minWindow/],
        ['spin 0', L({ spin: 0 }), /spin/],
        ['bend equal', L({ bend: ['x', 'x'] }), /bend must be/],
        ['bend sparse (no pollution)', L({ bend: new Array(2) }), /bend must be/],
        ['anchor no brace', L({ A: { ...col(), anchor: 'function work(x)' } }), /anchor must be/],
        ['workFloor not a function', L({ workFloor: 'x' }), /workFloor must be a function/],
        ['gated word', spec({ gated: { 'l:0': 'CORRUPT' } }), /gated l:0 word CORRUPT/],
        ['gated unknown lane', spec({ gated: { 'l:9': 'WITHIN' } }), /unknown key gated\.l:9/],
        ['gated empty', spec({ gated: {} }), /gated must name at least one lane/],
        ['frozen sha', spec({ frozen: [{ name: 'k', frozen: './k.js', sha256: 'z' }] }), /frozen k needs/],
        ['frozen name __proto__', spec({ frozen: [{ name: '__proto__', frozen: './k.js', sha256: SHA64 }] }), /frozen name "__proto__"/],
        ['shape reserved key', spec({ shape: [['cpu', 'x']] }), /shape/],
        ['K below the tool K', spec({ K: K_ROUNDS - 1 }), /K must be an integer/],
        ['C below the tool C', spec({ C: C_COPIES - 1 }), /C must be an integer/],
        ['class instance', spec({ gated: new (class G { constructor() { this['l:0'] = 'WITHIN'; } })() }), /plain object/],
        ['Symbol key', spec({ gated: { 'l:0': 'WITHIN', [Symbol('s')]: 1 } }), /plain object/],
        ['null-prototype lane key set', spec({ lanes: [Object.assign(Object.create(null), lane(), { bogus: 1 })] }), /unknown key lane\.bogus/],
    ];
    for (const [name, raw, re] of rows) {
        try { harness(raw, re); } catch (e) { e.message = name + ': ' + e.message; throw e; }
    }
});

test('AB-5 Array subclass / Symbol-tagged array input: the copy is a plain frozen Array (no subclass, no Symbol key)', () => {
    class SubArray extends Array {}
    const subFrozen = SubArray.from([{ name: 'k', frozen: './k.js', sha256: SHA64 }]);
    const bend = ['x + 1', 'x + 2'];
    bend[Symbol('tag')] = 1;
    const g = defineGate(spec({ frozen: subFrozen, lanes: [lane({ bend })] }));
    assert.equal(Object.getPrototypeOf(g.frozen), Array.prototype);
    assert.equal(g.frozen instanceof SubArray, false);
    assert.deepEqual(Object.getOwnPropertySymbols(g.lanes[0].bend), []);
    assert.ok(Object.isFrozen(g.frozen) && Object.isFrozen(g.lanes[0].bend));
});

test('AB-6 cross-realm: a vm-context plain object is not a plain object here (defineGate HARNESS, judgeSpec refuses)', () => {
    const ctx = vm.createContext({});
    harness(spec({ gated: vm.runInContext('({ "l:0": "WITHIN" })', ctx) }), /plain object/);
    assert.throws(() => judgeSpec(vm.runInContext('({ laneIds: ["x:f"], gated: { "x:f": "FASTER" }, laneSha: "' + SHA64 + '" })', ctx)), /^Error: judgeSpec: the argument must be a plain object/);
    assert.throws(() => judgeSpec(judge({ gated: vm.runInContext('({ "x:f": "FASTER" })', ctx) })), /judgeSpec: gated must be a plain object/);
    // control: the same text in this realm is accepted
    assert.equal(judgeSpec(judge()).gated['x:f'], 'FASTER');
});

test('AB-7 judgeSpec reads JUDGE_KEYS as own keys only: an Object.prototype value is never a default and never a key', async () => {
    await polluted({ dialect: 'ab-gate@7e0f9262', K: 999, C: 999, run: 'SUBSET', shape: [['polluted', '1']] }, () => {
        const sp = judgeSpec(judge());
        assert.equal(sp.dialect, undefined);
        assert.equal(sp.K, K_ROUNDS);
        assert.equal(sp.C, C_COPIES);
        assert.equal(sp.run, 'ALL');
        assert.equal(sp.shape.length, 0);
        assert.equal(sp.laneSha, SHA64);
    });
    await polluted({ laneIds: ['x:f'], gated: { 'x:f': 'FASTER' }, laneSha: SHA64 }, () => {
        assert.throws(() => judgeSpec({}), /judgeSpec: laneIds must be a non-empty array/);
        assert.throws(() => judgeSpec({ laneIds: ['x:f'] }), /judgeSpec: gated must be a plain object/);
        assert.throws(() => judgeSpec({ laneIds: ['x:f'], gated: { 'x:f': 'FASTER' } }), /judgeSpec: laneSha missing/);
    });
});

test('AB-8 runGate refusals are CLI phase (STOP CLI, exit 1, before any spec loads); only a bad out throws', async () => {
    const c1 = cap();
    assert.equal(await runGate('', { run: 'ALL', out: c1.out }), 1);
    assert.match(c1.buf.join(''), /^STOP CLI: runGate: gateFile must be a non-empty path string\n/);
    assert.match(c1.buf.join(''), /no spec loaded/);
    // RUN_OPTS read as own keys only: an inherited run / oracleOnly / K is never an option
    const c2 = cap();
    const code = await polluted({ run: 'ALL', oracleOnly: true, K: 11 }, () => runGate('./never-loaded.gate.mjs', { out: c2.out }));
    assert.equal(code, 1);
    assert.match(c2.buf.join(''), /^STOP CLI: give --run ALL\|<ids>/);
    assert.match(c2.buf.join(''), /no spec loaded/);
    // review r1 blocker 1: with an own run, the inherited K must reach the --K check and be ignored there
    const c3 = cap();
    await polluted({ K: 0 }, () => runGate('./never-loaded.gate.mjs', { run: 'ALL', out: c3.out }));
    assert.doesNotMatch(c3.buf.join(''), /--K 1\.\.51/);
    assert.match(c3.buf.join(''), /no spec loaded/);
    for (const bad of [{}, null, { write: 1 }]) await assert.rejects(() => runGate('./x.mjs', { out: bad }), { name: 'TypeError', message: /runGate: out must be an object with a write\(s\) method/ });
});
