// test/torture.mjs -- lite-ab-gate rung E2 torture (plan-GA TASK 8, ASSERTIONS 1-2). Run via `npm run torture`; the
// package script owns the node flags (= ABGate's REQUIRED_FLAGS; checked below, fail closed).
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
//
// T1 GC budget (DETERMINISTIC allocation COUNTS; the run is timed, so it goes through quiet-lock like any timed run):
//   A WINDOW line whose tool-bytes is not an integer (NaN = unmeasured) matches no WINDOW line: the row fails.
//   3 in-process runGate(toy, { run: 'toy:clean', K: 3 }) runs: each prints exactly one WINDOW line, tool-bytes=0
//   scavenges=0, no VOID GC-WINDOW, no VOID NOT-TF, no STOP / CRASH, exit 2 (a subset run is NO VERDICT (run shape)).
//   Controls that MUST read red (each makes the torture exit 1 if it does not):
//   - boxed      AB_GATE_INJECT=boxed (B boxes one HeapNumber per op): tool-bytes >= 16 x 4 x 12 = 768.
//   - tool-deopt AB_GATE_INJECT=tool-deopt in a child (it pins timedRounds out of TF, inside the window, for the whole
//                process): tool-bytes >= 2 x 16 x 4 x 12 = 1536 and `VOID NOT-TF lane=toy:clean: NOT-TF tool` with
//                `(TF at window start true, end false)` (isolates the end-of-window check).
//   - baseline   the frozen pre-E2 loop (ab-proto 74f1a3d4, sha-checked; its timed closure is byte-identical to
//                ABGate fc7f6663's) with the SAME window probe spliced in (the tool's own windowProbe text):
//                >= 2688 x 4 = 10752 B (census (b), U2, measured on ab-proto, never on the code under test; 2688 is
//                ab-proto's own 12 entries x 224 B per round, a literal, never derived from C_COPIES).
// T2 retention: 20 cycles of runGate(toy, { oracleOnly: true, out }), each `out` tracked by @zakkster/lite-leak
//   (cleanup null, tag a string: neither closes over `out`): tracker.size() === 0 after GC. Must-fail control: the
//   20 outs kept in an array -> size() reads 20.
// T-SETTLE (U9E plan TASK 6, A3; C-48): 3 fresh children of the tool on test/fixtures/settle/r1-frozen.gate.mjs (the
//   R1 lane bounds:1e5:1e5, frozen only, relative paths), K=3. Each: exit 2; exactly 1 SETTLE line and it reads
//   `settled=yes` with passes <= 3, one pass-bytes value per pass, the last exactly 0 and pass 1 > 0 (the non-vacuous
//   tier witness, law 3: a lane already settled before the first pass proves nothing, so a pass-1 read of 0 FAILS);
//   exactly 1 WINDOW line tool-bytes=0 scavenges=0; 0 B/op over 4 rounds x 15 entries (the RESULT bop columns x C);
//   no VOID GC-WINDOW / TIER-SETTLE / NOT-TF; no STOP / CRASH.
//   Must-fail control (on the R1 lane: toy:clean reads 0 B even unsettled, burst 8): AB_GATE_INJECT=no-settle prints
//   the skipped marker (and no settled= line) and WINDOW tool-bytes > 0. Revert: a pre-U9E build prints no SETTLE line.
// settle-void (A4): AB_GATE_INJECT=settle-void on toy:clean K=3 in a child: exit 2; exactly 1 SETTLE line passes=3
//   settled=no; exactly 1 `VOID TIER-SETTLE` line whose 3 pass-bytes values are each parsed and each > 0 (the tool's
//   own marker regex also accepts NaN) and equal the SETTLE line's; RESULT VOID=[..TIER-SETTLE..]; exactly 1 WINDOW
//   line (one window, no re-run, C-7); VERDICT NO VERDICT. A K=3 toy:clean --run already reads NO VERDICT (run shape) with
//   or without the VOID, so the VOID's verdict effect is gated by judge.extra's C-48 rows, not here.
// T2b (A6): 5 in-process TIMED runGate(toy, { run: 'toy:clean', K: 3, out }) runs, each `out` tracked (cleanup null,
//   tag a string): tracker.size() === 0 after GC, each exit 2. Must-fail control: the 5 outs kept -> size() reads 5.
// T5 (FX-5A A4, C-77 P-9 / C-85 A51 A52): 100 in-process runGate(toy, { run: 'toy:clean', oracleOnly: true, out }) cycles with
//   node:vm's createContext wrapped (createRequire('node:vm') + syncBuiltinESMExports, so the tool's ESM import binding
//   sees the wrapper; restored after): every sandbox it returns is tracked (cleanup null, tag a string): exactly 200 (one
//   realm per side, A and B), tracker.size() === 0 after <= 20 gc rounds, findings 0, v8 number_of_native_contexts back
//   to its pre-cycle value (delta 0). A build without the realm probe (624cae14, same-realm) tracks 0: the row fails.
//   Must-fail control: the wrapper also keeps every sandbox in an array -> size() reads 200.
//   T5 GC (A4, RISK 4): right after the 100 cycles (their realms unreachable, maybe not yet collected), one TIMED
//   runGate(toy, { run: 'toy:clean', K: 3 }): exit 2, exactly 1 WINDOW line tool-bytes=0 scavenges=0, exactly 1 SETTLE line
//   settled=yes, 0 VOID GC-WINDOW, no STOP / CRASH, bop 0.0000 on each of the 4 columns.
// T5b (FX-5A retry A14, C-85 A54): the same realm wrapper over 50 --oracle-only cycles of test/fixtures/fx5/zs-a.gate.mjs
//   (3 sandboxes per cycle: A runs the second window): exactly 150 tracked, tracker.size() === 0 after <= 20 gc rounds;
//   must-fail control: kept -> 150.
// T-IDENT (FX-TF A4, C-90 (3); plan-FXTF-v1-delta1 TASK 8): a fresh child, timed --run toy:clean --K 3, of
//   test/fixtures/fxtf/swap-lane.gate.mjs (copied with the toy gate into a temp dir): its make() arms a zero-delay timer that swaps
//   node:v8 GCProfiler / getHeapSpaceStatistics (delegating, via require('node:v8') + syncBuiltinESMExports()) AFTER armNatives,
//   inside gcWindow's settle: exit 1 and exactly one STOP line, `STOP CLASSIFIER: node:v8 GCProfiler / getHeapSpaceStatistics
//   swapped (lane toy:clean after B/op)`. A build without the runLane identCheck (deleted, or kept as dead text) prints no STOP: red.
// T-TF (FX-TF A5, C-92 (1)): 20 in-process runGate(toy, { oracleOnly: true, out }) cycles (one armNatives each) with
//   globalThis.Function wrapped: every armNatives probe (pTf, pIn and, when %IsMaglevEnabled() is true, pMg; matched by their
//   retyped bodies: the source equals a body or ends with '\n' + body, so the B1b nonce line '// ab-gate native-probe #<n>'
//   still matches) is tracked (cleanup null, tag a string): tracked = 20 x probes per cycle (3 with Maglev on, 2 off),
//   distinct probe sources === tracked (FX-TF B1b, C-92 (1) "a fresh probe", plan-FXTF-v1-delta2 TASK 5 / A11: a build that
//   rebuilds a probe from identical source reads distinct 3 != 60 with Maglev on, 2 != 40 off), tracker.size() === 0 after
//   <= 20 gc rounds, findings 0. A build whose probe text changed tracks < 20 x probes per cycle: the row fails.
//   Must-fail control: the wrapper also pushes every probe to a global array -> size() reads 20 x probes per cycle.
// A3 (FX-5B, C-86 / C-90; plan-FX5B-v1 TASK 7, DELTA-5 items 6 / 8), DETERMINISTIC counts on runs this file already makes:
//   the 3 T1 toy:clean runs and the 3 T-SETTLE R1 runs each read: 0 VOID WINDOW-BYTES lines, every RESULT bop column exactly
//   <col>:0.0000, and exactly 1 line matching ^RETAINED lane=\S+ bytes=-?\d+$ for the lane, positioned AFTER every RESULT /
//   RAW / WARM / VOID line of that lane (C-86: RETAINED is the lane's last line). The bytes value is REPORTED only, never
//   asserted. ABGate pushes WINDOW-BYTES iff win.bytes !== 0, so a control whose WINDOW reads tool-bytes > 0 (boxed,
//   tool-deopt, T-SETTLE no-settle) prints exactly 1 `VOID WINDOW-BYTES lane=<id>: WINDOW-BYTES tool-bytes=<n> != 0` with n =
//   its WINDOW tool-bytes, and its RETAINED line (exactly 1) follows that VOID line; those controls still must read red.
//   A build printing RETAINED before the VOID loop (fx5b note: retFirst) fails the control rows; one printing it twice fails
//   every row that counts it.
// A4 (FX-5B, plan-FX5B-v1 TASK 7): 20 cycles of the sliced newSpaceUsed .. allocBop (as test/teeth.test.mjs T5 slices it, the
//   tool's own ALLOC_REPS / ALLOC_WINDOWS, allocBop(e, n, 0)) on a fresh entry per cycle whose run() builds one
//   new Array(20000) (a young large object) per call; each entry's state tracked by lite-leak (cleanup null, tag a string):
//   tracker.size() === 0 after <= 20 gc rounds, findings 0, every result a number. Must-fail control: the states pushed
//   to a global array -> size() reads 20. The B/op values are REPORTED only.
// The GATE line's gc numbers come from @zakkster/lite-gc-profiler over the 3 T1 runs: REPORTED only (the tool forces
// its own collections: gcControl, gcWindow, the B/op windows), never gated here.
// AB_TORTURE_TOOL=<path> runs every row against another build (revert check: the frozen pre-E2 build must fail).
// Node >= 26 only (C-31): below 26 performance.now() boxes 16 B per read, so the zero-tool-bytes WINDOW row cannot
// hold; the guard below exits 1 (never skips, never exit 0) before the tool import and before any measurement.

import { GcProfiler } from '@zakkster/lite-gc-profiler';
import { createLeakTracker, createOwnerCascadeOrphanKernel } from '@zakkster/lite-leak';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { getHeapStatistics } from 'node:v8';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

// ---- C-31 node-major guard: fail closed (an unparsable version reads NaN and exits 1 too) -------------------------
const NODE_SEEN = String(process.versions.node);
const NODE_MAJOR = Number((/^(\d+)\.\d+\.\d+/.exec(NODE_SEEN) || [])[1]);
if (!(NODE_MAJOR >= 26)) {
    console.error('TORTURE FAIL C-31: node >= 26 required (below 26 performance.now() boxes 16 B per read, so the ' +
        'zero-tool-bytes WINDOW row cannot hold); node seen ' + NODE_SEEN + ' (major ' + NODE_MAJOR + ')');
    process.exit(1);
}

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = process.env.AB_TORTURE_TOOL ? resolve(process.env.AB_TORTURE_TOOL) : resolve(HERE, '..', 'ABGate.js');
const TOY_DIR = join(HERE, 'fixtures', 'toy');
const TOY = join(TOY_DIR, 'toy-lane.mjs');
const PROTO = join(HERE, 'fixtures', 'r1', 'ab-proto.mjs');
const PROTO_SHA = '74f1a3d41e72e83fd5690bdae9005ce5dbf200ab05b906ca4249cb427d1068c4';
const LANE = 'toy:clean';
const K = 3;
const RUNS = 3;
const CYCLES = 20;
const WINDOW_RE = /^WINDOW lane=(\S+) tool-bytes=(-?\d+) scavenges=(\d+)$/;
const SETTLE_GATE = join(HERE, 'fixtures', 'settle', 'r1-frozen.gate.mjs');
const SETTLE_LANE = 'bounds:1e5:1e5';
const SETTLE_RUNS = 3;
const SETTLE_ENTRIES = 15;                  // the R1 lane's 5 bop columns (A B AA SLOW AB: reps differ) x C 3, a literal
const T2B_RUNS = 5;
// the tool's SETTLE grammar (C-48 / A14), retyped here (never imported from the tool): 1-3 pass-bytes values
const SETTLE_RE = /^SETTLE lane=(\S+) passes=(\d+) pass-bytes=(\S+) settled=(yes|no)$/;
const SKIP_RE = /^SETTLE lane=(\S+) skipped \(AB_GATE_INJECT=no-settle\)$/;
const TSV_RE = /^VOID TIER-SETTLE lane=(\S+): TIER-SETTLE pass-bytes (\S+) \(cap 3, none read exactly 0\)$/;

const { runGate, REQUIRED_FLAGS, C_COPIES } = await import(pathToFileURL(TOOL).href);
const ENTRIES = 4 * C_COPIES;               // toy:clean: reps A = B (256), no AB column -> 4 columns x C (the toy declares no C)
const BOX_MIN = 16 * (K + 1) * ENTRIES;     // 768: one 16 B HeapNumber per live entry per round
const DEOPT_MIN = 2 * 16 * (K + 1) * ENTRIES;   // 1536: two interpreted clock boxes per live entry per round
// BASE_MIN floor: 2688 = ab-proto's own 12 entries per round x 224 B (census (b), U2, measured on ab-proto). Deliberately
// NOT derived from C_COPIES / ENTRIES: the floor must not move with the code under test.
const BASE_MIN = 2688 * (K + 1);            // 10752
const rows = [];
function row(ok, name, txt) {
    rows.push({ ok, name });
    console.log((ok ? 'ok   ' : 'FAIL ') + name + ' ' + txt);
}
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
function windowsOf(text) {
    const out = [];
    for (const l of text.split('\n')) {
        const m = WINDOW_RE.exec(l);
        if (m !== null) out.push({ lane: m[1], bytes: Number(m[2]), scav: Number(m[3]) });
    }
    return out;
}
const has = (text, re) => text.split('\n').some((l) => re.test(l));
const settle = (ms) => new Promise((r) => { setTimeout(r, ms); });
// A3 (FX-5B): the RETAINED grammar and the WINDOW-BYTES VOID line, retyped here (never read from the tool)
const RETAINED_RE = /^RETAINED lane=\S+ bytes=-?\d+$/;
const WB_RE = /^VOID WINDOW-BYTES lane=(\S+): WINDOW-BYTES tool-bytes=(-?\d+|NaN) != 0$/;
/** A3: the lane's RETAINED lines -> { ok, txt }: exactly 1 line starting 'RETAINED ' in the run, it matches RETAINED_RE for
 *  `lane`, and it comes after every RESULT / RAW / WARM / VOID line of that lane (the lane's last line, C-86). */
function retainedOf(text, lane) {
    const ls = text.split('\n');
    const at = [];
    for (let i = 0; i < ls.length; i++) if (ls[i].startsWith('RETAINED ')) at.push(i);
    const good = at.length === 1 && RETAINED_RE.test(ls[at[0]]) && ls[at[0]].startsWith('RETAINED lane=' + lane + ' ');
    let last = -1;
    for (let i = 0; i < ls.length; i++) {
        const l = ls[i];
        if (l.startsWith('RESULT lane=' + lane + ' ') || l.startsWith('RAW lane=' + lane + ' ') || l.startsWith('WARM lane=' + lane + ' ') || (l.startsWith('VOID ') && l.includes(' lane=' + lane + ': '))) last = i;
    }
    const after = good && at[0] > last && last >= 0;
    return { ok: good && after, txt: 'RETAINED lines ' + at.length + ' (want 1)' + (at.length === 1 ? ' [' + ls[at[0]] + ']' : '') + ' grammar+lane ' + good + ' last of the lane ' + after };
}
/** A3: the VOID WINDOW-BYTES lines of a run -> { n, ok(want) }: want = null -> 0 lines; else exactly 1 for `lane` reading tool-bytes `want`. */
function wbOf(text, lane, want) {
    const ls = text.split('\n').filter((l) => l.startsWith('VOID WINDOW-BYTES '));
    if (want === null) return { ok: ls.length === 0, txt: 'VOID WINDOW-BYTES ' + ls.length + ' (want 0)' };
    const m = ls.length === 1 ? WB_RE.exec(ls[0]) : null;
    const ok = m !== null && m[1] === lane && m[2] === String(want);
    return { ok, txt: 'VOID WINDOW-BYTES ' + ls.length + ' (want 1, tool-bytes=' + want + ')' + (m === null ? '' : ' [tool-bytes=' + m[2] + ']') };
}
/** A3: every RESULT bop column of `lane` reads exactly <col>:0.0000 (n columns, n > 0). */
function bopZero(text, lane, n) {
    const res = text.split('\n').find((l) => l.startsWith('RESULT lane=' + lane + ' ')) || '';
    const cols = ((/ bop=(\S+)/.exec(res) || [])[1] || '').split(',').filter((x) => x !== '');
    return { ok: cols.length === n && cols.every((x) => /^[A-Z]+:0\.0000$/.test(x)), txt: 'bop ' + (cols.join(',') || '(none)') + ' (want ' + n + ' x 0.0000)' };
}
function sinkOut() { return { text: '', write(s) { this.text += s; return true; } }; }
async function gateRun(opts) {
    const out = sinkOut();
    const code = await runGate(TOY, { ...opts, out });
    return { code, text: out.text };
}
function child(file, args, env) {
    const e = { ...process.env, ...env };
    if (env.AB_GATE_INJECT === undefined) delete e.AB_GATE_INJECT;
    delete e.AB_TORTURE_TOOL;
    const r = spawnSync(process.execPath, [...REQUIRED_FLAGS, file, ...args], { cwd: TOY_DIR, env: e, encoding: 'utf8', timeout: 300000, killSignal: 'SIGKILL' });
    return { code: r.status, text: (r.stdout || '') + (r.stderr || '') };
}

console.log('TORTURE tool ' + TOOL + ' sha256 ' + sha256(readFileSync(TOOL)).slice(0, 8) + ' node ' + process.version +
    ' flags ' + process.execArgv.join(' '));
const missing = (REQUIRED_FLAGS || []).filter((f) => !process.execArgv.includes(f));
row(Array.isArray(REQUIRED_FLAGS) && missing.length === 0, 'flags', 'REQUIRED_FLAGS present (missing: ' + (missing.join(' ') || 'none') + ')');
if (missing.length > 0 || typeof globalThis.gc !== 'function') {
    console.log('TORTURE FAIL: run through `npm run torture` (the script owns the flags)');
    process.exit(1);
}
delete process.env.AB_GATE_INJECT;

// ---- T1: GC budget over the timed window --------------------------------------------------------------------------
const gcp = new GcProfiler().start();
let maxBytes = -Infinity, entriesSeen = -1;
for (let i = 0; i < RUNS; i++) {
    const r = await gateRun({ run: LANE, K });
    const w = windowsOf(r.text);
    const res = r.text.split('\n').find((l) => l.startsWith('RESULT lane=' + LANE + ' ')) || '';
    const bop = (/ bop=(\S+)/.exec(res) || [])[1];
    const cols = bop === undefined ? 0 : bop.split(',').length;
    entriesSeen = cols * C_COPIES;
    const gcWin = has(r.text, /^VOID GC-WINDOW /), notTf = has(r.text, /^VOID NOT-TF /), stopped = has(r.text, /^(STOP|CRASH) /);
    for (const x of w) if (x.bytes > maxBytes) maxBytes = x.bytes;
    const wb1 = wbOf(r.text, LANE, null), bz1 = bopZero(r.text, LANE, 4), rt1 = retainedOf(r.text, LANE);   // A3 (FX-5B)
    const ok = r.code === 2 && w.length === 1 && w[0].lane === LANE && w[0].bytes === 0 && w[0].scav === 0 && !gcWin && !notTf && !stopped && cols === 4 && wb1.ok && bz1.ok && rt1.ok;
    row(ok, 'T1 run ' + (i + 1) + '/' + RUNS, 'exit ' + r.code + ' (want 2) WINDOW lines ' + w.length + ' (want 1)' +
        w.map((x) => ' [lane=' + x.lane + ' tool-bytes=' + x.bytes + ' scavenges=' + x.scav + ']').join('') + ' (want 0 / 0)' +
        ' VOID GC-WINDOW ' + gcWin + ' VOID NOT-TF ' + notTf + ' STOP/CRASH ' + stopped + ' bop columns ' + cols + ' (want 4)' +
        ' | A3 ' + wb1.txt + ' ' + bz1.txt + ' ' + rt1.txt);
}
await settle(50);
const gs = gcp.summary();
gcp.stop();

// control: boxed (in-process; the injection only changes column B's compiled text)
process.env.AB_GATE_INJECT = 'boxed';
const rb = await gateRun({ run: LANE, K });
delete process.env.AB_GATE_INJECT;
const wb = windowsOf(rb.text);
const wbB = wb.length === 1 ? wbOf(rb.text, LANE, wb[0].bytes) : { ok: false, txt: 'VOID WINDOW-BYTES (no single WINDOW line)' }, rtB = retainedOf(rb.text, LANE);   // A3 (FX-5B)
const boxRed = wb.length === 1 && wb[0].bytes >= BOX_MIN && wbB.ok && rtB.ok;
row(boxRed, 'T1 control boxed (must read red)', 'exit ' + rb.code + ' WINDOW ' + wb.map((x) => 'tool-bytes=' + x.bytes + ' scavenges=' + x.scav).join(' | ') +
    ' (want 1 line, tool-bytes >= ' + BOX_MIN + ' = 16 x ' + (K + 1) + ' x ' + ENTRIES + ') | A3 ' + wbB.txt + ' ' + rtB.txt + ' -> ' + (boxRed ? 'red' : 'NOT RED'));

// control: tool-deopt (child: %NeverOptimizeFunction(timedRounds) is permanent for the process)
const rd = child(TOOL, [TOY, '--run', LANE, '--K', String(K)], { AB_GATE_INJECT: 'tool-deopt' });
const wd = windowsOf(rd.text);
const deoptVoid = has(rd.text, /^VOID NOT-TF lane=toy:clean: NOT-TF tool /);
const deoptMid = has(rd.text, /\(TF at window start true, end false\)/);
const wbD = wd.length === 1 ? wbOf(rd.text, LANE, wd[0].bytes) : { ok: false, txt: 'VOID WINDOW-BYTES (no single WINDOW line)' }, rtD = retainedOf(rd.text, LANE);   // A3 (FX-5B)
const deoptRed = wd.length === 1 && wd[0].bytes >= DEOPT_MIN && deoptVoid && deoptMid && wbD.ok && rtD.ok;
row(deoptRed, 'T1 control tool-deopt (must read red)', 'exit ' + rd.code + ' WINDOW ' + wd.map((x) => 'tool-bytes=' + x.bytes + ' scavenges=' + x.scav).join(' | ') +
    ' (want 1 line, >= ' + DEOPT_MIN + ' = 2 x 16 x ' + (K + 1) + ' x ' + ENTRIES + ') VOID NOT-TF tool ' + deoptVoid + ' (TF at window start true, end false) ' + deoptMid + ' | A3 ' + wbD.txt + ' ' + rtD.txt + ' -> ' + (deoptRed ? 'red' : 'NOT RED'));

// control: the frozen pre-E2 loop under the same probe (census (b) shape: 3000 + 2688 x (K + 1) B raw, closure boxes)
let baseTxt, baseRed = false;
const proto = readFileSync(PROTO);
const toolText = readFileSync(TOOL, 'utf8');
const pStart = toolText.indexOf('const WIN = new Float64Array(4);'), pFn = toolText.indexOf('function windowProbe(fn) {');
const pEnd = pFn < 0 ? -1 : toolText.indexOf('\n}\n', pFn);
if (sha256(proto) !== PROTO_SHA) baseTxt = 'ab-proto sha256 ' + sha256(proto).slice(0, 8) + ' (want ' + PROTO_SHA.slice(0, 8) + ')';
else if (pStart < 0 || pFn < pStart || pEnd < 0) baseTxt = 'no windowProbe in the tool under test (the probe is spliced from it)';
else {
    const probe = toolText.slice(pStart, pEnd + 3);
    let p = proto.toString('utf8');
    const edits = [
        ['async function gcWindow(fn) {', probe + 'async function gcWindow(fn) {'],
        ['    const w = await gcWindow(() => {\n        for (let x = 0; x < KR; x++) {',
            '    let __win = null;\n    const w = await gcWindow(() => { __win = windowProbe(() => {\n        for (let x = 0; x < KR; x++) {'],
        ['        }\n    });\n    if (inject === \'post-bend\') LATE[0] = 1;',
            '        }\n    }); });\n    say(\'WINDOW lane=\' + L.id + \' tool-bytes=\' + __win.bytes + \' scavenges=\' + __win.scavenges);\n    if (inject === \'post-bend\') LATE[0] = 1;'],
    ];
    const bad = edits.filter(([from]) => p.split(from).length !== 2).map(([from]) => JSON.stringify(from.slice(0, 40)));
    if (bad.length > 0) baseTxt = 'patch anchors not unique in ab-proto: ' + bad.join(', ');
    else {
        for (const [from, to] of edits) p = p.replace(from, () => to);
        const dir = mkdtempSync(join(tmpdir(), 'ab-gate-torture-'));
        try {
            const f = join(dir, 'ab-proto-window.mjs');
            writeFileSync(f, p);
            const r = child(f, ['toy-lane.mjs', '--run', LANE, '--K', String(K)], {});
            const w = windowsOf(r.text);
            baseRed = r.code === 2 && w.length === 1 && w[0].bytes >= BASE_MIN;
            baseTxt = 'exit ' + r.code + ' (want 2) WINDOW ' + w.map((x) => 'tool-bytes=' + x.bytes + ' scavenges=' + x.scav).join(' | ') +
                ' (want 1 line, >= ' + BASE_MIN + ' = 2688 x ' + (K + 1) + '; census (b) raw 3000 + 2688 x ' + (K + 1) + ' = ' + (3000 + 2688 * (K + 1)) + ' B before the probe intercept)';
        } finally { rmSync(dir, { recursive: true, force: true }); }
    }
}
row(baseRed, 'T1 baseline frozen pre-E2 loop (must read red)', baseTxt + ' -> ' + (baseRed ? 'red' : 'NOT RED'));

// ---- T-SETTLE (A3) + settle-void (A4): C-48 settle passes, each run in a fresh child ---------------------------------
const linesOf = (text) => text.split('\n');
// one comma list of pass-bytes values -> numbers; every value must be an integer or NaN (an empty or other token -> null)
function passBytes(s) {
    const v = s.split(',');
    return v.every((x) => /^(?:-?\d+|NaN)$/.test(x)) ? v.map(Number) : null;
}
function settleLines(text) {
    const all = linesOf(text).filter((l) => l.startsWith('SETTLE '));
    const parsed = [];
    for (const l of all) {
        const m = SETTLE_RE.exec(l);
        if (m !== null) parsed.push({ lane: m[1], passes: Number(m[2]), pb: passBytes(m[3]), pbText: m[3], settled: m[4] });
    }
    return { all, parsed, skipped: all.filter((l) => SKIP_RE.test(l)) };
}
const voidsOf = (text, kind) => linesOf(text).filter((l) => l.startsWith('VOID ' + kind + ' '));
for (let i = 0; i < SETTLE_RUNS; i++) {
    const r = child(TOOL, [SETTLE_GATE, '--run', SETTLE_LANE, '--K', String(K)], {});
    const s = settleLines(r.text), w = windowsOf(r.text);
    const p = s.parsed.length === 1 ? s.parsed[0] : null;
    const pbOk = p !== null && p.pb !== null && p.pb.length === p.passes;
    const settledOk = p !== null && p.lane === SETTLE_LANE && p.settled === 'yes' && p.passes >= 1 && p.passes <= 3 && pbOk &&
        p.pb[p.passes - 1] === 0 && p.pb[0] > 0 && p.pb.every((x, j) => (x === 0) === (j === p.passes - 1));   // C-48: only the LAST pass reads 0
    const res = linesOf(r.text).find((l) => l.startsWith('RESULT lane=' + SETTLE_LANE + ' ')) || '';
    const bop = (/ bop=(\S+)/.exec(res) || [])[1];
    const ents = bop === undefined ? 0 : bop.split(',').length * C_COPIES;
    const wOk = w.length === 1 && w[0].lane === SETTLE_LANE && w[0].bytes === 0 && w[0].scav === 0;
    const bopw = w.length === 1 && ents > 0 ? w[0].bytes / ((K + 1) * ents) : NaN;
    const gcWin = voidsOf(r.text, 'GC-WINDOW').length, tsv = voidsOf(r.text, 'TIER-SETTLE').length, notTf = voidsOf(r.text, 'NOT-TF').length;
    const stopped = has(r.text, /^(STOP|CRASH) /);
    const wbS = wbOf(r.text, SETTLE_LANE, null), bzS = bopZero(r.text, SETTLE_LANE, SETTLE_ENTRIES / C_COPIES), rtS = retainedOf(r.text, SETTLE_LANE);   // A3 (FX-5B)
    const ok = r.code === 2 && s.all.length === 1 && settledOk && wOk && ents === SETTLE_ENTRIES && bopw === 0 && gcWin === 0 && tsv === 0 && notTf === 0 && !stopped && wbS.ok && bzS.ok && rtS.ok;
    row(ok, 'T-SETTLE run ' + (i + 1) + '/' + SETTLE_RUNS, 'exit ' + r.code + ' (want 2) SETTLE lines ' + s.all.length + ' (want 1)' +
        (p === null ? '' : ' [lane=' + p.lane + ' passes=' + p.passes + ' pass-bytes=' + p.pbText + ' settled=' + p.settled + ']') +
        ' (want settled=yes, passes <= 3, one value per pass, only the last 0, pass 1 > 0) WINDOW lines ' + w.length + ' (want 1)' +
        w.map((x) => ' [lane=' + x.lane + ' tool-bytes=' + x.bytes + ' scavenges=' + x.scav + ']').join('') + ' (want 0 / 0)' +
        ' B/op ' + bopw + ' over ' + (K + 1) + ' rounds x ' + ents + ' entries (want 0 over ' + (K + 1) + ' x ' + SETTLE_ENTRIES + ')' +
        ' VOID GC-WINDOW ' + gcWin + ' TIER-SETTLE ' + tsv + ' NOT-TF ' + notTf + ' (want 0) STOP/CRASH ' + stopped +
        ' | A3 ' + wbS.txt + ' ' + bzS.txt + ' ' + rtS.txt);
}
const rns = child(TOOL, [SETTLE_GATE, '--run', SETTLE_LANE, '--K', String(K)], { AB_GATE_INJECT: 'no-settle' });
const sns = settleLines(rns.text), wns = windowsOf(rns.text);
const wbN = wns.length === 1 ? wbOf(rns.text, SETTLE_LANE, wns[0].bytes) : { ok: false, txt: 'VOID WINDOW-BYTES (no single WINDOW line)' }, rtN = retainedOf(rns.text, SETTLE_LANE);   // A3 (FX-5B)
const nsRed = sns.skipped.length === 1 && sns.all.length === 1 && sns.parsed.length === 0 && wns.length === 1 && wns[0].lane === SETTLE_LANE && wns[0].bytes > 0 && wbN.ok && rtN.ok;
row(nsRed, 'T-SETTLE control no-settle on ' + SETTLE_LANE + ' (must read red)', 'exit ' + rns.code + ' skipped markers ' + sns.skipped.length +
    ' SETTLE lines ' + sns.all.length + ' settled= lines ' + sns.parsed.length + ' (want 1 / 1 / 0) WINDOW ' +
    wns.map((x) => 'tool-bytes=' + x.bytes + ' scavenges=' + x.scav).join(' | ') + ' (want 1 line, tool-bytes > 0) | A3 ' + wbN.txt + ' ' + rtN.txt + ' -> ' + (nsRed ? 'red' : 'NOT RED'));
// settle-void (A4): one function frame for the row (flat module code, no bare scope block)
function settleVoidRow() {
    const r = child(TOOL, [TOY, '--run', LANE, '--K', String(K)], { AB_GATE_INJECT: 'settle-void' });
    const s = settleLines(r.text), w = windowsOf(r.text);
    const p = s.parsed.length === 1 ? s.parsed[0] : null;
    const tl = voidsOf(r.text, 'TIER-SETTLE');
    const tm = tl.length === 1 ? TSV_RE.exec(tl[0]) : null;
    const tv = tm === null ? null : passBytes(tm[2]);
    const tvOk = tm !== null && tm[1] === LANE && tv !== null && tv.length === 3 && tv.every((x) => x > 0);
    const sOk = p !== null && s.all.length === 1 && p.lane === LANE && p.passes === 3 && p.settled === 'no' && tm !== null && p.pbText === tm[2];
    const res = linesOf(r.text).find((l) => l.startsWith('RESULT lane=' + LANE + ' ')) || '';
    // the VOID list as runLane prints it (the line's last field: ' VOID=[' + voids.join('; ') + ']'); items carry their own [..] ranges
    const vm = / VOID=\[(.*)\]$/.exec(res);
    const resVoid = vm !== null && vm[1].split('; ').some((x) => x.startsWith('TIER-SETTLE pass-bytes '));
    const verdict = linesOf(r.text).filter((l) => l.startsWith('VERDICT '));
    // K=3 --run reads NO VERDICT (run shape) with or without the VOID: the VOID's verdict effect is gated in judge.extra (C-48 rows)
    const vOk = verdict.length === 1 && verdict[0].startsWith('VERDICT NO VERDICT');
    const stopped = has(r.text, /^(STOP|CRASH) /);
    const ok = r.code === 2 && tvOk && sOk && resVoid && w.length === 1 && w[0].lane === LANE && vOk && !stopped;
    row(ok, 'settle-void (A4)', 'exit ' + r.code + ' (want 2) VOID TIER-SETTLE lines ' + tl.length + ' (want 1) values ' + (tv === null ? '(unparsed)' : tv.join(',')) +
        ' (want exactly 3, each > 0) SETTLE ' + (p === null ? s.all.length + ' lines' : 'passes=' + p.passes + ' pass-bytes=' + p.pbText + ' settled=' + p.settled) +
        ' (want 1 line, passes=3 settled=no, the VOID\'s values) RESULT VOID=[..TIER-SETTLE..] ' + resVoid + ' WINDOW lines ' + w.length + ' (want 1)' +
        ' VERDICT ' + (verdict.length === 1 ? JSON.stringify(verdict[0].slice(0, 40)) : verdict.length + ' lines') + ' (want 1, NO VERDICT) STOP/CRASH ' + stopped);
}
settleVoidRow();

// ---- T2: retention of `out` across oracle-only runs ---------------------------------------------------------------
const warns = [];
let collected = 0;
async function retention(keep) {
    const tracker = createLeakTracker({ name: keep ? 'ab-gate-keep' : 'ab-gate-out', onLeak: () => { collected++; }, onWarning: (w) => warns.push(w.kind + ':' + w.reason) });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    const kept = [];
    let codes = '';
    // one cycle per call: `out` lives only in this frame (never in the loop's suspended registers)
    const cycle = async (i) => {
        const out = sinkOut();
        const code = await runGate(TOY, { oracleOnly: true, out });
        tracker.track(out, null, 'out#' + i);
        if (keep) kept.push(out);
        return code;
    };
    for (let i = 0; i < CYCLES; i++) {
        const code = await cycle(i);
        if (code !== 0) codes += ' cycle ' + i + ' exit ' + code;
    }
    for (let a = 0; a < 20 && tracker.size() > 0; a++) { globalThis.gc(); await settle(20); }
    const size = tracker.size(), findings = tracker.audit().length;
    kept.length = 0;
    return { size, findings, codes };
}
const c0 = collected;
const t2 = await retention(false);
const freed = collected - c0;
row(t2.size === 0 && t2.codes === '' && t2.findings === 0, 'T2 retention', CYCLES + ' oracle-only runs: tracker.size()=' + t2.size + ' (want 0) collected=' + freed +
    ' findings=' + t2.findings + (t2.codes === '' ? ' every exit 0' : t2.codes));
const t2c = await retention(true);
const keepRed = t2c.size === CYCLES;
row(keepRed, 'T2 control retained (must read red)', 'outs kept in an array: tracker.size()=' + t2c.size + ' (want ' + CYCLES + ') -> ' + (keepRed ? 'red' : 'NOT RED'));

// ---- T2b (A6): retention of `out` across TIMED runs (the settle passes, the window, the B/op lane) -----------------
async function retentionTimed(keep) {
    const tracker = createLeakTracker({ name: keep ? 'ab-gate-timed-keep' : 'ab-gate-timed', onLeak: () => {}, onWarning: (w) => warns.push(w.kind + ':' + w.reason) });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    const kept = [];
    let codes = '';
    // one run per call: `out` lives only in this frame (never in the loop's suspended registers)
    const cycle = async (i) => {
        const out = sinkOut();
        const code = await runGate(TOY, { run: LANE, K, out });
        tracker.track(out, null, 'timed-out#' + i);
        if (keep) kept.push(out);
        return code;
    };
    for (let i = 0; i < T2B_RUNS; i++) {
        const code = await cycle(i);
        if (code !== 2) codes += ' run ' + i + ' exit ' + code;
    }
    for (let a = 0; a < 20 && tracker.size() > 0; a++) { globalThis.gc(); await settle(20); }
    const size = tracker.size(), findings = tracker.audit().length;
    kept.length = 0;
    return { size, findings, codes };
}
const t2b = await retentionTimed(false);
row(t2b.size === 0 && t2b.codes === '' && t2b.findings === 0, 'T2b timed retention', T2B_RUNS + ' timed ' + LANE + ' K=' + K + ' runs: tracker.size()=' + t2b.size +
    ' (want 0) findings=' + t2b.findings + (t2b.codes === '' ? ' every exit 2' : t2b.codes));
const t2bc = await retentionTimed(true);
const keepRedB = t2bc.size === T2B_RUNS;
row(keepRedB, 'T2b control retained (must read red)', 'outs kept in an array: tracker.size()=' + t2bc.size + ' (want ' + T2B_RUNS + ') -> ' + (keepRedB ? 'red' : 'NOT RED') +
    (t2bc.codes === '' ? '' : ' (' + t2bc.codes.trim() + ')'));

// ---- T5 (FX-5A A4): every P-9 probe realm is collected across --oracle-only runs -----------------------------------
const T5_CYCLES = 100, T5_SIDES = 2, T5_WANT = T5_CYCLES * T5_SIDES;
const VM = createRequire(import.meta.url)('node:vm');
const REAL_CC = VM.createContext;
const nativeContexts = () => getHeapStatistics().number_of_native_contexts;
async function realmRetention(keep, gate = TOY, lane = LANE, cycles = T5_CYCLES, timed = true) {
    const tracker = createLeakTracker({ name: (keep ? 'ab-gate-realm-keep' : 'ab-gate-realm') + (gate === TOY ? '' : '-zs'), onLeak: () => {}, onWarning: (w) => warns.push(w.kind + ':' + w.reason) });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    const kept = [];
    let codes = '', tracked = 0;
    for (let a = 0; a < 4; a++) { globalThis.gc(); await settle(20); }
    const nc0 = nativeContexts();
    // the wrapper closes over the tracker and the counters, never over a sandbox (it only passes it on)
    VM.createContext = function createContext(...args) {
        const s = REAL_CC.apply(this, args);
        tracker.track(s, null, 'realm#' + tracked);
        tracked++;
        if (keep) kept.push(s);
        return s;
    };
    syncBuiltinESMExports();
    try {
        for (let i = 0; i < cycles; i++) {
            const code = await runGate(gate, { run: lane, oracleOnly: true, out: sinkOut() });
            if (code !== 0) codes += ' cycle ' + i + ' exit ' + code;
        }
    } finally {
        VM.createContext = REAL_CC;
        syncBuiltinESMExports();
    }
    const live0 = tracker.size();   // REPORTED: realms not yet collected when the cycles end
    // T5 GC (RISK 4): a timed run while those realms may still await collection (control pass: not run)
    const gcRun = keep || !timed ? null : await gateRun({ run: LANE, K });
    let rounds = 0;
    for (; rounds < 20 && tracker.size() > 0; rounds++) { globalThis.gc(); await settle(20); }
    globalThis.gc(); await settle(20);
    const size = tracker.size(), findings = tracker.audit().length, ncDelta = nativeContexts() - nc0;
    kept.length = 0;
    return { size, findings, codes, tracked, rounds, ncDelta, gcRun, live0 };
}
const t5 = await realmRetention(false);
row(t5.size === 0 && t5.findings === 0 && t5.codes === '' && t5.tracked === T5_WANT && t5.rounds <= 20 && t5.ncDelta === 0, 'T5 P-9 realm retention',
    T5_CYCLES + ' oracle-only runs: createContext sandboxes tracked ' + t5.tracked + ' (want ' + T5_WANT + ') tracker.size()=' + t5.size +
    ' (want 0; ' + t5.live0 + ' uncollected when the cycles ended, before the T5 GC timed run) after ' + t5.rounds + ' more gc rounds (want <= 20) native-contexts delta ' + t5.ncDelta + ' (want 0) findings=' + t5.findings +
    (t5.codes === '' ? ' every exit 0' : t5.codes));
const g5 = t5.gcRun, w5 = windowsOf(g5.text);
const s5 = g5.text.split('\n').filter((l) => SETTLE_RE.test(l));
const r5 = g5.text.split('\n').find((l) => l.startsWith('RESULT lane=' + LANE + ' ')) || '';
const bop5 = ((/ bop=(\S+)/.exec(r5) || [])[1] || '').split(',').filter((x) => x !== '');
const gcWin5 = has(g5.text, /^VOID GC-WINDOW /), stop5 = has(g5.text, /^(STOP|CRASH) /);
const settled5 = s5.length === 1 && SETTLE_RE.exec(s5[0])[1] === LANE && SETTLE_RE.exec(s5[0])[4] === 'yes';
const bopOk5 = bop5.length === 4 && bop5.every((x) => /^[A-Z]+:0\.0000$/.test(x));
row(g5.code === 2 && w5.length === 1 && w5[0].lane === LANE && w5[0].bytes === 0 && w5[0].scav === 0 && settled5 && !gcWin5 && !stop5 && bopOk5, 'T5 GC after the realm cycles',
    'timed ' + LANE + ' K=' + K + ' exit ' + g5.code + ' (want 2) WINDOW' + w5.map((x) => ' [tool-bytes=' + x.bytes + ' scavenges=' + x.scav + ']').join('') +
    ' (want 1 line 0 / 0) SETTLE ' + (s5.join(' | ') || '(none)') + ' (want 1, settled=yes) VOID GC-WINDOW ' + gcWin5 + ' STOP/CRASH ' + stop5 +
    ' bop ' + (bop5.join(',') || '(none)') + ' (want 4 x 0.0000)');
const t5c = await realmRetention(true);
const keepRed5 = t5c.size === T5_WANT && t5c.tracked === T5_WANT;
row(keepRed5, 'T5 control retained (must read red)', 'sandboxes kept in an array: tracker.size()=' + t5c.size + ' (want ' + T5_WANT + ') tracked ' + t5c.tracked +
    ' native-contexts delta ' + t5c.ncDelta + ' -> ' + (keepRed5 ? 'red' : 'NOT RED'));
// T5b (FX-5A retry DELTA-2 A14, C-85 A54): 50 --oracle-only cycles of the zero-sum fixture zs-a: side A matches window 1
//   (its neutralized fold is the reference fold 0 over [0, 128)) and runs a SECOND realm for [0, 129); side B misses window 1.
//   So exactly 3 sandboxes per cycle = 150, every exit 0, tracker.size() === 0 after <= 20 gc rounds, native-contexts delta 0.
//   Must-fail control: the sandboxes kept -> size() reads 150. A single-window build (d9e48ff7) STOPs ANCHOR on A: exit 1, 1 realm per
//   cycle (B is never probed), so the row fails (.handoff/evidence/fx5a-retry/b2p-t5b-oldcode.log).
const T5B_GATE = join(HERE, 'fixtures', 'fx5', 'zs-a.gate.mjs'), T5B_LANE = 'fx5:zs', T5B_CYCLES = 50, T5B_WANT = T5B_CYCLES * 3;
const t5b = await realmRetention(false, T5B_GATE, T5B_LANE, T5B_CYCLES, false);
row(t5b.size === 0 && t5b.findings === 0 && t5b.codes === '' && t5b.tracked === T5B_WANT && t5b.rounds <= 20 && t5b.ncDelta === 0, 'T5b P-9 second-window realm retention',
    T5B_CYCLES + ' oracle-only zs-a runs: createContext sandboxes tracked ' + t5b.tracked + ' (want ' + T5B_WANT + ') tracker.size()=' + t5b.size +
    ' (want 0; ' + t5b.live0 + ' uncollected when the cycles ended) after ' + t5b.rounds + ' gc rounds (want <= 20) native-contexts delta ' + t5b.ncDelta + ' (want 0) findings=' + t5b.findings +
    (t5b.codes === '' ? ' every exit 0' : t5b.codes));
const t5bc = await realmRetention(true, T5B_GATE, T5B_LANE, T5B_CYCLES, false);
const keepRed5b = t5bc.size === T5B_WANT && t5bc.tracked === T5B_WANT;
row(keepRed5b, 'T5b control retained (must read red)', 'sandboxes kept in an array: tracker.size()=' + t5bc.size + ' (want ' + T5B_WANT + ') tracked ' + t5bc.tracked +
    ' native-contexts delta ' + t5bc.ncDelta + ' -> ' + (keepRed5b ? 'red' : 'NOT RED'));

// ---- T-IDENT (FX-TF A4, C-90 (3)): a swap that lands after armNatives STOPs at the lane's post-B/op identCheck ---------
const IDENT_STOP = 'STOP CLASSIFIER: node:v8 GCProfiler / getHeapSpaceStatistics swapped (lane ' + LANE + ' after B/op)';
function identRow() {
    const dir = mkdtempSync(join(tmpdir(), 'ab-gate-torture-ident-'));
    try {
        mkdirSync(join(dir, 'frozen'));
        mkdirSync(join(dir, 'live'));
        copyFileSync(join(TOY_DIR, 'frozen', 'k.js'), join(dir, 'frozen', 'k.js'));
        copyFileSync(join(TOY_DIR, 'live', 'k.js'), join(dir, 'live', 'k.js'));
        copyFileSync(TOY, join(dir, 'toy-lane.mjs'));
        copyFileSync(join(HERE, 'fixtures', 'fxtf', 'swap-lane.gate.mjs'), join(dir, 'swap-lane.gate.mjs'));
        const r = child(TOOL, [join(dir, 'swap-lane.gate.mjs'), '--run', LANE, '--K', String(K)], {});
        const st = linesOf(r.text).filter((l) => l.startsWith('STOP '));
        const w = windowsOf(r.text);
        const ok = r.code === 1 && st.length === 1 && st[0] === IDENT_STOP;
        row(ok, 'T-IDENT swap after armNatives', 'exit ' + r.code + ' (want 1) STOP lines ' + st.length + ' (want 1) ' + JSON.stringify(st) +
            ' (want ' + JSON.stringify(IDENT_STOP) + ') WINDOW lines ' + w.length + ' CRASH ' + has(r.text, /^CRASH /));
    } finally { rmSync(dir, { recursive: true, force: true }); }
}
identRow();

// ---- T-TF (FX-TF A5, C-92 (1)): every armNatives probe is collected across --oracle-only runs ------------------------
const TTF_CYCLES = 20;
// the tool's probe bodies (pTf, pIn, pMg), retyped here, never read from the tool
const TTF_BODIES = ['return (x * 3 + 1) | 0;', 'return (x * 7 + 1) | 0;', 'return (x * 5 + 1) | 0;'];
const REAL_FN = globalThis.Function;
function maglevOn() {
    try {
        const m = new REAL_FN('return %IsMaglevEnabled();')();
        return typeof m === 'boolean' ? m : null;
    } catch { return null; }
}
const TTF_MG = maglevOn();
const TTF_PER = TTF_MG === true ? 3 : TTF_MG === false ? 2 : NaN;   // unknown -> NaN: the row fails closed
const TTF_WANT = TTF_CYCLES * TTF_PER;
async function tfRetention(keep) {
    const tracker = createLeakTracker({ name: keep ? 'ab-gate-tf-keep' : 'ab-gate-tf', onLeak: () => {}, onWarning: (w) => warns.push(w.kind + ':' + w.reason) });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    if (keep) globalThis.__abTortureTfKept = [];
    let codes = '', tracked = 0;
    const srcs = new Set();   // distinct probe sources (strings only: never a probe)
    // the wrapper closes over the tracker, the counter and the source set, never over a probe (it only tracks / keeps it)
    function TrackedFunction(...args) {
        const f = REAL_FN(...args);
        const s = args[1];
        if (args.length === 2 && args[0] === 'x' && typeof s === 'string' && TTF_BODIES.some((b) => s === b || s.endsWith('\n' + b))) {
            tracker.track(f, null, 'probe#' + tracked);
            tracked++;
            srcs.add(s);
            if (keep) globalThis.__abTortureTfKept.push(f);
        }
        return f;
    }
    TrackedFunction.prototype = REAL_FN.prototype;
    globalThis.Function = TrackedFunction;
    try {
        for (let i = 0; i < TTF_CYCLES; i++) {
            const code = await runGate(TOY, { oracleOnly: true, out: sinkOut() });
            if (code !== 0) codes += ' cycle ' + i + ' exit ' + code;
        }
    } finally { globalThis.Function = REAL_FN; }
    let rounds = 0;
    for (; rounds < 20 && tracker.size() > 0; rounds++) { globalThis.gc(); await settle(20); }
    const size = tracker.size(), findings = tracker.audit().length;
    if (keep) delete globalThis.__abTortureTfKept;
    return { size, findings, codes, tracked, rounds, distinct: srcs.size };
}
const ttf = await tfRetention(false);
row(ttf.size === 0 && ttf.findings === 0 && ttf.codes === '' && ttf.tracked === TTF_WANT && ttf.distinct === ttf.tracked && ttf.rounds <= 20, 'T-TF armNatives probe retention',
    TTF_CYCLES + ' oracle-only runs (%IsMaglevEnabled() ' + TTF_MG + '): probes tracked ' + ttf.tracked + ' (want ' + TTF_WANT + ' = ' + TTF_CYCLES + ' x ' + TTF_PER +
    ') distinct sources ' + ttf.distinct + ' (want = tracked) tracker.size()=' + ttf.size + ' (want 0) after ' + ttf.rounds + ' gc rounds (want <= 20) findings=' + ttf.findings + (ttf.codes === '' ? ' every exit 0' : ttf.codes));
const ttfc = await tfRetention(true);
const keepRedTf = ttfc.size === TTF_WANT && ttfc.tracked === TTF_WANT;
row(keepRedTf, 'T-TF control retained (must read red)', 'probes kept in a global array: tracker.size()=' + ttfc.size + ' (want ' + TTF_WANT + ') tracked ' + ttfc.tracked +
    ' -> ' + (keepRedTf ? 'red' : 'NOT RED'));

// ---- A5 (G-B B4, plan-GB ASSERTION A5): allocRow + judge retention over the 114 judge rows -------------------------
// DETERMINISTIC count rows (no timing claim). (a) allocRow, read from the tool's own `--selftest-untimed` allocBop row
//   (allocRow is module-private): the scavenging window reads Infinity, the clean window a finite B/op in [0, 1/64),
//   and the tool's own exact check printed `-> ok`. (b) 200 cycles x 114 rows = verdictOf on the 55 golden parity rows
//   (legacy dialect, logs rebuilt with ab-gate 7e0f9262's applyMut and checked against golden textSha) + the 59
//   judge.rows rows (tool dialect; the table is sliced from test/judge.rows.test.mjs, never retyped): every result
//   tracked by lite-leak (cleanup null, tag a string: neither closes over the result) -> tracker.size() === 0 after GC;
//   every code equals its row's expected exit; the judge writes nothing (stdout / stderr write calls during the loop 0:
//   ab-proto's module LOG became per-run ctx.log, verdictOf has no log) and leaves every input LOG (lines array)
//   unchanged in length and content. Must-fail control: the same loop keeping every result -> size() === 22800.
const A5_CYCLES = 200;
const JL_GATE = join(HERE, 'fixtures', 'judge-lane', 'frozen-only.gate.mjs');
const rs = child(TOOL, [JL_GATE, '--selftest-untimed'], {});
const arLines = rs.text.split('\n').filter((l) => l.startsWith('SELFTEST allocBop: '));
const arM = arLines.length === 1 ? /^SELFTEST allocBop: scavenging window (\S+) \(want Infinity\), clean window (\S+) \(want \[0, 1\/64\)\) -> (ok|FAIL)$/.exec(arLines[0]) : null;
const arClean = arM === null ? NaN : Number(arM[2]);
const arOk = arM !== null && arM[1] === 'Infinity' && /^\d+\.\d{4}$/.test(arM[2]) && arClean >= 0 && arClean < 0.015625 && arM[3] === 'ok';
row(arOk, 'A5 allocRow', 'selftest-untimed exit ' + rs.code + ' allocBop rows ' + arLines.length + ' (want 1): ' + (arLines[0] || '(none)') +
    ' -> scavenging ' + (arM ? arM[1] : '?') + ' (want Infinity), clean ' + arClean + ' (want [0, 0.015625)), tool check ' + (arM ? arM[3] : '?') + ' (want ok)');

const { judgeSpec: jSpec, verdictOf: vOf } = await import(pathToFileURL(TOOL).href);
const A5 = [];   // { spec, lines, code, name }
let a5Build = '';
if (typeof jSpec !== 'function' || typeof vOf !== 'function') a5Build = 'judgeSpec / verdictOf not exported by the tool under test';
else {
    // the 55 golden rows (applyMut: copied VERBATIM from LiteBisect bench/ab-gate.mjs sha256 7e0f9262..., as in
    // test/parity.abgate.test.mjs; each mutated text must hash to the golden textSha)
    const applyMut = (text, m) => {
        if (m[0] === 'sub') {
            const n = text.split(m[1]).length - 1;
            return n === 1 ? text.replace(m[1], () => m[2]) : 'sub ' + JSON.stringify(m[1]) + ' matched ' + n + ' times (want 1)';
        }
        if (m[0] === 'append') return text.endsWith('\n') ? text + m[1] : 'append: fixture does not end in a newline';
        const lines = text.split('\n');
        const at = [];
        for (let i = 0; i < lines.length; i++) if (lines[i].startsWith(m[1])) at.push(i);
        if (at.length !== 1) return m[0] + ' ' + JSON.stringify(m[1]) + ' matched ' + at.length + ' lines (want 1)';
        if (m[0] === 'drop') lines.splice(at[0], 1);
        else if (m[0] === 'dup') lines.splice(at[0], 0, lines[at[0]]);
        else return 'unknown mutation ' + m[0];
        return lines.join('\n');
    };
    const GD = join(HERE, 'fixtures', 'ab-gate-7e0f9262');
    const G = JSON.parse(readFileSync(join(GD, 'golden.json'), 'utf8'));
    const FX = { ubuntu: readFileSync(join(GD, 'r4-ubuntu-rung-all.log'), 'utf8'), macos: readFileSync(join(GD, 'r4-macos-rung-all.log'), 'utf8') };
    const legacy = jSpec({ laneIds: G.spec.laneIds, gated: G.spec.gated, shape: G.spec.shape, K: G.spec.K, C: G.spec.C, dialect: 'ab-gate@7e0f9262' });
    let shaBad = 0;
    for (const r of G.rows) {
        let text = FX[r.base];
        for (const m of r.muts) text = applyMut(text, m);
        if (sha256(text) !== r.textSha) shaBad++;
        const ls = text.split('\n');
        if (ls.length > 0 && ls[ls.length - 1] === '') ls.pop();
        A5.push({ spec: legacy, lines: ls, code: r.code, name: r.id });
    }
    // the 59 judge.rows rows: the table text from 'const K = 11, C = 3;' to the end of its ROWS array, evaluated with the
    // tool's judgeSpec (ab-gate between() style; both markers must occur exactly once)
    const jr = readFileSync(join(HERE, 'judge.rows.test.mjs'), 'utf8');
    const ja = jr.indexOf('const K = 11, C = 3;'), jROWS = jr.indexOf('const ROWS = [');
    const jz = jROWS < 0 ? -1 : jr.indexOf('\n];\n', jROWS);
    let J = null;
    if (ja < 0 || jr.indexOf('const K = 11, C = 3;', ja + 1) >= 0 || jROWS < ja || jr.indexOf('const ROWS = [', jROWS + 1) >= 0 || jz < 0) a5Build = 'judge.rows table markers not found exactly once';
    else J = new Function('judgeSpec', jr.slice(ja, jz + 3) + '\nreturn { ROWS, SPEC, lines };')(jSpec);
    if (shaBad > 0) a5Build += (a5Build ? '; ' : '') + shaBad + ' golden textSha mismatch(es)';
    if (J !== null) {
        const tool = J.SPEC();
        for (const [name, mk, exit] of J.ROWS) {
            // the belt row (mk null): the clean log under a hand-built spec whose gated is {} (C-14), as judge.rows builds it
            if (mk === null) A5.push({ spec: { ...tool, gated: {} }, lines: J.lines(), code: exit, name });
            else A5.push({ spec: tool, lines: mk(), code: exit, name });
        }
    }
    if (A5.length !== 114) a5Build += (a5Build ? '; ' : '') + A5.length + ' rows built (want 114 = 55 golden + 59 judge.rows)';
}
const a5Snap = A5.map((x) => ({ n: x.lines.length, h: sha256(x.lines.join('\n')) }));
async function judgeRetention(keep) {
    const tracker = createLeakTracker({ name: keep ? 'ab-gate-judge-keep' : 'ab-gate-judge', onLeak: () => {}, onWarning: (w) => warns.push(w.kind + ':' + w.reason) });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    const kept = [];
    let wrong = 0, writes = 0, tracked = 0;
    // one cycle per call: each result lives only in this frame (never in the loop's suspended registers)
    const cycle = (c) => {
        for (let i = 0; i < A5.length; i++) {
            const v = vOf(A5[i].spec, A5[i].lines);
            if (v.code !== A5[i].code) wrong++;
            tracker.track(v, null, 'v#' + c + ':' + i);
            tracked++;
            if (keep) kept.push(v);
        }
    };
    const ow = process.stdout.write, ew = process.stderr.write;
    process.stdout.write = function (...a) { writes++; return ow.apply(this, a); };
    process.stderr.write = function (...a) { writes++; return ew.apply(this, a); };
    try {
        for (let c = 0; c < A5_CYCLES; c++) cycle(c);
    } finally {
        process.stdout.write = ow;
        process.stderr.write = ew;
    }
    for (let a = 0; a < 20 && tracker.size() > 0; a++) { globalThis.gc(); await settle(20); }
    const size = tracker.size(), findings = tracker.audit().length;
    kept.length = 0;
    const changed = A5.filter((x, i) => x.lines.length !== a5Snap[i].n || sha256(x.lines.join('\n')) !== a5Snap[i].h).length;
    return { size, findings, wrong, writes, tracked, changed };
}
const A5_WANT = A5_CYCLES * 114;
if (a5Build !== '') row(false, 'A5 judge retention', 'rows not built: ' + a5Build);
else {
    const a5 = await judgeRetention(false);
    row(a5.size === 0 && a5.findings === 0 && a5.wrong === 0 && a5.writes === 0 && a5.changed === 0 && a5.tracked === A5_WANT, 'A5 judge retention',
        A5_CYCLES + ' cycles x ' + A5.length + ' rows (55 golden legacy + 59 judge.rows tool): tracked ' + a5.tracked + ' (want ' + A5_WANT + ') tracker.size()=' + a5.size +
        ' (want 0) findings=' + a5.findings + ' codes off ' + a5.wrong + ' (want 0) writes during verdictOf ' + a5.writes + ' (want 0) input LOGs changed ' + a5.changed + ' (want 0)');
    const a5c = await judgeRetention(true);
    const a5Red = a5c.size === A5_WANT;
    row(a5Red, 'A5 control retained (must read red)', 'results kept in an array: tracker.size()=' + a5c.size + ' (want ' + A5_WANT + ') -> ' + (a5Red ? 'red' : 'NOT RED'));
}

// ---- A4 (FX-5B): the sliced allocBop leaves no entry state behind ------------------------------------------------------
const A4_CYCLES = 20, A4_N = 1024;
const A4_SRC = readFileSync(TOOL, 'utf8');
const a4Fn = A4_SRC.indexOf('function allocBop(e, n, s1) {'), a4From = A4_SRC.indexOf('function newSpaceUsed() {');
const a4End = a4Fn < 0 ? -1 : A4_SRC.indexOf('\n}\n', a4Fn);
const a4Consts = ['ALLOC_REPS', 'ALLOC_WINDOWS'].map((k) => { const m = new RegExp('^const ' + k + ' = (\\d+);', 'm').exec(A4_SRC); return m === null ? null : 'const ' + k + ' = ' + m[1] + ';'; });
let a4Bop = null, a4Build = '';
if (a4Fn < 0 || a4From < 0 || a4From > a4Fn || a4End < 0 || a4Consts.includes(null)) a4Build = 'allocBop(e, n, s1) slice anchors / consts not found in the tool under test';
else {
    const forceOptA4 = new Function('f', '%PrepareFunctionForOptimization(f); %OptimizeFunctionOnNextCall(f);');
    const { GCProfiler: V8GCP, getHeapSpaceStatistics: V8GHS } = createRequire(import.meta.url)('node:v8');
    a4Bop = new Function('GCProfiler', 'getHeapSpaceStatistics', 'forceOpt', a4Consts.join('\n') + '\n' + A4_SRC.slice(a4From, a4End + 3) + '\nreturn allocBop;')(V8GCP, V8GHS, forceOptA4);
}
async function allocRetention(keep) {
    const tracker = createLeakTracker({ name: keep ? 'ab-gate-alloc-keep' : 'ab-gate-alloc', onLeak: () => {}, onWarning: (w) => warns.push(w.kind + ':' + w.reason) });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    if (keep) globalThis.__abTortureAllocKept = [];
    const bops = [];
    // one cycle per call: the entry and its state live only in this frame (the tag is a string, the cleanup null)
    const cycle = (i) => {
        const e = { state: { c: i, keep: null }, reps: 1, run(s, start, n, reps) { for (let p = 0; p < reps; p++) { s.keep = new Array(20000); s.c++; } return s.c; } };
        const b = a4Bop(e, A4_N, 0);
        tracker.track(e.state, null, 'alloc-state#' + i);
        if (keep) globalThis.__abTortureAllocKept.push(e.state);
        return b;
    };
    for (let i = 0; i < A4_CYCLES; i++) bops.push(cycle(i));
    let rounds = 0;
    for (; rounds < 20 && tracker.size() > 0; rounds++) { globalThis.gc(); await settle(20); }
    const size = tracker.size(), findings = tracker.audit().length;
    if (keep) delete globalThis.__abTortureAllocKept;
    return { size, findings, rounds, bops };
}
if (a4Bop === null) row(false, 'A4 allocBop retention', 'not built: ' + a4Build);
else {
    const a4 = await allocRetention(false);
    const a4Num = a4.bops.length === A4_CYCLES && a4.bops.every((x) => typeof x === 'number');
    row(a4.size === 0 && a4.findings === 0 && a4.rounds <= 20 && a4Num, 'A4 allocBop retention', A4_CYCLES + ' sliced allocBop(e, ' + A4_N + ', 0) cycles, one new Array(20000) per run() call: tracker.size()=' + a4.size +
        ' (want 0) after ' + a4.rounds + ' gc rounds (want <= 20) findings=' + a4.findings + ' results numbers ' + a4Num + ' (REPORTED B/op: ' + a4.bops.map((x) => fmtA4(x)).join(',') + ')');
    const a4c = await allocRetention(true);
    const a4Red = a4c.size === A4_CYCLES;
    row(a4Red, 'A4 control retained (must read red)', 'states pushed to a global array: tracker.size()=' + a4c.size + ' (want ' + A4_CYCLES + ') -> ' + (a4Red ? 'red' : 'NOT RED'));
}
function fmtA4(x) { return typeof x === 'number' && Number.isFinite(x) ? x.toFixed(2) : String(x); }

// ---- GATE ----------------------------------------------------------------------------------------------------------
const failed = rows.filter((r) => !r.ok);
const alloc = entriesSeen > 0 && Number.isFinite(maxBytes) ? maxBytes / ((K + 1) * entriesSeen) : NaN;
console.log('GATE leak=size ' + t2.size + '/0 findings=' + t2.findings + ' warnings=' + warns.length +
    ' | gc major=' + gs.gc.major + ' minor=' + gs.gc.minor + ' maxMs=' + gs.gc.maxMs.toFixed(2) + ' (REPORTED: T1 runs incl. the tool\'s forced gcs)' +
    ' | alloc=' + alloc + ' B/op (max WINDOW tool-bytes ' + maxBytes + ' / (' + (K + 1) + ' rounds x ' + entriesSeen + ' entries))' +
    ' | ' + (failed.length === 0 ? 'ok' : 'FAIL ' + failed.map((r) => r.name).join('; ')));
if (failed.length > 0) process.exitCode = 1;
