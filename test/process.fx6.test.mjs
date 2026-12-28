// test/process.fx6.test.mjs -- FX-6 B2: the INDEPENDENT ORACLE for the process / CLI rows (plan-FX6-v1 ASSERTIONS A1-A7,
// A10 (listeners), A11, DELTA r1 D1 / D2 / D4 / D5; SPEC C-76, C-78, C-100). Expected values come from the plan text only,
// never from a run of ABGate.js. Oracle: spawned children (exit code + stdout / stderr lines); "sliced" rows evaluate one
// function's own text taken from the file. Tool under test = env AB_GATE_TOOL (default ABGate.js); against the pre-FX6
// frozen build the behaviour rows are RED. A row marked "pin:" is a regression pin (green on both builds).
// No timing number is asserted anywhere. MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only, zero deps.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const envPath = (name, dflt) => (process.env[name] !== undefined && process.env[name] !== '' ? resolve(process.env[name]) : dflt);
const TOOL = envPath('AB_GATE_TOOL', join(ROOT, 'ABGate.js'));
const SPEC_SRC = envPath('FX6_SPEC_SRC', join(ROOT, 'test', 'spec.test.mjs'));         // D5 fails-on-old override
const TORTURE_SRC = envPath('FX6_TORTURE_SRC', join(ROOT, 'test', 'torture.mjs'));     // D5 fails-on-old override
const TOY_DIR = join(ROOT, 'test', 'fixtures', 'toy');
const TOY = join(TOY_DIR, 'toy-lane.mjs');
const fx6 = (n) => join(ROOT, 'test', 'fixtures', 'fx6', n + '.gate.mjs');
const LOG = join(ROOT, 'test', 'fixtures', 'golden', 'cli.log');
const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];
const UNSETTLED = 'STOP HARNESS: the run never settled';
const NEVER_HEADS = ['HEADER rung=', 'PROV start', 'SETTLE ', 'WINDOW ', 'RESULT '];   // D1

const TMP = mkdtempSync(join(tmpdir(), 'lite-ab-gate-fx6-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
const STUB = join(TMP, 'sigterm-deaf.mjs');   // ignores SIGTERM, self-exits 0 after 8 s (so no row can leak it)
writeFileSync(STUB, "process.on('SIGTERM', () => {});\nsetTimeout(() => process.exit(0), 8000);\n");

function cleanEnv(extra) {
    const e = { ...process.env };
    delete e.AB_GATE_INJECT;
    delete e.GITHUB_ACTIONS;
    delete e.NODE_OPTIONS;
    delete e.NODE_TEST_CONTEXT;
    for (const k of Object.keys(e)) if (k.startsWith('FX6_')) delete e[k];   // a row sets its own through `extra`
    return { ...e, ...extra };
}
function node(nodeArgs, env = {}) {
    const r = spawnSync(process.execPath, nodeArgs, { cwd: TMP, env: cleanEnv(env), encoding: 'utf8', timeout: 180000, killSignal: 'SIGKILL', maxBuffer: 1 << 26 });
    assert.equal(r.error, undefined, 'spawn error: ' + (r.error && r.error.message));
    return { status: r.status, signal: r.signal, out: r.stdout || '', err: r.stderr || '' };
}
const cli = (gate, args, env, flags = FLAGS) => node([...flags, TOOL, gate, ...args], env);
const linesOf = (r) => (r.out + '\n' + r.err).split('\n');
const heads = (r, h) => linesOf(r).filter((l) => l.startsWith(h));
const show = (r) => 'status ' + r.status + ' signal ' + r.signal + '\nstdout: ' + r.out.slice(0, 600) + '\nstderr: ' + r.err.slice(0, 600);
function noRunLines(r) {   // D1
    for (const h of NEVER_HEADS) assert.equal(heads(r, h).length, 0, 'a refusal printed a "' + h + '" line\n' + show(r));
}
function unsettledLine(r) {
    const hit = r.err.split('\n').filter((l) => l.startsWith(UNSETTLED));
    assert.equal(hit.length, 1, 'want exactly one stderr line "' + UNSETTLED + '"\n' + show(r));
}

// ================================================================ A1: a never-settling top-level await (C-76 / M6)
const MODES = [['--verdict-file', LOG], ['--run', 'ALL'], ['--oracle-only'], ['--selftest-untimed'], ['--selftest']];
for (const args of MODES) {
    test('A1 tla.gate ' + args[0] + ': exit 1, one "run never settled" stderr line, empty stdout', () => {
        const r = cli(fx6('tla'), args);
        assert.equal(r.status, 1, show(r));
        assert.equal(r.out, '', show(r));
        unsettledLine(r);
    });
}
test('A1 tla.gate with the exit listeners removed (FX6_RMALL=1): the default exit code alone gives 1', () => {
    const r = cli(fx6('tla'), ['--oracle-only'], { FX6_RMALL: '1' });
    assert.equal(r.status, 1, show(r));
    assert.equal(r.out, '', show(r));
});

// ================================================================ A2: process.exit inside the gate file
for (const [mode, args] of [['import0', ['--run', 'ALL']], ['import3', ['--oracle-only']], ['make0', ['--oracle-only']]]) {
    test('A2 exit.gate ' + mode + ': exit 1, the unsettled line, no PROV start / SETTLE / WINDOW / RESULT', () => {
        const r = cli(fx6('exit'), args, { FX6_EXIT: mode });
        assert.equal(r.status, 1, show(r));
        unsettledLine(r);
        for (const h of NEVER_HEADS.slice(1)) assert.equal(heads(r, h).length, 0, h + '\n' + show(r));
    });
}

// ================================================================ A3: beforeExit hijack of a settled nonzero code
for (const mode of ['code0', 'exit0', 'code256', 'exit256']) {
    test('A3 hijack.gate ' + mode + ' with --run nope: the settled STOP stays exit 1', () => {
        const r = cli(fx6('hijack'), ['--run', 'nope'], { FX6_HIJACK: mode });
        assert.equal(heads(r, 'STOP CLI: unknown lane nope').length, 1, show(r));
        assert.equal(r.status, 1, show(r));
        noRunLines(r);
    });
}
test('A3 pin: a late uncaught throw after a clean --oracle-only stays nonzero', () => {
    const r = cli(fx6('hijack'), ['--oracle-only'], { FX6_HIJACK: 'throw' });
    assert.equal(heads(r, 'ORACLE-ONLY ALL:').length, 1, show(r));
    assert.ok(r.err.includes('fx6 hijack throw'), show(r));
    assert.ok(Number.isInteger(r.status) && r.status !== 0, show(r));
});
test('A3 pin: sink.gate --oracle-only: cli() rejects -> one CRASH stderr line, exit 1', () => {
    const r = cli(fx6('sink'), ['--oracle-only']);
    assert.equal(r.status, 1, show(r));
    assert.equal(r.err.split('\n').filter((l) => l.startsWith('CRASH Error: fx6 sink')).length, 1, show(r));
    assert.equal(r.err.includes(UNSETTLED), false, show(r));
});
test('A3 pin: the plain toy --oracle-only exits 0 with no STOP', () => {
    const r = cli(TOY, ['--oracle-only']);
    assert.equal(r.status, 0, show(r));
    assert.equal(heads(r, 'STOP ').length, 0, show(r));
});

// ================================================================ A4 / A5: harnessControls (C-76 / M7), via runGate
const HOST = `
const job = JSON.parse(process.argv[1]);
const { runGate } = await import(job.tool);
const lines = [];
const code = await runGate(job.gate, { run: 'toy:clean', K: 3, out: { write(s) { lines.push(s); } } });
process.stdout.write('@@RES ' + JSON.stringify({ code, text: lines.join('') }) + '\\n');
`;
function hc(mode) {
    const r = node([...FLAGS, '--input-type=module', '-e', HOST, JSON.stringify({ tool: pathToFileURL(TOOL).href, gate: fx6('hc') })], { FX6_HC: mode });
    const line = r.out.split('\n').find((l) => l.startsWith('@@RES '));
    assert.ok(line !== undefined, 'host child gave no result: ' + show(r));
    const res = JSON.parse(line.slice(6));
    return { ...r, code: res.code, lines: res.text.split('\n') };
}
const count = (lines, h) => lines.filter((l) => l.startsWith(h)).length;
// the STOP text is the plan's: (it returned <typeof, or null>, want undefined); typeof a Promise is "object"
for (const [mode, kind] of [['async', 'object'], ['null', 'null'], ['zero', 'number'], ['false', 'boolean']]) {
    test('A4 harnessControls ' + mode + ' -> code 1, "must be synchronous (it returned ' + kind + ')", NO VERDICT, no PROV end' +
        (mode === 'async' ? ', host exits 0 with no late STOP' : ''), () => {
        const r = hc(mode);
        assert.equal(r.code, 1, r.lines.slice(-6).join('\n'));
        const want = 'STOP HARNESS: harnessControls must be synchronous (it returned ' + kind + ', want undefined)';
        assert.equal(r.lines.filter((l) => l === want).length, 1, r.lines.slice(-6).join('\n'));
        assert.equal(count(r.lines, 'VERDICT NO VERDICT (STOP HARNESS)'), 1, r.lines.slice(-6).join('\n'));
        assert.equal(count(r.lines, 'PROV end '), 0, 'PROV end printed');
        assert.equal(r.status, 0, show(r));
        assert.equal(r.err.split('\n').filter((l) => l.startsWith('STOP ')).length, 0, show(r));
    });
}
test('A4 pin: harnessControls returning undefined -> code 2 (subset run), one PROV end, no STOP', () => {
    const r = hc('ok');
    assert.equal(r.code, 2, r.lines.slice(-6).join('\n'));
    assert.equal(count(r.lines, 'PROV end '), 1);
    assert.equal(count(r.lines, 'STOP '), 0);
    assert.equal(r.status, 0, show(r));
});
test('A5 harnessControls stop(): the STOP log holds no PROV end line in any prefix', () => {
    const r = hc('stop');
    assert.equal(r.code, 1);
    assert.equal(r.lines.filter((l) => l === 'STOP HARNESS: fx6 hc stop').length, 1, r.lines.slice(-6).join('\n'));
    assert.equal(count(r.lines, 'PROV start '), 1);
    assert.equal(count(r.lines, 'PROV end '), 0, 'PROV end precedes the STOP');
});

test('A4 pin: hc.gate stop with --oracle-only exits 0: harnessControls never runs in oracle-only mode', () => {
    const r = cli(fx6('hc'), ['--oracle-only'], { FX6_HC: 'stop' });
    assert.equal(r.status, 0, show(r));
    assert.equal(heads(r, 'ORACLE-ONLY ALL:').length, 1, show(r));
    assert.equal(heads(r, 'STOP HARNESS').length, 0, show(r));
    assert.equal(linesOf(r).filter((l) => l.includes('must be synchronous')).length, 0, show(r));
});

// ---- A5 judge control: a clean synthetic tool log (grammar as test/judge.rows.test.mjs writes it), one gated lane
const SHA = 'ab'.repeat(32);
const own8 = () => createHash('sha256').update(readFileSync(TOOL)).digest('hex').slice(0, 8);
function cleanLog() {
    const k = 11;
    const raw = (v) => Array(k).fill(v).join(',');
    return [
        'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6.202.34-node.28 cpu Synthetic CPU K=11 C=3 ops=1024 minWindow=64 inject=null',
        'HEADER spec synth lane-file /synthetic/lane.mjs lane-sha256=' + SHA + ' transform=k.js:edited | tool /synthetic/ABGate.js sha256 ' + own8(),
        'HEADER frozen k.js /synthetic/frozen/k.js sha256 00000000 ok; live not bound (frozen only)',
        'HEADER GATED x:w=WITHIN; every other lane REPORTED',
        'PROV start 2026-11-24T05:59:30.367Z load 1.61 1.63 1.79 busy-node [] quiet-lock quiet',
        'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok',
        'SETTLE lane=x:w passes=1 pass-bytes=0 settled=yes',
        'WINDOW lane=x:w tool-bytes=0 scavenges=0',
        'RESULT lane=x:w (gated) A=1.00[1.00..1.00] B=1.00[1.00..1.00] ns/op B/A=1.000[1.000..1.000] word=WITHIN B-A=0.00[0.00..0.00]ns aa=1.000[1.000..1.000]' +
            ' slow=2.000[2.000..2.000] ab=n/a B/AB=n/a wordAB=n/a bop=A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000 win=1 reps=A:1,B:1 spin=16 warm=1',
        'RAW lane=x:w B/A=' + raw('1.0000') + ' AA=' + raw('1.0000') + ' SLOW=' + raw('2.0000'),
        'WARM lane=x:w round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0000 AA/A=1.0000 SLOW/A=2.0000',
        'PROV end 2026-11-24T05:59:31.075Z load 1.61 1.63 1.79 busy-node [] quiet-lock quiet',
    ];
}
test('A5 pin (judge control): the old order cut after PROV end reads 0; the new order reads nonzero at every cut', async () => {
    const { judgeSpec, verdictOf } = await import(pathToFileURL(TOOL).href);
    const spec = judgeSpec({ laneIds: ['x:w'], gated: { 'x:w': 'WITHIN' }, shape: [['ops', '1024'], ['minWindow', '64']], K: 11, C: 3, laneSha: SHA });
    const log = cleanLog(), stopTail = ['STOP HARNESS: x', 'VERDICT NO VERDICT (STOP HARNESS)'];
    assert.equal(verdictOf(spec, log).code, 0, verdictOf(spec, log).text);
    const oldOrder = [...log, ...stopTail];
    assert.equal(verdictOf(spec, oldOrder.slice(0, log.length)).code, 0, 'the cut old-order log must read PASS');
    assert.notEqual(verdictOf(spec, oldOrder).code, 0);
    const newOrder = [...log.slice(0, -1), ...stopTail];
    for (let n = 0; n <= newOrder.length; n++) assert.notEqual(verdictOf(spec, newOrder.slice(0, n)).code, 0, 'cut at ' + n);
});

// ================================================================ A6: a conflicting flag is STOP FLAGS (C-78 / M19)
const L = (i) => FLAGS[i];
// [row, execArgv, the offending entry, the one literal its family allows]; one family per literal, each its own row
const STOPS = [
    ['--no-expose-gc before the six', ['--no-expose-gc', ...FLAGS], '--no-expose-gc', L(0)],
    ['--no-expose-gc after the six', [...FLAGS, '--no-expose-gc'], '--no-expose-gc', L(0)],
    ['--expose_gc beside the literal', [...FLAGS, '--expose_gc'], '--expose_gc', L(0)],
    ['--no-allow-natives-syntax', ['--no-allow-natives-syntax', ...FLAGS], '--no-allow-natives-syntax', L(1)],
    ['--concurrent-recompilation', ['--concurrent-recompilation', ...FLAGS], '--concurrent-recompilation', L(2)],
    ['--min-semi-space-size=1', ['--min-semi-space-size=1', ...FLAGS], '--min-semi-space-size=1', L(3)],
    ['--max-semi-space-size=64', [...FLAGS, '--max-semi-space-size=64'], '--max-semi-space-size=64', L(4)],
    ['--max-semi-space-size=04', [...FLAGS, '--max-semi-space-size=04'], '--max-semi-space-size=04', L(4)],
    ['--max_semi_space_size=4', [...FLAGS, '--max_semi_space_size=4'], '--max_semi_space_size=4', L(4)],
    ['--no-single-threaded-gc', ['--no-single-threaded-gc', ...FLAGS], '--no-single-threaded-gc', L(5)],
];
for (const [name, argv, entry, literal] of STOPS) {
    test('A6 ' + name + ' -> exit 1, STOP FLAGS: conflicting ' + entry + ', no run lines', () => {
        const r = cli(TOY, ['--oracle-only'], {}, argv);
        assert.equal(r.status, 1, show(r));
        const hit = heads(r, 'STOP FLAGS: conflicting ' + entry + ' (the ');
        assert.equal(hit.length, 1, show(r));
        assert.ok(hit[0].includes('family allows only ' + literal + '; got '), hit[0]);
        noRunLines(r);
    });
}
test('A6 pin: --expose_gc instead of the literal -> the existing "needs" STOP, no run lines', () => {
    const r = cli(TOY, ['--oracle-only'], {}, ['--expose_gc', ...FLAGS.slice(1)]);
    assert.equal(r.status, 1, show(r));
    assert.equal(heads(r, 'STOP FLAGS: needs --expose-gc').length, 1, show(r));
    noRunLines(r);
});
for (const [name, argv] of [['the exact six', FLAGS], ['the six reversed', [...FLAGS].reverse()], ['one literal repeated', [...FLAGS, L(4)]],
    ['an unrelated --stack-size and --no-warnings', [...FLAGS, '--stack-size=1000', '--no-warnings']]]) {
    test('A6 pin: ' + name + ' -> exit 0', () => {
        const r = cli(TOY, ['--oracle-only'], {}, argv);
        assert.equal(r.status, 0, show(r));
    });
}

// ---- slicing: a function's own text from the file, plus whatever module-level declaration of that file it names
function declOf(src, name) {
    const fn = new RegExp('^(?:export )?(?:async )?function ' + name + '\\(', 'm').exec(src);
    if (fn !== null) {
        const eol = src.indexOf('\n', fn.index), first = src.slice(fn.index, eol);
        const text = /\}\s*(?:\/\/.*)?$/.test(first) ? first : src.slice(fn.index, src.indexOf('\n}\n', fn.index) + 2);
        return text.replace(/^export /, '');
    }
    const c = new RegExp('^(?:export )?(?:const|let) ' + name + '\\b', 'm').exec(src);
    if (c === null) return null;
    let end = src.indexOf(';', c.index);
    while (end >= 0) {
        const text = src.slice(c.index, end + 1).replace(/^export /, '');
        try { new Function(text); return text; } catch (e) { end = src.indexOf(';', end + 1); }
    }
    return null;
}
/** -> call(...args) of function `name` from file text `src`, with `fakes` for its free references. */
function sliced(src, name, fakes = {}) {
    const decls = [declOf(src, name)];
    assert.ok(decls[0] !== null, 'no module-level function ' + name + ' in the file');
    const names = Object.keys(fakes);
    return (...args) => {
        for (let tries = 0; tries < 20; tries++) {
            try {
                return new Function(...names, '"use strict";\n' + [...decls].reverse().join('\n') + '\nreturn ' + name + ';')(...names.map((n) => fakes[n]))(...args);
            } catch (e) {
                const m = e instanceof ReferenceError ? /^(\S+) is not defined$/.exec(e.message) : null;
                const d = m === null ? null : declOf(src, m[1]);
                if (d === null) throw e;
                decls.push(d);
            }
        }
        throw new Error('slice of ' + name + ': too many free references');
    };
}
const toolSrc = () => readFileSync(TOOL, 'utf8');

test('A6 sliced flagConflict (D4): "" when clean -- the six, reversed, repeated, --semi-space-size, --minor-ms, --import, --stack-size', () => {
    const fc = sliced(toolSrc(), 'flagConflict');
    for (const extra of [[], [L(4)], ['--semi-space-size=8'], ['--minor-ms'], ['--import', 'x'], ['--stack-size=1000']]) {
        assert.equal(fc([...FLAGS, ...extra]), '', JSON.stringify(extra));
    }
    assert.equal(fc([...FLAGS].reverse()), '');
});
test('A6 sliced flagConflict (D4): every conflicting spelling returns "conflicting <entry> (...", the first offender named, never a raw LF', () => {
    const fc = sliced(toolSrc(), 'flagConflict');
    const extra = [...STOPS.map((s) => s[2]), '-expose-gc', '--noexpose-gc', '--no_expose_gc', '--expose-gc=1', '--min_semi_space_size=4'];
    for (const e of extra) {
        const got = fc([...FLAGS, e]);
        assert.ok(got.startsWith('conflicting ' + e + ' (the '), JSON.stringify(e) + ' -> ' + JSON.stringify(got));
    }
    assert.ok(fc([...FLAGS, '--expose_gc', '--no-expose-gc']).startsWith('conflicting --expose_gc ('), 'the first offender is named');
    const lf = fc([...FLAGS, '--max-semi-space-size=4\nVERDICT PASS']);
    assert.ok(lf.startsWith('conflicting '), lf);
    assert.ok(!lf.includes('\n'), 'an entry holding a LF printed raw: ' + JSON.stringify(lf));
});

// ================================================================ A7: the HEADER prints process.execArgv
const columnsOf = (lines) => lines.filter((l) => l.startsWith('HEADER columns:'));
test('A7 HEADER columns ends "; flags <the six> --no-warnings" for an extra --no-warnings', () => {
    const r = cli(TOY, ['--oracle-only'], {}, [...FLAGS, '--no-warnings']);
    assert.equal(r.status, 0, show(r));
    const [line, ...more] = columnsOf(linesOf(r));
    assert.equal(more.length, 0);
    assert.ok(line.endsWith('; flags ' + FLAGS.join(' ') + ' --no-warnings'), line.slice(-260));
});
// a multi-line -e host: its script sits in execArgv. The non-ASCII char exists only at run time (this file stays ASCII).
const EHOST = [
    'const job = JSON.parse(process.argv[1]);',
    '// non-ascii: ' + String.fromCharCode(0xe9),
    'const { runGate } = await import(job.tool);',
    'const payloads = [];',
    'const code = await runGate(job.gate, { oracleOnly: true, out: { write(s) { payloads.push(s); } } });',
    "process.stdout.write('@@RES ' + JSON.stringify({ code, payloads }) + String.fromCharCode(10));",
].join('\n');
function ehost() {
    const r = node([...FLAGS, '--input-type=module', '-e', EHOST, JSON.stringify({ tool: pathToFileURL(TOOL).href, gate: TOY })]);
    const line = r.out.split('\n').find((l) => l.startsWith('@@RES '));
    assert.ok(line !== undefined, show(r));
    return JSON.parse(line.slice(6));
}
test('A7 pin: under a multi-line node -e host every out.write payload holds exactly one LF, at its end', () => {
    const { code, payloads } = ehost();
    assert.equal(code, 0, payloads.join('').slice(-400));
    assert.ok(payloads.length > 5);
    for (const p of payloads) assert.equal(p.indexOf('\n'), p.length - 1, JSON.stringify(p.slice(0, 200)));
});
test('A7 under a multi-line node -e host the script entry is JSON-quoted, non-ASCII escaped', () => {
    const { payloads } = ehost();
    const [line] = columnsOf(payloads.join('').split('\n'));
    const quoted = JSON.stringify(EHOST).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    assert.ok(quoted.includes('\\u00e9'));
    assert.ok(line.endsWith('; flags ' + [...FLAGS, '--input-type=module', '-e', quoted].join(' ')), line.slice(-700));
});

// ================================================================ A10: runGate adds no 'exit' listener
const COUNTER = `
const job = JSON.parse(process.argv[1]);
const { runGate } = await import(job.tool);
const before = process.listenerCount('exit');
const codes = [];
for (let i = 0; i < 20; i++) {
    codes.push(await runGate(job.gate, { oracleOnly: true, out: { write() {} } }));
    if (job.leak) process.on('exit', () => {});
}
process.stdout.write('@@RES ' + JSON.stringify({ added: process.listenerCount('exit') - before, codes }) + '\\n');
`;
function listeners(leak) {
    const r = node([...FLAGS, '--input-type=module', '-e', COUNTER, JSON.stringify({ tool: pathToFileURL(TOOL).href, gate: TOY, leak })]);
    const line = r.out.split('\n').find((l) => l.startsWith('@@RES '));
    assert.ok(line !== undefined, show(r));
    return JSON.parse(line.slice(6));
}
test('A10 pin: 20 runGate calls add 0 process "exit" listeners', () => {
    const r = listeners(false);
    assert.deepEqual(r.codes, Array(20).fill(0));
    assert.equal(r.added, 0);
});
test('A10 control: the same counter reads 20 when the host adds one listener per call', () => {
    assert.equal(listeners(true).added, 20);
});

// ================================================================ A11: CLI hygiene (Q-FX6-M20 (a), D1, D2)
function cliStop(r, text) {
    assert.equal(r.status, 1, show(r));
    assert.equal(linesOf(r).filter((l) => l === 'STOP CLI: ' + text).length, 1, 'want STOP CLI: ' + text + '\n' + show(r));
    noRunLines(r);
}
for (const v of ['empty-gated', 'boxed', '']) {
    test('A11 AB_GATE_INJECT=' + JSON.stringify(v) + ' with --verdict-file -> STOP CLI (must be unset)', () => {
        cliStop(cli(TOY, ['--verdict-file', LOG], { AB_GATE_INJECT: v }), 'AB_GATE_INJECT must be unset for --verdict-file (got ' + JSON.stringify(v) + ')');
    });
}
test('A11 the inject STOP fires before the gate file loads (tla.gate + --verdict-file)', () => {
    const r = cli(fx6('tla'), ['--verdict-file', LOG], { AB_GATE_INJECT: 'boxed' });
    cliStop(r, 'AB_GATE_INJECT must be unset for --verdict-file (got "boxed")');
    assert.equal(r.err.includes(UNSETTLED), false, show(r));
});
for (const [args, flag] of [
    [['--run', 'ALL', '--run', 'ALL', '--oracle-only'], '--run'],
    [['--run', 'toy:clean', '--oracle-only', '--K', '11', '--K', '11'], '--K'],
    [['--oracle-only', '--oracle-only'], '--oracle-only'],
]) {
    test('A11 a repeated ' + flag + ' -> STOP CLI duplicate flag', () => { cliStop(cli(TOY, args), 'duplicate flag ' + flag); });
}
for (const k of ['0xb', '011', '1e1']) {
    test('A11 --K ' + k + ' (not plain decimal digits) -> STOP CLI --K 1..51', () => { cliStop(cli(TOY, ['--oracle-only', '--K', k]), '--K 1..51'); });
}
test('A11 pin: --K 11 and --K 51 are still accepted', () => {
    for (const k of ['11', '51']) {
        const r = cli(TOY, ['--oracle-only', '--K', k]);
        assert.equal(r.status, 0, show(r));
    }
});
const short = (ms) => (cmd, args, opts) => { const r = spawnSync(cmd, args, { ...opts, timeout: ms }); assert.equal(r.error && r.error.code, 'ETIMEDOUT', 'the stub child must start and time out'); return r; };
test('A11 sliced child(): a timed-out selftest child that ignores SIGTERM reads status null, never its own 0', () => {
    const child = sliced(toolSrc(), 'child', { spawnSync: short(2000), ME: STUB, SELFTEST_CASE_MS: 2000, process: { execPath: process.execPath, execArgv: FLAGS } });
    assert.equal(child({ laneFile: TOY }, [], cleanEnv(), undefined).status, null);
});

// ================================================================ D5: the two test-infra changes
test('D5 torture.mjs child(): a timed-out child that ignores SIGTERM reads code null', () => {
    const child = sliced(readFileSync(TORTURE_SRC, 'utf8'), 'child', { spawnSync: short(2000), REQUIRED_FLAGS: FLAGS, TOY_DIR, process });
    assert.equal(child(STUB, [], {}).code, null);
});
test('D5 spec.test.mjs M31 (source pin): its selftest child is detached and killed by process group', () => {
    const src = readFileSync(SPEC_SRC, 'utf8');
    const a = src.indexOf("test('selftest judge rows follow the declared K / C (M31)");
    const z = src.indexOf('// =====', a);
    assert.ok(a >= 0 && z > a, 'M31 test not found');
    const body = src.slice(a, z);
    assert.match(body, /detached: true/);
    assert.match(body, /process\.kill\(-c\.pid, 'SIGKILL'\)/);
    assert.doesNotMatch(body, /c\.kill\(/);
});
