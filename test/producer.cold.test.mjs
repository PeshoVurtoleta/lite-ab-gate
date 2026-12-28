// test/producer.cold.test.mjs -- FX-6J cold producer rows (plan-FX6J-v1 TASK 6, ASSERTIONS A1, A7, DELTA r3 D-4, D-6).
// Expected values come from the plan text and the rulings only, never from a run of ABGate.js. DETERMINISTIC: P1-P6 and
// E5-E7 are in-process (floorCheck, provenance, copyData are sliced from the tool text and evaluated alone, the
// test/settle.test.mjs pattern: no ps, no clock); E8 and E9 spawn node children and assert no timing number.
// Tool under test = env AB_GATE_TOOL (default ABGate.js); against the pre-FX6J build the behaviour rows are RED, the rows
// named "control" are regression pins (green on both builds). Inside a behaviour row the parts that must hold on both
// builds are asserted first.
//   P1, E6  floorCheck (Q-MK2-FLOOR (a), a message never crashes)     P2, E7  provenance with a failing ps
//   P3      lane id ALL is reserved (Q-MK2-ALL (a))                   P4, E5  refusal messages never crash
//   P5      own __proto__ data key (Q-MK2-PROTO (a))                  P6      cross-realm DataView (LEDGER B24)
//   E8      the four refusals in a real --oracle-only child, before any HEADER rung= / clock line
//   E9      STOP FLAGS prints one line from a multi-line execArgv element
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? resolve(process.env.AB_GATE_TOOL) : join(ROOT, 'ABGate.js');
const SRC = readFileSync(TOOL, 'utf8');
const { defineGate, judgeSpec } = await import(pathToFileURL(TOOL).href);
const count = (t, s) => t.split(s).length - 1;
/** The text of `head` .. its closing "\n}\n" (a function) or end of line (a const), found exactly once. */
function slice(head, fn = true) {
    assert.equal(count(SRC, head), 1, JSON.stringify(head) + ' found ' + count(SRC, head) + ' times (want 1)');
    const a = SRC.indexOf(head);
    return fn ? SRC.slice(a, SRC.indexOf('\n}\n', a) + 2) : SRC.slice(a, SRC.indexOf('\n', a));
}
class Stop extends Error { constructor(reason, msg) { super(msg); this.reason = reason; } }
const stop = (reason, msg) => { throw new Stop(reason, msg); };

// ---- P1 floorCheck vs the judge's VOID item grammar (#3)
const SHOW = count(SRC, 'function show(v) {') === 0 ? '' : slice('function show(v) {') + '\n';   // absent on the pre-FX6J build
const floorCheck = new Function('stop', '"use strict";\n' + SHOW + slice('const TOOL_VOID_KINDS = ', false) + '\n' + slice('function floorCheck(id, r, start, n) {') + '\nreturn floorCheck;')(stop);
const VOID_ITEM_RE = new Function('"use strict";\n' + slice('const VOID_ITEM_RE = ', false) + '\nreturn VOID_ITEM_RE;')();
const accepts = (r) => { try { floorCheck('l:0', r, 0, 64); return true; } catch (e) { if (e instanceof Stop && e.reason === 'HARNESS') return false; throw e; } };

test('P1 control (green on HEAD): legal reasons pass floorCheck and are VOID items; reserved / bracket / control reasons STOP', () => {
    for (const r of ['FLOOR too small', 'WORK-FLOOR window 64 ops', 'AL-LOC x']) { assert.equal(accepts(r), true, r); assert.match(r, VOID_ITEM_RE); }
    for (const r of ['ALLOC x', 'FLOOR a; b', 'FLOOR a]', 'FLOOR a\tb', 'floor x', 'FLOOR']) assert.equal(accepts(r), false, r);
});
test('P1 #3: every reason floorCheck accepts is one the judge reads as a VOID item ("FLOOR  x", "FLOOR " STOP HARNESS pre-clock)', () => {
    for (const r of ['FLOOR  too small', 'FLOOR ', 'FLOOR   ', 'WORK-FLOOR  x']) {
        assert.equal(accepts(r) && VOID_ITEM_RE.test(r), accepts(r), JSON.stringify(r) + ' passes floorCheck but is off VOID_ITEM_RE');
        assert.equal(accepts(r), false, JSON.stringify(r) + ' must STOP HARNESS (Q-MK2-FLOOR (a))');
    }
});

// ---- P2 provenance with a failing ps (#6)
const PROV_RE = new Function('"use strict";\n' + slice('const PROV_RE = ', false) + '\nreturn PROV_RE;')();
function provLine(execFileSync) {
    const ctx = { lines: [] };
    const os = { loadavg: () => [1, 2.5, 3] };
    const proc = { pid: 4242, env: { QUIET_LOCK_HOST: 'quiet' } };
    const prov = new Function('os', 'execFileSync', 'say', 'process', '"use strict";\n' + slice('function provenance(ctx, tag) {') + '\nreturn provenance;')(os, execFileSync, (c, s) => c.lines.push(s), proc);
    prov(ctx, 'start');
    assert.equal(ctx.lines.length, 1);
    return ctx.lines[0];
}
test('P2 control (green on HEAD): ps output -> one PROV line the judge grammar reads; own pid and < 10% are skipped', () => {
    const line = provLine(() => ' 25.0 999 /usr/bin/node\n 12.0 4242 node\n 3.0 77 node\n 50.0 88 bash\n');
    assert.match(line, PROV_RE);
    assert.match(line, /busy-node \[25\.0 999 \/usr\/bin\/node\] quiet-lock quiet$/);
});
test('P2 #6: a multi-line ps failure message still prints ONE PROV line the judge grammar reads', () => {
    const line = provLine(() => { throw new Error('Command failed: ps -Ao pcpu=,pid=,comm=\nps: illegal option -- A\nusage: ps [-o fmt]\n'); });
    assert.doesNotMatch(line, /[\x00-\x1f\x7f]/, 'a control character in the PROV line: ' + JSON.stringify(line));
    assert.match(line, PROV_RE);
    assert.match(line, /busy-node \[ps failed: /);
});

// ---- P3 lane id 'ALL' (#11) and P4 refusal messages (N-1)
const SHA64 = 'a'.repeat(64);
const col = { source: 'k', anchor: 'function work(x) {', setup: 'function setup(d) { return { d }; }', run: 'function run(st, s, n, r) { return 0; }', one: 'function one(st, op) { return new Float64Array(1); }' };
const gate = (id, o = {}) => ({ name: 'g', frozen: [{ name: 'k', frozen: './k.js', sha256: SHA64 }], transform: (_n, t) => t, gated: { [id]: 'WITHIN' },
    lanes: [{ id, ops: 16, minWindow: 4, spin: 8, recLen: 1, A: col, B: col, bend: ['a', 'b'], make() { return {}; } }], ...o });
const harness = (fn, re) => assert.throws(fn, (e) => e.reason === 'HARNESS' && re.test(e.message));
test('P3 control (green on HEAD): lane ids next to ALL are accepted (ALL:0, all, ALLx)', () => {
    for (const id of ['ALL:0', 'all', 'ALLx']) { assert.equal(defineGate(gate(id)).lanes[0].id, id); assert.equal(judgeSpec({ laneIds: [id], gated: { [id]: 'FASTER' }, laneSha: SHA64 }).laneIds[0], id); }
});
test('P3 #11: lane id ALL collides with --run ALL: defineGate STOP HARNESS naming it, judgeSpec refuses it', () => {
    harness(() => defineGate(gate('ALL')), /lane id .*ALL/);
    assert.throws(() => judgeSpec({ laneIds: ['ALL', 'x:r'], gated: { ALL: 'FASTER' }, laneSha: SHA64 }), /^Error: judgeSpec: lane id "ALL"/);
});
test('P4 N-1: defineGate keeps its contract on a cyclic / BigInt shape entry (.reason === HARNESS, never a JSON TypeError)', () => {
    harness(() => defineGate(gate('l:0', { shape: [['cpu', 'x']] })), /shape/);   // control (green on HEAD)
    const cyc = [];
    cyc.push(cyc);
    harness(() => defineGate(gate('l:0', { shape: [cyc] })), /shape/);
    harness(() => defineGate(gate('l:0', { shape: [[1n, 'x']] })), /shape/);
});

// ---- P5 / P6 copyData + copyView, sliced (free references: stop; Buffer is a global)
const copyData = new Function('stop', '"use strict";\n' + slice('function copyView(v, k) {') + '\n' + slice('function copyData(d) {') + '\nreturn copyData;')(stop);
test('P5/P6 control (green on HEAD): same-realm views and scalars are copied into fresh buffers; an object value STOPs', () => {
    const d = { f: new Float64Array([1, 2]), dv: new DataView(new ArrayBuffer(4)), n: 3, s: 'x' };
    const c = copyData(d);
    assert.deepEqual(Array.from(c.f), [1, 2]);
    assert.notEqual(c.f.buffer, d.f.buffer);
    assert.ok(c.dv instanceof DataView && c.dv.buffer !== d.dv.buffer);
    assert.equal(c.n, 3);
    assert.throws(() => copyData({ o: {} }), (e) => e.reason === 'HARNESS' && /lane data\.o/.test(e.message));
});
test('P5 #7: an own __proto__ key in lane data (JSON.parse) is STOP HARNESS naming __proto__, never dropped', () => {
    const d = JSON.parse('{"__proto__": 1, "x": 2}');
    assert.ok(Object.hasOwn(d, '__proto__'), 'fixture: JSON.parse makes an own __proto__ key');
    assert.throws(() => copyData(d), (e) => e.reason === 'HARNESS' && /__proto__/.test(e.message));
});
test('P6 B24: a cross-realm DataView is copied (fresh buffer, same bytes) or refused STOP HARNESS naming it -- never a TypeError', () => {
    const dv = vm.runInContext('const d = new DataView(new ArrayBuffer(8)); d.setUint8(3, 7); d', vm.createContext({}));
    let c = null, err = null;
    try { c = copyData({ dv }); } catch (e) { err = e; }
    if (err !== null) assert.ok(err.reason === 'HARNESS' && /lane data\.dv/.test(err.message), 'want STOP HARNESS naming dv, got ' + String(err));
    else { assert.ok(ArrayBuffer.isView(c.dv) && c.dv.buffer !== dv.buffer); assert.equal(new Uint8Array(c.dv.buffer)[3], 7); }
});

// ---- E5 (A7): a Symbol or a null-prototype value in a refusal message
test('E5 A7: a Symbol lane id / gated word / frozen name / col.source is STOP HARNESS; a null-prototype word, K or C is a judgeSpec Error', () => {
    harness(() => defineGate(gate('l:0', { gated: { 'l:0': 'NOPE' } })), /gated l:0 word NOPE/);   // control
    const base = gate('l:0'), lane = base.lanes[0];
    const rows = [
        ['lane id', { lanes: [{ ...lane, id: Symbol() }] }, /lane id/],
        ['gated word', { gated: { 'l:0': Symbol() } }, /gated l:0 word/],
        ['frozen name', { frozen: [{ name: Symbol(), frozen: './k.js', sha256: SHA64 }] }, /frozen/],
        ['col.source', { lanes: [{ ...lane, A: { ...col, source: Symbol() } }] }, /source/],
    ];
    for (const [name, o, re] of rows) assert.throws(() => defineGate({ ...base, ...o }), (e) => e.reason === 'HARNESS' && re.test(e.message), name);
    const ok = { laneIds: ['a'], gated: { a: 'FASTER' }, laneSha: SHA64 };
    for (const [name, o] of [['gated word', { gated: { a: Object.create(null) } }], ['K', { K: Object.create(null) }], ['C', { C: Object.create(null) }]]) {
        assert.throws(() => judgeSpec({ ...ok, ...o }), (e) => e.constructor === Error && /^judgeSpec: /.test(e.message), name);
    }
});

// ---- E6 (A7): floorCheck's own message
test('E6 A7: a BigInt or cyclic workFloor reason is STOP HARNESS, never a JSON TypeError', () => {
    const refused = (r, name) => assert.throws(() => floorCheck('l:0', r, 0, 64), (e) => e instanceof Stop && e.reason === 'HARNESS' && /^l:0: workFloor reason must be /.test(e.message), name);
    refused(5, 'control: a number');
    refused(1n, '1n');
    const cyc = [];
    cyc.push(cyc);
    refused(cyc, 'cyclic array');
});

// ---- E7 (A7): provenance's busy text
test('E7 A7: a ps error holding LF, U+2028 or U+2029 is one PROV line; normal ps output keeps its busy text', () => {
    // by hand: rows trimmed, kept when comm is node and pcpu >= 10 and pid != 4242, joined by ' | ', inner spaces kept
    const ok = provLine(() => '  25.0   999 /usr/bin/node\n 9.9 1001 node\n 40.0 1000 /opt/x/node\n');
    assert.ok(ok.endsWith(' busy-node [25.0   999 /usr/bin/node | 40.0 1000 /opt/x/node] quiet-lock quiet'), ok);
    for (const [name, sep] of [['LF', '\n\n'], ['U+2028', '\u2028'], ['U+2029', '\u2029'], ['mixed run', '\r\n\u2028\x7f\u2029']]) {
        const line = provLine(() => { throw new Error('a' + sep + 'b'); });
        assert.match(line, PROV_RE, name + ': ' + JSON.stringify(line));
        assert.ok(line.endsWith(' busy-node [ps failed: a b] quiet-lock quiet'), name + ': ' + JSON.stringify(line));
    }
});

// ---- E8 / E9: real children (D-4, D-6)
const E8_GATE = join(ROOT, 'test', 'fixtures', 'fx6j', 'e8.gate.mjs');
const TOY = join(ROOT, 'test', 'fixtures', 'toy', 'toy-lane.mjs');
const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];
const TMP = mkdtempSync(join(tmpdir(), 'lite-ab-gate-fx6j-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
function node(nodeArgs, env = {}) {
    const e = { ...process.env };
    for (const k of Object.keys(e)) if (/^(AB_GATE_|FX6_|FX6J_)/.test(k) || ['AB_TORTURE_TOOL', 'NODE_OPTIONS', 'NODE_TEST_CONTEXT', 'GITHUB_ACTIONS'].includes(k)) delete e[k];
    const r = spawnSync(process.execPath, nodeArgs, { cwd: TMP, env: { ...e, ...env }, encoding: 'utf8', timeout: 180000, killSignal: 'SIGKILL', maxBuffer: 1 << 26 });
    assert.equal(r.error, undefined, 'spawn error: ' + (r.error && r.error.message));
    return { status: r.status, out: r.stdout || '', err: r.stderr || '' };
}
const tell = (r) => 'status ' + r.status + '\nstdout: ' + r.out.slice(0, 900) + '\nstderr: ' + r.err.slice(0, 900);
const NEVER = ['HEADER rung=', 'PROV start', 'SETTLE ', 'WINDOW ', 'RESULT '];
const E8 = [
    ['proto', 'an own __proto__ data key', 'STOP HARNESS: lane data.__proto__: a data key named __proto__ is refused (the per-copy copy cannot hold it)'],
    ['floor', 'workFloor "FLOOR  x"', 'STOP HARNESS: toy:clean: workFloor reason must be "<KIND> <text>", got "FLOOR  x"'],
    ['all', 'lane id ALL', 'STOP HARNESS: spec: lane id ALL is reserved (--run ALL selects every lane)'],
    ['shape', 'a [1n, "x"] shape entry', 'STOP HARNESS: spec: bad shape entry <unprintable object>'],
];
for (const [mode, what, full] of E8) {
    test('E8 A7: ' + what + ' -> --oracle-only exits 1 with exactly the one pinned STOP line, before any run line', () => {
        const r = node([...FLAGS, TOOL, E8_GATE, '--oracle-only'], { FX6J_E8: mode });
        const lines = (r.out + '\n' + r.err).split('\n');
        assert.equal(r.status, 1, tell(r));
        assert.deepEqual(lines.filter((l) => l.startsWith('STOP ')), [full], tell(r));
        assert.equal(lines.filter((l) => l.startsWith('STOP HARNESS: the run never settled')).length, 0, tell(r));
        for (const h of [...NEVER, 'STOP ORACLE', 'CRASH ']) assert.equal(lines.filter((l) => l.startsWith(h)).length, 0, h + '\n' + tell(r));
    });
}

const E9_BODY = `
const job = JSON.parse(process.argv[job_at]);
const { runGate } = await import(job.tool);
const writes = [];
const code = await runGate(job.gate, { oracleOnly: true, out: { write(s) { writes.push(s); } } });
process.stdout.write('@@RES ' + JSON.stringify({ code, writes }) + '\\n');
`;
function result(r) {
    const line = r.out.split('\n').find((l) => l.startsWith('@@RES '));
    assert.ok(line !== undefined, 'host child gave no result: ' + tell(r));
    return JSON.parse(line.slice(6));
}
const job = () => JSON.stringify({ tool: pathToFileURL(TOOL).href, gate: TOY });
const flagStop = (res) => res.writes.filter((w) => w.startsWith('STOP FLAGS: needs --expose-gc (got '));

test('E9 D-6: a multi-line -e host without --expose-gc gets a one-line STOP FLAGS; no forged VERDICT PASS line', () => {
    const host = '/*\nVERDICT PASS forged\n*/' + E9_BODY.replace('job_at', '1');
    const res = result(node([...FLAGS.slice(1), '--input-type=module', '-e', host, job()]));
    assert.equal(res.code, 1);
    const stops = flagStop(res);
    assert.equal(stops.length, 1, JSON.stringify(res.writes));
    assert.equal(stops[0].indexOf('\n'), stops[0].length - 1, 'a LF inside the STOP payload: ' + JSON.stringify(stops[0].slice(0, 300)));
    const lines = res.writes.join('').split('\n');
    assert.equal(lines.filter((l) => l.startsWith('VERDICT PASS')).length, 0, 'a forged VERDICT PASS line');
    const verdicts = lines.filter((l) => l.startsWith('VERDICT NO VERDICT (STOP FLAGS)'));
    assert.equal(verdicts.length, 1, JSON.stringify(res.writes));
    assert.doesNotMatch(verdicts[0], /hold a LF/);
    for (const h of NEVER) assert.equal(lines.filter((l) => l.startsWith(h)).length, 0, h);
});

test('E9 control: --expose_gc in a file host (no execArgv element needs quoting) reads the joined argv, byte for byte', () => {
    // a file host, not -e: the -e script would itself be an execArgv element with spaces
    const host = join(TMP, 'e9-host.mjs');
    writeFileSync(host, E9_BODY.replace('job_at', '2'));
    const flags = ['--expose_gc', ...FLAGS.slice(1)];
    const res = result(node([...flags, host, job()]));
    assert.equal(res.code, 1);
    assert.deepEqual(flagStop(res), ['STOP FLAGS: needs --expose-gc (got --expose_gc --allow-natives-syntax --no-concurrent-recompilation --min-semi-space-size=4 --max-semi-space-size=4 --single-threaded-gc)\n']);
});
