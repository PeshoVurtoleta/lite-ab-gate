// test/mutants.test.mjs -- G-B B4 (U7): plan-GB TASK 8, ASSERTION A3 (teeth). DETERMINISTIC (C-3): no clock; every
// child is a `node --test` run of row suites, or (M2 and fx5c) of selftest.untimed, whose children stop before the clock, or
// (U9E C-48) of settle.test / hotbody.parity, which read source text only, or (WF1 C-59) of workfloor.test, whose children run
// --oracle-only or under its clock trap (performance.now throws), so no timed number is read; (FX-2 C-83) of producer.contract,
// whose children are --oracle-only, under the same clock trap, or --verdict-file, and whose other rows call defineGate in-process.
// Each mutant in test/mutants.json is an EXACT-ONCE replacement in a temp copy of ABGate.js, or of the mutant's `target`
// (one of TARGETS), written over that file's copy (a site that does not match exactly once is a FAIL, never a skip). The temp layout is <tmp>/ABGate.js + <tmp>/test/<the real test files, copied
// byte for byte> + <tmp>/test/fixtures/<copies>, so the SAME rows (the 55 golden parity rows, the 59 judge.rows rows,
// their API tests and judge.extra) run against the mutant -- expectations are never re-derived from mutated code.
// A mutant is KILLED when >= 1 test goes red on an ASSERTION (ERR_ASSERTION), with the same test count as the
// unmutated control: a mutant that crashes a file (fewer tests) or only throws is not a kill. The unmutated control,
// in the same layout, turns 0 tests red.
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test, describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, copyFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { facts } from './fixtures/fxtf/common.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = readFileSync(join(ROOT, 'ABGate.js'), 'utf8');
const DOC = JSON.parse(readFileSync(join(ROOT, 'test', 'mutants.json'), 'utf8'));
const M = DOC.mutants;
const ALLOWED = ['test/parity.abgate.test.mjs', 'test/judge.rows.test.mjs', 'test/judge.extra.test.mjs', 'test/selftest.untimed.test.mjs', 'test/settle.test.mjs', 'test/hotbody.parity.test.mjs', 'test/workfloor.test.mjs', 'test/teeth.test.mjs', 'test/producer.contract.test.mjs', 'test/judge.fx3.test.mjs', 'test/judge.fx4.test.mjs', 'test/producer.fx5.test.mjs', 'test/fx7.g1.test.mjs', 'test/fxtf.test.mjs', 'test/fxtf.maglev.test.mjs', 'test/adversarial.boundary.test.mjs', 'test/verdict.metamorphic.test.mjs', 'test/windowprobe.slice.test.mjs', 'test/producer.fx5b.test.mjs', 'test/producer.fx5b.stub.test.mjs', 'test/process.fx6.test.mjs', 'test/judge.input.test.mjs', 'test/producer.cold.test.mjs'];
const FIXTURES = ['ab-gate-7e0f9262', 'judge-lane', 'reproof', 'hotbody', 'timed-real', 'toy', 'workfloor', 'contract', 'golden', 'fx4', 'fx5', 'fxtf', 'fx5b', 'fxws', 'fx6', 'fx6j'];   // reproof: judge.extra's real-log row (U5c review r1); hotbody: the A1 golden (U9E); timed-real: selftest.untimed's C-38 lines.json + surface.mjs (U8 B2); toy + workfloor: workfloor.test's toy gate variants + clock trap (WF1 B3); contract + golden: producer.contract's preload fixtures and its --verdict-file cli.log (FX-2); fx4: judge.fx4's opus T5.log copy (FX-4B); fxtf: the fxtf suites' common.mjs / v8fact.mjs / swap gates (FX-TF); fx5b: producer.fx5b's slice.mjs / stub.mjs (+ its frozen-dd97de33 copy, read only by the AB_GATE_TOOL red check) (FX-5B); fx6: process.fx6's gate variants (FX-6); fx6j: producer.cold's E8 refusal gate (FX-6J)
/** Copied into the temp layout, never run (not in ALLOWED): the two sources process.fx6's D5 rows read (FX6_SPEC_SRC / FX6_TORTURE_SRC defaults). */
const READ_ONLY = ['test/spec.test.mjs', 'test/torture.mjs'];
// plan-GB A3: 29 = 10 r0 FLIPS + 8 C-11 + 3 C-12 + 6 HEADER/PROV + the belt + a dialect leak; then the U5 reviewer
// survivors (M14, M16, M17 x2, R2 x2) and the U6 runner check M2 (killer: selftest.untimed); C-34 (U5b, + the 2
// twice-printed AB mutants of review r1 blocker 2) and C-42 (U5b retry: RESULT reps unparsed / printed twice, any lane);
// U5b retry 2: + C34c2 (equal reps, RAW AB twice) + C42e (no reps field) + 11 C-47 (RESULT ab / B/AB / wordAB / bop AB, any lane)
// + 3 C-50 (RESULT reps AB part, any lane); U5c: + 7 C-40 (WARM column grammar / finite values, any lane) + 3 C-41 (RAW
// column set) + 12 C-51 (RESULT ab / B/AB / wordAB / bop grammar, any lane) + 3 U5b3 reviewer survivors (M6, M13, M14); SPEC A18: + 17 C-54 (the rest of the RESULT line, any lane) + 3 C-55
// (a negative bop value); SPEC A19: + 8 C-56 (the RESULT field set / order, the VOID tail, finite C-54 numbers); U5c review r1: + 6 (reviewer R1 / R2 / R3 / R4 / R11 +
// the blocker-1 bare ns/op check); U9E B3: + 4 C-48 (tierSettle; killer test/settle.test.mjs) + 1 C-48 PERF hoist
// (killer test/hotbody.parity.test.mjs); WF1 B3: + 3 C-59 (floorSweep call, reserved-kind check, TIER-SETTLE kind; killer
// test/workfloor.test.mjs); WF1 review r1: + 3 C-59 (uncapped ladder, sweep skips a non-string, no format regex; killers R2b / R8b / R8c);
// FX-1 TEETH: + 11 fx1-teeth (the cross-audit survivors OM15 / D4g, D6a / OM16, D4f, D4k, D4l, D2n, OM7, OM5, D2k, OM18, OM19; killer
// test/teeth.test.mjs, whose children are --oracle-only under the clock trap, or source slices, or verdictOf on a synthetic log);
// FX-2 B2 (C-83): OM15 re-anchored on copyData's copyView call + 24 fx2-contract (copyView / checkArr M5, checkSpec M16 / M15, judgeSpec M15,
// ownOpt, rung=ALL M18, floorCheck M8 / M12 / BRACKET, main M31, foldBlind M21 / BLIND, the pre-clock fold probe; killers
// test/producer.contract.test.mjs, and test/teeth.test.mjs T7 for the copyView belt and judgeSpec __proto__); FX-2 review r1: + 5
// fx2-contract (loadSpec K / C plain reads, the selftest live read, foldBlind narrowed to field 0 / op 1; killer producer.contract);
// FX-3 B2 (C-83): 7 finds re-anchored (C11a, M13, C11h, C50c, C54n, C56f, R4; same mutations) + 18 fx3-judge (preVoid laneStateG /
// warmShape M12, win / spin regex + string reps M10, tail empty / kind + VOID-line grammar / lane M11, cpu / PROV order / PROV time
// M14-light, CR, belt delegation M15; +5 review r1 (reps rr canonical, VOID item text, cpu inject=, JUDGED_HEADS RESULT, spec copy); killer test/judge.fx3.test.mjs, also added to B1-belt / R2b for its exact belt-text rows);
// FX-4A B2 (C-84 A44 / A45 / A46): + 41 fx4a-judge (windowShape SETTLEOK / STRAY / per-lane / grammar / CONTROL / HEADER frozen, voidXchk
// order / count / kind, laneStateG WINDOW tool-bytes label, JUDGED_HEADS HEADER frozen / CONTROL / SETTLE / WINDOW; review r1: SETTLE_RE / WINDOW_RE /
// CONTROL_RE / FROZEN_RE anchors and widths, TIER-SETTLE kind, VOIDXCHK item text); killer test/judge.fx4.test.mjs;
// FX-4B B2 (C-74 / C-75 / C-84 A47): + 106 fx4-judge (an anchor probe over statsShape, quantG / summ3G, RAW_TOL / RAW_EPS, STAT_RAW /
// STAT_ORDER / STAT_POS, GATED_LINE_RE / GATED_ENTRY_RE / TOOL_SHA_RE, the HEADER GATED + tool-sha checks, ownSha8, JUDGED_HEADS
// HEADER GATED, judgeBelt HASOWN; the plan's 14 included); killer test/judge.fx4.test.mjs (2 HASOWN: test/judge.fx3.test.mjs);
// FX-5A B2 (C-77 / C-70 / C-54 / C-80, A48 A49): + 11 fx5-producer (reachProbe call sites, window, compare, law-7 throw, probe M17, the
// buildEntry backstop, wordP x 3 runLane sites, the HEADER rule tier sentence); killers test/producer.fx5.test.mjs (children
// --oracle-only / --selftest-untimed / timed under the clock trap, or source slices) and test/teeth.test.mjs (D4k); X24 re-anchored;
// FX-5A retry B2 (C-85 A51 / A52): X5-3..X5-6 re-pinned to the realm reachProbe text + 5 fx5-producer (X5-12..X5-16: main first lane
// only, selftest first lane, catch break, selftest timed skip, probe in the main realm); killer test/producer.fx5.test.mjs;
// FX-5A retry B2' (C-85 A54): X5-3 / X5-4 / X5-5 / X5-14 re-pinned to the two-window reachProbe + 4 fx5-producer (X5-17..X5-20: second
// window skipped, wants-equal HARNESS removed, one reused realm, second window over [0, n)); killer test/producer.fx5.test.mjs A9-A13
// (X5-3 killer moved from teeth D4k to producer.fx5 A12 ze: the second window clears the D4k lane);
// FX-5A retry 3 (review r2 LITERAL, A57): + 3 fx5-producer (X5-21 / X5-22: realmData encoder byteOffset dropped, realm rebuild a zeroed
// view (review r2 MU1 / MU2); X5-23: the probe driver in the main realm with the intrinsic Function (review r2 X5-16v)); killer
// test/producer.fx5.test.mjs (A1 realm data rd-wrong; A6 realm-map + A8 hostglobal);
// FX-5A retry 4 (review r3 LITERAL + A59 realm-data branch sweep): + 18 fx5-producer (X5-24..X5-26: review r3 MY1 / MY4 / MY3;
// X5-27..X5-41: realm ops s / b, encoder string / boolean arms, Buffer / DataView / TA_TAG tags, realm G[tag] rebuild, byte loop,
// REALM_VIEWS refusal + BigUint64Array, REALM_PHASE t / c, the T / R reached arms); killer test/producer.fx5.test.mjs (A59 rows);
// FX-5A retry 5 (review r4 BLOCKER 1 + BLOCKER 2, A60): + 11 fx5-producer (X5-42..X5-50: the 9 r4 survivors -- realm rebuild
// u32 -> i32 / i32 -> u32 / bu64 -> b64 / b64 -> bu64, encoder number v | 0, realm scalar v || 0 / v + 0 / boolean -> number,
// encoder keys reversed; X5-51: Uint8ClampedArray rebuilt as Uint8Array (r4 nit, seen by tag); X5-52: Float16Array dropped from
// REALM_VIEWS); killer test/producer.fx5.test.mjs A60 rq-wrong (kq.js, ONE identity oracle over the realm data boundary).
// A60 Q-FX5A-SKIP (a): the fx5-producer group and its control file set run on the pin node 26 only (fx5Runs); on any other
// major the group reports ONE named NO VERDICT skip, never a PASS, and the control's 0-skip assertion stays true;
// FX-7 G1 B2 (C-91 (1), C-79 branch E): + 3 fx7-g1 (MW1 warm-skew marker tail pre-FX7, MW2 warmSkewWhy round 0 > AA_HI, MW3 its
// counted-AA clause off); killer test/fx7.g1.test.mjs (source slices; its own file set: selftest.untimed's control was red until the strict re-capture, done in 962c682);
// FX-TF B2 (C-89 / C-92 (1) / C-90 (3), plan-FXTF-v1-delta1 TASK 7): + 12 fx-tf (tfBitFor >= 1 -> > 1, the a > 14 leg, unparsable -> 32,
// the TF_BIT 0 STOP, the literal 32 initializer, the Maglev-enabled check forced true, the non-boolean STOP, throwFalse (the throwing
// read taken as false; review b1b3 r1), the armNatives identCheck, its GHS / GCP half, the runLane identCheck deleted); killer
// test/fxtf.test.mjs (children --oracle-only, or tfBitFor sliced from the source), every leg. + 3 fx-tf-maglev (the carries-TF STOP,
// the reach STOP, the enabled check forced false); killer test/fxtf.maglev.test.mjs. The fx-tf-maglev group is a named NO VERDICT skip
// only where %IsMaglevEnabled() reads false (test/fixtures/fxtf/v8fact.mjs, read once at load; node 22 is built without Maglev);
// unknown (null: a non-boolean or erroring fact) runs the group, never a skip. NOT registered (review b1b3 r1): shift2 (TF_BIT >> 1 ->
// >> 2, equivalent on every real V8 status word), typeofDrop (equivalent), ordSwap (both CLASSIFIER, no behavioural difference);
// laneDead (the runLane identCheck kept as text, never reached) is killed behaviourally by torture T-IDENT, not by a node:test killer.
// FX-TF B1b (C-92 (1), plan-FXTF-v1-delta2 TASK 6): + 1 fx-tf-maglev mgNonce (the pMg probe nonce -> constant 0); killer
// test/fxtf.maglev.test.mjs A10 (distinct 7 of 9). NOT registered: tfNonce / inNonce (same class; A10 distinctness kills them too)
// TH-1 (SPEC C-94 (1), Q-THR-GREEN (a)): + 11 th-1 (defineGate / judgeSpec / runGate input handling and verdictOf RAW_TOL / CR / the not-clean
// guard); killers test/adversarial.boundary.test.mjs and test/verdict.metamorphic.test.mjs; not Maglev-dependent (run on every node).
// FX-5B B2b (C-86 / C-90 (1) (2), plan-FX5B-v2 DELTA-4 / DELTA-5): + 39 fx5b (F5B-1..F5B-29 the DELTA-5 TABLE + items 1-7, 9; F5B-30..F5B-38
// DELTA 5b / DELTA-4 items 4-5; F5B-39 abTypeZero) + 1 fx5b B2c (F5B-40 s1Call, REVIEW-B2b-r1 option (a)); killers test/producer.fx5b.stub.test.mjs (stubbed stats) and test/producer.fx5b.test.mjs
// (the real-heap slice child, A2 / A2b / A2c source slices), F5B-30 test/workfloor.test.mjs; OM7-allocbop-zero and W3-noTierSettleKind re-pinned
// (same mutations). NOT registered: 3 EQUIVALENT (.handoff/evidence/fx5b/b2b/equiv.log), retFirst (torture A3 kills it).
// s1Call is NOT equivalent (starts[1] = roundStart(L, 0) >= 1 on every lane): registered as F5B-40, killer producer.fx5b A2c.
// FX-5C B1 (C-86, plan-FX5C-v1 TASK 4): + 7 fx5c (F5C-1..F5C-5 the plan's, F5C-6 / F5C-7 the B1 survivors of the unparsed
// clause, killed by the 6th control; the childGate VOID WINDOW-BYTES rule); the first group whose
// site is NOT in ABGate.js: an optional `target` key (one of TARGETS) names the file mutated in the temp layout (ABGate.js stays
// the live text there); killer test/selftest.untimed.test.mjs (the C-38 / A2 row and the FX-5C stripped-lines row).
// NOT registered: winLen (win.length === 1 -> >= 1), EQUIVALENT, .handoff/evidence/fx5c/b1/equiv-winLen.log.
// FX-WS B2 (C-79 branch E as amended by C-96, plan-FXWS-v1 TASK 5): + 8 fx-ws over the counted-AA clause: in ABGate.js warmSkewWhy
// WS1 < -> <=, WS2 back to <= AA_HI, WS3 NaN-open, WS7 / WS8 the first / last counted round skipped; in surface.mjs WS4 <=, WS5
// NaN-open, WS6 the WS_MIN pin 1.05; killer test/fx7.g1.test.mjs. MW3's site is unchanged.
// FX-6 B4 (plan-FX6-v1 T7 + DELTA r1 D5): + 26 fx6-process (F6-1..F6-26); killer test/process.fx6.test.mjs, every leg. NOT registered:
// `settled !== EXIT.PASS &&` dropped (EQUIVALENT: writes 0 over 0; .handoff/evidence/b48/b4/equiv.log).
// FX-6J B3 (C-94 (2)-(7), plan-FX6J-v1 TASK 7 + DELTA r1 D1 + DELTA r3 D-2 / D-6): + 34 fx6j (F6J-1..F6J-34); killers test/judge.input.test.mjs
// and test/producer.cold.test.mjs, every leg; 6 finds re-anchored, same mutations (R2b, C34b, C40f, W6, D6a, X3m).
/** FX-5C: the files besides ABGate.js a mutant may name as its `target` (default ABGate.js). */
const TARGETS = ['test/fixtures/timed-real/surface.mjs'];
const TEXTS = { 'ABGate.js': SRC };
for (const f of TARGETS) TEXTS[f] = readFileSync(join(ROOT, f), 'utf8');
const targetOf = (m) => (Object.hasOwn(m, 'target') ? m.target : 'ABGate.js');
const GROUPS = { 'r0-flip': 10, 'C-11': 8, 'C-12': 3, 'header-prov': 6, belt: 1, dialect: 1, 'u5-survivor': 6, 'u6-runner': 1, 'C-34': 8, 'C-42': 5, 'C-47': 11, 'C-50': 3, 'C-40': 7, 'C-41': 3, 'C-51': 12, 'u5b3-review': 3, 'C-54': 17, 'C-55': 3, 'C-56': 8, 'u5c-review': 6, 'C-48': 4, 'C-48-hoist': 1, 'C-59': 6, 'fx1-teeth': 11, 'fx2-contract': 29, 'fx3-judge': 18, 'fx4a-judge': 41, 'fx4-judge': 106, 'fx5-producer': 52, 'fx7-g1': 3, 'fx-tf': 12, 'fx-tf-maglev': 4, 'th-1': 11, fx5b: 40, fx5c: 7, 'fx-ws': 8, 'fx6-process': 26, fx6j: 34 };
const CONCURRENCY = 4;
// A60 Q-FX5A-SKIP (a): the fx5-producer mutants (killer file test/producer.fx5.test.mjs, used by no other group) need the pin
// node: its A6 rows read node 26's --trace-generalization format and its rh rows need a global Float16Array. Off node 26 the group
// is NO VERDICT (one named skip), never a PASS; every other group runs on every leg.
const FX5_GROUP = 'fx5-producer', PIN_MAJOR = 26;
const fx5Runs = (major) => major === PIN_MAJOR;
const fx5SkipText = (version) => FX5_GROUP + ' NO VERDICT: run on the pin node ' + PIN_MAJOR + ' only (A60); node ' + version;
const NODE_MAJOR = Number(process.versions.node.split('.')[0]);
// FX-TF (C-92 (1)): the fx-tf-maglev mutants (killer test/fxtf.maglev.test.mjs, used by no other group) need a V8 with Maglev. The
// fact is this V8's own %IsMaglevEnabled() (test/fixtures/fxtf/v8fact.mjs, run once at load as fxtf.test does), never the node major:
// false -> one named NO VERDICT skip (its file set never reaches the control); a non-boolean or erroring fact = null = unknown -> the
// group RUNS (on a Maglev-less V8 its control then reads 2 skips: red, never a silent pass).
const MAGLEV_GROUP = 'fx-tf-maglev';
const maglevSkipText = (version) => MAGLEV_GROUP + ' NO VERDICT: %IsMaglevEnabled() false on node ' + version + ' (C-92 (1))';
/** Pure: the Maglev fact from read() -- a boolean as read; a throw or any non-boolean -> null (unknown, never a skip). */
function maglevFactOf(read) { try { const m = read(); return typeof m === 'boolean' ? m : null; } catch { return null; } }
const MAGLEV = maglevFactOf(() => facts().maglev);
/** The rows the A3 describe plans for node `major` and Maglev fact `maglev` (true / false / null): the mutants it runs and the
 *  named skips it reports (pure, so it has teeth). Only maglev === false drops fx-tf-maglev. */
function planRows(muts, major, version, maglev) {
    const on = fx5Runs(major), mg = maglev !== false;
    const skips = [];
    if (!on) skips.push(fx5SkipText(version));
    if (!mg) skips.push(maglevSkipText(version));
    return { run: muts.filter((m) => (m.group !== FX5_GROUP || on) && (m.group !== MAGLEV_GROUP || mg)), skips };
}
const RUN = planRows(M, NODE_MAJOR, process.version, MAGLEV).run;

const tmps = [];
after(() => { for (const d of tmps) rmSync(d, { recursive: true, force: true }); });

/** The site's index if `find` occurs exactly once in `text`, else -1 (0 or >= 2 matches). */
function onceAt(text, find) {
    const i = text.indexOf(find);
    return i >= 0 && text.indexOf(find, i + 1) < 0 ? i : -1;
}
/** A temp layout holding `tool` as ABGate.js plus byte copies of the test files and fixtures; `over` (FX-5C) = an optional
 *  [target, text] written over that file's copy. */
function layout(tool, tag, over = null) {
    const dir = mkdtempSync(join(tmpdir(), 'lite-ab-gate-mut-' + tag + '-'));
    tmps.push(dir);
    writeFileSync(join(dir, 'ABGate.js'), tool);
    mkdirSync(join(dir, 'test', 'fixtures'), { recursive: true });
    for (const f of [...ALLOWED, ...READ_ONLY]) copyFileSync(join(ROOT, f), join(dir, f));
    for (const f of FIXTURES) cpSync(join(ROOT, 'test', 'fixtures', f), join(dir, 'test', 'fixtures', f), { recursive: true });
    if (over !== null) writeFileSync(join(dir, over[0]), over[1]);
    return dir;
}
/** `node --test --test-reporter=tap <files>` in `dir` -> { status, out }. The nested runner must not inherit this
 *  runner's NODE_TEST_CONTEXT (it would report to us in the v8 wire format instead of TAP). */
function runTests(dir, files) {
    const env = { ...process.env };
    for (const k of ['NODE_TEST_CONTEXT', 'NODE_OPTIONS', 'AB_GATE_INJECT', 'GITHUB_ACTIONS', 'AB_TORTURE_TOOL', 'AB_GATE_TOOL']) delete env[k];
    for (const k of Object.keys(env)) if (k.startsWith('FX6_')) delete env[k];
    return new Promise((res) => {
        const ch = spawn(process.execPath, ['--test', '--test-reporter=tap', ...files], { cwd: dir, env });
        let out = '';
        ch.stdout.on('data', (b) => { out += b; });
        ch.stderr.on('data', (b) => { out += b; });
        ch.on('close', (status) => res({ status, out }));
        ch.on('error', (e) => res({ status: -1, out: out + '\nspawn error ' + e.message }));
    });
}
/** TAP summary + the top-level red tests with their error code. A missing summary line reads NaN (never 0). */
function parseTap(out) {
    const n = (k) => { const m = new RegExp('^# ' + k + ' (\\d+)$', 'm').exec(out); return m === null ? NaN : Number(m[1]); };
    const lines = out.split('\n'), reds = [];
    for (let i = 0; i < lines.length; i++) {
        const m = /^not ok \d+ - (.*)$/.exec(lines[i]);
        if (m === null) continue;
        let code = null;
        for (let j = i + 1; j < lines.length && !/^(not )?ok \d+ /.test(lines[j]); j++) {
            const c = /^ {2}code: '([A-Z_]+)'$/.exec(lines[j]);
            if (c !== null) { code = c[1]; break; }
        }
        reds.push({ name: m[1], code });
    }
    return { tests: n('tests'), pass: n('pass'), fail: n('fail'), cancelled: n('cancelled'), skipped: n('skipped'), todo: n('todo'), reds };
}
const setKey = (files) => files.join(' ');
/** The kill rule, one place for the mutants and the harness controls: killed = the suite exited non-zero, the same test
 *  count as the control (no file crashed out), nothing cancelled, and >= 1 test red on an assertion. */
function judgeKill(r, control) {
    const p = parseTap(r.out), c = parseTap(control.out);
    const asserted = p.reds.filter((x) => x.code === 'ERR_ASSERTION');
    let why = 'killed';
    if (!(p.tests === c.tests)) why = 'test count ' + p.tests + ' != control ' + c.tests + ' (a crashed file is not a kill)';
    else if (p.cancelled !== 0) why = 'cancelled ' + p.cancelled;
    else if (r.status === 0 || !(p.fail >= 1) || asserted.length === 0) why = 'SURVIVED (no test red on an assertion)';
    return { killed: why === 'killed', why, p, asserted };
}
const mutate = (find, replace, target = 'ABGate.js') => { const t = TEXTS[target], at = onceAt(t, find); return at < 0 ? null : t.slice(0, at) + replace + t.slice(at + find.length); };

test('mutants.json: schema, unique ids, group counts (A3 29 + 6 U5 survivors + 1 U6 runner + 8 C-34 + 5 C-42 + 11 C-47 + 3 C-50 + 7 C-40 + 3 C-41 + 12 C-51 + 3 U5b3 review + 17 C-54 + 3 C-55 + 8 C-56 + 6 U5c review + 4 C-48 + 1 C-48 hoist + 6 C-59 + 11 fx1-teeth + 29 fx2-contract + 18 fx3-judge + 41 fx4a-judge + 106 fx4-judge + 52 fx5-producer + 3 fx7-g1 + 12 fx-tf + 4 fx-tf-maglev + 11 th-1 + 40 fx5b + 7 fx5c + 8 fx-ws + 26 fx6-process + 34 fx6j), every site exactly once', () => {
    assert.ok(Array.isArray(M), 'mutants must be an array');
    const ids = new Set();
    const groups = {};
    const texts = new Set();
    for (const m of M) {
        const tg = targetOf(m);
        assert.deepEqual(Object.keys(m).sort(), Object.hasOwn(m, 'target') ? ['files', 'find', 'group', 'id', 'replace', 'target', 'why'] : ['files', 'find', 'group', 'id', 'replace', 'why'], 'keys of ' + m.id);
        assert.ok(Object.hasOwn(m, 'target') ? TARGETS.includes(m.target) : true, m.id + ': target ' + JSON.stringify(m.target) + ' not one of ' + TARGETS.join(', '));
        for (const k of ['id', 'group', 'why', 'find', 'replace']) assert.equal(typeof m[k], 'string', m.id + '.' + k);
        assert.ok(m.find.length > 0 && m.find !== m.replace, m.id + ': find must be non-empty and differ from replace');
        assert.ok(!ids.has(m.id), 'duplicate id ' + m.id);
        ids.add(m.id);
        assert.ok(Array.isArray(m.files) && m.files.length > 0 && m.files.every((f) => ALLOWED.includes(f)), m.id + ': files ' + JSON.stringify(m.files));
        groups[m.group] = (groups[m.group] || 0) + 1;
        const at = onceAt(TEXTS[tg], m.find);
        assert.ok(at >= 0, m.id + ': site matches ' + (TEXTS[tg].split(m.find).length - 1) + ' times in ' + tg + ' (want exactly 1; a stale site is a FAIL)');
        const t = tg + '\n' + TEXTS[tg].slice(0, at) + m.replace + TEXTS[tg].slice(at + m.find.length);
        assert.ok(!texts.has(t), m.id + ': same mutated text as another mutant');
        texts.add(t);
    }
    assert.deepEqual(groups, GROUPS);
    const a3 = ['r0-flip', 'C-11', 'C-12', 'header-prov', 'belt', 'dialect'].reduce((s, g) => s + groups[g], 0);
    assert.equal(a3, 29, 'plan-GB A3 names 29 mutants');
    assert.equal(M.length, 535);
});
test('A60 fx5Runs: the fx5-producer group runs on the pin node 26 and is a named NO VERDICT skip on 22 / 24; RUN drops only that group off the pin', () => {
    assert.equal(fx5Runs(26), true);
    assert.equal(fx5Runs(22), false);
    assert.equal(fx5Runs(24), false);
    assert.equal(fx5SkipText('v24.11.0'), 'fx5-producer NO VERDICT: run on the pin node 26 only (A60); node v24.11.0');
    const off = M.filter((m) => m.group !== FX5_GROUP);
    const mgN = MAGLEV === false ? M.filter((m) => m.group === MAGLEV_GROUP).length : 0;
    assert.equal(RUN.length, (fx5Runs(NODE_MAJOR) ? M.length : off.length) - mgN);
    assert.equal(fx5Runs(27), false, 'the pin is exactly 26 (>= would run it on a later major)');
    assert.ok(off.every((m) => !m.files.includes('test/producer.fx5.test.mjs')), 'another group uses the producer.fx5 file set: the skip would drop its control');
});
test('A60 planRows (Maglev on): 535 run on 26 with 0 skips; 483 run with exactly one named NO VERDICT skip on 22 / 24 / 27', () => {
    const p26 = planRows(M, 26, 'v26', true);
    assert.equal(p26.run.length, 535);
    assert.deepEqual(p26.skips, []);
    for (const major of [22, 24, 27]) {
        const p = planRows(M, major, 'v' + major, true);
        assert.equal(p.run.length, 535 - 52, 'node ' + major);
        assert.deepEqual(p.skips, ['fx5-producer NO VERDICT: run on the pin node 26 only (A60); node v' + major], 'node ' + major);
    }
});
// FX-TF (C-92 (1), delta1 TASK 7; delta2 TASK 6): the counts are literals (535 = 393 + 12 fx-tf + 4 fx-tf-maglev + 11 th-1 + 40 fx5b + 7 fx5c + 8 fx-ws + 26 fx6-process + 34 fx6j), never derived from planRows
test('FX-TF planRows: fx-tf-maglev drops ONLY when maglev === false (one named skip); null (unknown) runs it; fx-tf runs on every leg', () => {
    const MG = 'fx-tf-maglev NO VERDICT: %IsMaglevEnabled() false on node ';
    const FX5 = (v) => 'fx5-producer NO VERDICT: run on the pin node 26 only (A60); node ' + v;
    const rows = [
        [26, 'v26.8.2', true, 535, []],
        [22, 'v22.23.5', false, 479, [FX5('v22.23.5'), MG + 'v22.23.5 (C-92 (1))']],
        [24, 'v24.22.3', true, 483, [FX5('v24.22.3')]],
        [26, 'v26.8.2', false, 531, [MG + 'v26.8.2 (C-92 (1))']],
        [22, 'v22.23.5', null, 483, [FX5('v22.23.5')]],
    ];
    for (const [major, v, mg, n, skips] of rows) {
        const p = planRows(M, major, v, mg);
        const what = 'node ' + major + ' maglev ' + mg;
        assert.equal(p.run.length, n, what);
        assert.deepEqual(p.skips, skips, what);
        assert.equal(p.run.filter((m) => m.group === 'fx-tf').length, 12, what + ': fx-tf runs on every leg');
        assert.equal(p.run.filter((m) => m.group === 'fx-tf-maglev').length, mg === false ? 0 : 4, what);
    }
    assert.ok(M.filter((m) => m.group !== 'fx-tf-maglev').every((m) => !m.files.includes('test/fxtf.maglev.test.mjs')), 'another group uses the fxtf.maglev file set: the skip would drop its control');
    assert.ok(M.filter((m) => m.group === 'fx-tf-maglev').every((m) => m.files.length === 1 && m.files[0] === 'test/fxtf.maglev.test.mjs'));
    assert.ok(MAGLEV === true || MAGLEV === false || MAGLEV === null, 'the load-time fact is a boolean or null');
    // review b2 r1 blocker 2: unknown (a throwing read, a non-boolean) maps to null, never to false (false would be a skip)
    assert.equal(maglevFactOf(() => { throw new Error('v8fact failed'); }), null, 'a throwing read is unknown');
    assert.equal(maglevFactOf(() => undefined), null, 'undefined is unknown');
    assert.equal(maglevFactOf(() => 0), null, '0 is unknown (not false)');
    assert.equal(maglevFactOf(() => false), false);
    assert.equal(maglevFactOf(() => true), true);
});

describe('A3 mutants: each turns >= 1 row red (an assertion, same test count as the control); the control turns 0 red', { concurrency: CONCURRENCY }, () => {
    const control = new Map();   // file-set key -> parsed control TAP
    before(async () => {
        const dir = layout(SRC, 'control');
        const sets = [...new Set(RUN.map((m) => setKey(m.files)))];
        await Promise.all(sets.map(async (k) => { control.set(k, { ...(await runTests(dir, k.split(' '))) }); }));
    });
    it('control (unmutated ABGate.js, same temp layout): 0 red on every file set', (t) => {
        assert.ok(control.size >= 1);
        for (const [k, r] of control) {
            const p = parseTap(r.out);
            t.diagnostic('control [' + k + ']: tests ' + p.tests + ' pass ' + p.pass + ' fail ' + p.fail);
            assert.equal(r.status, 0, 'control exit on ' + k + '\n' + r.out.slice(-3000));
            assert.ok(p.tests > 0 && p.pass === p.tests, 'control on ' + k + ': ' + JSON.stringify(p));
            assert.equal(p.fail, 0);
            assert.equal(p.cancelled, 0);
            assert.equal(p.skipped + p.todo, 0, 'no skipped / todo row may hide in a row suite');
            assert.deepEqual(p.reds, []);
        }
    });
    // harness must-fail controls: the kill rule must reject an equivalent mutant (no behavior change) and a mutant that
    // only crashes the import (a syntax error), else every mutant would read killed
    it('harness control: an equivalent mutant (fin3 conjuncts reordered) SURVIVES, a syntax-error mutant is NOT a kill', async (t) => {
        const ROWS = ['test/parity.abgate.test.mjs', 'test/judge.rows.test.mjs', 'test/judge.extra.test.mjs'];
        const ctl = control.get(setKey(ROWS));
        assert.ok(ctl !== undefined, 'the row file set has a control run');
        const eq = mutate('const fin3 = (s) => Number.isFinite(s.med) && Number.isFinite(s.q1) && Number.isFinite(s.q3);',
            'const fin3 = (s) => Number.isFinite(s.q3) && Number.isFinite(s.q1) && Number.isFinite(s.med);');
        const sx = mutate('export function verdictOf(sp, lines) {', 'export function verdictOf(sp, lines) {{');
        assert.ok(eq !== null && sx !== null, 'harness control sites must match exactly once');
        const ke = judgeKill(await runTests(layout(eq, 'equiv'), ROWS), ctl);
        const ks = judgeKill(await runTests(layout(sx, 'syntax'), ROWS), ctl);
        t.diagnostic('equivalent: ' + ke.why + ' (red ' + ke.p.fail + '/' + ke.p.tests + '); syntax error: ' + ks.why);
        assert.equal(ke.killed, false, 'an equivalent mutant read killed: ' + ke.why);
        assert.equal(ke.p.fail, 0, 'an equivalent mutant turned a row red');
        assert.equal(ks.killed, false, 'a syntax-error mutant read killed');
        assert.ok(ks.why.startsWith('test count '), ks.why);
    });
    for (const sk of planRows(M, NODE_MAJOR, process.version, MAGLEV).skips) it(sk.startsWith(FX5_GROUP + ' ') ? 'fx5-producer group: NO VERDICT off the pin node' : 'fx-tf-maglev group: NO VERDICT without Maglev', (t) => { t.skip(sk); });
    for (const m of RUN) {
        it('mutant ' + m.id + ' (' + m.group + ') is killed', async (t) => {
            const tg = targetOf(m), text = mutate(m.find, m.replace, tg);
            assert.ok(text !== null, m.id + ': site does not match exactly once in ' + tg + ' (stale mutant = FAIL)');
            const r = await runTests(tg === 'ABGate.js' ? layout(text, m.id) : layout(SRC, m.id, [tg, text]), m.files);
            const k = judgeKill(r, control.get(setKey(m.files)));
            t.diagnostic(m.id + ': red ' + k.p.fail + '/' + k.p.tests + ' (assertion ' + k.asserted.length + '); first: ' +
                k.asserted.slice(0, 3).map((x) => x.name).join(' | '));
            assert.ok(k.killed, m.id + ': ' + k.why + ' ' + JSON.stringify(k.p.reds.slice(0, 5)) + '\n' + r.out.slice(-1500));
        });
    }
});
