// ABGate.js -- @zakkster/lite-ab-gate: the STATISTICAL timing A/B gate for zero-GC kernels.
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>
//
// Rung E1 (port-base): a port BY LABEL of the proven research prototype ab-proto.mjs (sha256 74f1a3d4, R1 law 11
// APPROVED), itself a package-agnostic port of the audited LiteBisect bench/ab-gate.mjs (sha256 7e0f9262; line numbers
// below are in that file). The method is ported, not redesigned: K = 11 interleaved (counted) rounds, C = 3 fresh
// compilations per column, columns A / B / AA (A twin) / SLOW (A + spin) / AB (A twin at B's reps, when they differ),
// entries shuffled once and rotated (y + x) % N each round, tier checked before / after every round / after, GC window,
// B/op lane, fold check on every timed call, oracle before / after, RESULT + RAW + VOID + HEADER + PROV lines, one verdict
// function (verdictOf) for the live run and `--verdict-file`, injections + failReplay selftest.
// Everything package-specific comes from the GATE FILE (default export = the spec); this file names no package.
// ASCII only, zero deps (node: builtins only), writes no file. Importing this module does nothing: the CLI runs only
// under the isMain guard at the end of the file, the only place that sets process.exitCode.
//
//   FLAGS="--expose-gc --allow-natives-syntax --no-concurrent-recompilation --min-semi-space-size=4 --max-semi-space-size=4 --single-threaded-gc"
//   node $FLAGS ABGate.js <gate-file.mjs> --run ALL               the gate run: every lane, the declared K (default 11) and C (default 3)
//   node $FLAGS ABGate.js <gate-file.mjs> --run <ids> [--K k]     a subset / research run (always NO VERDICT: wrong shape)
//   node $FLAGS ABGate.js <gate-file.mjs> --oracle-only           every lane built: oracle + fold + TF + workFloor, no clock
//   node $FLAGS ABGate.js <gate-file.mjs> --selftest              `SELFTEST all ok` (0) or FAIL (1)
//   node $FLAGS ABGate.js <gate-file.mjs> --selftest-untimed      the untimed rows only (67, no clock; npm test): 0 / 1
//   node        ABGate.js <gate-file.mjs> --verdict-file <log|->  the verdict of a saved log (untimed, no flags)
//   API: runGate(gateFile, { run, K, oracleOnly, out }) -> Promise<0|1|2|3>; defineGate(spec) -> deep-frozen spec;
//        verdictOf(judgeSpec({...}), lines) -> { code, reported, text } (pure + reads its own file's sha once).
//
// Exits (as ab-gate :59-64): 0 PASS | 3 FINDING | 2 NO VERDICT | 1 STOP (ORACLE, ANCHOR, CLI, FLAGS, CLASSIFIER, HARNESS)
// or CRASH. `--oracle-only`: 0 = no VOID on a gated lane, 2 = a VOID on a gated lane. `--selftest`: 0 / 1.
// VOID kinds per lane: SLOW-DEAD, AA-DRIFT, REPS-DRIFT, NOT-TF, ALLOC, GC-WINDOW, WINDOW-BYTES, NAN, TIER-SETTLE, plus the
// lane's workFloor reason, which must not start with one of them (this list is TOOL_VOID_KINDS: reserved, C-59).
// Rung E2 (C-23, Q-HOTLOOP (a)): the in-window loop is the TF-forced timedRounds (t0 / t1 in a Float64Array(2) slot),
// armed once per timed run on 5 tool-owned dummy entries; not TF across a window = VOID NOT-TF (tool). Each timed lane
// prints `WINDOW lane=<id> tool-bytes=<n> scavenges=<k>` (new-space bytes allocated in the window, net of the probe).
// U9E (C-48 SETTLE): before its window each timed lane runs untimed settle passes at the timed shape inside the probe
// until one reads exactly 0 B (cap 3) and prints `SETTLE lane=<id> passes=<1-3> pass-bytes=<b1>[,b2[,b3]] settled=<yes|no>`;
// settled=no -> VOID TIER-SETTLE (the lane's single window still runs; nothing is re-run, C-7).
// R1 fix round (law-11 review r1; maintainer rulings Q-REPS = (a), Q-WARM = (a)): a fifth column AB = A compiled fresh,
// timed at B's reps when they differ from A's; Q-REPS-2 (re-ruled "judge both ratios"): wordP(B/AB) must equal wordP(B/A),
// else VOID REPS-DRIFT; ab = AB / A is REPORTED, no band; equal reps print ab, B/AB, wordAB = n/a; K + 1 rounds per window with round 0 discarded from every column (printed on a WARM line); checkArr after every
// phase; HEADER spec carries lane-sha256= and transform= (checked by the judge); gated:{} is STOP HARNESS.
// Words: SLOWER = median > 1.05 and q1 > 1; FASTER = median < 0.95 and q3 < 1; else WITHIN. Ratio = B / A per round.
//
// GATE-FILE CONTRACT (C-13; ab-proto's lane-file contract + K / C (C-4, C-19) and an optional live path (C-25)):
//   spec = { name, frozen: [{ name, frozen, sha256, live? }], transform(name, text) -> kernel text, gated: { id: word },
//            shape?: [[key, value]], lanes: [lane], harnessControls?(rows, stop), K? (integer 11..51), C? (integer 3..9) }
//   frozen / live paths: relative = against the gate file's directory; absolute = local only (STOP HARNESS when
//            GITHUB_ACTIONS=true, C-25 / C-17). No live path = frozen only (the HEADER says so).
//   lane = { id, ops (power of two >= 4), minWindow (1..ops/2), spin, recLen, A: col, B: col, bend: [from, to],
//            make() -> { data, ref(op, out, off), foldOf(rec, off) -> int32 }, workFloor?(start, n) -> reason | null }
//            (reason = "<KIND> <text>" that must not start with a TOOL_VOID_KINDS entry: reserved, else STOP HARNESS pre-clock, C-59)
//   col  = { source: <frozen name>, anchor: <unique text ending in '{' = the opening of the entry body>,
//            setup: 'function setup(d) {...}' (returns the copy state), run: 'function run(st, start, n, reps) {...}'
//            (int32 fold over ops [start, start + n) x reps), one: 'function one(st, op) {...}' (returns a Float64Array
//            whose first recLen slots are op's record) }

import os from 'node:os';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { GCProfiler, getHeapSpaceStatistics } from 'node:v8';
import { createContext, runInContext } from 'node:vm';

const ME = fileURLToPath(import.meta.url);
export const REQUIRED_FLAGS = Object.freeze(['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation',
    '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc']);   // ab-gate :100-101
export const K_ROUNDS = 11;       // C-4: the tool's K; a gate may raise it (C-19: integer K_ROUNDS..K_MAX), never lower it
export const C_COPIES = 3;        // C-4: the tool's C; a gate may raise it (C-19: integer C_COPIES..C_MAX), never lower it
const K_MAX = 51;
const C_MAX = 9;
export const EXIT = Object.freeze({ PASS: 0, STOP: 1, NO_VERDICT: 2, FINDING: 3 });
const INJECT_ENV = 'AB_GATE_INJECT';   // the selftest injection env (read per run, never at import)
const TARGET_MS = 5;
const MAX_REPS = 256;
const TF_TRIES = 300;
const SETTLE_TRIES = 4;
const WARM_ROUNDS = 3;
const WARM_N = 1 << 14;          // capped at the lane's ops / 2
const ALLOC_REPS = 4;
const ALLOC_WINDOWS = 5;
export const ALLOC_MAX = 1 / 64;
export const AA_LO = 0.95;
export const AA_HI = 1.05;
export const SLOW_MED = 1.25;
// warm-skew floor (cold, not exported) = 1.50: AA's round-0 arm spins 2 x spin, SLOW spins 1 x spin; C-91 (1)
const WS_MIN = 1 + 2 * (SLOW_MED - 1);
export const SLOW_Q1 = 1.10;
// J2 (C-21, X5): every marker is an anchored, multiline, non-global RegExp over the ONE line the tool prints for that
// failure (site, column and lane named), so it matches only its own rendered message: a bare substring such as
// 'STOP ORACLE' also matched the late-bend / post-bend / arr-bend STOPs, and 'WARM lane=' matched every clean WARM line.
// test/selftest.untimed.test.mjs gates the table (each marker vs every rendered message, + must-fail controls).
const INJECTIONS = Object.freeze({   // ab-gate :142-151, the generic five
    // the bent B entry is caught at its first pre-clock site: the record check after the oracle pass, on a B copy
    'bent-oracle': { want: 1, marker: /^STOP ORACLE: \S+ B#\d+ \(after the oracle pass\) op \d+ field \d+ got \S+ want \S+$/m, verdict: 'VERDICT NO VERDICT (STOP ORACLE)' },
    'boxed': { want: 2, marker: /^VOID ALLOC lane=\S+: ALLOC B \S+ B\/op$/m, verdict: 'VERDICT NO VERDICT' },
    'slow-dead': { want: 2, marker: /^VOID SLOW-DEAD lane=\S+: SLOW-DEAD \S+$/m, verdict: 'VERDICT NO VERDICT' },
    'aa-drift': { want: 2, marker: /^VOID AA-DRIFT lane=\S+: AA-DRIFT \S+$/m, verdict: 'VERDICT NO VERDICT' },
    // untimed (J2): live-drift / frozen-drift flip one byte in loadSources, pre-clock; the four ANCHOR STOPs are distinct
    'live-drift': { want: 1, marker: /^STOP ANCHOR: live-drift \S+ differs from the frozen \S+ at char \d+ \(live \d+ vs frozen \d+ chars\)$/m, verdict: 'VERDICT NO VERDICT (STOP ANCHOR)' },
    'frozen-drift': { want: 1, marker: /^STOP ANCHOR: frozen-sha \S+ sha256 [0-9a-f]{8} \(want [0-9a-f]{8}\)$/m, verdict: 'VERDICT NO VERDICT (STOP ANCHOR)' },
    // fix round R1 (law-11 review r1, blockers 4 / 5 / nits): the in-clock fold and the post-timing reference get a
    // must-fail control each; AB (Q-REPS a) and the discarded warm round 0 (Q-WARM a) get one each; checkArr gets one.
    'late-bend': { want: 1, marker: /^STOP ORACLE: \S+ B#\d+ fold \(timed\): got -?\d+ want -?\d+$/m, verdict: 'VERDICT NO VERDICT (STOP ORACLE)' },
    'post-bend': { want: 1, marker: /^STOP ORACLE: \S+ B#\d+ \(after timing, fresh reference\) op \d+ field \d+ got \S+ want \S+$/m, verdict: 'VERDICT NO VERDICT (STOP ORACLE)' },
    'ab-drift': { want: 2, marker: /^VOID REPS-DRIFT lane=\S+: REPS-DRIFT B\/AB \S+ reads [A-Z]+ but B\/A \S+ reads [A-Z]+ \(AB = A at B's reps \d+ vs A's \d+\)$/m, verdict: 'VERDICT NO VERDICT' },
    // the WARM line whose AA/A is >= WS_MIN = 1.50 at the printed precision (never 0.xxxx or 1.0xxx..1.4xxx; C-91 (1))
    'warm-skew': { want: 2, marker: /^WARM lane=\S+ round 0 \(discarded, not in any median\) A\/A=\S+ B\/A=\S+ AA\/A=(?!0\.|1\.[0-4])\d+\.\d{4} /m, absent: ['VOID AA-DRIFT', 'VOID NOT-TF'], verdict: 'VERDICT NO VERDICT (run shape)', K: 3 },
    'arr-bend': { want: 1, marker: /^STOP ORACLE: \S+ B#\d+ data\.\S+ \(after warm\) differs from the lane data at byte \d+$/m, verdict: 'VERDICT NO VERDICT (STOP ORACLE)' },
    // E2 (C-23): timedRounds deoptimized and pinned out of TF INSIDE the window (TF at its start, not at its end) -> the
    // window runs interpreted (WINDOW reads > 0 tool bytes) and the lane is VOID NOT-TF tool. Not in the selftest list.
    'tool-deopt': { want: 2, marker: /^VOID NOT-TF lane=\S+: NOT-TF tool timedRounds \(TF at window start (?:true|false), end (?:true|false)\)$/m, verdict: 'VERDICT NO VERDICT' },
    // U9E (C-48, C-49): torture-only, like tool-deopt (not in the selftest list). no-settle skips the settle passes (the
    // lane's tier-up bytes land in the window: WINDOW tool-bytes > 0); settle-void makes every settle pass allocate (an
    // interpreted box), so the cap is hit -> VOID TIER-SETTLE, and the lane's single window still runs.
    'no-settle': { want: 2, marker: /^SETTLE lane=\S+ skipped \(AB_GATE_INJECT=no-settle\)$/m, verdict: 'VERDICT NO VERDICT' },
    'settle-void': { want: 2, marker: /^VOID TIER-SETTLE lane=\S+: TIER-SETTLE pass-bytes (?:-?\d+|NaN),(?:-?\d+|NaN),(?:-?\d+|NaN) \(cap 3, none read exactly 0\)$/m, verdict: 'VERDICT NO VERDICT' },
});
// untimed spec injection (selftest only): the lane file's gated map replaced by {} -> STOP HARNESS in loadSpec
const SPEC_INJECT = 'empty-gated';
const TR_RE = /^[^:,\s]+:(edited|identity)(,[^:,\s]+:(edited|identity))*$/;
const SELFTEST_CASE_MS = 600000;
const AB_DRIFT_X = 64;   // ab-drift only, any lane: AB = A spun 64 x the lane spin, so B/AB reads FASTER (unless B itself costs that
// much) and disagrees with B/A; runLane forces B's reps to reps >>> 1 (1 -> 2) when sizing gave B A's reps (C-62), so AB is always timed
const LANE_ID_RE = /^[A-Za-z0-9:._-]+$/;
const WORDS = Object.freeze(['FASTER', 'SLOWER', 'WITHIN']);
// C-59: the tool's own VOID kinds (the list at the top of this file), reserved: a workFloor reason that starts with one is
// STOP HARNESS (floorCheck, pre-clock in floorSweep and again in floorReason)
const TOOL_VOID_KINDS = Object.freeze(['SLOW-DEAD', 'AA-DRIFT', 'REPS-DRIFT', 'NOT-TF', 'ALLOC', 'GC-WINDOW', 'WINDOW-BYTES', 'NAN', 'TIER-SETTLE']);

class Stop extends Error { constructor(reason, msg) { super(msg); this.reason = reason; } }
function stop(reason, msg) { throw new Stop(reason, msg); }
/** N-1 (C-94 (2)): a refused value as refusal text, JSON (show) or String (txt). Neither ever throws: a value whose printing throws (cyclic or
 *  BigInt in show, no toString in txt) reads '<unprintable <typeof>>', so the refusal keeps its own reason. A bare Symbol prints 'undefined' in show and 'Symbol()' in txt. */
function show(v) {
    try { return String(JSON.stringify(v)); } catch { return '<unprintable ' + typeof v + '>'; }
}
function txt(v) {
    try { return String(v); } catch { return '<unprintable ' + typeof v + '>'; }
}
/** Every printed line goes to the run's ctx: the log the judge reads, and out.write (default process.stdout). */
function say(ctx, s) { ctx.log.push(s); ctx.out.write(s + '\n'); }
function settle(ms) { return new Promise((res) => { setTimeout(res, ms); }); }
const fmt = (x, d) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
const fmtS = (s, d) => fmt(s.med, d) + '[' + fmt(s.q1, d) + '..' + fmt(s.q3, d) + ']';

// ---------------------------------------------------------------- statistics (ab-gate :183-195, verbatim)
function quant(sorted, p) {
    const n = sorted.length;
    if (!(n > 0) || typeof p !== 'number' || !(p >= 0 && p <= 1)) return NaN;
    if (n === 1) return sorted[0];
    const h = (n - 1) * p, i = Math.floor(h);
    return i + 1 < n ? sorted[i] + (h - i) * (sorted[i + 1] - sorted[i]) : sorted[i];
}
function summarize(arr) {
    const s = Array.from(arr);
    for (let i = 0; i < s.length; i++) if (typeof s[i] !== 'number' || !Number.isFinite(s[i])) return { med: NaN, q1: NaN, q3: NaN };
    s.sort((a, b) => a - b);
    return { med: quant(s, 0.5), q1: quant(s, 0.25), q3: quant(s, 0.75) };
}
// ab-gate :198-217
const aaOk = (s) => s.med >= AA_LO && s.med <= AA_HI;
const slowOk = (s) => s.med > SLOW_MED && s.q1 > SLOW_Q1;
function word(s) {
    if (!Number.isFinite(s.med)) return 'NONE';
    if (s.med > AA_HI && s.q1 > 1) return 'SLOWER';
    if (s.med < AA_LO && s.q3 < 1) return 'FASTER';
    return 'WITHIN';
}
/** M22 (C-54, C-85 Q-FX5-CTLEDGE (a)): the producer's word reads the PRINTED 3-decimal triple (the text the judge's wordG
 *  reads), so a median within 0.0005 of a band edge can no longer print one word and read another. aaOk / slowOk keep
 *  full precision. */
function wordP(s) {
    return word({ med: +fmt(s.med, 3), q1: +fmt(s.q1, 3), q3: +fmt(s.q3, 3) });
}
function ratioVec(a, b) {
    if (!a || !b || !(a.length > 0) || a.length !== b.length) return [NaN];
    const v = new Array(a.length);
    for (let i = 0; i < a.length; i++) v[i] = a[i] / b[i];
    return v;
}
function diffVec(a, b) {
    if (!a || !b || !(a.length > 0) || a.length !== b.length) return [NaN];
    const v = new Array(a.length);
    for (let i = 0; i < a.length; i++) v[i] = a[i] - b[i];
    return v;
}

// ---------------------------------------------------------------- kernel text (ab-gate :220-288, generic anchors)
function uniqueAt(text, needle, what) {
    const i = text.indexOf(needle);
    if (i < 0 || text.indexOf(needle, i + 1) >= 0) stop('ANCHOR', what + ': ' + JSON.stringify(needle) + ' not unique');
    return i;
}
/** C-21: `what` is 'frozen' or 'live'; the STOP names `shown` (the path as the gate file declared it). */
function readOrStop(path, shown, what) {
    try { return readFileSync(path); } catch (e) { return stop('ANCHOR', what + '-unreadable ' + shown + ' (' + (e.code || e.message) + ')'); }
}
function sub1(name, text, from, to) {
    const i = uniqueAt(text, from, name);
    return text.slice(0, i) + to + text.slice(i + from.length);
}
/** Insert `code` right after the lane-declared anchor (it ends with the `{` that opens the entry body). Works for a
 *  `function f(...) {` head and for a class method head alike (S-3 / S-8). */
function atAnchor(text, anchor, code, what) {
    const i = uniqueAt(text, anchor, what);
    const j = i + anchor.length;
    return text.slice(0, j) + ' ' + code + text.slice(j);
}
// globalThis.__labSpin / __labBox / __labBoxN / __labLate / __labWarm / __labWarmOff are created lazily in armNatives (never at import).
const spinned = (text, anchor, iters) => atAnchor(text, anchor, 'const __s = globalThis.__labSpin; for (let __i = 0; __i < ' + iters +
    '; __i++) { __s[__i & 255] = (__s[(__i + 1) & 255] + __i) | 0; }', 'spin anchor');
// selftest `boxed` (S-9: no parameter names): a fractional double (k + 0.5, never integral) stored into a PACKED_ELEMENTS
// array escapes as a HeapNumber on every entry call; the index is a module counter.
const boxed = (text, anchor) => atAnchor(text, anchor, 'const __b = globalThis.__labBox, __c = globalThis.__labBoxN; __c[0] = (__c[0] + 1) | 0; ' +
    '__b[__c[0] & 255] = (__c[0] & 1023) + 0.5;', 'boxed anchor');
// late-bend / post-bend: B returns early (out keeps the previous record: a bent result) once __labLate[0] is set; the
// guard is compiled into B ONLY in those injection children. warm-skew (C-62): AA spins while __labWarm[0] is set (the
// pre-TF prime and round 0, so TF sees the spin arm and never deopts AA in the window); every other column carries the
// same guard on __labWarmOff (never set), so AA/A compares like-for-like code on any kernel size.
const lateGuard = (text, anchor) => atAnchor(text, anchor, 'if (globalThis.__labLate[0] !== 0) return;', 'late-bend anchor');
const warmSpun = (text, anchor, iters, flag) => atAnchor(text, anchor, 'if (globalThis.' + flag + '[0] !== 0) { const __s = globalThis.__labSpin; for (let __i = 0; __i < ' + iters +
    '; __i++) { __s[__i & 255] = (__s[(__i + 1) & 255] + __i) | 0; } }', 'warm-skew anchor');

// ---------------------------------------------------------------- natives + TF check (ab-gate :290-302)
// C-89: V8 numbers kTurboFanned 1 << 5 from 14.1 (V8 commit 7779ff03ebc7 removed kAlwaysOptimize, first tag 14.1.1) and
// 1 << 6 below; a non-string or unparsable version -> 0, which armNatives STOPs CLASSIFIER on. Pure, cold (module init).
function tfBitFor(v) {
    if (typeof v !== 'string') return 0;
    const m = /^(\d+)\.(\d+)\./.exec(v);
    if (m === null) return 0;
    const a = +m[1], b = +m[2];
    return (a > 14 || (a === 14 && b >= 1)) ? 1 << 5 : 1 << 6;
}
const TF_BIT = tfBitFor(process.versions.v8);
// C-90 (3) IDENT: the node:v8 bindings as imported; a gate can swap both live bindings (require('node:v8') +
// syncBuiltinESMExports()). Checked cold in armNatives and after each lane's B/op loop, never inside a measured span.
const GCP0 = GCProfiler, GHS0 = getHeapSpaceStatistics;
function identCheck(where, lane) {
    if (GCProfiler !== GCP0 || getHeapSpaceStatistics !== GHS0) {
        stop('CLASSIFIER', 'node:v8 GCProfiler / getHeapSpaceStatistics swapped (' + (lane === undefined ? where : 'lane ' + lane + ' ' + where) + ')');
    }
}
/** C-78: an execArgv list as one printable line: space-joined; an entry that is not all printable non-space ASCII (a
 *  multi-line `node -e` script) is JSON-quoted with non-ASCII escaped, so no entry can put a line break in a log line. */
function argvText(argv) {
    return argv.map((e) => (/^[\x21-\x7e]+$/.test(e) ? e : JSON.stringify(e).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')))).join(' ');
}
/** C-78 (M19): '' when clean, else the text after 'STOP FLAGS: ' for the first entry of a required flag family that is not
 *  one of the six literals: V8 takes the last value given, so a literal beside a conflicting spelling proves nothing.
 *  V8's spellings of one flag (census, node 26): `-` or `--`, `_` read as `-`, an optional `=value`, and `no-` / `no` for
 *  the four boolean families (node refuses to start on a negated size flag). Pure. */
function flagConflict(argv) {
    for (const e of argv) {
        if (REQUIRED_FLAGS.includes(e)) continue;
        const name = e.split('=')[0].replaceAll('_', '-');
        const m = /^--?(?:(?:no-?)?(expose-gc|allow-natives-syntax|concurrent-recompilation|single-threaded-gc)|(min-semi-space-size|max-semi-space-size))$/.exec(name);
        if (m === null) continue;
        const fam = m[1] === undefined ? m[2] : m[1];
        return 'conflicting ' + argvText([e]) + ' (the ' + fam + ' family allows only ' + REQUIRED_FLAGS.find((f) => f.includes(fam)) + '; got ' + argvText(argv) + ')';
    }
    return '';
}
let optStatus = null, forceOpt = null;
function armNatives() {
    for (const f of REQUIRED_FLAGS) if (!process.execArgv.includes(f)) stop('FLAGS', 'needs ' + f + ' (got ' + argvText(process.execArgv) + ')');
    const fw = flagConflict(process.execArgv);   // C-78: pinned to the six literals; FX-RX extends flagConflict
    if (fw !== '') stop('FLAGS', fw);
    identCheck('armNatives');
    if (TF_BIT === 0) stop('CLASSIFIER', 'TF_BIT: v8 version ' + JSON.stringify(process.versions.v8) + ' unparsable (C-89)');
    // the injection cells, created on the first run (never at import); the two flags start at 0 on every run
    if (globalThis.__labSpin === undefined) globalThis.__labSpin = new Int32Array(256);
    if (globalThis.__labBox === undefined) globalThis.__labBox = new Array(256).fill(null);
    if (globalThis.__labBoxN === undefined) globalThis.__labBoxN = new Int32Array(1);
    if (globalThis.__labLate === undefined) globalThis.__labLate = new Int32Array(1);
    if (globalThis.__labWarm === undefined) globalThis.__labWarm = new Int32Array(1);
    if (globalThis.__labWarmOff === undefined) globalThis.__labWarmOff = new Int32Array(1);   // C-62: the twin, never set
    globalThis.__labLate[0] = 0;
    globalThis.__labWarm[0] = 0;
    globalThis.__labWarmOff[0] = 0;
    optStatus = new Function('f', 'return %GetOptimizationStatus(f);');
    forceOpt = new Function('f', '%PrepareFunctionForOptimization(f); %OptimizeFunctionOnNextCall(f);');
    const forceTf = new Function('f', '%PrepareFunctionForOptimization(f); f(1); f(2); %OptimizeFunctionOnNextCall(f); f(3);');
    const pTf = new Function('x', '// ab-gate native-probe #' + (NONCE++) + '\nreturn (x * 3 + 1) | 0;');
    const pIn = new Function('x', '// ab-gate native-probe #' + (NONCE++) + '\nreturn (x * 7 + 1) | 0;');
    forceTf(pTf); pIn(1);
    if ((optStatus(pTf) & TF_BIT) === 0 || (optStatus(pIn) & TF_BIT) !== 0) stop('CLASSIFIER', 'TF_BIT self-check failed');
    // C-92 (1): ask V8 first. Maglev off (node 22 ships without it) -> %OptimizeMaglevOnNextCall is never called (it would
    // print "Maglev is not enabled." to stdout). Maglev on -> a FRESH probe (LiteUtils #161) forced to Maglev must carry
    // TF_BIT >> 1 (kMaglevved) and must not carry TF_BIT. A missing intrinsic or a non-boolean answer fails closed.
    let mgOn;
    try { mgOn = new Function('return %IsMaglevEnabled();')(); } catch { mgOn = undefined; }
    if (typeof mgOn !== 'boolean') stop('CLASSIFIER', 'IsMaglevEnabled unavailable');
    if (mgOn === true) {
        const pMg = new Function('x', '// ab-gate native-probe #' + (NONCE++) + '\nreturn (x * 5 + 1) | 0;');
        new Function('f', '%PrepareFunctionForOptimization(f); f(1); f(2); %OptimizeMaglevOnNextCall(f); f(3);')(pMg);
        const sMg = optStatus(pMg);
        if ((sMg & TF_BIT) !== 0) stop('CLASSIFIER', 'Maglev probe carries TF_BIT (status ' + sMg + ')');
        if ((sMg & (TF_BIT >> 1)) === 0) stop('CLASSIFIER', 'Maglev probe not Maglevved (status ' + sMg + ')');
    }
}

// ---------------------------------------------------------------- GC window, B/op (ab-gate :304-351)
const notMinor = (s) => s.gcType !== 'Scavenge' && s.gcType !== 'MinorMarkSweep';
async function gcWindow(fn) {
    globalThis.gc();
    await settle(50);
    const p = new GCProfiler();
    p.start();
    fn();
    await settle(50);
    const st = p.stop().statistics;
    return { major: st.filter(notMinor).length, all: st.length };
}
async function gcControl(ctx) {
    const clean = await gcWindow(() => {});
    const forced = await gcWindow(() => { globalThis.gc(); });
    if (clean.major !== 0 || forced.major < 1) stop('CLASSIFIER', 'gc window: empty ' + clean.major + ' / forced ' + forced.major);
    say(ctx, 'CONTROL gc-window: empty clean; forced gc flips major (' + forced.major + ') -- ok');
}
function newSpaceUsed() {
    for (const s of getHeapSpaceStatistics()) if (s.space_name === 'new_space') return s.space_used_size;
    return -1;
}
// C-86 / C-72 M1 (FX-5B): ALLOC reads the whole heap. heapAllUsed(T) writes the space_used_size of new_space, old_space,
// new_large_object_space and large_object_space and MEMU().arrayBuffers into T[0..4] and returns 0, or -1 when a space is
// missing or a term is not a finite number >= 0 (unmeasured, never a partial 0). MEMU = process.memoryUsage captured at
// import (Q-FX5B-MEMU (a), A76): a gate that swaps process.memoryUsage cannot hide arrayBuffers. Only 0 / -1 crosses the
// call; the terms stay in Float64Array slots. HEAP_C = the reader's own per-read cost per term (allocWindow's settle,
// Q-FX5B-SELF (a), A77). newSpaceUsed / windowProbe / tierSettle stay new-space (C-72).
const HEAP_T0 = new Float64Array(5), HEAP_T1 = new Float64Array(5), HEAP_T2 = new Float64Array(5), HEAP_C = new Float64Array(5), MEMU = process.memoryUsage;
function heapAllUsed(T) {
    T[0] = -1; T[1] = -1; T[2] = -1; T[3] = -1;
    for (const s of getHeapSpaceStatistics()) {
        const nm = s.space_name;
        if (nm === 'new_space') T[0] = s.space_used_size;
        else if (nm === 'old_space') T[1] = s.space_used_size;
        else if (nm === 'new_large_object_space') T[2] = s.space_used_size;
        else if (nm === 'large_object_space') T[3] = s.space_used_size;
    }
    const ab = MEMU().arrayBuffers;
    T[4] = typeof ab === 'number' ? ab : NaN;
    for (let j = 0; j < 5; j++) if (!(T[j] >= 0 && T[j] < Infinity)) return -1;   // NaN / missing / Infinity: fail closed
    return 0;
}
// The window is the column's own timed window (ops [0, n) x its reps), not ab-gate's fixed ALLOC_N = 16384 ops: a lane's
// op domain may be smaller than ALLOC_N, and a slow column (a linear baseline) cannot afford 16384 x 6 x 5 ops.
// allocWindow(e, n, reps, start): settle first (Q-FX5B-SELF (a), A77): heapAllUsed twice, forceOpt(heapAllUsed), then up to
// SELF_CAP empty read pairs until two pairs in a row cost the same on every term -> HEAP_C (the reader's own per-read cost);
// never settles -> null. Then ALLOC_WINDOWS GC-fenced windows: T0, run(state, start, n, reps), T1, T2 (a trailing empty
// read). A window is invalid when a GC ran in it, a read returned -1, any term of T2 - T1 differs from HEAP_C (inv-cost:
// the reader's cost moved), or any net term T1 - T0 - HEAP_C is negative or NaN (SHRINK, C-90 (2)); window 0 is skipped.
// -> the MIN of the summed net terms over valid windows 1..4 (C-90 (1) min, A78); a burst missing any valid window reads
// its quiet window (A1d); null when fewer than ALLOC_WINDOWS >>> 1 are valid. A throw inside the window stops the
// profiler first, then rethrows (C-94 (8), the windowProbe pattern).
const SELF_CAP = 8;
function allocWindow(e, n, reps, start) {
    heapAllUsed(HEAP_T1);
    heapAllUsed(HEAP_T1);
    forceOpt(heapAllUsed);
    let settled = false, prevOk = false;
    for (let p = 0; p < SELF_CAP && !settled; p++) {
        const ok = heapAllUsed(HEAP_T1) === 0 && heapAllUsed(HEAP_T2) === 0;
        let same = ok && prevOk;
        for (let j = 0; j < 5; j++) {
            const c = HEAP_T2[j] - HEAP_T1[j];
            if (c !== HEAP_C[j]) same = false;
            HEAP_C[j] = c;
        }
        settled = same;
        prevOk = ok;
    }
    if (!settled) return null;
    let min = -1, valid = 0;
    for (let w = 0; w < ALLOC_WINDOWS; w++) {
        globalThis.gc({ type: 'minor' });
        const gp = new GCProfiler();
        gp.start();
        let r0 = -1, r1 = -1, r2 = -1;
        try {
            r0 = heapAllUsed(HEAP_T0);
            e.run(e.state, start, n, reps);
            r1 = heapAllUsed(HEAP_T1);
            r2 = heapAllUsed(HEAP_T2);
        } catch (err) { gp.stop(); throw err; }   // a throw inside the window never leaves this profiler running
        const gcs = gp.stop().statistics.length;
        if (r0 < 0 || r1 < 0 || r2 < 0 || gcs !== 0 || w === 0) continue;
        let d = 0;
        for (let j = 0; j < 5; j++) {
            const t = HEAP_T1[j] - HEAP_T0[j] - HEAP_C[j];
            if (HEAP_T2[j] - HEAP_T1[j] !== HEAP_C[j] || !(t >= 0)) { d = -1; break; }
            d += t;
        }
        if (d < 0) continue;
        valid++;
        if (min < 0 || d < min) min = d;
    }
    return valid >= (ALLOC_WINDOWS >>> 1) ? min : null;
}
// allocBop(e, n, s1): B/op = (bN - b1) / ((ALLOC_REPS - 1) n reps), the max over STARTS = {0, s1} deduped (Q-FX5B-STARTS
// (a)); every start runs the full sequence; per start a null window set or bN < b1 reads Infinity (VOID ALLOC), never a
// clamped 0 (C-90 (2)).
function allocBop(e, n, s1) {
    let best = 0;
    for (let k = 0; k < 2; k++) {
        const st = k === 0 ? 0 : s1;
        if (k === 1 && st === 0) break;
        forceOpt(e.run);
        e.run(e.state, st, n, 1);
        e.run(e.state, st, n, 1);
        allocWindow(e, n, e.reps, st);
        const b1 = allocWindow(e, n, e.reps, st);
        const bN = allocWindow(e, n, ALLOC_REPS * e.reps, st);
        const v = b1 === null || bN === null || !(bN - b1 >= 0) ? Infinity : (bN - b1) / ((ALLOC_REPS - 1) * n * e.reps);
        if (!(v <= best)) best = v === v ? v : Infinity;
    }
    return best;
}

// ---------------------------------------------------------------- spec (the gate file) -> validated, fail closed
// The per-run state (ab-proto's SPEC / JSPEC / LOG / LANE_FILE / LANE_SHA / TRANSFORMED module globals) lives in one ctx
// per runGate / CLI call, so two runs in one process share nothing. transformed = per frozen file 'name:edited|identity'
// (did spec.transform change the text), printed on HEADER spec.
function newCtx(out) {
    return { spec: null, jspec: null, log: [], transformed: [], laneFile: null, laneSha: null, out };
}
const SPEC_KEYS = ['name', 'frozen', 'transform', 'gated', 'shape', 'lanes', 'harnessControls', 'K', 'C'];
const LANE_KEYS = ['id', 'ops', 'minWindow', 'spin', 'recLen', 'A', 'B', 'bend', 'make', 'workFloor'];
const COL_KEYS = ['source', 'anchor', 'setup', 'run', 'one'];
function didYouMean(k, keys) {
    let best = null, bd = Infinity;
    for (const c of keys) {
        const a = k.toLowerCase(), b = c.toLowerCase();
        const d = Array.from({ length: b.length + 1 }, (_, j) => j);
        for (let i = 1; i <= a.length; i++) {
            let prev = d[0]; d[0] = i;
            for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
        }
        if (d[b.length] < bd) { bd = d[b.length]; best = c; }
    }
    return bd <= 3 ? ' (did you mean ' + best + '?)' : '';
}
function keysOk(o, keys, what) {
    if (o === null || typeof o !== 'object' || Array.isArray(o)) stop('HARNESS', 'spec: ' + what + ' must be a plain object');
    for (const k of Object.keys(o)) if (!keys.includes(k)) stop('HARNESS', 'spec: unknown key ' + what + '.' + k + didYouMean(k, keys));
}
const isInt = (x) => typeof x === 'number' && Number.isInteger(x);
/** M15: an optional spec key read as an OWN key only (a key inherited through a polluted prototype is never read). */
const ownOpt = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
/** The HEADER rung= line's own tokens: a spec shape key may not reuse one (M16). */
const SHAPE_RESERVED = Object.freeze(['rung', 'node', 'arch', 'v8', 'cpu', 'K', 'C', 'inject', 'ops', 'minWindow']);
function checkCol(c, what, frozenNames) {
    keysOk(c, COL_KEYS, what);
    if (!frozenNames.includes(c.source)) stop('HARNESS', 'spec: ' + what + '.source ' + txt(c.source) + ' is not a frozen name (' + frozenNames.join(', ') + ')');
    if (typeof c.anchor !== 'string' || !c.anchor.endsWith('{')) stop('HARNESS', 'spec: ' + what + '.anchor must be a string ending in "{"');
    for (const [k, head] of [['setup', 'function setup('], ['run', 'function run('], ['one', 'function one(']]) {
        if (typeof c[k] !== 'string' || !c[k].startsWith(head)) stop('HARNESS', 'spec: ' + what + '.' + k + ' must be source text starting ' + JSON.stringify(head));
    }
}
/** A snapshot of `v`: arrays and other objects copied (own enumerable string keys, in order; a shared or cyclic reference
 *  stays shared in the copy), functions and primitives kept by reference. Validation and the run read only the copy. */
function copyDeep(v, memo, plain) {
    if (v === null || typeof v !== 'object') return v;
    const seen = memo.get(v);
    if (seen !== undefined) return seen;
    if (Array.isArray(v)) {
        const a = new Array(v.length);
        memo.set(v, a);
        for (let i = 0; i < v.length; i++) a[i] = copyDeep(v[i], memo, plain);
        return a;
    }
    if (plain) { const pr = Object.getPrototypeOf(v); if ((pr !== Object.prototype && pr !== null) || Object.getOwnPropertySymbols(v).length !== 0) stop('HARNESS', 'spec: every object in a gate spec must be a plain object (no class instance, prototype or Symbol keys)'); }
    const o = {};
    memo.set(v, o);
    for (const k of Object.keys(v)) Object.defineProperty(o, k, { value: copyDeep(v[k], memo, plain), enumerable: true, writable: true, configurable: true });
    return o;
}
/** Freeze every array / object reachable from a copyDeep result (functions are the gate's own: never frozen). */
function freezeDeep(v, seen) {
    if (v === null || typeof v !== 'object' || seen.has(v)) return v;
    seen.add(v);
    for (const k of Object.keys(v)) freezeDeep(v[k], seen);
    return Object.freeze(v);
}
/** The gate-file contract check (ab-proto loadSpec :264-306, messages verbatim) + K / C (C-4, C-19) + optional live (C-25)
 *  + the exact empty-gated text (C-14) + the reserved lane id ALL (C-94 (2) #11: --run ALL selects every lane). Throws
 *  Stop('HARNESS', ...) on the first violation, also when its text cannot print the value (show / txt). Not covered: a Symbol sha256 (RegExp.test throws a raw TypeError). */
function checkSpec(s) {
    keysOk(s, SPEC_KEYS, 'spec');
    if (typeof s.name !== 'string' || !LANE_ID_RE.test(s.name)) stop('HARNESS', 'spec: name');
    if (!Array.isArray(s.frozen) || s.frozen.length === 0) stop('HARNESS', 'spec: frozen must be a non-empty array (the frozen-vs-live binding)');
    const fnames = [];
    for (const f of s.frozen) {
        keysOk(f, ['name', 'frozen', 'sha256', 'live'], 'frozen[]');
        if (typeof f.name !== 'string' || typeof f.frozen !== 'string' || (ownOpt(f, 'live') !== undefined && typeof ownOpt(f, 'live') !== 'string') || !/^[0-9a-f]{64}$/.test(f.sha256)) stop('HARNESS', 'spec: frozen ' + txt(f.name) + ' needs name, frozen, live paths and a full sha256');
        // M16: the name keys the per-name source map and the HEADER transform= field
        if (/[:,\s]/.test(f.name)) stop('HARNESS', 'spec: frozen name ' + JSON.stringify(f.name) + ' must have no ":", "," or space (HEADER transform= field)');
        if (f.name === '' || f.name === '__proto__' || fnames.includes(f.name)) stop('HARNESS', 'spec: frozen name ' + JSON.stringify(f.name) + ' must be non-empty, unique and not __proto__');
        fnames.push(f.name);
    }
    if (typeof s.transform !== 'function') stop('HARNESS', 'spec: transform(name, text) is required');
    if (!Array.isArray(s.lanes) || s.lanes.length === 0) stop('HARNESS', 'spec: lanes must be a non-empty array');
    const ids = [];
    for (const l of s.lanes) {
        keysOk(l, LANE_KEYS, 'lane');
        if (typeof l.id !== 'string' || !LANE_ID_RE.test(l.id) || l.id === '__proto__' || ids.includes(l.id)) stop('HARNESS', 'spec: lane id ' + txt(l.id) + ' bad or duplicated');
        if (l.id === 'ALL') stop('HARNESS', 'spec: lane id ALL is reserved (--run ALL selects every lane)');
        ids.push(l.id);
        if (!isInt(l.ops) || l.ops < 4 || (l.ops & (l.ops - 1)) !== 0 || l.ops > (1 << 24)) stop('HARNESS', 'spec: ' + l.id + '.ops must be a power of two in [4, 2^24]');
        if (!isInt(l.minWindow) || l.minWindow < 1 || l.minWindow > (l.ops >>> 1)) stop('HARNESS', 'spec: ' + l.id + '.minWindow must be an integer in [1, ops / 2]');
        if (!isInt(l.spin) || l.spin < 1) stop('HARNESS', 'spec: ' + l.id + '.spin must be a positive integer');
        if (!isInt(l.recLen) || l.recLen < 1) stop('HARNESS', 'spec: ' + l.id + '.recLen must be a positive integer');
        if (typeof l.make !== 'function') stop('HARNESS', 'spec: ' + l.id + '.make is required');
        if (ownOpt(l, 'workFloor') !== undefined && typeof l.workFloor !== 'function') stop('HARNESS', 'spec: ' + l.id + '.workFloor must be a function');
        if (!Array.isArray(l.bend) || l.bend.length !== 2 || typeof l.bend[0] !== 'string' || typeof l.bend[1] !== 'string' || l.bend[0] === l.bend[1]) stop('HARNESS', 'spec: ' + l.id + '.bend must be [from, to], two different strings (fail closed: every B entry declares a bend)');
        checkCol(l.A, l.id + '.A', fnames);
        checkCol(l.B, l.id + '.B', fnames);
    }
    keysOk(s.gated, ids, 'gated');
    for (const id of Object.keys(s.gated)) if (!WORDS.includes(s.gated[id])) stop('HARNESS', 'spec: gated ' + id + ' word ' + txt(s.gated[id]));
    if (Object.keys(s.gated).length === 0) stop('HARNESS', 'spec: gated must name at least one lane');
    const shapeIn = ownOpt(s, 'shape'), extra = shapeIn === undefined ? [] : shapeIn;
    if (!Array.isArray(extra)) stop('HARNESS', 'spec: shape must be an array of [key, value]');
    const skeys = [];
    for (const kv of extra) {
        // M16: string key and value (no coercion), keys unique, no HEADER rung= token as a key
        if (!Array.isArray(kv) || kv.length !== 2 || typeof kv[0] !== 'string' || typeof kv[1] !== 'string' || !/^[A-Za-z][A-Za-z0-9]*$/.test(kv[0]) || !/^\S+$/.test(kv[1]) || SHAPE_RESERVED.includes(kv[0]) || skeys.includes(kv[0])) stop('HARNESS', 'spec: bad shape entry ' + show(kv));
        skeys.push(kv[0]);
    }
    const hc = ownOpt(s, 'harnessControls'), sK = ownOpt(s, 'K'), sC = ownOpt(s, 'C');
    if (hc !== undefined && typeof hc !== 'function') stop('HARNESS', 'spec: harnessControls must be a function');
    if (sK !== undefined && (!isInt(sK) || sK < K_ROUNDS || sK > K_MAX)) stop('HARNESS', 'spec: K must be an integer in [' + K_ROUNDS + ', ' + K_MAX + '] (C-4: a gate may raise K, never lower it)');
    if (sC !== undefined && (!isInt(sC) || sC < C_COPIES || sC > C_MAX)) stop('HARNESS', 'spec: C must be an integer in [' + C_COPIES + ', ' + C_MAX + '] (C-4: a gate may raise C, never lower it)');
}
/** defineGate(spec) -> a validated, deep-frozen copy of the gate spec (plain objects / arrays copied and frozen, functions
 *  kept by reference). Invalid -> throws an Error whose .reason === 'HARNESS'. */
export function defineGate(spec) {
    const s = copyDeep(spec, new Map(), true);
    checkSpec(s);
    return freezeDeep(s, new Set());
}
/** Import the gate file and re-validate its default export (a defineGate result or a plain object alike). */
async function loadSpec(ctx, file, inject) {
    ctx.laneFile = resolve(file);
    let laneBuf;
    try { laneBuf = readFileSync(ctx.laneFile); } catch (e) { stop('CLI', 'lane file ' + ctx.laneFile + ' unreadable (' + (e.code || e.message) + ')'); }
    ctx.laneSha = createHash('sha256').update(laneBuf).digest('hex');
    const mod = await import(pathToFileURL(ctx.laneFile).href + '?sha256=' + ctx.laneSha);
    const s = defineGate(inject === SPEC_INJECT && mod.default !== null && typeof mod.default === 'object' ? { ...mod.default, gated: {} } : mod.default);
    const ids = s.lanes.map((l) => l.id);
    const shapeIn = ownOpt(s, 'shape'), extra = shapeIn === undefined ? [] : shapeIn;
    // S-2: the HEADER shape = per-lane ops and minWindow (lane order), then the spec's own fields
    const shape = [['ops', s.lanes.map((l) => l.ops).join(',')], ['minWindow', s.lanes.map((l) => l.minWindow).join(',')], ...extra.map((kv) => [kv[0], kv[1]])];
    ctx.spec = s;
    // C-4 / C-19: the judge checks the DECLARED K and C (default K_ROUNDS / C_COPIES); any other --K is a shape mismatch
    try { ctx.jspec = judgeSpec({ laneIds: ids, gated: s.gated, K: ownOpt(s, 'K') === undefined ? K_ROUNDS : s.K, C: ownOpt(s, 'C') === undefined ? C_COPIES : s.C, shape, run: 'ALL', laneSha: ctx.laneSha }); } catch (e) { stop('HARNESS', 'spec: ' + e.message); }
}
const isGated = (ctx, id) => Object.hasOwn(ctx.spec.gated, id);
const gateTag = (ctx, id) => (isGated(ctx, id) ? ' (gated)' : ' (reported)');

/** S-3 / AB-G2 (ab-gate :243-263, whole-file form): each frozen file's sha256 must equal its pin, and a bound live file must
 *  be byte-identical to it (else STOP ANCHOR, four distinct texts: C-21). `live-drift` flips one byte of the FIRST bound
 *  live text in memory first; `frozen-drift` (J2) flips one byte of the FIRST frozen file's bytes as read, before its
 *  sha256 (-> the frozen-sha STOP). Both are pre-clock: the run stops here, before any HEADER rung= line. Paths (C-25): relative = against the gate file's directory; an absolute path is STOP HARNESS
 *  when GITHUB_ACTIONS=true (C-17), checked for every path before any file is read. */
function loadSources(ctx, inject) {
    const base = dirname(ctx.laneFile);
    if (process.env.GITHUB_ACTIONS === 'true') {
        for (const f of ctx.spec.frozen) {
            for (const p of ownOpt(f, 'live') === undefined ? [f.frozen] : [f.frozen, f.live]) {
                if (isAbsolute(p)) stop('HARNESS', 'spec: frozen ' + f.name + ' path ' + p + ' is absolute; a hosted run (GITHUB_ACTIONS=true) takes only paths relative to the gate file (C-25)');
            }
        }
    }
    const src = {};
    let first = true;
    for (const f of ctx.spec.frozen) {
        const buf = readOrStop(resolve(base, f.frozen), f.frozen, 'frozen');
        if (inject === 'frozen-drift' && f === ctx.spec.frozen[0]) {
            if (buf.length === 0) stop('HARNESS', 'frozen-drift: ' + f.frozen + ' is empty, no byte to flip');
            buf[buf.length >>> 1] ^= 1;
        }
        const sha = createHash('sha256').update(buf).digest('hex');
        if (sha !== f.sha256) stop('ANCHOR', 'frozen-sha ' + f.frozen + ' sha256 ' + sha.slice(0, 8) + ' (want ' + f.sha256.slice(0, 8) + ')');
        const ftext = buf.toString('utf8');
        if (ownOpt(f, 'live') !== undefined) {
            let ltext = readOrStop(resolve(base, f.live), f.live, 'live').toString('utf8');
            if (inject === 'live-drift' && first) { const k = ltext.length >>> 1; ltext = ltext.slice(0, k) + String.fromCharCode(ltext.charCodeAt(k) ^ 1) + ltext.slice(k + 1); }
            first = false;
            if (ftext !== ltext) {
                let i = 0;
                while (i < ftext.length && i < ltext.length && ftext.charCodeAt(i) === ltext.charCodeAt(i)) i++;
                stop('ANCHOR', 'live-drift ' + f.live + ' differs from the frozen ' + f.frozen + ' at char ' + i + ' (live ' + ltext.length + ' vs frozen ' + ftext.length + ' chars)');
            }
        }
        const t = ctx.spec.transform(f.name, ftext);
        if (typeof t !== 'string') stop('HARNESS', 'spec.transform(' + f.name + ') did not return text');
        ctx.transformed.push(f.name + ':' + (t === ftext ? 'identity' : 'edited'));
        src[f.name] = t;
    }
    return src;
}

// ---------------------------------------------------------------- lane runtime: data, oracle records, per-op fold
/** lane.make() once per run (ab-gate's spec.mk()); the reference records for every op, the per-op int32 fold from them. */
function buildLane(l) {
    const m = l.make();
    if (m === null || typeof m !== 'object' || typeof m.ref !== 'function' || typeof m.foldOf !== 'function' || m.data === null || typeof m.data !== 'object') stop('HARNESS', l.id + ': make() must return { data, ref, foldOf }');
    const L = { id: l.id, spec: l, ops: l.ops, NQ: l.ops >>> 1, minWindow: l.minWindow, spin: l.spin, recLen: l.recLen, data: m.data, ref: m.ref, foldOf: m.foldOf, expect: null, fold: null };
    L.expect = refAll(L);
    L.fold = new Int32Array(L.ops);
    for (let op = 0; op < L.ops; op++) {
        const f = L.foldOf(L.expect, op * L.recLen);
        if (!isInt(f) || f !== (f | 0)) stop('HARNESS', l.id + ': foldOf(op ' + op + ') = ' + f + ' is not an int32');
        L.fold[op] = f;
    }
    foldBlind(L);
    return L;
}
/** M21 / C-83 (Q-FX2-BLIND (a)): a foldOf that ignores its input -- the same int32 for every op while the ref records are
 *  not all identical (Object.is per element, op 0's record vs every op's) -> STOP HARNESS. Identical records across ops
 *  (a window covering the whole series) fold constant legitimately: no STOP. */
function foldBlind(L) {
    const f0 = L.fold[0], ex = L.expect, R = L.recLen;
    for (let op = 1; op < L.ops; op++) if (L.fold[op] !== f0) return;
    for (let op = 1; op < L.ops; op++) {
        for (let j = 0; j < R; j++) if (!Object.is(ex[op * R + j], ex[j])) stop('HARNESS', L.id + ': foldOf is constant (' + f0 + ') over ' + L.ops + ' ops but its ref records differ');
    }
}
function refAll(L) {
    const ex = new Float64Array(L.ops * L.recLen);
    for (let op = 0; op < L.ops; op++) L.ref(op, ex, op * L.recLen);
    return ex;
}
/** Per copy: every typed array of lane.data copied, scalars kept; anything else is HARNESS (never shared state). M5: a
 *  Buffer is copied into a fresh non-pool Buffer (Buffer#slice is a view), a DataView over a fresh slice of its bytes,
 *  every other view by .slice(); a view with no .slice (another realm's DataView, B24) and a copy that still shares the
 *  source's ArrayBuffer are STOP HARNESS (fail closed). */
function copyView(v, k) {
    let c;
    if (Buffer.isBuffer(v)) { c = Buffer.alloc(v.length); c.set(v); }
    else if (v instanceof DataView) c = new DataView(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
    else if (typeof v.slice === 'function') c = v.slice();
    else stop('HARNESS', 'lane data.' + k + ': only typed arrays and scalars are copied per copy');
    if (!ArrayBuffer.isView(c) || c.buffer === v.buffer) stop('HARNESS', 'lane data.' + k + ': the per-copy copy shares the lane data\'s buffer (no copy made)');
    return c;
}
/** An own '__proto__' key (JSON.parse makes one) is STOP HARNESS: `out[k] = v` would set the copy's prototype, not a key. */
function copyData(d) {
    if (Object.keys(d).includes('__proto__')) stop('HARNESS', 'lane data.__proto__: a data key named __proto__ is refused (the per-copy copy cannot hold it)');
    const out = {};
    for (const k of Object.keys(d)) {
        const v = d[k];
        if (ArrayBuffer.isView(v)) out[k] = copyView(v, k);
        else if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out[k] = v;
        else stop('HARNESS', 'lane data.' + k + ': only typed arrays and scalars are copied per copy');
    }
    return out;
}

// ---------------------------------------------------------------- columns: fresh `new Function` per copy (ab-gate :518-563)
function makeCols(L, inject, SRC) {
    const ls = L.spec;
    const a = SRC[ls.A.source];
    let b = SRC[ls.B.source];
    uniqueAt(a, ls.A.anchor, L.id + ' A anchor');
    uniqueAt(b, ls.B.anchor, L.id + ' B anchor');
    if (inject === 'bent-oracle') b = sub1('bent-oracle ' + L.id, b, ls.bend[0], ls.bend[1]);
    if (inject === 'boxed') b = boxed(b, ls.B.anchor);
    if (inject === 'late-bend' || inject === 'post-bend') b = lateGuard(b, ls.B.anchor);
    const ws = inject === 'warm-skew', wi = 2 * L.spin;   // C-62 (3): one same-shape guard per column, only AA's ever set
    const aa = inject === 'aa-drift' ? spinned(a, ls.A.anchor, L.spin) : ws ? warmSpun(a, ls.A.anchor, wi, '__labWarm') : a;
    const slow = inject === 'slow-dead' ? a : spinned(a, ls.A.anchor, L.spin);
    return [
        { id: 'A', def: ls.A, text: ws ? warmSpun(a, ls.A.anchor, wi, '__labWarmOff') : a },
        { id: 'B', def: ls.B, text: ws ? warmSpun(b, ls.B.anchor, wi, '__labWarmOff') : b },
        { id: 'AA', def: ls.A, text: aa },
        { id: 'SLOW', def: ls.A, text: ws ? warmSpun(slow, ls.A.anchor, wi, '__labWarmOff') : slow },
        // Q-REPS (a): A compiled fresh (own nonce, like AA), timed at B's reps; kept only when B's reps differ from A's
        // ab-drift (Q-REPS-2): AB spun AB_DRIFT_X x the lane spin, so B/AB's word differs from B/A's (REPS-DRIFT by disagreement)
        { id: 'AB', def: ls.A, text: inject === 'ab-drift' ? spinned(a, ls.A.anchor, AB_DRIFT_X * L.spin) : ws ? warmSpun(a, ls.A.anchor, wi, '__labWarmOff') : a },
    ];
}
let NONCE = 0;   // module-wide on purpose: never reset, so no two compilations in one process share source text
// (also armNatives' pTf / pIn / pMg probes: same-source `new Function` shares feedback on V8 13.6 / node 24, LEDGER B26)
/** "use strict" + a nonce comment (defeats the eval cache: T-d) + the column's kernel text + setup + run + one. setup runs
 *  INSIDE this scope, so a class kernel's instances are built from this copy's own class. The text only (one nonce per
 *  call): compileColumn compiles it in this realm, reachProbe in its own probe realm (C-85 A51 / A52). */
function columnSource(col, tag) {
    return '"use strict"; // ab-gate #' + (NONCE++) + ' ' + tag + '\n' + col.text + '\n' + col.def.setup + '\n' + col.def.run + '\n' + col.def.one + '\nreturn { setup, run, one };';
}
function compileColumn(col, tag) {
    return new Function(columnSource(col, tag))();
}
function buildEntry(col, copy, L) {
    const f = compileColumn(col, L.id + ' ' + col.id + '#' + copy);
    const data = copyData(L.data);
    const state = f.setup(data);
    // M17 (C-70) backstop: a setup() that returns a number (here on any call; reachProbe checks the first, pre-clock)
    if (typeof state === 'number') stop('HARNESS', L.id + ' ' + col.id + '#' + copy + ': setup() returned a number (' + state + '); return an object holding it');
    return { col: col.id, copy, run: f.run, one: f.one, state, data, ns: null, reps: 1, wants: null };
}
/** C-85 A51 / A52: the probe realm's driver, compiled by runInContext in a fresh createContext realm (ECMAScript globals
 *  only, Q-FX5A-HOSTG (a)); it evaluates to p9(op, k, v). Only primitives cross in and out. Data ops, in copyData key
 *  order: 'n' / 's' / 'b' put the scalar v at D[k]; 'v' rebuilds a view from v = '<tag>:<latin1 bytes>' with the realm's
 *  own constructor (a DataView over the bytes for tag DataView) and returns 'ok' (or 'X<err>'). 'go' compiles k (the
 *  columnSource text) in the realm, runs its top-level code and setup(D) (a throw -> 'E<c|t|s> <err>'), a number state ->
 *  'N<state>', then run(st, 0, v, 1): a throw -> 'T', a number -> that number, anything else -> 'R'. Every throw is
 *  caught in the realm, so no realm object ever reaches the main realm. */
const REALM_PROBE = '"use strict"; (function () {\n' +
    'const D = {}, S = String, G = globalThis, U8 = Uint8Array, DV = DataView, F = Function;\n' +
    'const msg = (e) => { try { return S(e); } catch (e2) { return "an unprintable throw"; } };\n' +
    'return function p9(op, k, v) {\n' +
    '    if (op !== "go") {\n' +
    '        try {\n' +
    '            if (op === "n" || op === "s" || op === "b") { D[k] = v; return "ok"; }\n' +
    '            if (op !== "v") return "Xunknown op";\n' +
    '            const i = v.indexOf(":"), tag = v.slice(0, i), s = v.slice(i + 1), u = new U8(s.length);\n' +
    '            for (let j = 0; j < s.length; j++) u[j] = s.charCodeAt(j);\n' +
    '            D[k] = tag === "DataView" ? new DV(u.buffer) : new G[tag](u.buffer);\n' +
    '            return "ok";\n' +
    '        } catch (e) { return "X" + msg(e); }\n' +
    '    }\n' +
    '    let f, st, ph = "c";\n' +
    '    try { f = new F(k); ph = "t"; f = f(); ph = "s"; st = f.setup(D); } catch (e) { return "E" + ph + " " + msg(e); }\n' +
    '    if (typeof st === "number") return "N" + S(st);\n' +
    '    let got;\n' +
    '    try { got = f.run(st, 0, v, 1); } catch (e) { return "T"; }\n' +
    '    return typeof got === "number" ? got : "R";\n' +
    '};\n' +
    '})()';
const REALM_PHASE = { c: 'the column compile', t: 'the column top-level code', s: 'setup()' };
// the view tags the probe realm rebuilds (a Buffer goes in as Uint8Array); TA_TAG is %TypedArray%.prototype's own
// toStringTag getter (undefined for a non-typed-array, not spoofable by an own Symbol.toStringTag)
const REALM_VIEWS = new Set(['DataView', 'Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array',
    'Uint32Array', 'Float16Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array']);
const TA_TAG = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag).get;
/** The main-realm data encoder (allowlist): per lane.data key, in key order, [op, key, primitive] for the probe realm's
 *  p9; anything that is not an allowlisted view or a number / string / boolean is copyData's STOP HARNESS, and so is an own
 *  '__proto__' key: copyData first runs after PROV start, this encoder runs pre-clock. */
function realmData(d) {
    if (Object.keys(d).includes('__proto__')) stop('HARNESS', 'lane data.__proto__: a data key named __proto__ is refused (the per-copy copy cannot hold it)');
    const out = [];
    for (const k of Object.keys(d)) {
        const v = d[k];
        if (typeof v === 'number') out.push(['n', k, v]);
        else if (typeof v === 'string') out.push(['s', k, v]);
        else if (typeof v === 'boolean') out.push(['b', k, v]);
        else {
            const tag = !ArrayBuffer.isView(v) ? undefined : Buffer.isBuffer(v) ? 'Uint8Array' : v instanceof DataView ? 'DataView' : TA_TAG.call(v);
            if (!REALM_VIEWS.has(tag)) stop('HARNESS', 'lane data.' + k + ': only typed arrays and scalars are copied per copy');
            out.push(['v', k, tag + ':' + Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('latin1')]);
        }
    }
    return out;
}
/** C-85 A51 / A52: one probe run of src in a FRESH createContext realm (its object maps never meet the timed copies'):
 *  the data ops, then 'go' over ops [0, n) at reps 1. Returns the realm's number, 'T' (a run() throw) or 'R' (run()
 *  returned no number). No realm, a data-op failure, an unknown status, a compile / top-level / setup() throw in the
 *  realm (ECMAScript globals only, Q-FX5A-HOSTG (a)) or a number setup() state (M17, C-70): STOP HARNESS, pre-clock.
 *  No realm handle outlives the call; a realm throw is caught (the driver's, else the catch below keeps only its text). */
function probeOnce(at, src, data, n) {
    let r, bad = null;
    try {
        const p9 = runInContext(REALM_PROBE, createContext({}));
        for (let i = 0; i < data.length && bad === null; i++) { const s = p9(data[i][0], data[i][1], data[i][2]); if (s !== 'ok') bad = typeof s === 'string' ? s.slice(1) : 'data op status ' + typeof s; }
        if (bad === null) r = p9('go', src, n);
    } catch (e) {
        try { bad = String(e); } catch (e2) { bad = 'an unprintable throw'; }
    }
    if (bad !== null) stop('HARNESS', at + ': no probe realm (' + bad + ')');
    if (typeof r === 'string' && r[0] === 'N') stop('HARNESS', at + ': setup() returned a number (' + r.slice(1) + '); return an object holding it');
    if (typeof r === 'string' && r[0] === 'E' && Object.hasOwn(REALM_PHASE, r[1])) stop('HARNESS', at + ': ' + REALM_PHASE[r[1]] + ' threw in the probe realm (' + r.slice(3) + '); the probe realm has ECMAScript globals only (C-85)');
    if (r === 'T' || r === 'R') return r;   // T: a run() throw counts as reached (law 7); R: run() returned no number
    if (typeof r !== 'number') stop('HARNESS', at + ': no probe realm (status ' + String(r).slice(0, 80) + ')');
    return r;
}
/** C-77 P-9 (M3, C-85): pre-clock, per selected lane, A and B: one probe copy (the columnSource text of the raw SRC,
 *  independent of any injection, with `return;` at the column's anchor), run by probeOnce in its OWN createContext realm
 *  (C-85 A51 / A52); setup() on the data rebuilt there, run() once over ops [0, n) at reps 1, n = L.NQ (= ops >>> 1,
 *  buildLane; A49 Q-FX5-P9WIN: checkSpec caps minWindow at ops / 2; one zero record cannot mimic the reference fold). Only
 *  primitives come back; want1 / want2 = foldWant stay in this realm. A run() throw ('T') or no number ('R') never equals
 *  a want: reached (law 7: never a STOP). C-85 A54 (Q-FX5A-ZEROSUM (a)): a run() that returns want1 over [0, n) may be a
 *  legal lane whose reference fold equals the neutralized output (e.g. a zero sum), so a second window [0, n + 1) runs
 *  in a NEW realm with the same src text; STOP ANCHOR only when it matches want2 too (a fold that never reads the entry
 *  output cannot prove reach either: A49 Q-FX5-P9BLIND). want1 === want2 (op n folds 0) cannot tell the two apart: STOP
 *  HARNESS before any second realm. M17 (C-70) and every realm failure: probeOnce's STOP HARNESS, pre-clock. */
function reachProbe(L, SRC) {
    // n + 1 <= ops always: n = L.NQ = ops >>> 1 (buildLane) and ops >= 4 (checkSpec :375, 'ops must be a power of two in
    // [4, 2^24]'), so op n is in the lane's domain; no runtime guard
    const n = L.NQ, want1 = foldWant(L, 0, n, 1), want2 = foldWant(L, 0, n + 1, 1), data = realmData(L.data);
    for (const side of ['A', 'B']) {
        const def = L.spec[side], at = L.id + ' ' + side + ' reach-probe';
        const src = columnSource({ id: side, def, text: atAnchor(SRC[def.source], def.anchor, 'return;', L.id + ' ' + side + ' anchor') }, at);
        const r1 = probeOnce(at, src, data, n);
        if (r1 !== want1) continue;
        if (want2 === want1) stop('HARNESS', at + ': probe cannot discriminate (C-85 A54): with its anchored entry neutralized run() returns the reference fold ' + want1 + ' over ops [0, ' + n + ') and op ' + n + ' folds 0, so ops [0, ' + (n + 1) + ') read the same; give op ' + n + ' a non-zero reference fold');
        const r2 = probeOnce(at, src, data, n + 1);
        if (r2 === want2) stop('ANCHOR', L.id + ' ' + side + ': run() returned the reference fold while its anchored entry returns at ' + JSON.stringify(def.anchor) + ' (run() must call the anchored entry for every op and rep)');
    }
}
/** ab-gate :597-604 checkArr, generic: every typed array of the copy's data (the object its setup received) equals the
 *  lane's data byte for byte, every scalar is unchanged (Object.is: NaN equals NaN); else STOP ORACLE. Returns the elements
 *  compared (a DataView counts its bytes). */
function checkArr(e, L, where) {
    let n = 0;
    for (const k of Object.keys(L.data)) {
        const want = L.data[k], got = e.data[k];
        const at = L.id + ' ' + e.col + '#' + e.copy + ' data.' + k + ' (' + where + ') differs from the lane data';
        if (!ArrayBuffer.isView(want)) { if (!Object.is(got, want)) stop('ORACLE', at + ' (scalar ' + got + ' vs ' + want + ')'); continue; }
        if (!ArrayBuffer.isView(got) || got.byteLength !== want.byteLength) stop('ORACLE', at + ' (not a typed array of ' + want.byteLength + ' bytes)');
        const g8 = new Uint8Array(got.buffer, got.byteOffset, got.byteLength), w8 = new Uint8Array(want.buffer, want.byteOffset, want.byteLength);
        for (let i = 0; i < w8.length; i++) if (g8[i] !== w8[i]) stop('ORACLE', at + ' at byte ' + i);
        n += want instanceof DataView ? want.byteLength : want.length;
    }
    return n;
}
/** arr-bend: one byte of B#0's first data typed array flipped behind the oracle's back (after warm). */
function bendArr(e) {
    for (const k of Object.keys(e.data)) {
        const v = e.data[k];
        if (ArrayBuffer.isView(v) && v.byteLength > 0) { new Uint8Array(v.buffer, v.byteOffset, v.byteLength)[v.byteLength - 1] ^= 1; return; }
    }
    stop('HARNESS', 'arr-bend: no typed array in the lane data');
}
// ab-gate :680-692
function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
}
function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
}
function shuffled(arr, r) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = r() % (i + 1);
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
}
function buildEntries(L, cols, C) {
    const r = rng(fnv('order:' + L.id));
    const entries = [];
    for (const c of cols) for (let i = 0; i < C; i++) entries.push(buildEntry(c, i, L));
    return shuffled(entries, r);
}

// ---------------------------------------------------------------- self-checks (S-5 / S-6, generic)
const CMP = new Float64Array(2), CMPU = new Uint32Array(CMP.buffer);
/** Every op's record from the copy's `one` equals `ex` bit for bit (Float64 patterns) on all recLen fields. */
function verifyAll(e, L, ex, where) {
    const R = L.recLen;
    for (let op = 0; op < L.ops; op++) {
        const got = e.one(e.state, op);
        if (!(got instanceof Float64Array) || got.length < R) stop('ORACLE', L.id + ' ' + e.col + '#' + e.copy + ' (' + where + ') op ' + op + ': one() did not return a Float64Array of >= ' + R);
        for (let k = 0; k < R; k++) {
            CMP[0] = got[k]; CMP[1] = ex[op * R + k];
            if (CMPU[0] !== CMPU[2] || CMPU[1] !== CMPU[3]) stop('ORACLE', L.id + ' ' + e.col + '#' + e.copy + ' (' + where + ') op ' + op + ' field ' + k + ' got ' + got[k] + ' want ' + ex[op * R + k]);
        }
    }
    return L.ops;
}
function windowSum(L, start, n) {
    let acc = 0;
    for (let i = start; i < start + n; i++) acc = (acc + L.fold[i]) | 0;
    return acc;
}
const foldWant = (L, start, n, reps) => Math.imul(windowSum(L, start, n), reps);
function verifyRun(e, got, want, L, where) {
    if (got !== want) stop('ORACLE', L.id + ' ' + e.col + '#' + e.copy + ' fold (' + where + '): got ' + got + ' want ' + want);
}
const callRun = (e, start, n, reps) => e.run(e.state, start, n, reps);
// ab-gate :646-659; the TF window is the lane's minWindow (ab-gate's TF_N = 4096 may exceed a lane's op domain)
function toTf(e, L) {
    const want = foldWant(L, 0, L.minWindow, 1);
    let m = 0;
    do { verifyRun(e, callRun(e, 0, L.minWindow, 1), want, L, 'tf'); m++; }
    while (m < TF_TRIES && (optStatus(e.run) & TF_BIT) === 0);
    if ((optStatus(e.run) & TF_BIT) === 0) { forceOpt(e.run); verifyRun(e, callRun(e, 0, L.minWindow, 1), want, L, 'tf-forced'); }
    const wantAll = foldWant(L, 0, L.NQ, 1);
    for (let a = 0; a < SETTLE_TRIES; a++) {
        verifyRun(e, callRun(e, 0, L.NQ, 1), wantAll, L, 'settle');
        if ((optStatus(e.run) & TF_BIT) !== 0) return true;
        forceOpt(e.run);
    }
    return (optStatus(e.run) & TF_BIT) !== 0;
}
// ab-gate :660-673 on column A (n from minWindow up to NQ, then reps)
function sizeWindow(e, L) {
    let n = L.minWindow, reps = 1;
    for (;;) {
        const t0 = performance.now();
        callRun(e, 0, n, reps);
        const dt = performance.now() - t0;
        if (dt >= TARGET_MS) break;
        if (n < L.NQ) { n = Math.min(L.NQ, n * 2); continue; }
        if (reps >= MAX_REPS) break;
        reps *= 2;
    }
    return { n, reps };
}
/** B's own reps at A's window n (same ops; reps doubled from 1 to TARGET_MS or MAX_REPS). AA and SLOW use A's reps. */
function sizeReps(e, n) {
    let reps = 1;
    for (;;) {
        const t0 = performance.now();
        callRun(e, 0, n, reps);
        const dt = performance.now() - t0;
        if (dt >= TARGET_MS || reps >= MAX_REPS) break;
        reps *= 2;
    }
    return reps;
}
const roundStart = (L, r) => Math.imul(r + 1, 39313) & (L.NQ - 1);
/** C-59: a non-null workFloor reason must read "<KIND> <text>" (one space, then a non-space: the judge's VOID item grammar,
 *  written here on its own), hold no control character, '; ' or ']' (C-83), and must not start with a tool VOID kind
 *  (TOOL_VOID_KINDS, prefix match); else STOP HARNESS, the reason printed by show(), so a BigInt or cyclic one STOPs too.
 *  Shared by floorSweep (pre-clock) and floorReason (the backstop). */
function floorCheck(id, r, start, n) {
    if (typeof r !== 'string' || !/^[A-Z][A-Z0-9-]* \S/.test(r)) stop('HARNESS', id + ': workFloor reason must be "<KIND> <text>", got ' + show(r));
    // M8 / M12 / Q-FX2-BRACKET: the reason is one VOID line and one VOID=[...] item: no control character, '; ' or ']'
    if (/[\x00-\x1f\x7f]/.test(r) || r.includes('; ') || r.includes(']')) stop('HARNESS', 'spec: ' + id + '.workFloor(' + start + ', ' + n + ') reason ' + show(r) + ' holds a control character, "; " or "]" (one VOID line, one VOID=[...] item)');
    const k = TOOL_VOID_KINDS.find((v) => r.startsWith(v));
    if (k !== undefined) stop('HARNESS', 'spec: ' + id + '.workFloor(' + start + ', ' + n + ') reason ' + show(r) + ' starts with the tool VOID kind ' + k + ' (reserved, C-59)');
}
function floorReason(L, starts, n) {
    if (ownOpt(L.spec, 'workFloor') === undefined) return null;
    for (let x = 0; x < starts.length; x++) {
        const r = L.spec.workFloor(starts[x], n);
        if (r !== null) {
            floorCheck(L.id, r, starts[x], n);
            return r;
        }
    }
    return null;
}
/** C-59 pre-clock: floorCheck at EVERY (start, n) pair a run can ask workFloor, for every selected lane, in both modes,
 *  before any clock read; silent on success. n = the sizeWindow ladder (minWindow, doubling, capped at NQ; --oracle-only
 *  asks its first rung); starts = roundStart of 2000 and of [0, K) (runLane's; --oracle-only asks [0, K)). From the spec
 *  fields only (no make()). */
function floorSweep(ctx, sel, K) {
    for (const l of ctx.spec.lanes) {
        if (!sel.includes(l.id) || ownOpt(l, 'workFloor') === undefined) continue;
        const Q = { NQ: l.ops >>> 1 };
        const starts = new Int32Array(K + 1);
        starts[0] = roundStart(Q, 2000);
        for (let x = 0; x < K; x++) starts[x + 1] = roundStart(Q, x);
        for (let n = l.minWindow; ; n = Math.min(Q.NQ, n * 2)) {
            for (let x = 0; x < starts.length; x++) {
                const r = l.workFloor(starts[x], n);
                if (r !== null) floorCheck(l.id, r, starts[x], n);
            }
            if (!(n < Q.NQ)) break;
        }
    }
}

// ---------------------------------------------------------------- oracle-only lane (no clock; ab-gate :694-725)
function oracleLane(ctx, L, cols, K) {
    const entries = buildEntries(L, cols, ctx.jspec.C);
    let ops = 0;
    for (const e of entries) ops += verifyAll(e, L, L.expect, 'after the oracle pass');
    let arr = 0;
    for (const e of entries) arr += checkArr(e, L, 'after the oracle pass');
    let tf = 0;
    const tfBad = [];
    for (const e of entries) {
        verifyRun(e, callRun(e, 0, L.NQ, 1), foldWant(L, 0, L.NQ, 1), L, 'oracle-only fold');
        if (toTf(e, L)) tf++;
        verifyRun(e, callRun(e, 0, L.NQ, 1), foldWant(L, 0, L.NQ, 1), L, 'oracle-only fold after TF');
        if ((optStatus(e.run) & TF_BIT) === 0) tfBad.push(e.col + '#' + e.copy);
    }
    for (const e of entries) ops += verifyAll(e, L, L.expect, 'after the TF folds');
    for (const e of entries) arr += checkArr(e, L, 'after the TF folds');
    const fresh = refAll(L);
    for (const e of entries) ops += verifyAll(e, L, fresh, 'oracle-only, fresh reference');
    for (const e of entries) arr += checkArr(e, L, 'after the fresh reference');
    const starts = new Int32Array(K);
    for (let x = 0; x < K; x++) starts[x] = roundStart(L, x);
    const voids = [];
    const fr = floorReason(L, starts, L.minWindow);
    if (fr !== null) voids.push(fr + ' (at the shortest window, ' + L.minWindow + ' ops)');
    if (tfBad.length > 0) voids.push('NOT-TF after the oracle-only folds: ' + tfBad.join(','));
    say(ctx, 'ORACLE lane=' + L.id + gateTag(ctx, L.id) + ' A=' + L.spec.A.source + ' B=' + L.spec.B.source + ' copies=' + entries.length +
        ' records-checked=' + ops + ' x ' + L.recLen + ' fields fold ok tf=' + tf + '/' + entries.length +
        ' tf-after-fold=' + (entries.length - tfBad.length) + '/' + entries.length + ' data-elements-compared=' + arr + (voids.length > 0 ? ' VOID=[' + voids.join('; ') + ']' : ' ok'));
    for (const v of voids) say(ctx, 'VOID ' + v.split(' ')[0] + ' lane=' + L.id + ': ' + v);
    return { lane: L.id, gated: isGated(ctx, L.id), voids, ops };
}

// ---------------------------------------------------------------- timedRounds (rung E2, C-23 Q-HOTLOOP (a))
// ab-proto's in-window closure loop, hoisted verbatim except that t0 / t1 live in the T slots: on node >= 26, in TF code
// a clock read stored into a Float64Array never boxes (census (a), measured on node 26.8.2: 0 B / call; on node 22
// performance.now() itself boxes 16 B / read, C-31), where the closure (called once, never optimized)
// boxed t0, t1 and the ns quotient (census (b): 224 B per entry per round). The e.run call site is armed megamorphic on
// tool-owned dummies (never a lane kernel), so no lane kernel is inlined into the loop.
const T = new Float64Array(2);
const PERF = performance;   // U9E (C-48): the clock object read once at import; timedRounds calls PERF.now() (no global lookup in the window)
function timedRounds(live, N, starts, KR, n, L, tfBad, WARM) {
    for (let x = 0; x < KR; x++) {
        const st = starts[x];
        for (let y = 0; y < N; y++) {
            const e = live[(y + x) % N];
            T[0] = PERF.now();
            const got = e.run(e.state, st, n, e.reps);
            T[1] = PERF.now();
            if (got !== e.wants[x]) verifyRun(e, got, e.wants[x], L, 'timed');
            e.ns[x] = (T[1] - T[0]) * 1e6 / (n * e.reps);
        }
        if (x === 0) WARM[0] = 0;
        for (let y = 0; y < N; y++) if ((optStatus(live[y].run) & TF_BIT) === 0) tfBad[y] = 1;
    }
}
// The WINDOW probe: new-space bytes allocated while fn runs = the used-size delta across fn, plus the new-space bytes
// every GC inside fn freed, minus the same delta across an empty read pair (the probe's own cost). Called around the
// window, never between the clock reads. -> { bytes, scavenges }.
const WIN = new Float64Array(4);
const usedNew = (h) => { for (const s of h.heapSpaceStatistics) if (s.spaceName === 'new_space') return s.spaceUsedSize; return NaN; };
function windowProbe(fn) {
    WIN[0] = newSpaceUsed();
    WIN[1] = newSpaceUsed();
    const q = new GCProfiler();
    q.start();
    WIN[2] = newSpaceUsed();
    try { fn(); } catch (e) { q.stop(); throw e; }   // a STOP inside the window never leaves this profiler running
    WIN[3] = newSpaceUsed();
    const st = q.stop().statistics;
    let freed = 0, scavenges = 0;
    for (const g of st) { if (!notMinor(g)) scavenges++; freed += usedNew(g.beforeGC) - usedNew(g.afterGC); }
    if (WIN[0] < 0 || WIN[1] < 0 || WIN[2] < 0 || WIN[3] < 0) return { bytes: NaN, scavenges };   // unmeasured, never 0
    return { bytes: (WIN[3] - WIN[2]) - (WIN[1] - WIN[0]) + freed, scavenges };
}
// U9E (C-48): the settle loop, pure. pass(i) runs at most TIER_SETTLE_CAP times, each read stored in SETTLE_PB[i]; the
// first read that is exactly 0 settles (=== 0: NaN, negative and positive are not settled; -0 is 0). -> the number of
// passes run when settled (1..3), 0 when the cap is hit (then SETTLE_PB holds all 3 reads).
const TIER_SETTLE_CAP = 3;
const SETTLE_PB = new Float64Array(TIER_SETTLE_CAP);
function tierSettle(pass) {
    for (let i = 0; i < TIER_SETTLE_CAP; i++) {
        const b = pass(i); SETTLE_PB[i] = typeof b === 'number' ? b : NaN; if (b === 0) return i + 1;
    }
    return 0;
}
const ARM_N = 5, ARM_KR = 2, ARM_OPS = 8;
/** Once per timed run: 5 tool-owned entries of the lane-entry shape (buildEntry's literal; state / data / one of
 *  varied shapes, so every field type is already general), each with its own non-allocating run (fresh nonce: the
 *  e.run site goes megamorphic), two dry runs, then forceOpt and a third. The probe is warmed on an empty window. */
function armTimed(inject) {
    const prep = new Function('f', '%PrepareFunctionForOptimization(f);');
    const dummies = [];
    for (let i = 0; i < ARM_N; i++) {
        const f = new Function('"use strict"; // ab-gate tool-arm #' + (NONCE++) + '\nreturn { run: function run(st, start, n, reps) { ' +
            'let a = ' + i + '; for (let p = 0; p < reps; p++) for (let j = start; j < start + n; j++) a = (a + st.x[j & 7]) | 0; return a; }, ' +
            'one: function one(st, op) { return st.x[op & 7]; } };')();
        const x = new Int32Array(ARM_OPS);
        for (let j = 0; j < ARM_OPS; j++) x[j] = (i + 1) * (j + 3);
        const data = i === 0 ? { x } : i === 1 ? { x, n: ARM_OPS } : i === 2 ? { n: ARM_OPS, x } : i === 3 ? { x, s: 'tool' } : { x, n: ARM_OPS, k: 0 };
        const state = i === 0 ? { x } : i === 1 ? { x, out: new Float64Array(2) } : i === 2 ? { out: null, x } : i === 3 ? { x, a: 0, b: 'tool' } : data;
        const e = { col: 'TOOL' + i, copy: i, run: f.run, one: f.one, state, data, ns: null, reps: 1, wants: null };
        e.ns = new Float64Array(ARM_KR);
        e.reps = i + 1;
        e.wants = new Int32Array(ARM_KR);
        dummies.push(e);
    }
    const starts = new Int32Array(ARM_KR), tfBad = new Uint8Array(ARM_N), warm = new Int32Array(1);
    for (let x = 0; x < ARM_KR; x++) starts[x] = x;
    for (const e of dummies) for (let x = 0; x < ARM_KR; x++) e.wants[x] = e.run(e.state, starts[x], ARM_OPS >>> 1, e.reps);
    const L = { id: 'tool-arm' };
    prep(timedRounds);
    timedRounds(dummies, ARM_N, starts, ARM_KR, ARM_OPS >>> 1, L, tfBad, warm);
    timedRounds(dummies, ARM_N, starts, ARM_KR, ARM_OPS >>> 1, L, tfBad, warm);
    forceOpt(timedRounds);
    timedRounds(dummies, ARM_N, starts, ARM_KR, ARM_OPS >>> 1, L, tfBad, warm);
    // U9E (C-48): pre-tier the probe pair before any lane: newSpaceUsed and windowProbe prepared, 2 rounds over 5 nonce'd
    // closures (the fn() call site goes megamorphic, so no lane closure is inlined into the probe), then forced to TF
    // (newSpaceUsed by its own call: a TF windowProbe may inline it); either not TF -> STOP CLASSIFIER
    const probes = [];
    for (let i = 0; i < ARM_N; i++) probes.push(new Function('"use strict"; // ab-gate tool-probe #' + (NONCE++) + '\nreturn function probe() { return ' + i + '; };')());
    prep(newSpaceUsed);
    prep(windowProbe);
    for (let r = 0; r < 2; r++) for (const p of probes) windowProbe(p);
    forceOpt(newSpaceUsed);
    newSpaceUsed();
    forceOpt(windowProbe);
    windowProbe(probes[0]);
    if ((optStatus(newSpaceUsed) & TF_BIT) === 0 || (optStatus(windowProbe) & TF_BIT) === 0) {
        stop('CLASSIFIER', 'armTimed: probe pair not TF after the pre-tier (newSpaceUsed ' + optStatus(newSpaceUsed) + ', windowProbe ' + optStatus(windowProbe) + ')');
    }
    for (let i = 0; i < 4; i++) windowProbe(() => {});
}

// ---------------------------------------------------------------- timed lane (ab-gate :727-815)
// C-86 RETAINED (Q-FX5B-RETPOS (a), REPORTED, never judged): runLane reads the whole heap (heapAllUsed) after a full gc()
// at its entry and again at its end; the lane's last line is `RETAINED lane=<id> bytes=<end - entry>` (NaN when either read
// returned -1). RET_T holds one read's 5 terms; the entry total stays in the lane's own Float64Array(1) slot.
const RET_T = new Float64Array(5);
async function runLane(ctx, L, cols, K, inject) {
    const ret0 = new Float64Array(1);
    globalThis.gc();
    ret0[0] = heapAllUsed(RET_T) === 0 ? RET_T[0] + RET_T[1] + RET_T[2] + RET_T[3] + RET_T[4] : NaN;
    const entries = buildEntries(L, cols, ctx.jspec.C);
    // Q-WARM (a): K + 1 rounds in the GC window; round 0 is a warm round, dropped from EVERY column before the medians
    const KR = K + 1;
    for (const e of entries) e.ns = new Float64Array(KR);
    for (const e of entries) verifyAll(e, L, L.expect, 'after the oracle pass');
    for (const e of entries) checkArr(e, L, 'after the oracle pass');
    // C-62 (2): warm-skew primes the spin arm before TF (one verified call per AA entry), so round 0 never deopts AA
    if (inject === 'warm-skew') {
        const W0 = globalThis.__labWarm, pw = foldWant(L, 0, L.minWindow, 1);
        W0[0] = 1;
        for (const e of entries) if (e.col === 'AA') verifyRun(e, callRun(e, 0, L.minWindow, 1), pw, L, 'warm-skew prime');
        W0[0] = 0;
    }
    for (const e of entries) toTf(e, L);
    for (const e of entries) verifyAll(e, L, L.expect, 'after TF');
    for (const e of entries) checkArr(e, L, 'after TF');
    const wn = Math.min(WARM_N, L.NQ);
    for (let w = 0; w < WARM_ROUNDS; w++) {
        const st = roundStart(L, w + 1000), want = foldWant(L, st, wn, 1);
        for (const e of entries) verifyRun(e, callRun(e, st, wn, 1), want, L, 'warm');
    }
    const st2 = roundStart(L, 1000 + WARM_ROUNDS), want2 = foldWant(L, st2, wn, 2);
    for (const e of entries) verifyRun(e, callRun(e, st2, wn, 2), want2, L, 'warm reps=2');
    if (inject === 'arr-bend') bendArr(entries.find((e) => e.col === 'B'));
    for (const e of entries) checkArr(e, L, 'after warm');
    const { n, reps } = sizeWindow(entries.find((e) => e.col === 'A'), L);
    // C-62 (1): the ab-drift child forces B off A's reps when sizing made them equal, so AB and REPS-DRIFT run on any lane
    const repsSized = sizeReps(entries.find((e) => e.col === 'B'), n);
    const repsB = inject === 'ab-drift' && repsSized === reps ? (reps > 1 ? reps >>> 1 : 2) : repsSized;
    for (const e of entries) checkArr(e, L, 'after sizing');
    // Q-REPS (a): the AB column (A at B's reps) is timed only when B's reps differ from A's
    const live = repsB !== reps ? entries : entries.filter((e) => e.col !== 'AB');
    const liveCols = cols.filter((c) => live.some((e) => e.col === c.id));
    const starts = new Int32Array(KR);
    starts[0] = roundStart(L, 2000);
    for (let x = 0; x < K; x++) starts[x + 1] = roundStart(L, x);
    for (const e of live) {
        e.reps = e.col === 'B' || e.col === 'AB' ? repsB : reps;
        e.wants = new Int32Array(KR);
        for (let x = 0; x < KR; x++) e.wants[x] = foldWant(L, starts[x], n, e.reps);
    }
    // U9E (C-48): untimed settle passes at the timed shape (the same live / starts / KR / n / L; a scratch tfBad and warm,
    // never the window's) inside windowProbe, before the window and before any VOID; cold path, once per lane
    let settleVoid = null;
    if (inject === 'no-settle') say(ctx, 'SETTLE lane=' + L.id + ' skipped (' + INJECT_ENV + '=no-settle)');
    else {
        const sBad = new Uint8Array(live.length), sWarm = new Int32Array(1);
        const sBox = inject === 'settle-void' ? new Function('"use strict"; const f = function settleBox() { return [0.5, 1.5]; }; %NeverOptimizeFunction(f); return f;')() : null;
        const passes = tierSettle(() => windowProbe(() => { timedRounds(live, live.length, starts, KR, n, L, sBad, sWarm); if (sBox !== null) sBox(); }).bytes);
        const used = passes === 0 ? TIER_SETTLE_CAP : passes;
        const pb = Array.from(SETTLE_PB.subarray(0, used), String).join(',');
        say(ctx, 'SETTLE lane=' + L.id + ' passes=' + used + ' pass-bytes=' + pb + ' settled=' + (passes === 0 ? 'no' : 'yes'));
        if (passes === 0) settleVoid = 'TIER-SETTLE pass-bytes ' + pb + ' (cap ' + TIER_SETTLE_CAP + ', none read exactly 0)';
    }
    const voids = [];
    if (settleVoid !== null) voids.push(settleVoid);
    const fr = floorReason(L, starts, n);
    if (fr !== null) voids.push(fr);
    const tierStart = live.map((e) => (optStatus(e.run) & TF_BIT) !== 0);
    const N = live.length;
    const tfBad = new Uint8Array(N);
    const LATE = globalThis.__labLate, WARM = globalThis.__labWarm;
    LATE[0] = inject === 'late-bend' ? 1 : 0;
    WARM[0] = inject === 'warm-skew' ? 1 : 0;
    const toolTfStart = (optStatus(timedRounds) & TF_BIT) !== 0;
    let win = null;
    const toolDeopt = inject === 'tool-deopt' ? new Function('f', '%DeoptimizeFunction(f); %NeverOptimizeFunction(f);') : null;
    const w = await gcWindow(() => { win = windowProbe(() => { if (toolDeopt !== null) toolDeopt(timedRounds); timedRounds(live, N, starts, KR, n, L, tfBad, WARM); }); });
    const toolTfEnd = (optStatus(timedRounds) & TF_BIT) !== 0;
    say(ctx, 'WINDOW lane=' + L.id + ' tool-bytes=' + win.bytes + ' scavenges=' + win.scavenges);
    if (inject === 'post-bend') LATE[0] = 1;
    const tierEnd = live.map((e) => (optStatus(e.run) & TF_BIT) !== 0);
    if (w.major !== 0) voids.push('GC-WINDOW major ' + w.major);
    // C-86 / C-73 producer half: the window's own new-space bytes (net of the probe) must read exactly 0; NaN counts, -0 is 0
    if (win.bytes !== 0) voids.push('WINDOW-BYTES tool-bytes=' + win.bytes + ' != 0');
    const fresh = refAll(L);
    for (const e of live) verifyAll(e, L, fresh, 'after timing, fresh reference');
    for (const e of live) checkArr(e, L, 'after timing');
    const bop = {};
    for (const e of live) {
        const b = allocBop(e, n, starts[1]);
        if (!(e.col in bop) || b > bop[e.col]) bop[e.col] = b;
    }
    identCheck('after B/op', L.id);   // C-90 (3): after the B/op loop, outside the newSpaceUsed..allocBop span
    for (const e of live) verifyAll(e, L, L.expect, 'after the B/op lane');
    for (const e of live) checkArr(e, L, 'after the B/op lane');
    for (const c in bop) if (!(bop[c] < ALLOC_MAX)) voids.push('ALLOC ' + c + ' ' + fmt(bop[c], 3) + ' B/op');
    const notTf = live.filter((e, i) => !tierStart[i] || !tierEnd[i] || tfBad[i] !== 0).map((e) => e.col + '#' + e.copy);
    if (notTf.length > 0) voids.push('NOT-TF ' + notTf.join(','));
    if (!toolTfStart || !toolTfEnd) voids.push('NOT-TF tool timedRounds (TF at window start ' + toolTfStart + ', end ' + toolTfEnd + ')');

    const rounds = {}, warm0 = {};
    for (const c of liveCols) {
        const es = live.filter((e) => e.col === c.id);
        const out = new Array(K);
        for (let x = 0; x < K; x++) out[x] = summarize(es.map((e) => e.ns[x + 1])).med;
        warm0[c.id] = summarize(es.map((e) => e.ns[0])).med;
        rounds[c.id] = out;
        if (out.some((v) => !Number.isFinite(v))) voids.push('NAN ' + c.id);
    }
    const ratio = summarize(ratioVec(rounds.B, rounds.A));
    const delta = summarize(diffVec(rounds.B, rounds.A));
    const aa = summarize(ratioVec(rounds.AA, rounds.A));
    const slow = summarize(ratioVec(rounds.SLOW, rounds.A));
    const hasAB = Object.hasOwn(rounds, 'AB');
    // fix3 (re-review B1): AB's reps are read from the AB entries themselves (never from repsB), so an AB timed at the
    // wrong reps shows on RESULT; copies that disagree print as "r1/r2/.." which the judge rejects (fail closed)
    const abReps = [...new Set(live.filter((e) => e.col === 'AB').map((e) => e.reps))].join('/');
    const ab = hasAB ? summarize(ratioVec(rounds.AB, rounds.A)) : null;
    if (!aaOk(aa)) voids.push('AA-DRIFT ' + fmtS(aa, 3));
    if (!slowOk(slow)) voids.push('SLOW-DEAD ' + fmtS(slow, 3));
    // Q-REPS-2: B is judged against A at its own reps too; the two words must agree (the SAME wordP(), M22), else REPS-DRIFT
    const bab = hasAB ? summarize(ratioVec(rounds.B, rounds.AB)) : null;
    const wordAB = hasAB ? wordP(bab) : 'n/a';
    if (hasAB && wordAB !== wordP(ratio)) voids.push('REPS-DRIFT B/AB ' + fmtS(bab, 3) + ' reads ' + wordAB + ' but B/A ' + fmtS(ratio, 3) + ' reads ' + wordP(ratio) + ' (AB = A at B\'s reps ' + repsB + ' vs A\'s ' + reps + ')');
    const ns = {};
    for (const c of liveCols) ns[c.id] = summarize(rounds[c.id]);
    const row = { lane: L.id, gated: isGated(ctx, L.id), ratio, delta, aa, slow, ab, bab, wordAB, ns, bop, win: n, reps, repsB, voids, word: wordP(ratio) };
    say(ctx, 'RESULT lane=' + L.id + gateTag(ctx, L.id) + ' A=' + fmtS(ns.A, 2) + ' B=' + fmtS(ns.B, 2) + ' ns/op' +
        ' B/A=' + fmtS(ratio, 3) + ' word=' + row.word + ' B-A=' + fmtS(delta, 2) + 'ns' +
        ' aa=' + fmtS(aa, 3) + ' slow=' + fmtS(slow, 3) + ' ab=' + (hasAB ? fmtS(ab, 3) : 'n/a') + ' B/AB=' + (hasAB ? fmtS(bab, 3) : 'n/a') + ' wordAB=' + wordAB +
        ' bop=' + Object.keys(bop).map((c) => c + ':' + fmt(bop[c], 4)).join(',') +
        ' win=' + n + ' reps=A:' + reps + ',B:' + repsB + (hasAB ? ',AB:' + abReps : '') + ' spin=' + L.spin + ' warm=' + (KR - K) +
        (voids.length > 0 ? ' VOID=[' + voids.join('; ') + ']' : ''));
    const raw = (num) => ratioVec(rounds[num], rounds.A).map((v) => fmt(v, 4)).join(',');
    say(ctx, 'RAW lane=' + L.id + ' B/A=' + raw('B') + ' AA=' + raw('AA') + ' SLOW=' + raw('SLOW') + (hasAB ? ' AB=' + raw('AB') : ''));
    say(ctx, 'WARM lane=' + L.id + ' round 0 (discarded, not in any median) ' + liveCols.map((c) => c.id + '/A=' + fmt(warm0[c.id] / warm0.A, 4)).join(' '));
    for (const v of voids) say(ctx, 'VOID ' + v.split(' ')[0] + ' lane=' + L.id + ': ' + v);
    globalThis.gc();
    const ret1 = heapAllUsed(RET_T) === 0 ? RET_T[0] + RET_T[1] + RET_T[2] + RET_T[3] + RET_T[4] : NaN;
    say(ctx, 'RETAINED lane=' + L.id + ' bytes=' + (ret1 - ret0[0]));
    return row;
}

// ---------------------------------------------------------------- the judge (rung J1: r0-verdict-parity.mjs makeSpec /
// wordG / laneStateG / verdictOfG = ab-gate :893-1021 with lane ids, GATED and the HEADER shape as spec data).
// Exported (C-26) as judgeSpec (validated, frozen; C-13 / C-14 / C-4 / C-19 / C-27 / C-33) and verdictOf(spec, lines)
// (pure + reads its own file's sha once: its arguments, module constants and, lazily once, this file's own sha256 for
// the C-75 tool-sha note). Two dialects (C-27):
//   TOOL (dialect omitted): every check below, incl. the tool-only ones: the HEADER spec line (laneSha required, C-33),
//     reps / AB / n-a (C-11), warm (RESULT warm=1, one WARM line per lane, RAW columns of exactly K values: C-12 / C-28;
//     RAW AB / WARM AB/A exactly when reps differ and every RAW value a finite number, or NaN beside its VOID NAN item:
//     C-34 / C-94 (7); RESULT reps parsed once on every lane, gated or reported, else run shape: C-42; RESULT ab / B/AB / wordAB not n/a plus one bop AB entry exactly
//     when reps differ, all three n/a and no bop AB entry when equal, on every lane, else run shape: C-47; the RESULT reps
//     AB part present with n = B reps exactly when reps differ, on every lane, else run shape: C-50; WARM columns exactly
//     A/A B/A AA/A SLOW/A [AB/A] in that order, each value finite (or that same NaN): C-40; RAW columns exactly
//     B/A AA SLOW [AB], each once: C-41; RESULT ab / B/AB finite where not n/a (or that same NaN, wordAB then NONE), wordAB
//     = the word its B/AB reads, one bop field of known keys and numeric values, on every lane, else run shape: C-51; the rest of the RESULT line (A, B, B/A, B-A, aa, slow grammar with NaN only
//     beside its VOID NAN item, word = its B/A word, win / spin integers, the tag as the spec gates the lane): C-54; a negative
//     bop value: C-55; exactly the producer's RESULT fields in its order, C-54 numbers finite: C-56; FX-3 (C-83): every
//     RESULT field read from the text before ' VOID=[' (M12), win / spin / reps A, B canonical integers >= 1 with reps compared
//     as strings (M10), every VOID tail item and VOID line well formed on a spec lane (M11))
//     and the provenance grammar (HEADER arch, PROV start / end as provenance() prints them; FX-3 M14-light: no K= /
//     inject= inside the HEADER cpu, PROV end not before PROV start and after every judged line, no CR in any line).
//   'ab-gate@7e0f9262' (API only): ab-gate 7e0f9262's verdictOf byte for byte (C-9): it skips exactly those four.
// The judge recomputes every word with its OWN wordG and its own band comparisons (never the producer's word / aaOk /
// slowOk), so a producer bug in those cannot agree with itself (LEDGER law 4). FX-4B (C-74, TOOL only): it also
// re-derives med, q1 and q3 of RESULT B/A, aa, slow and ab from RAW B/A, AA, SLOW and AB with its OWN type-7 quantG /
// summ3G (never quant() / summarize()), each within 0.00055 of the print; A, B, B-A and B/AB are NOT re-derived (no RAW
// column holds them): for those only the quartile order (q1 <= med <= q3) and, on A, B and B/AB, med / q1 / q3 > 0 are
// checked. The words then read the printed B/A (now RAW-checked) and B/AB (quartile order and > 0 only).
const DIALECT_7E = 'ab-gate@7e0f9262';
const JUDGE_KEYS = ['laneIds', 'gated', 'shape', 'K', 'C', 'run', 'laneSha', 'dialect'];
const HEX64_RE = /^[0-9a-f]{64}$/;
const SHAPE_KEY_RE = /^[A-Za-z][A-Za-z0-9]*$/;
const ALLOC_TXT = '1/64';
const BOP_COLS = Object.freeze(['A', 'B', 'AA', 'SLOW']);
// provenance() (below) prints: PROV <tag> <ISO time> load <1m> <5m> <15m> busy-node [<ps rows>] quiet-lock <host>
const PROV_RE = /^PROV (start|end) (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z) load \d+\.\d{2} \d+\.\d{2} \d+\.\d{2} busy-node \[.*\] quiet-lock \S+$/;
const WARM_HEAD = ' round 0 (discarded, not in any median) ';
// C-40: the WARM columns, exactly A/A B/A AA/A SLOW/A in that order, then AB/A (how many AB/A is C-34's count, so a
// twice-printed AB/A keeps its C-34 reason); each value NUM_RE / finite is a separate check in warmShape
const WARM_COLS_RE = /^A\/A=\S+ B\/A=\S+ AA\/A=\S+ SLOW\/A=\S+( AB\/A=\S+)*$/;
const RAW_COLS = Object.freeze(['B/A', 'AA', 'SLOW', 'AB']);   // C-41: the RAW column set (AB exactly when reps differ: C-34)
const BOP_KEYS = Object.freeze([...BOP_COLS, 'AB']);           // C-51: the bop key set (the AB entry's count is C-47's)
// C-54: the RESULT number fields as runLane prints them (fmtS + unit suffix), each with the columns whose VOID NAN item
// (runLane: 'NAN <col>' when a column's rounds are not finite) is the only way that field may print NaN[NaN..NaN]
const STAT_RE = /^-?\d+(\.\d+)?\[-?\d+(\.\d+)?\.\.-?\d+(\.\d+)?\]$/;
// C-56: the RESULT fields after 'RESULT lane=<id> <tag>', exactly these, each once, in this order (a literal, written from
// runLane's RESULT print and checked against the real logs; never derived from that print); then optionally ' VOID=[..]' last
const RESULT_FIELDS = Object.freeze(['A', 'B', 'ns/op', 'B/A', 'word', 'B-A', 'aa', 'slow', 'ab', 'B/AB', 'wordAB', 'bop', 'win', 'reps', 'spin', 'warm']);
const RESULT_NUMS = Object.freeze([['A', '', ['A']], ['B', '', ['B']], ['B/A', '', ['A', 'B']], ['B-A', 'ns', ['A', 'B']], ['aa', '', ['A', 'AA']], ['slow', '', ['A', 'SLOW']]]);
// FX-3 (C-83, M11): a RESULT VOID tail item and a VOID line, as runLane / oracleLane print them (the kind grammar is
// floorCheck's C-59 one, repeated here so the judge never shares the producer's code); M14-light: the line families that
// must print before PROV end (REPORTED / VERDICT follow it; harnessControls runs, and STOPs, before PROV end: C-76)
const VOID_ITEM_RE = /^[A-Z][A-Z0-9-]* \S/;
const VOID_LINE_RE = /^VOID [A-Z][A-Z0-9-]* lane=(\S+): \S/;
// FX-6J (C-94 (2) #5b, C-84 Q-FX4-STRAY): a RESULT / RAW / WARM line (exact one-space head) with no `lane=<id> ` after it
const STRAY_RE = /^(?:RESULT|RAW|WARM) (?!lane=\S+ )/;
const JUDGED_HEADS = Object.freeze(['HEADER rung=', 'HEADER spec ', 'PROV start ', 'RESULT ', 'WARM ', 'RAW ', 'VOID ', 'HEADER frozen ', 'CONTROL ', 'SETTLE ', 'WINDOW ', 'HEADER GATED ']);
// FX-4 (C-73, C-84): the producer's HEADER frozen / CONTROL gc-window / SETTLE / WINDOW lines as runGate, gcControl and
// runLane print them (written here from those prints, never shared with them); integers canonical (0 | -?[1-9]\d*), so a
// NaN, 1.5 or 01 reading is unparsed
const INT_RE = /^(?:0|-?[1-9]\d*)$/;
const SETTLE_RE = /^passes=([1-3]) pass-bytes=(\S+) settled=(yes|no)$/;
const SETTLE_SKIP = 'skipped (AB_GATE_INJECT=no-settle)';
const WINDOW_RE = /^tool-bytes=(0|-?[1-9]\d*) scavenges=(?:0|[1-9]\d*)$/;
const CONTROL_RE = /^CONTROL gc-window: empty clean; forced gc flips major \([1-9]\d*\) -- ok$/;
const FROZEN_RE = /^HEADER frozen \S+ \S.* sha256 [0-9a-f]{8} ok; (?:live not bound \(frozen only\)|live \S.* byte-identical -- ok \(AB-G2\))$/;
// FX-4B (C-74, C-75): the RAW tolerance (a 3-decimal RESULT print is 0.0005 off at most, a 4-decimal RAW value 0.00005;
// RAW_EPS absorbs binary rounding at that decimal boundary only); the RESULT fields each check reads; the producer's
// HEADER GATED line and HEADER spec tool tail as runGate prints them (written here, never shared with that print)
const RAW_TOL = 0.00055, RAW_EPS = 1e-9;
const STAT_RAW = Object.freeze([['B/A', 'B/A'], ['aa', 'AA'], ['slow', 'SLOW'], ['ab', 'AB']]);
const STAT_ORDER = Object.freeze(['A', 'B', 'B/A', 'B-A', 'aa', 'slow', 'ab', 'B/AB']);
const STAT_POS = Object.freeze(['A', 'B', 'B/A', 'aa', 'slow', 'ab', 'B/AB']);
const GATED_LINE_RE = /^HEADER GATED (\S+(?: \S+)*); every other lane REPORTED$/;
const GATED_ENTRY_RE = /^[A-Za-z0-9:._-]+=(?:FASTER|SLOWER|WITHIN)$/;
const TOOL_SHA_RE = / \| tool .+ sha256 ([0-9a-f]{8})$/;
function judgeFail(msg) { throw new Error('judgeSpec: ' + msg); }
const isPlain = (o) => o !== null && typeof o === 'object' && !Array.isArray(o) && (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null) && Object.getOwnPropertySymbols(o).length === 0;
/** judgeSpec({ laneIds, gated, shape?, K?, C?, run?, laneSha, dialect? }) -> a frozen judging spec. Throws an Error naming
 *  the first bad input: a non-plain object or an unknown key (did-you-mean; the A/A band, SLOW and ALLOC limits are module
 *  constants AA_LO .. ALLOC_MAX, never keys), an unknown dialect, bad / duplicated lane ids, the reserved lane id ALL (both
 *  dialects), an empty gated map, a gated id not in laneIds, a gated word not FASTER / SLOWER / WITHIN, K / C outside
 *  C-19, a shape that is not [string, string] pairs, a bad run, and (TOOL dialect only, C-33) a laneSha that is not 64 lowercase hex. The legacy dialect ignores
 *  laneSha (its spec stores null). C-94 (3): every key, gated word and shape slot is read exactly once, so a getter cannot
 *  pass one value to the check and another to the returned spec. */
export function judgeSpec(o) {
    if (!isPlain(o)) judgeFail('the argument must be a plain object (own keys, no prototype or Symbol keys)');
    for (const k of Object.keys(o)) if (!JUDGE_KEYS.includes(k)) judgeFail('unknown key ' + k + didYouMean(k, JUDGE_KEYS) + ' (allowed: ' + JUDGE_KEYS.join(', ') + ')');
    // own keys only (r2: a key inherited through the prototype chain, e.g. a polluted Object.prototype.dialect, is never read)
    const own = (k) => (Object.hasOwn(o, k) ? o[k] : undefined);
    const dialect = own('dialect'), laneIds = own('laneIds'), gatedIn = own('gated'), Kin = own('K'), Cin = own('C'), shapeOwn = own('shape'), runIn = own('run'), shaIn = own('laneSha');
    if (dialect !== undefined && dialect !== DIALECT_7E) judgeFail('unknown dialect ' + show(dialect) + ' (omit it for the tool dialect, or ' + JSON.stringify(DIALECT_7E) + ')');
    if (!Array.isArray(laneIds) || laneIds.length === 0) judgeFail('laneIds must be a non-empty array of lane ids');
    const ids = [];
    for (const id of laneIds) {
        if (typeof id !== 'string' || !LANE_ID_RE.test(id) || id === '__proto__' || ids.includes(id)) judgeFail('lane id ' + show(id) + ' bad or duplicated');
        if (id === 'ALL') judgeFail('lane id "ALL" is reserved (--run ALL selects every lane)');
        ids.push(id);
    }
    if (!isPlain(gatedIn)) judgeFail('gated must be a plain object { laneId: word }');
    const gk = Object.keys(gatedIn);
    if (gk.length === 0) judgeFail('gated must name at least one lane (C-14)');
    const gated = {};
    for (const id of gk) {
        if (!ids.includes(id)) judgeFail('gated lane ' + id + ' not in laneIds');
        const w = gatedIn[id];   // C-94 (3): read once; the word checked is the word kept
        if (!WORDS.includes(w)) judgeFail('gated ' + id + ' word ' + txt(w) + ' (want ' + WORDS.join(', ') + ')');
        gated[id] = w;
    }
    const K = Kin === undefined ? K_ROUNDS : Kin, C = Cin === undefined ? C_COPIES : Cin;
    if (!isInt(K) || K < K_ROUNDS || K > K_MAX) judgeFail('K ' + txt(Kin) + ' must be an integer in [' + K_ROUNDS + ', ' + K_MAX + '] (C-4: never lower than the tool K)');
    if (!isInt(C) || C < C_COPIES || C > C_MAX) judgeFail('C ' + txt(Cin) + ' must be an integer in [' + C_COPIES + ', ' + C_MAX + '] (C-4: never lower than the tool C)');
    const shapeIn = shapeOwn === undefined ? [] : shapeOwn;
    if (!Array.isArray(shapeIn)) judgeFail('shape must be an array of [key, value] string pairs');
    const shape = [], keys = [];
    for (const kv of shapeIn) {
        // C-94 (3): each slot of a 2-slot entry is read once; the pair checked is the pair kept (and the pair a refusal prints)
        const two = Array.isArray(kv) && kv.length === 2, k = two ? kv[0] : undefined, v = two ? kv[1] : undefined;
        if (typeof k !== 'string' || typeof v !== 'string' || !SHAPE_KEY_RE.test(k) || !/^\S+$/.test(v) || keys.includes(k)) {
            judgeFail('bad shape entry ' + show(two ? [k, v] : kv) + ' (want [key, value]: key letters / digits, value a string with no whitespace, keys unique)');
        }
        keys.push(k);
        shape.push(Object.freeze([k, v]));
    }
    const run = runIn === undefined ? 'ALL' : runIn;
    if (typeof run !== 'string' || !/^\S+$/.test(run)) judgeFail('run must be a string with no whitespace (default ALL)');
    let laneSha = null;
    if (dialect === undefined) {
        if (typeof shaIn !== 'string' || !HEX64_RE.test(shaIn)) judgeFail('laneSha ' + (shaIn === undefined ? 'missing' : show(shaIn)) + ': the tool dialect requires the gate file sha256, 64 lowercase hex (C-33)');
        laneSha = shaIn;
    }
    return Object.freeze({ laneIds: Object.freeze(ids), gated: Object.freeze(gated), shape: Object.freeze(shape), K, C, run, laneSha, dialect });
}
/** The belt (C-14 / C-33): a spec object built WITHOUT judgeSpec is checked for the fail-open states, then (M15) its own
 *  JUDGE_KEYS go through judgeSpec itself; -> a reason string | the judgeSpec result verdictOf judges with. C-94 (3): each
 *  own JUDGE_KEYS value is copied once first and only that copy is judged; a getter that throws is a reason, never a throw. */
const ownDialect = (sp) => (Object.hasOwn(sp, 'dialect') ? sp.dialect : undefined);   // r2: own keys only (never the prototype chain)
const ownLaneSha = (sp) => (Object.hasOwn(sp, 'laneSha') ? sp.laneSha : undefined);
function judgeBelt(sp) {
    // C-84 Q-FX4B-HASOWN (a): every JUDGE_KEYS key is read through Object.hasOwn only (laneIds, shape and gated too), and
    // (C-94 (3)) read once, here: every check below and judgeSpec see only the copy c
    const c = {};
    try {
        for (const k of JUDGE_KEYS) if (Object.hasOwn(sp, k)) c[k] = sp[k];
    } catch (e) { return 'judgeSpec refused it: ' + txt(e && e.message); }
    const own = (k) => (Object.hasOwn(c, k) ? c[k] : undefined);
    const dialect = ownDialect(c), laneSha = ownLaneSha(c), laneIds = own('laneIds'), shapeIn = own('shape'), gated = own('gated');
    // ... and a JUDGE_KEYS key present only on the prototype chain is an invalid judge spec, never its inherited value
    // (laneIds / shape / gated named here; an inherited laneSha keeps its C-33 text below; every other key after it)
    const inh = JUDGE_KEYS.filter((k) => !Object.hasOwn(sp, k) && k in sp);
    const inhTxt = 'judge spec key(s) ' + inh.join(', ') + ' only on the prototype chain (C-84 Q-FX4B-HASOWN: own keys only)';
    if (dialect !== undefined && dialect !== DIALECT_7E) return 'unknown dialect ' + show(dialect);
    if (inh.includes('laneIds') || inh.includes('shape') || inh.includes('gated')) return inhTxt;
    if (!Array.isArray(laneIds) || !Array.isArray(shapeIn)) return 'laneIds / shape not arrays';
    if (gated === null || typeof gated !== 'object' || Object.keys(gated).length === 0) return 'gated is empty (C-14: never a PASS)';
    if (dialect === undefined && (typeof laneSha !== 'string' || !HEX64_RE.test(laneSha))) return 'laneSha is not 64 lowercase hex in the tool dialect (C-33)';
    if (inh.length > 0) return inhTxt;
    // M15: every other refusal is judgeSpec's own, on the copy of sp's OWN JUDGE_KEYS (an inherited or a non-judge key is
    // never read)
    try {
        return judgeSpec(c);
    } catch (e) { return 'judgeSpec refused it: ' + txt(e && e.message); }
}
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headReOf = (shape) => new RegExp('^HEADER rung=(\\S+) (TIMED|ORACLE-ONLY \\(no clock\\)) node (\\S+)(?: arch (\\S+))? v8 (\\S+) cpu (.+) K=(\\S+) C=(\\S+)' +
    shape.map(([k]) => ' ' + escRe(k) + '=(\\S+)').join('') + ' inject=(\\S+)$');
/** TOOL dialect: which HEADER rung= fields an unparsed line lacks (the legacy text stays ab-gate's bare "unparsed"). */
function headMissing(line, shape) {
    const want = [' node ', ' v8 ', ' cpu ', ' K=', ' C=', ...shape.map(([k]) => ' ' + k + '='), ' inject='];
    const miss = want.filter((t) => !line.includes(t)).map((t) => t.trim().replace(/=$/, ''));
    return miss.length > 0 ? ' (no ' + miss.join(', ') + ' field)' : ' (fields out of order or malformed)';
}
const NUM_RE = /^-?\d+(\.\d+)?$/;
const num = (t) => (typeof t === 'string' && NUM_RE.test(t) ? Number(t) : NaN);
const fin3 = (s) => Number.isFinite(s.med) && Number.isFinite(s.q1) && Number.isFinite(s.q3);
function field(line, key) {
    const k = ' ' + key + '=';
    const i = line.indexOf(k);
    if (i < 0 || line.indexOf(k, i + 1) >= 0) return null;
    const rest = line.slice(i + k.length), sp = rest.indexOf(' ');
    return sp < 0 ? rest : rest.slice(0, sp);
}
// FX-3 M12 (TOOL only): a RESULT line's field text, before its ' VOID=[' tail (a tail item never shadows a field)
const preVoid = (l) => { const i = l.indexOf(' VOID=['); return i < 0 ? l : l.slice(0, i); };
// FX-6J (C-94 (7), C-51 as amended; TOOL only): the columns a whole RESULT line's VOID tail names in `NAN <COL>` items, and
// whether they license a NaN in a value computed from A and column c (B/A reads c = B; AA, SLOW and AB read themselves)
const nanColsOf = (rL) => { const vt = rL.indexOf(' VOID=['); return vt < 0 ? [] : rL.slice(vt + 7).replace(/\]$/, '').split('; ').filter((v) => /^NAN [A-Z]+$/.test(v)).map((v) => v.slice(4)); };
const nanFrom = (nanV, c) => nanV.includes('A') || nanV.includes(c === 'B/A' ? 'B' : c);
function stat3(t) {
    const m = t === null ? null : /^([^[\]]*)\[([^[\]]*)\.\.([^[\]]*)\]$/.exec(t);
    return m === null ? { med: NaN, q1: NaN, q3: NaN } : { med: num(m[1]), q1: num(m[2]), q3: num(m[3]) };
}
// C-5: the word band IS the A/A band (the judge's own copy of the rule; see above)
function wordG(s) {
    if (!Number.isFinite(s.med)) return 'NONE';
    if (s.med > AA_HI && s.q1 > 1) return 'SLOWER';
    if (s.med < AA_LO && s.q3 < 1) return 'FASTER';
    return 'WITHIN';
}
function laneStateG(tool, id, line, voidKinds, winBytes) {
    // winBytes (TOOL only, FX-4 Q-FX4-WINBYTES (a)): lane id -> its parsed WINDOW tool-bytes text (windowShape); != '0' is
    // a lane label, as bop / ALLOC (a gated lane reads NO VERDICT, a reported one NOT-CLEAN, C-15). Legacy dialect: empty.
    const why = [];
    const vt = line.indexOf(' VOID=[');
    if (vt >= 0) why.push('VOID(' + line.slice(vt + 7).split('; ').map((v) => v.split(/[\s\]]/)[0]).join(',') + ')');
    if (voidKinds.has(id)) why.push('VOID-line(' + voidKinds.get(id).join(',') + ')');
    if (winBytes.has(id) && winBytes.get(id) !== '0') why.push('WINDOW tool-bytes=' + winBytes.get(id) + ' != 0 (C-73)');
    if (tool) line = preVoid(line);   // M12: every field below reads the text before the VOID tail (the legacy dialect: the whole line)
    const ratio = stat3(field(line, 'B/A'));
    const printed = field(line, 'word');
    const aa = stat3(field(line, 'aa')), slow = stat3(field(line, 'slow'));
    if (!fin3(ratio)) why.push('B/A not finite');
    if (!fin3(aa)) why.push('aa ' + fmtS(aa, 3) + ' not finite');
    else if (!(aa.med >= AA_LO && aa.med <= AA_HI)) why.push('aa ' + fmtS(aa, 3) + ' not in [' + AA_LO + ', ' + AA_HI + ']');
    if (!fin3(slow)) why.push('slow ' + fmtS(slow, 3) + ' not finite');
    else if (!(slow.med > SLOW_MED && slow.q1 > SLOW_Q1)) why.push('slow ' + fmtS(slow, 3) + ' not med > ' + SLOW_MED.toFixed(2) + ' and q1 > ' + SLOW_Q1.toFixed(2));
    const w = wordG(ratio);
    let cols = BOP_COLS;
    if (tool) {
        // TOOL only (C-11, Q-REPS-2 "judge both ratios"): reps A != B needs a finite B/AB (B against A at B's reps) whose
        // word, recomputed here by the same wordG, equals the printed wordAB and the B/A word (else REPS-DRIFT), plus an
        // AB B/op entry. ab (AB / A) is REPORTED only (no band). Equal reps print ab, B/AB and wordAB as n/a. An unparsed
        // reps field is not clean (fail closed). M10: A and B canonical integers >= 1, every reps compare on the text (two
        // canonical integers are equal exactly when their text is: no 2^53 / 1e309 collapse through Number); the AB part
        // must equal the canonical B text, so a non-canonical AB part can never pass that compare.
        const repsTxt = field(line, 'reps'), babTxt = field(line, 'B/AB'), pAB = field(line, 'wordAB');
        const rm = repsTxt === null ? null : /^A:([1-9]\d*),B:([1-9]\d*)(?:,AB:(\d+))?$/.exec(repsTxt);
        if (rm === null) why.push('reps ' + repsTxt + ' unparsed (want A:<n>,B:<n>[,AB:<n>])');
        else if (rm[1] !== rm[2]) {
            cols = [...BOP_COLS, 'AB'];
            if (rm[3] === undefined || rm[3] !== rm[2]) why.push('AB reps ' + rm[3] + ' (want B:' + rm[2] + ')');
            const bab = stat3(babTxt);
            if (!fin3(bab)) why.push('B/AB ' + babTxt + ' not finite with reps A:' + rm[1] + ' != B:' + rm[2]);
            else {
                const wab = wordG(bab);
                if (pAB !== wab) why.push('printed wordAB=' + pAB + ' but B/AB ' + fmtS(bab, 3) + ' reads ' + wab);
                else if (wab !== w) why.push('REPS-DRIFT B/AB ' + fmtS(bab, 3) + ' reads ' + wab + ' but B/A ' + fmtS(ratio, 3) + ' reads ' + w);
            }
        } else if (rm[3] !== undefined) why.push('AB reps ' + rm[3] + ' with equal reps (want no AB)');
        if (rm !== null && rm[1] === rm[2]) for (const k of ['ab', 'B/AB', 'wordAB']) if (field(line, k) !== 'n/a') why.push(k + '=' + field(line, k) + ' with equal reps (want n/a)');
    }
    const bopTxt = field(line, 'bop');
    const bops = bopTxt === null ? [] : bopTxt.split(',');
    const seen = new Set(), neg = [];
    let bopOk = bops.length === cols.length;
    for (const b of bops) {
        const kv = b.split(':');
        const v = kv.length === 2 ? num(kv[1]) : NaN;
        if (kv.length !== 2 || !cols.includes(kv[0]) || seen.has(kv[0]) || !(v < ALLOC_MAX)) bopOk = false;
        else if (!(v >= 0)) neg.push(b);
        seen.add(kv[0]);
    }
    if (!bopOk) why.push('bop ' + bopTxt + ' not ' + cols.join(', ') + ' each < ' + ALLOC_TXT);
    if (neg.length > 0) why.push('bop ' + neg.join(',') + ' negative (want >= 0)');
    if (printed !== w) why.push('printed word=' + printed + ' but B/A ' + fmtS(ratio, 3) + ' reads ' + w);
    return { id, word: printed, ratio, clean: why.length === 0, why };
}
/** TOOL only (C-12 / C-28 / C-34 / C-42): RESULT warm=1, exactly one WARM line and one RAW line per lane, every RAW column
 *  (B/A, AA, SLOW, and AB when printed) holding exactly K values, each a finite number (NUM_RE) or, beside the lane's VOID
 *  NAN item of a column it is computed from, NaN (C-94 (7): RAW, WARM, and RESULT ab / B/AB alike); RAW AB and WARM AB/A
 *  present exactly when that lane's RESULT reps differ (C-11 on every line family); a RESULT reps field unparsed or
 *  printed twice on any lane (C-42); RESULT ab / B/AB / wordAB and the bop AB entry against that lane's reps (C-47); the
 *  RESULT reps AB part against that lane's reps (C-50); the WARM column grammar and finite values (C-40); the RAW column
 *  set (C-41); the RESULT ab / B/AB / wordAB / bop grammar on every lane (C-51); the rest of the RESULT line (C-54); a
 *  negative bop value (C-55); the RESULT field set / order and finite C-54 numbers (C-56). FX-3 (C-83): every RESULT
 *  field, the ' reps=' count, the bop AB-entry count and the bop field are read from the text before ' VOID=[' (M12);
 *  win / spin and the reps A / B parts canonical integers >= 1, reps compared as text (M10); a parsed VOID tail is not empty
 *  and every '; ' item reads <KIND> <text> (M11, Q-FX3-TAILKIND (a)). The RAW / WARM VALUES against RESULT (C-74: RAW
 *  vs the printed quartiles, quartile order, every value > 0) are statsShape's, run after this; warmShape checks only
 *  their grammar, count and finiteness (NaN rule included). Appends run-shape reasons to `shape`. */
function warmShape(sp, lines, res, shape) {
    const ids = sp.laneIds;
    const warmBad = [];
    for (const id of ids) {
        if (!res.has(id) || res.get(id).length !== 1) continue;
        const wv = field(preVoid(res.get(id)[0]), 'warm');
        if (wv !== '1') warmBad.push(id + (wv === null ? ' (no warm field)' : ' (warm=' + wv + ')'));
    }
    if (warmBad.length > 0) shape.push('RESULT warm=1 missing for ' + warmBad.length + ' lane(s) ' + warmBad.join(','));
    const warm = new Map(), raw = new Map(), unknown = [];
    for (const l of lines) {
        const m = /^(WARM|RAW) lane=(\S+) /.exec(l);
        if (m === null) continue;
        if (!ids.includes(m[2])) { unknown.push(m[1] + ' ' + m[2]); continue; }
        const by = m[1] === 'WARM' ? warm : raw;
        if (by.has(m[2])) by.get(m[2]).push(l); else by.set(m[2], [l]);
    }
    if (unknown.length > 0) shape.push('WARM / RAW for unknown lane(s) ' + unknown.join(','));
    const wantOne = (by, what) => {
        const off = ids.filter((id) => !by.has(id) || by.get(id).length !== 1);
        if (off.length > 0) shape.push(what + ' lines per lane not 1 for ' + off.map((id) => id + ':' + (by.has(id) ? by.get(id).length : 0)).join(','));
    };
    wantOne(warm, 'WARM');
    wantOne(raw, 'RAW');
    for (const id of ids) {
        // C-34: whether this lane's reps differ, read from its one RESULT line's reps field (the grammar laneStateG
        // checks). C-42: a lane with one RESULT whose reps field is missing, printed twice (field() reads null) or off
        // that grammar leaves the AB rule unverifiable -> run shape on ANY lane, gated or reported (a reported lane's
        // NOT-CLEAN label never reaches the verdict; C-14, null is not zero). No / several RESULT lines are run shape
        // above, so rl === null adds no reason here. differ === null skips the AB checks below (already NO VERDICT).
        // M12: rL is the whole RESULT line (its VOID tail is read from it), rl the text before ' VOID=[' (every field is read
        // from it). M10: A and B canonical integers >= 1, compared as text (the AB part is compared to B's text, C-50).
        const rL = res.has(id) && res.get(id).length === 1 ? res.get(id)[0] : null, rl = rL === null ? null : preVoid(rL), rt = rl === null ? null : field(rl, 'reps');
        const rr = rt === null ? null : /^A:([1-9]\d*),B:([1-9]\d*)(?:,AB:(\d+))?$/.exec(rt);
        if (rl !== null && rr === null) {
            const nReps = rl.split(' reps=').length - 1;
            shape.push('RESULT lane=' + id + ' reps ' + (nReps >= 2 ? 'printed ' + nReps + ' times' : rt + ' unparsed (want A:<n>,B:<n>[,AB:<n>])') + ' (C-42: the C-34 AB rule is unverifiable)');
        }
        const differ = rr === null ? null : rr[1] !== rr[2];
        const nanV = rL === null ? [] : nanColsOf(rL);   // the lane's VOID NAN columns: C-51, C-54, C-40 and C-34 below read it
        // C-47: the same AB rule on the RESULT line of ANY lane, gated or reported (a reported lane's NOT-CLEAN label never
        // reaches the verdict): reps differ -> ab, B/AB and wordAB each present once (field() null = absent or printed
        // twice) and not n/a, and exactly one AB: entry over the line's bop fields; equal reps -> all three exactly n/a and
        // no bop AB entry. The values are C-51 below (run shape); REPS-DRIFT stays a C-11 lane label (laneStateG, C-15).
        if (rl !== null && differ !== null) {
            for (const k of ['ab', 'B/AB', 'wordAB']) {
                const v = field(rl, k);
                if (differ === true && (v === null || v === 'n/a')) shape.push('RESULT lane=' + id + ' ' + k + (v === null ? ' missing or printed twice' : '=n/a') + ' with reps ' + rt + ' (C-47: reps differ -> ab, B/AB, wordAB once each, not n/a)');
                if (differ === false && v !== 'n/a') shape.push('RESULT lane=' + id + ' ' + k + (v === null ? ' missing or printed twice' : '=' + v) + ' with equal reps ' + rt + ' (C-47: want n/a)');
            }
            const nBab = rl.split(' ').filter((t) => t.startsWith('bop=')).reduce((s, t) => s + t.slice(4).split(',').filter((e) => e.startsWith('AB:')).length, 0);
            if (differ === true && nBab !== 1) shape.push('RESULT lane=' + id + ' bop holds ' + nBab + ' AB: entries with reps ' + rt + ' (C-47: reps differ -> exactly one)');
            if (differ === false && nBab !== 0) shape.push('RESULT lane=' + id + ' bop holds ' + nBab + ' AB: entries with equal reps ' + rt + ' (C-47: want none)');
        }
        // C-50: the RESULT reps AB part follows C-11 on ANY lane, gated or reported: reps differ -> AB:<n> present with
        // n = B reps; equal reps -> no AB part. Run shape (same reasoning as C-42 / C-47); laneStateG keeps its C-11 label.
        if (rr !== null) {
            if (differ === true && (rr[3] === undefined || rr[3] !== rr[2])) shape.push('RESULT lane=' + id + ' reps ' + rt + ' AB part ' + (rr[3] === undefined ? 'missing' : rr[3] + ' != B reps ' + rr[2]) + ' (C-50: reps differ -> AB:<B reps>)');
            if (differ === false && rr[3] !== undefined) shape.push('RESULT lane=' + id + ' reps ' + rt + ' AB part with equal reps (C-50: want none)');
        }
        // C-51: the RESULT values' grammar on ANY lane, gated or reported: ab and B/AB finite where not n/a (when n/a is right
        // is C-47's), except (Q-FX6J-NANAB (a)) NaN[NaN..NaN] beside a VOID NAN item of A or AB (ab), of B or AB (B/AB; its
        // wordAB must then read NONE); the printed wordAB = the word its finite B/AB reads (the judge's own wordG); bop printed
        // exactly once, each entry <KEY>:<NUM_RE finite> or <KEY>:Infinity (allocBop's disturbed-window value, an ALLOC outcome), keys A, B,
        // AA, SLOW once each plus AB (its count against reps is C-47's). Run shape. The outcomes stay laneStateG labels
        // (C-15): REPS-DRIFT, ALLOC bop >= 1/64 (Infinity included, C-55); a negative bop is grammar (C-55).
        if (rl !== null) {
            for (const k of ['ab', 'B/AB']) {
                const v = field(rl, k);
                if (v === 'NaN[NaN..NaN]' && (k === 'ab' ? nanFrom(nanV, 'AB') : nanV.includes('B') || nanV.includes('AB'))) {
                    if (k === 'B/AB' && field(rl, 'wordAB') !== 'NONE') shape.push('RESULT lane=' + id + ' printed wordAB=' + field(rl, 'wordAB') + ' but B/AB ' + v + ' reads NONE (C-51)');
                    continue;
                }
                if (v !== null && v !== 'n/a' && !fin3(stat3(v))) shape.push('RESULT lane=' + id + ' ' + k + '=' + v + ' not finite (C-51)');
            }
            const bab = stat3(field(rl, 'B/AB')), pAB = field(rl, 'wordAB');
            if (fin3(bab) && pAB !== wordG(bab)) shape.push('RESULT lane=' + id + ' printed wordAB=' + pAB + ' but B/AB ' + fmtS(bab, 3) + ' reads ' + wordG(bab) + ' (C-51)');
            const bopF = rl.split(' ').filter((t) => t.slice(0, 4) === 'bop=');
            if (bopF.length !== 1) shape.push('RESULT lane=' + id + ' bop ' + (bopF.length === 0 ? 'missing' : 'printed ' + bopF.length + ' times') + ' (C-51: one bop field)');
            const seen = [], badKey = [], badNum = [], badNeg = [];
            for (const e of (bopF.length === 1 ? bopF[0].slice(4).split(',') : [])) {
                const c = e.indexOf(':'), k = c < 0 ? e : e.slice(0, c), v = e.slice(c + 1);
                if (c < 0 || !BOP_KEYS.includes(k) || seen.includes(k)) badKey.push(e);
                else if (!(Number.isFinite(num(v)) || v === 'Infinity')) badNum.push(e);
                else if (num(v) < 0) badNeg.push(e);
                seen.push(k);
            }
            const miss = bopF.length === 1 ? BOP_COLS.filter((k) => !seen.includes(k)) : [];
            if (badKey.length > 0) shape.push('RESULT lane=' + id + ' bop entry ' + badKey.join(',') + ' unknown or repeated key (C-51: keys ' + BOP_KEYS.join(', ') + ' once each)');
            if (miss.length > 0) shape.push('RESULT lane=' + id + ' bop has no ' + miss.join(',') + ' entry (C-51)');
            if (badNum.length > 0) shape.push('RESULT lane=' + id + ' bop entry ' + badNum.join(',') + ' not a number (C-51)');
            if (badNeg.length > 0) shape.push('RESULT lane=' + id + ' bop entry ' + badNeg.join(',') + ' negative (C-55: allocBop prints >= 0 or Infinity)');
            // C-54: the rest of the RESULT line, any lane: A, B, B/A, B-A, aa, slow in fmtS grammar (NUM_RE[NUM_RE..NUM_RE] + unit),
            // NaN[NaN..NaN] only beside the VOID NAN item of a column that field is computed from; the printed word = the word its
            // B/A reads (wordG; NaN reads NONE, as runLane's wordP() prints); win and spin integers; the tag as the spec gates the lane.
            const vt = rL.indexOf(' VOID=[');
            for (const [k, sfx, deps] of RESULT_NUMS) {
                const t = field(rl, k), x = t !== null && t.endsWith(sfx) ? t.slice(0, t.length - sfx.length) : null;
                const ok = x !== null && ((STAT_RE.test(x) && fin3(stat3(x))) || (x === 'NaN[NaN..NaN]' && deps.some((c) => nanV.includes(c))));
                if (!ok) shape.push('RESULT lane=' + id + ' ' + k + '=' + t + ' off grammar (C-54 / C-56: finite <num>[<num>..<num>]' + sfx + ', NaN only with VOID NAN ' + deps.join(' or ') + ')');
            }
            const pw = field(rl, 'word'), ww = wordG(stat3(field(rl, 'B/A')));
            if (pw !== ww) shape.push('RESULT lane=' + id + ' printed word=' + pw + ' but B/A reads ' + ww + ' (C-54)');
            for (const k of ['win', 'spin']) {
                const t = field(rl, k);
                if (t === null || !/^[1-9]\d*$/.test(t)) shape.push('RESULT lane=' + id + ' ' + k + '=' + t + ' not an integer (C-54)');   // M10: canonical, >= 1
            }
            // C-56: exactly the producer's fields, each once, in its order; a VOID=[..] tail only once and at the end
            const tk = rl.split(' ').slice(3).map((t) => (t.includes('=') ? t.slice(0, t.indexOf('=')) : t));   // rl: already before the tail
            if (tk.join(' ') !== RESULT_FIELDS.join(' ')) shape.push('RESULT lane=' + id + ' fields ' + tk.join(',') + ' (C-56: want exactly ' + RESULT_FIELDS.join(',') + ', each once, in that order)');
            const t5 = rl.split(' ')[5];   // review r1: ns/op is a bare token, never a keyed field
            if (tk.join(' ') === RESULT_FIELDS.join(' ') && t5 !== 'ns/op') shape.push('RESULT lane=' + id + ' ns/op token ' + t5 + ' (C-56: the bare unit token ns/op)');
            if (vt >= 0 && !(rL.endsWith(']') && rL.indexOf(' VOID=[', vt + 1) < 0)) shape.push('RESULT lane=' + id + ' VOID tail unparsed (C-56: one VOID=[..] at the end of the line)');
            // M11 (C-83, Q-FX3-TAILKIND (a)): a parsed tail is not empty and every '; ' item reads <KIND> <text> (the C-59 grammar)
            const tail = vt >= 0 && rL.endsWith(']') && rL.indexOf(' VOID=[', vt + 1) < 0 ? rL.slice(vt + 7, -1) : null;
            if (tail === '') shape.push('RESULT lane=' + id + ' VOID=[] tail empty (C-83: a VOID tail holds >= 1 <KIND> <text> item)');
            else if (tail !== null) {
                const badItem = tail.split('; ').filter((v) => !VOID_ITEM_RE.test(v));
                if (badItem.length > 0) shape.push('RESULT lane=' + id + ' VOID tail item ' + badItem.map((v) => JSON.stringify(v)).join(',') + ' not <KIND> <text> (C-83 / C-59)');
            }
            const tag = Object.hasOwn(sp.gated, id) ? ' (gated) ' : ' (reported) ';
            if (!rl.startsWith('RESULT lane=' + id + tag)) shape.push('RESULT lane=' + id + ' tag is not' + tag.slice(0, -1) + ' (C-54: the tag matches the spec)');
        }
        if (warm.has(id) && warm.get(id).length === 1) {
            const l = warm.get(id)[0], head = 'WARM lane=' + id + WARM_HEAD;
            if (!l.startsWith(head) || !WARM_COLS_RE.test(l.slice(head.length))) shape.push('WARM lane=' + id + ' line unparsed (C-40: want A/A B/A AA/A SLOW/A [AB/A] in that order)');
            else {
                // C-40: every <COL>/A= value NUM_RE and finite, any lane (read per token, apart from the column grammar above);
                // C-94 (7): exactly NaN is legal beside a VOID NAN item of A or of that <COL>
                const wnf = l.slice(head.length).split(' ').filter((t) => /^[A-Z]+\/A=/.test(t) && !Number.isFinite(num(t.slice(t.indexOf('=') + 1))) && !(t.endsWith('=NaN') && nanFrom(nanV, t.slice(0, t.indexOf('/')))));
                if (wnf.length > 0) shape.push('WARM lane=' + id + ' value ' + wnf.join(' ') + ' not a finite number (C-40)');
                if (differ !== null) {
                    const nWab = l.slice(head.length).split(' ').filter((t) => t.startsWith('AB/A=')).length;
                    if (differ === true && nWab !== 1) shape.push('WARM lane=' + id + ' AB/A column ' + (nWab === 0 ? 'missing' : 'printed ' + nWab + ' times') + ' with reps ' + rt + ' (C-34: reps differ -> one AB/A)');
                    if (differ === false && nWab !== 0) shape.push('WARM lane=' + id + ' AB/A column with equal reps ' + rt + ' (C-34: want none)');
                }
            }
        }
        if (raw.has(id) && raw.get(id).length === 1) {
            const l = raw.get(id)[0];
            // C-41: the RAW columns are exactly B/A AA SLOW [AB], each once, any lane (a token with no '=' is its own name)
            const rn = l.slice(('RAW lane=' + id + ' ').length).split(' ').map((t) => (t.includes('=') ? t.slice(0, t.indexOf('=')) : t));
            const unk = rn.filter((c) => !RAW_COLS.includes(c));
            if (unk.length > 0) shape.push('RAW lane=' + id + ' column ' + unk.map((c) => JSON.stringify(c)).join(',') + ' unknown (C-41: want exactly B/A AA SLOW [AB])');
            const twice = RAW_COLS.filter((c) => rn.indexOf(c) !== rn.lastIndexOf(c));
            if (twice.length > 0) shape.push('RAW lane=' + id + ' column ' + twice.join(',') + ' printed more than once (C-41)');
            if (differ === true && field(l, 'AB') === null) shape.push('RAW lane=' + id + ' AB column missing with reps ' + rt + ' (C-34: reps differ -> AB of K values)');
            if (differ === false && l.includes(' AB=')) shape.push('RAW lane=' + id + ' AB column with equal reps ' + rt + ' (C-34: want none)');
            for (const c of ['B/A', 'AA', 'SLOW', 'AB']) {
                const t = field(l, c);
                if (t === null) { if (c !== 'AB') shape.push('RAW lane=' + id + ' ' + c + ' column missing'); continue; }
                const vs = t.split(',');
                if (vs.length !== sp.K || vs.some((v) => v === '')) shape.push('RAW lane=' + id + ' ' + c + ' holds ' + vs.length + ' values (want K=' + sp.K + ')');
                // C-94 (7): exactly NaN is legal beside a VOID NAN item of a column this one is computed from; no other non-number is
                const nf = vs.find((v) => !Number.isFinite(num(v)) && !(v === 'NaN' && nanFrom(nanV, c)));
                if (nf !== undefined) shape.push('RAW lane=' + id + ' ' + c + ' value ' + JSON.stringify(nf) + ' not a finite number (C-34 / C-14)');
            }
        }
    }
}
/** TOOL only, FX-4 (C-73, C-84): one SETTLE and one WINDOW line per spec lane (a SETTLE / WINDOW line on any other lane,
 *  a 'SETTLE ' / 'WINDOW ' line off the lane=<id> head, or one before the single PROV start is run shape, Q-FX4-STRAY);
 *  SETTLE reads passes=<1..3> pass-bytes=<n integers> settled=yes|no, settled=yes iff only the last value is '0' and
 *  settled=no iff passes=3 and no value is '0' (Q-FX4-SETTLEOK), settled=no only beside that lane's VOID TIER-SETTLE
 *  line, `skipped (AB_GATE_INJECT=no-settle)` only with HEADER inject=no-settle (`inj`, null when the HEADER is
 *  unparsed); WINDOW reads tool-bytes=<int> scavenges=<int >= 0>; exactly one CONTROL gc-window ok line and no other
 *  CONTROL line; each HEADER frozen line well formed, one per HEADER spec transform= entry (a name repeated inside
 *  transform= is refused) and none for another name (checked only when transform= parses). Appends run-shape reasons to
 *  `shape`; -> lane id -> its parsed WINDOW tool-bytes text (laneStateG's Q-FX4-WINBYTES (a) label). */
function windowShape(sp, lines, res, inj, shape) {
    const ids = sp.laneIds;
    const settle = new Map(), win = new Map(), unknown = [], vk = new Map(), swBad = [];
    for (const l of lines) {
        const m = /^(SETTLE|WINDOW) lane=(\S+)(?: |$)/.exec(l);
        // C-84 Q-FX4-STRAY (a), M11's VOID-line precedent: a 'SETTLE ' / 'WINDOW ' line off the lane=<id> head is run shape
        if (m === null && (l.startsWith('SETTLE ') || l.startsWith('WINDOW '))) swBad.push(JSON.stringify(l.slice(0, 120)));
        if (m !== null) {
            if (!ids.includes(m[2])) unknown.push(m[1] + ' ' + m[2]);
            else { const by = m[1] === 'SETTLE' ? settle : win; if (by.has(m[2])) by.get(m[2]).push(l); else by.set(m[2], [l]); }
        }
        const v = VOID_LINE_RE.exec(l);
        if (v !== null) { if (!vk.has(v[1])) vk.set(v[1], []); vk.get(v[1]).push(l.slice(5, l.indexOf(' ', 5))); }
    }
    if (swBad.length > 0) shape.push(swBad.length + ' SETTLE / WINDOW line(s) off grammar ' + swBad.join(',') + ' (C-84 Q-FX4-STRAY: want SETTLE lane=<id> <text> / WINDOW lane=<id> <text>)');
    const ps = lines.filter((l) => l.startsWith('PROV start '));
    if (ps.length === 1) {
        const early = lines.slice(0, lines.indexOf(ps[0])).filter((l) => l.startsWith('SETTLE ') || l.startsWith('WINDOW '));
        if (early.length > 0) shape.push(early.length + ' SETTLE / WINDOW line(s) before PROV start (first ' + JSON.stringify(early[0].slice(0, 60)) + '; C-84 Q-FX4-STRAY: the tool prints them after PROV start)');
    }
    if (unknown.length > 0) shape.push('SETTLE / WINDOW for unknown lane(s) ' + unknown.join(','));
    const wantOne = (by, what) => {
        const off = ids.filter((id) => !by.has(id) || by.get(id).length !== 1);
        if (off.length > 0) shape.push(what + ' lines per lane not 1 for ' + off.map((id) => id + ':' + (by.has(id) ? by.get(id).length : 0)).join(',') + ' (C-73)');
    };
    wantOne(settle, 'SETTLE');
    wantOne(win, 'WINDOW');
    const winBytes = new Map();
    for (const id of ids) {
        if (settle.has(id) && settle.get(id).length === 1) {
            const t = settle.get(id)[0].slice(('SETTLE lane=' + id + ' ').length), sm = SETTLE_RE.exec(t);
            if (t === SETTLE_SKIP) { if (inj !== 'no-settle') shape.push('SETTLE lane=' + id + ' skipped with inject=' + inj + ' (C-73: skipped only with inject=no-settle)'); }
            else if (sm === null || !sm[2].split(',').every((b) => INT_RE.test(b))) shape.push('SETTLE lane=' + id + ' line unparsed (C-73: want passes=<n> pass-bytes=<int>[,<int>..] settled=yes|no, or skipped (AB_GATE_INJECT=no-settle))');
            else {
                const pb = sm[2].split(','), nb = pb.length;
                if (String(nb) !== sm[1]) shape.push('SETTLE lane=' + id + ' pass-bytes holds ' + nb + ' values (want passes=' + sm[1] + ', C-73)');
                // C-84 Q-FX4-SETTLEOK (a): tierSettle stops at the first pass reading exactly 0 (String(0) and String(-0)
                // both print '0'), so the texts are compared, never Number()
                const agree = sm[3] === 'yes' ? pb[nb - 1] === '0' && !pb.slice(0, -1).includes('0') : sm[1] === '3' && !pb.includes('0');
                if (!agree) shape.push('SETTLE lane=' + id + ' settled=' + sm[3] + ' contradicts pass-bytes ' + sm[2] + ' (C-73: settled=yes iff only the last pass reads 0; settled=no iff 3 passes, none 0)');
                if (sm[3] === 'no' && !(vk.has(id) && vk.get(id).includes('TIER-SETTLE'))) shape.push('SETTLE lane=' + id + ' settled=no without VOID TIER-SETTLE (C-73)');
            }
        }
        if (win.has(id) && win.get(id).length === 1) {
            const wm = WINDOW_RE.exec(win.get(id)[0].slice(('WINDOW lane=' + id + ' ').length));
            if (wm === null) shape.push('WINDOW lane=' + id + ' line unparsed (C-73: want tool-bytes=<int> scavenges=<int>)');
            else winBytes.set(id, wm[1]);
        }
    }
    const ctl = lines.filter((l) => l.startsWith('CONTROL ')), ctlOk = ctl.filter((l) => CONTROL_RE.test(l)).length;
    if (ctlOk !== 1 || ctl.length !== ctlOk) shape.push(ctlOk + ' CONTROL gc-window ok lines (want 1, C-73)' + (ctl.length !== ctlOk ? ' and ' + (ctl.length - ctlOk) + ' other CONTROL line(s)' : ''));
    const fz = lines.filter((l) => l.startsWith('HEADER frozen ')), fzName = (l) => l.slice(14).split(' ')[0];
    for (const l of fz) if (!FROZEN_RE.test(l)) shape.push('HEADER frozen ' + fzName(l) + ' line unparsed (C-73)');
    const specs = lines.filter((l) => l.startsWith('HEADER spec ')), tr = specs.length === 1 ? field(specs[0], 'transform') : null;
    if (tr !== null && TR_RE.test(tr)) {
        const names = tr.split(',').map((e) => e.slice(0, e.indexOf(':')));
        const off = names.filter((n, j) => names.indexOf(n) !== j || fz.filter((l) => fzName(l) === n).length !== 1);
        if (off.length > 0) shape.push('HEADER frozen lines per frozen entry not 1 for ' + off.map((n) => n + ':' + fz.filter((l) => fzName(l) === n).length).join(',') + ' (C-73: one per HEADER spec transform= entry)');
        for (const l of fz) if (!names.includes(fzName(l))) shape.push('HEADER frozen ' + fzName(l) + ' not a HEADER spec transform= entry (C-73)');
    }
    return winBytes;
}
/** TOOL only, FX-4 VOIDXCHK (C-83 Q-FX3-VOIDXCHK (a)): per spec lane with one RESULT line whose VOID tail parses (an
 *  unparsed tail is warmShape's C-56 reason), the tail items equal the texts of that lane's VOID lines, one per item, in
 *  log order (no tail = no VOID line); every well-formed VOID line's kind is its text's first word (runLane prints
 *  'VOID ' + v.split(' ')[0] + ' lane=<id>: ' + v). Appends run-shape reasons to `shape`. */
function voidXchk(sp, lines, res, shape) {
    const vt = new Map(), kindBad = [];
    for (const l of lines) {
        const m = VOID_LINE_RE.exec(l);
        if (m === null) continue;
        const k = l.slice(5, l.indexOf(' ', 5)), t = l.slice(13 + k.length + m[1].length);
        if (!vt.has(m[1])) vt.set(m[1], []);
        vt.get(m[1]).push(t);
        if (t.split(' ')[0] !== k) kindBad.push('VOID ' + k + ' lane=' + m[1]);
    }
    for (const id of sp.laneIds) {
        if (!res.has(id) || res.get(id).length !== 1) continue;
        const rL = res.get(id)[0], i = rL.indexOf(' VOID=[');
        const tail = i < 0 ? '' : rL.endsWith(']') && rL.indexOf(' VOID=[', i + 1) < 0 ? rL.slice(i + 7, -1) : null;
        if (tail === null) continue;
        const items = tail === '' ? [] : tail.split('; '), got = vt.has(id) ? vt.get(id) : [];
        if (items.length !== got.length || items.some((x, j) => x !== got[j])) shape.push('RESULT lane=' + id + ' VOID tail [' + items.join('; ') + '] != its VOID lines [' + got.join('; ') + '] (C-83 Q-FX3-VOIDXCHK: one VOID <KIND> line per tail item, same text, same order)');
    }
    for (const b of kindBad) shape.push(b + ' kind is not its text\'s first word (C-83)');
}
// FX-4B (C-74, law 4): the judge's OWN type-7 quantile over a sorted copy (never quant() / summarize(): a producer
// quantile bug must not agree with itself)
function quantG(s, p) {
    const h = (s.length - 1) * p, i = Math.floor(h);
    return i + 1 < s.length ? s[i] + (h - i) * (s[i + 1] - s[i]) : s[i];
}
function summ3G(vs) {
    const s = vs.slice().sort((x, y) => x - y);
    return { med: quantG(s, 0.5), q1: quantG(s, 0.25), q3: quantG(s, 0.75) };
}
const rawOff = (a, b) => !(Math.abs(a - b) <= RAW_TOL + RAW_EPS);
/** TOOL only, FX-4B (C-74, C-84 Q-FX4-NSOP (a)): per spec lane with one RESULT line (fields read before ' VOID=[', M12):
 *  every RAW token holds '='; med / q1 / q3 of RESULT B/A, aa, slow and ab each within 0.00055 of the same quantiles the
 *  judge re-derives from RAW B/A, AA, SLOW, AB (only where the field is a finite triple and the column holds exactly K
 *  finite values; a finite triple over a NaN its VOID NAN item allows is its own reason here, C-94 (7); a NaN triple beside
 *  that item has nothing to compare; every other case already carries a C-34 / C-47 / C-51 / C-54 reason);
 *  q1 <= med <= q3 on A, B, B/A, B-A, aa, slow, ab, B/AB; med, q1 and q3 > 0 on A and B (ns/op), B/A, aa, slow, ab, B/AB
 *  (a B/A of 0 names the printed precision, C-94 (6)); every finite RAW value and every finite WARM value > 0. A, B, B-A
 *  and B/AB are never re-derived (no RAW column holds them). Appends run-shape reasons to `shape`. */
function statsShape(sp, lines, res, shape) {
    for (const id of sp.laneIds) {
        if (!res.has(id) || res.get(id).length !== 1) continue;
        const nanV = nanColsOf(res.get(id)[0]);
        const rl = preVoid(res.get(id)[0]), rawHead = 'RAW lane=' + id + ' ', warmHead = 'WARM lane=' + id + WARM_HEAD;
        const raws = lines.filter((l) => l.startsWith(rawHead)), raw = raws.length === 1 ? raws[0] : null;
        const warms = lines.filter((l) => l.startsWith('WARM lane=' + id + ' ')), warm = warms.length === 1 ? warms[0] : null;
        if (raw !== null) for (const t of raw.slice(rawHead.length).split(' ')) if (!t.includes('=')) shape.push('RAW lane=' + id + ' token ' + JSON.stringify(t) + ' has no = (C-74: want <COL>=<K values>)');
        for (const [k, col] of STAT_RAW) {
            const t = field(rl, k), s = stat3(t), ct = raw === null ? null : field(raw, col);
            if (!fin3(s) || ct === null) continue;
            // C-94 (7): summarize() prints NaN for a column with any non-finite round, so a finite triple over a NaN is not its print
            if (ct.split(',').includes('NaN') && nanFrom(nanV, col)) shape.push('RESULT lane=' + id + ' ' + k + '=' + t + ' finite but RAW ' + col + ' holds a NaN round (C-74: want NaN[NaN..NaN])');
            const vs = ct.split(',').map(num);
            if (vs.length !== sp.K || !vs.every(Number.isFinite)) continue;
            const d = summ3G(vs);
            if (rawOff(d.med, s.med) || rawOff(d.q1, s.q1) || rawOff(d.q3, s.q3)) shape.push('RESULT lane=' + id + ' ' + k + '=' + t + ' but RAW ' + col + ' reads ' + fmtS(d, 5) + ' (C-74: each within 0.00055)');
        }
        for (const k of STAT_ORDER) {
            const t = field(rl, k), s = stat3(k === 'B-A' && t !== null && t.endsWith('ns') ? t.slice(0, -2) : t);
            if (fin3(s) && !(s.q1 <= s.med && s.med <= s.q3)) shape.push('RESULT lane=' + id + ' ' + k + '=' + t + ' quartiles out of order (C-74: want q1 <= med <= q3)');
        }
        for (const k of STAT_POS) {
            const t = field(rl, k), s = stat3(t);
            if (fin3(s) && !(s.med > 0 && s.q1 > 0 && s.q3 > 0)) shape.push('RESULT lane=' + id + ' ' + k + '=' + t + ' not > 0 (C-74)' +
                (k === 'B/A' && s.med >= 0 && s.q1 >= 0 && s.q3 >= 0 ? ': below the printed precision (B/A prints 3 decimals; a ratio under 0.0005, B more than 2000x faster than A, prints 0.000)' : ''));   // C-94 (6)
        }
        if (raw !== null) {
            for (const col of RAW_COLS) {
                const ct = field(raw, col), v = ct === null ? undefined : ct.split(',').find((x) => Number.isFinite(num(x)) && !(num(x) > 0));
                if (v !== undefined) shape.push('RAW lane=' + id + ' ' + col + ' value ' + v + ' not > 0 (C-74)');
            }
        }
        if (warm !== null && warm.startsWith(warmHead) && WARM_COLS_RE.test(warm.slice(warmHead.length))) {
            const wp = warm.slice(warmHead.length).split(' ').filter((t) => { const x = num(t.slice(t.indexOf('=') + 1)); return Number.isFinite(x) && !(x > 0); });
            if (wp.length > 0) shape.push('WARM lane=' + id + ' value ' + wp.join(' ') + ' not > 0 (C-74)');
        }
    }
}
// FX-4B (C-75): this judge's own tool sha256 prefix, read lazily once from its own file and cached (the judge's own read,
// never the producer's HEADER print); 'unread' when its own file cannot be read
let ownSha8Memo = null;
function ownSha8() {
    if (ownSha8Memo === null) {
        try { ownSha8Memo = createHash('sha256').update(readFileSync(ME)).digest('hex').slice(0, 8); } catch { ownSha8Memo = 'unread'; }
    }
    return ownSha8Memo;
}
const laneTxt = (s) => s.id + ' ' + s.word + ' ' + fmtS(s.ratio, 3);
/** verdictOf(spec, lines) -> { code: 0 PASS | 2 NO VERDICT | 3 FINDING, reported, text } (pure + reads its own file's
 *  sha once: ownSha8, lazily, for the C-75 note; no other I/O, no other module state). spec: a judgeSpec
 *  result; a spec object that is not (empty gated, a tool-dialect laneSha that is not 64 hex, an unknown dialect) reads
 *  code 2 (the belt, C-14 / C-33), and so does any spec judgeSpec refuses on its own JUDGE_KEYS (M15: 'judgeSpec refused
 *  it: <msg>'); the log is then judged with that judgeSpec result only, never the caller's object. TOOL dialect (FX-3,
 *  C-83): a VOID line off 'VOID <KIND> lane=<id>: <text>' or on a lane not in the spec, a HEADER cpu holding K= / inject=,
 *  PROV end before PROV start, a HEADER rung= / HEADER spec / PROV start / RESULT / WARM / RAW / VOID line after PROV end,
 *  a line holding a CR, an element holding a LF (one log line per element, as the CLI splits it) and a RESULT / RAW / WARM
 *  line with no `lane=<id> ` after its head (FX-6J, C-94) are run shape. FX-4 (C-73, C-84, TOOL
 *  dialect): not one SETTLE + one WINDOW line per lane or either unparsed, a SETTLE / WINDOW line off its lane=<id> head or before PROV start, a settled= word its pass-bytes
 *  contradict, settled=no without VOID TIER-SETTLE, skipped without inject=no-settle, not one CONTROL gc-window ok
 *  line, not one HEADER frozen line per HEADER spec transform= entry (or one for another name, or unparsed), a HEADER
 *  frozen / CONTROL / SETTLE / WINDOW line after PROV end, and (VOIDXCHK, C-83) a RESULT VOID tail that is not its lane's
 *  VOID line texts in order or a VOID line whose kind is not its text's first word are run shape; a WINDOW tool-bytes
 *  other than 0 is a lane label (`WINDOW tool-bytes=<n> != 0 (C-73)`: a gated lane not clean, a reported one NOT-CLEAN).
 *  FX-4B (TOOL dialect, statsShape, C-74): a RESULT B/A / aa / slow / ab med, q1 or q3 more than 0.00055 off the judge's
 *  own type-7 quantiles of RAW B/A / AA / SLOW / AB, quartiles out of order on A, B, B/A, B-A, aa, slow, ab or B/AB, a
 *  med / q1 / q3 not > 0 on A, B (ns/op), B/A, aa, slow, ab or B/AB, a finite RAW or WARM value not > 0, and a RAW token
 *  with no = are run shape; (C-75) not exactly one HEADER GATED line, one unparsed, or one whose sorted lane=WORD entries
 *  are not the judging spec's gated map, and a HEADER spec line with no `| tool <path> sha256 <8 hex>` tail are run
 *  shape; a well-formed tool sha other than this judge's own is printed on the VERDICT tail
 *  (` | tool <log8> (judge <own8>: another build, provenance not checked, C-75)`), never refused.
 *  FX-6J (C-94): a hand-built spec's own keys are each read once (judgeBelt); a B/A that prints 0.000 names the printed
 *  precision; RAW, WARM, ab and B/AB may read NaN beside the lane's VOID NAN item of a column they are computed from.
 *  A non-object spec, a non-array lines, or a hole / non-string element in lines (both dialects) throws a TypeError. */
export function verdictOf(sp, lines) {
    if (sp === null || typeof sp !== 'object') throw new TypeError('verdictOf: spec must be a judgeSpec() result');
    if (!Array.isArray(lines)) throw new TypeError('verdictOf: lines must be an array of strings');
    // C-94 (4): an index loop (some / every / filter skip a hole), before the belt, both dialects
    for (let i = 0; i < lines.length; i++) if (typeof lines[i] !== 'string') throw new TypeError('verdictOf: lines must be an array of strings');
    const belt = judgeBelt(sp);
    if (typeof belt === 'string') return { code: 2, reported: 'REPORTED (never read by the verdict) none: the judging spec was refused', text: 'VERDICT NO VERDICT (judge spec) ' + belt };
    sp = belt;   // M15: from here on the judge reads only the judgeSpec result, never the caller's object
    const tool = ownDialect(sp) === undefined, laneSha = ownLaneSha(sp);
    const ids = sp.laneIds;
    const shape = [];
    let cpu = '?', arch = 'not printed', nodeV = '?', hInj = null;
    const heads = lines.filter((l) => l.startsWith('HEADER rung='));
    if (heads.length !== 1) shape.push(heads.length + ' HEADER rung= lines (want 1)');
    else {
        const m = headReOf(sp.shape).exec(heads[0]);
        if (m === null) shape.push('HEADER rung= line unparsed' + (tool ? headMissing(heads[0], sp.shape) : ''));
        else {
            nodeV = m[3]; if (m[4] !== undefined) arch = m[4]; cpu = m[6];
            if (m[1] !== sp.run) shape.push('rung=' + m[1] + ' (want ' + sp.run + ')');
            if (m[2] !== 'TIMED') shape.push('not TIMED');
            if (m[7] !== String(sp.K)) shape.push('K=' + m[7] + ' (want ' + sp.K + ')');
            if (m[8] !== String(sp.C)) shape.push('C=' + m[8] + ' (want ' + sp.C + ')');
            sp.shape.forEach(([k, want], i) => { if (m[9 + i] !== want) shape.push(k + '=' + m[9 + i] + ' (want ' + want + ')'); });
            const inj = m[9 + sp.shape.length];
            hInj = inj;
            if (inj !== 'null') shape.push('inject=' + inj + ' (want null)');
            if (tool && m[4] === undefined) shape.push('HEADER arch missing (the tool prints arch <process.arch>)');
            // M14-light (TOOL only): cpu is the greedy text before the last K=; a K= / inject= inside it is a second field set
            if (tool && ((' ' + cpu).includes(' K=') || (' ' + cpu).includes(' inject='))) shape.push('HEADER cpu ' + JSON.stringify(cpu) + ' holds a K= or inject= field (want one HEADER field set)');
        }
    }
    if (tool) {
        // R1 fix (nit) + C-33: the HEADER spec line names the lane file by its sha256 (= the judging spec's laneSha) and
        // whether spec.transform edited each frozen text; absent or malformed = run shape.
        const specs = lines.filter((l) => l.startsWith('HEADER spec '));
        if (specs.length !== 1) shape.push(specs.length + ' HEADER spec lines (want 1)');
        else {
            const lsha = field(specs[0], 'lane-sha256'), tr = field(specs[0], 'transform');
            if (lsha === null || !HEX64_RE.test(lsha)) shape.push('HEADER spec lane-sha256 missing');
            else if (lsha !== laneSha) shape.push('lane-sha256=' + lsha.slice(0, 8) + ' (want ' + laneSha.slice(0, 8) + ')');
            if (tr === null || !TR_RE.test(tr)) shape.push('HEADER spec transform missing');
        }
    }
    const stops = lines.filter((l) => l.startsWith('STOP ') || l.startsWith('CRASH '));
    for (const l of stops) shape.push(l.startsWith('CRASH ') ? 'CRASH' : 'STOP ' + l.slice(5).split(':')[0]);
    for (const tag of ['start', 'end']) {
        const pl = lines.filter((l) => l.startsWith('PROV ' + tag + ' '));
        if (pl.length !== 1) shape.push(pl.length + ' PROV ' + tag + ' lines (want 1)');
        else if (tool) {
            const pm = PROV_RE.exec(pl[0]);
            if (pm === null || pm[1] !== tag || Number.isNaN(Date.parse(pm[2])) || new Date(pm[2]).toISOString() !== pm[2]) shape.push('PROV ' + tag + ' line unparsed (want PROV ' + tag + ' <ISO time> load <3 values> busy-node [..] quiet-lock <host>)');
        }
    }
    const res = new Map(), unknown = [], voidKinds = new Map();
    for (const l of lines) {
        const r = /^RESULT lane=(\S+) /.exec(l);
        if (r !== null) {
            if (!ids.includes(r[1])) unknown.push(r[1]);
            else if (res.has(r[1])) res.get(r[1]).push(l);
            else res.set(r[1], [l]);
        }
        const v = /^VOID (\S+) lane=(\S+): /.exec(l);
        if (v !== null) { if (!voidKinds.has(v[2])) voidKinds.set(v[2], []); voidKinds.get(v[2]).push(v[1]); }
    }
    if (unknown.length > 0) shape.push('RESULT for unknown lane(s) ' + unknown.join(','));
    const missing = ids.filter((id) => !res.has(id)), dup = ids.filter((id) => res.has(id) && res.get(id).length !== 1);
    if (missing.length > 0) shape.push('no RESULT for ' + missing.length + ' lane(s) ' + missing.join(','));
    if (dup.length > 0) shape.push('several RESULT lines for ' + dup.join(','));
    if (tool) warmShape(sp, lines, res, shape);
    let winBytes = new Map();   // FX-4: stays empty in the legacy dialect (C-9 / C-27)
    let toolNote = '';          // FX-4B (C-75): the tool-sha note on the VERDICT tail; stays '' in the legacy dialect
    if (tool) {
        // M11 (C-83): every VOID line reads VOID <KIND> lane=<id>: <text> on a spec lane (the RESULT tail vs VOID line
        // cross-checked since FX-4A (C-84 A44), Q-FX3-VOIDXCHK (a))
        const vBad = [], vGhost = [];
        for (const l of lines) {
            if (!l.startsWith('VOID ')) continue;
            const m = VOID_LINE_RE.exec(l);
            if (m === null) vBad.push(JSON.stringify(l.slice(0, 120)));
            else if (!ids.includes(m[1])) vGhost.push(m[1]);
        }
        if (vBad.length > 0) shape.push(vBad.length + ' VOID line(s) off grammar ' + vBad.join(',') + ' (C-83: want VOID <KIND> lane=<id>: <text>)');
        if (vGhost.length > 0) shape.push('VOID line(s) for unknown lane(s) ' + vGhost.join(','));
        // FX-6J (#5b): a RESULT / RAW / WARM line off its lane=<id> head is read by no other check, so it is refused here
        const stray = lines.filter((l) => STRAY_RE.test(l)).map((l) => JSON.stringify(l.slice(0, 120)));
        if (stray.length > 0) shape.push(stray.length + ' RESULT / RAW / WARM line(s) off grammar ' + stray.join(',') + ' (C-84 Q-FX4-STRAY: want <HEAD> lane=<id> <text>)');
        // M14-light: PROV end not before PROV start (both parsed above), and printed after every judged line family
        const ps = lines.filter((l) => l.startsWith('PROV start ')), pe = lines.filter((l) => l.startsWith('PROV end '));
        const pms = ps.length === 1 ? PROV_RE.exec(ps[0]) : null, pme = pe.length === 1 ? PROV_RE.exec(pe[0]) : null;
        const ts = pms === null ? NaN : Date.parse(pms[2]), te = pme === null ? NaN : Date.parse(pme[2]);
        if (Number.isFinite(ts) && Number.isFinite(te) && !(te >= ts)) shape.push('PROV end ' + pme[2] + ' before PROV start ' + pms[2] + ' (want end >= start)');
        if (pe.length === 1) {
            const late = lines.slice(lines.indexOf(pe[0]) + 1).filter((l) => JUDGED_HEADS.some((h) => l.startsWith(h)));
            if (late.length > 0) shape.push(late.length + ' line(s) after PROV end (first ' + JSON.stringify(late[0].slice(0, 60)) + '; want every ' + JUDGED_HEADS.map((h) => h.trim()).join(' / ') + ' line before it)');
        }
        const nCR = lines.filter((l) => l.includes('\r')).length;
        if (nCR > 0) shape.push(nCR + ' line(s) hold a CR (the tool prints LF)');
        // C-94 (4): API == CLI. The CLI splits a log at every LF, so an element holding one is not a log line
        const nLF = lines.filter((l) => l.includes('\n')).length;
        if (nLF > 0) shape.push(nLF + ' line(s) hold a LF (one log line per element, as the CLI splits it)');
        // FX-4 (C-73, C-84): the SETTLE / WINDOW / CONTROL / HEADER frozen lines, then VOIDXCHK (C-83); their reasons come last
        winBytes = windowShape(sp, lines, res, hInj, shape);
        voidXchk(sp, lines, res, shape);
        // FX-4B (C-74): RAW vs RESULT, quartile order, values > 0; then (C-75) the one HEADER GATED line, whose lane -> word
        // map equals the judging spec's (entries compared sorted), and the HEADER spec tool sha (missing / malformed = run
        // shape, C-84 Q-FX4-TOOLSHA (a); a well-formed sha other than this judge's own is printed, never refused)
        statsShape(sp, lines, res, shape);
        const gl = lines.filter((l) => l.startsWith('HEADER GATED '));
        if (gl.length !== 1) shape.push(gl.length + ' HEADER GATED lines (want 1, C-75)');
        else {
            const gm = GATED_LINE_RE.exec(gl[0]), ge = gm === null ? null : gm[1].split(' ');
            if (ge === null || !ge.every((e) => GATED_ENTRY_RE.test(e))) shape.push('HEADER GATED line unparsed (want HEADER GATED <id>=<WORD> ..; every other lane REPORTED, C-75)');
            else {
                const got = ge.slice().sort().join(' '), want = Object.keys(sp.gated).map((id) => id + '=' + sp.gated[id]).sort().join(' ');
                if (got !== want) shape.push('HEADER GATED ' + got + ' (want ' + want + ', C-75)');
            }
        }
        const sl = lines.filter((l) => l.startsWith('HEADER spec '));
        if (sl.length === 1) {
            const tm = TOOL_SHA_RE.exec(sl[0]);
            if (tm === null) shape.push('HEADER spec tool sha256 missing (want | tool <path> sha256 <8 hex>, C-75)');
            else if (tm[1] !== ownSha8()) toolNote = ' | tool ' + tm[1] + ' (judge ' + ownSha8() + ': another build, provenance not checked, C-75)';
        }
    }
    const st = new Map();
    for (const id of ids) if (res.has(id) && res.get(id).length === 1) st.set(id, laneStateG(tool, id, res.get(id)[0], voidKinds, winBytes));
    const gatedIds = Object.keys(sp.gated);
    const isG = (id) => Object.hasOwn(sp.gated, id);
    const wrong = gatedIds.filter((id) => st.has(id) && st.get(id).clean && st.get(id).word !== sp.gated[id]);
    const notClean = gatedIds.filter((id) => !st.has(id) || !st.get(id).clean);
    const wrongTxt = wrong.map((id) => laneTxt(st.get(id)) + ' expected ' + sp.gated[id]).join(', ');
    const ncTxt = notClean.map((id) => (st.has(id) ? id + ' ' + st.get(id).why.join(' + ') : id + ' missing')).join(', ');
    const tail = ' | cpu ' + cpu + ' | arch ' + arch + ' | node ' + nodeV + toolNote;
    const reported = 'REPORTED (never read by the verdict) ' + ids.filter((id) => !isG(id)).map((id) => (!st.has(id) ? id + ' missing'
        : st.get(id).clean ? laneTxt(st.get(id)) : laneTxt(st.get(id)) + ' NOT-CLEAN ' + st.get(id).why.join(' + '))).join(', ');
    const clean = gatedIds.length - notClean.length;
    if (shape.length > 0) {
        const head = stops.length > 0 ? shape.find((s) => s === 'CRASH' || s.startsWith('STOP ')) : 'run shape';
        return { code: 2, reported, text: 'VERDICT NO VERDICT (' + head + ') shape=[' + shape.join('; ') + ']' +
            (wrong.length > 0 ? ' wrong-gated=[' + wrongTxt + ']' : '') + ' gated-clean=' + clean + '/' + gatedIds.length + tail };
    }
    if (wrong.length > 0) {
        return { code: 3, reported, text: 'VERDICT FINDING wrong-gated=[' + wrongTxt + ']' + (notClean.length > 0 ? ' not-clean=[' + ncTxt + ']' : '') +
            ' gated-clean=' + clean + '/' + gatedIds.length + tail };
    }
    if (notClean.length > 0) {
        return { code: 2, reported, text: 'VERDICT NO VERDICT (gated lane not clean) not-clean=[' + ncTxt + '] gated-clean=' + clean + '/' + gatedIds.length + tail };
    }
    return { code: 0, reported, text: 'VERDICT PASS gated=' + gatedIds.length + '/' + gatedIds.length + ' clean, every word as expected' + tail };
}

// ---------------------------------------------------------------- provenance, CLI (ab-gate :1024-1068)
/** One PROV line: load averages, the other node processes at >= 10% CPU, the quiet-lock host. A ps failure message can span
 *  lines, so each run of control characters / U+2028 / U+2029 in the busy text prints as one space (PROV_RE reads one line). */
function provenance(ctx, tag) {
    const la = os.loadavg().map((x) => x.toFixed(2)).join(' ');
    let busy = '';
    try {
        const out = execFileSync('ps', ['-Ao', 'pcpu=,pid=,comm='], { encoding: 'utf8' });
        busy = out.split('\n').map((l) => l.trim()).filter((l) => l && /(^|\/)node( |$)/.test(l.split(/\s+/).slice(2).join(' ')) && Number(l.split(/\s+/)[0]) >= 10 && Number(l.split(/\s+/)[1]) !== process.pid).join(' | ');
    } catch (e) { busy = 'ps failed: ' + e.message; }
    busy = busy.replace(/[\x00-\x1f\x7f\u2028\u2029]+/g, ' ');
    say(ctx, 'PROV ' + tag + ' ' + new Date().toISOString() + ' load ' + la + ' busy-node [' + busy + '] quiet-lock ' + (process.env.QUIET_LOCK_HOST || 'none'));
}
function parseCli(argv) {
    // K: null = not given (the gate's declared K is used, resolved after the spec loads)
    const o = { laneFile: null, run: null, K: null, kGiven: false, selftest: false, selftestUntimed: false, oracleOnly: false, verdictFile: null };
    if (argv.length === 0 || argv[0].startsWith('--')) stop('CLI', 'usage: ABGate.js <lane-file.mjs> --run ALL|<ids> [--K k] | --oracle-only | --selftest | --verdict-file <log|->');
    o.laneFile = argv[0];
    const seen = new Set();
    for (let i = 1; i < argv.length; i++) {
        const a = argv[i];
        if (seen.has(a)) stop('CLI', 'duplicate flag ' + a);   // C-100
        seen.add(a);
        if (a === '--selftest') { o.selftest = true; continue; }
        if (a === '--selftest-untimed') { o.selftestUntimed = true; continue; }   // J2: the untimed selftest rows only (no clock)
        if (a === '--oracle-only') { o.oracleOnly = true; continue; }
        const v = argv[++i];
        if (v === undefined) stop('CLI', a + ' needs a value');
        if (a === '--run') o.run = v;
        else if (a === '--K') { o.K = /^[1-9][0-9]*$/.test(v) ? Number(v) : NaN; o.kGiven = true; }   // C-100: decimal digits only; NaN -> finishOpts' --K 1..51
        else if (a === '--verdict-file') o.verdictFile = v;
        else stop('CLI', 'unknown flag ' + a + didYouMean(a, ['--run', '--K', '--oracle-only', '--selftest', '--selftest-untimed', '--verdict-file']));
    }
    return finishOpts(o);
}
/** The cross-flag checks shared by the CLI and runGate (ab-proto parseCli :867-871, verbatim). */
function finishOpts(o) {
    if (o.verdictFile !== null && (o.selftest || o.selftestUntimed === true || o.oracleOnly || o.run !== null || o.kGiven)) stop('CLI', '--verdict-file takes no other flag');
    if (o.selftest && (o.oracleOnly || o.run !== null || o.kGiven)) stop('CLI', '--selftest takes no other flag');
    if (o.selftestUntimed === true && (o.selftest || o.oracleOnly || o.run !== null || o.kGiven)) stop('CLI', '--selftest-untimed takes no other flag');
    if (o.oracleOnly && o.run === null) o.run = 'ALL';
    if (!o.selftest && o.selftestUntimed !== true && o.verdictFile === null && o.run === null) stop('CLI', 'give --run ALL|<ids> [--K k], --oracle-only, --selftest, --selftest-untimed or --verdict-file <log|->');
    if (o.kGiven && (!Number.isInteger(o.K) || !(o.K >= 1 && o.K <= K_MAX))) stop('CLI', '--K 1..51');
    return o;
}
function laneSelection(ctx, run) {
    const ids = ctx.spec.lanes.map((l) => l.id);
    if (run === 'ALL') return ids;
    const want = run.split(',');
    for (const id of want) if (!ids.includes(id)) stop('CLI', 'unknown lane ' + id + ' (lanes: ' + ids.join(',') + ')');
    return ids.filter((id) => want.includes(id));
}
function verdictFile(ctx, path) {
    let buf;
    try { buf = readFileSync(path === '-' ? 0 : path); } catch (e) { return stop('CLI', '--verdict-file ' + path + ' unreadable (' + (e.code || e.message) + ')'); }
    const lines = buf.toString('utf8').split('\n');
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    say(ctx, 'VERDICT-FILE ' + (path === '-' ? '(stdin)' : path) + ' sha256 ' + createHash('sha256').update(buf).digest('hex').slice(0, 8) + ' lines=' + lines.length);
    const v = verdictOf(ctx.jspec, lines);
    say(ctx, v.reported);
    say(ctx, v.text);
    return v.code;
}

// ---------------------------------------------------------------- selftest (ab-gate :1143-1216)
function child(ctx, args, env, input) {
    const r = spawnSync(process.execPath, [...process.execArgv, ME, ctx.laneFile, ...args],
        { encoding: 'utf8', env, input, maxBuffer: 1 << 24, timeout: SELFTEST_CASE_MS, killSignal: 'SIGKILL' });
    const out = (r.stdout || '') + (r.stderr || '');
    const vs = out.split('\n').filter((l) => l.startsWith('VERDICT '));
    return { status: r.status, out, vline: vs.length === 1 ? vs[0] : null, nV: vs.length };
}
const REPLAY_RE = /^(RESULT|RAW|VOID|ORACLE|STOP|CRASH) /;
function failReplay(out) {
    const lines = out.split('\n');
    const keep = lines.slice(0, -8).filter((l) => REPLAY_RE.test(l));
    keep.push(lines.slice(-8).join('\n'));
    return keep;
}
function envWith(inject) {
    const env = { ...process.env };
    delete env[INJECT_ENV];
    if (inject !== null) env[INJECT_ENV] = inject;
    return env;
}
/** J2: the clean synthetic TOOL-dialect log over the judging spec `sp` (one HEADER rung= and one HEADER spec line whose
 *  tool tail carries this judge's own sha (C-75, so no tool-sha note), one HEADER frozen line per frozen name, one HEADER
 *  GATED line in spec order (C-75), PROV start / end in provenance()'s grammar, one CONTROL line, per lane SETTLE +
 *  WINDOW, a RESULT with warm=1, one RAW of K values laid out by rawFor so the judge's re-derived med / q1 / q3 equal the
 *  printed B/A / aa / slow / ab (C-74), and one WARM line), as a function of per-lane patches: lines(patch) -> string[]
 *  (patch[id] overrides that lane's RESULT fields and its SETTLE / WINDOW lines; RAW is laid out from the effective ba / aa /
 *  slow / ab and WARM follows reps (AB/A when they differ); rawN sets the RAW count). */
function synthLog(sp, name, frozenNames) {
    const ids = sp.laneIds;
    const RAT = { FASTER: '0.500[0.490..0.510]', SLOWER: '1.500[1.490..1.510]', WITHIN: '1.000[0.990..1.010]' };
    const BOP4 = 'A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000';
    const isG = (id) => Object.hasOwn(sp.gated, id);
    const want = (id) => (isG(id) ? sp.gated[id] : 'WITHIN');
    const head = 'HEADER rung=ALL TIMED node v0.0.0 arch synthetic v8 0.0 cpu Synthetic CPU K=' + sp.K + ' C=' + sp.C +
        sp.shape.map(([k, v]) => ' ' + k + '=' + v).join('') + ' inject=null';
    // FX-4B (C-75): the tool tail carries this judge's own sha (so a clean synthetic log prints no tool-sha note), and the
    // one HEADER GATED line as runGate prints it (spec order)
    const specLine = 'HEADER spec ' + name + ' lane-file synthetic lane-sha256=' + sp.laneSha + ' transform=' + frozenNames.map((n) => n + ':edited').join(',') + ' | tool synthetic sha256 ' + ownSha8();
    const gatedLine = 'HEADER GATED ' + Object.keys(sp.gated).map((id) => id + '=' + sp.gated[id]).join(' ') + '; every other lane REPORTED';
    const prov = (tag) => 'PROV ' + tag + ' 2026-01-01T00:00:00.000Z load 0.00 0.00 0.00 busy-node [] quiet-lock synthetic';
    const provS = prov('start'), provE = prov('end');
    // FX-4 (C-73): the producer's lines in its order -- HEADER frozen per frozen name after HEADER spec, CONTROL after PROV
    // start, SETTLE + WINDOW before each RESULT (a patch may set settle / window: the text after 'SETTLE lane=<id> ')
    const frozenLines = frozenNames.map((n) => 'HEADER frozen ' + n + ' synthetic sha256 00000000 ok; live not bound (frozen only)');
    const control = 'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok';
    const AA0 = '1.000[0.990..1.010]', SLOW0 = '2.000[1.900..2.100]';
    const res = (id, o) => 'RESULT lane=' + id + (isG(id) ? ' (gated)' : ' (reported)') + ' A=1.00[1.00..1.00] B=1.00[1.00..1.00] ns/op B/A=' + (o.ba ?? RAT[o.w]) + ' word=' + (o.word ?? o.w) +
        ' B-A=0.00[0.00..0.00]ns aa=' + (o.aa ?? AA0) + ' slow=' + (o.slow ?? SLOW0) + ' ab=' + (o.ab ?? 'n/a') + ' B/AB=' + (o.bab ?? 'n/a') + ' wordAB=' + (o.wab ?? 'n/a') +
        ' bop=' + (o.bop ?? BOP4) + ' win=1 reps=' + (o.reps ?? 'A:1,B:1') + ' spin=1' + (o.warm ?? ' warm=1') + (o.tail ?? '');
    // FX-4B (C-74): rawFor(statText, n) -> n RAW values whose type-7 med / q1 / q3 are that stat's (sorted layout: indices
    // 0..floor((n-1)/4)+1 hold q1, floor(3(n-1)/4)..n-1 hold q3, the rest med; every quantile's two interpolation points
    // sit inside one block for any n in 11..52); a non-finite or out-of-order stat -> n x '1.0000'
    const rawFor = (t, n) => {
        const s = stat3(t);
        if (!fin3(s) || !(s.q1 <= s.med && s.med <= s.q3)) return new Array(n).fill('1.0000').join(',');
        const i1 = Math.floor((n - 1) / 4) + 1, i3 = Math.floor(3 * (n - 1) / 4), v = new Array(n);
        for (let i = 0; i < n; i++) v[i] = (i <= i1 ? s.q1 : i >= i3 ? s.q3 : s.med).toFixed(4);
        return v.join(',');
    };
    // C-34: a patch whose reps differ (A:a,B:b, a != b) also prints the RAW AB column (K values) and the WARM AB/A column
    const repsDiffer = (o) => { const m = /^A:(\d+),B:(\d+)(?:,AB:(\d+))?$/.exec(o.reps ?? ''); return m !== null && Number(m[1]) !== Number(m[2]); };
    const laneLines = (id, o) => {
        const n = o.rawN ?? sp.K, ab = repsDiffer(o);
        return ['SETTLE lane=' + id + ' ' + (o.settle ?? 'passes=1 pass-bytes=0 settled=yes'), 'WINDOW lane=' + id + ' ' + (o.window ?? 'tool-bytes=0 scavenges=0'), res(id, o),
            'RAW lane=' + id + ' B/A=' + rawFor(o.ba ?? RAT[o.w], n) + ' AA=' + rawFor(o.aa ?? AA0, n) + ' SLOW=' + rawFor(o.slow ?? SLOW0, n) + (ab ? ' AB=' + rawFor(o.ab ?? 'n/a', n) : ''),
            'WARM lane=' + id + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0000 AA/A=1.0000 SLOW/A=2.0000' + (ab ? ' AB/A=1.0000' : '')];
    };
    const lines = (patch = {}) => [head, specLine, ...frozenLines, gatedLine, provS, control, ...ids.flatMap((id) => laneLines(id, { w: want(id), ...(patch[id] || {}) })), provE];
    return { RAT, BOP4, want, head, specLine, frozenLines, gatedLine, provS, control, provE, res, lines };
}
/** J2 (TASK 3): the TOOL-OWNED judging spec of the untimed judge rows: x:f gated FASTER, x:s gated SLOWER, x:w gated
 *  WITHIN, x:r REPORTED, built by judgeSpec in the tool dialect (laneSha required, C-33). K / C are the consumer's
 *  declared K / C, so the rows check the K / C its gate is judged with (M31). */
function selftestSpec(ctx) {
    return judgeSpec({ laneIds: ['x:f', 'x:s', 'x:w', 'x:r'], gated: { 'x:f': 'FASTER', 'x:s': 'SLOWER', 'x:w': 'WITHIN' },
        shape: [['ops', '64,64,64,64'], ['minWindow', '8,8,8,8']], K: ctx.jspec.K, C: ctx.jspec.C, run: 'ALL',
        laneSha: createHash('sha256').update('lite-ab-gate selftest judge spec').digest('hex') });
}
/** Untimed judge rows (plan-GB A2: 59) on the tool-owned spec, judged in-process by verdictOf: [name, lines, code,
 *  VERDICT prefix, substring the VERDICT line must contain (or null)]. Each row is an edit of the clean synthetic log;
 *  the R1 fix rows (a)-(j), the run-shape rows, the C-11 / C-12 / PROV rows and R0's boundary rows B1-B11 each sit on
 *  the check they name. The empty-gated belt row is run by selftest() (it needs a spec judgeSpec refuses). */
function judgeRows(sp) {
    const S = synthLog(sp, 'selftest', ['k.js']);
    const { RAT, BOP4, want, head, specLine, provS, provE, res, lines } = S;
    const gatedIds = Object.keys(sp.gated), K = sp.K, C = sp.C;
    const BOP5 = BOP4 + ',AB:0.0000';
    const g0 = gatedIds[0], gN = gatedIds[gatedIds.length - 1];
    const flip = sp.gated[g0] === 'SLOWER' ? 'WITHIN' : 'SLOWER';
    const NVS = 'VERDICT NO VERDICT (run shape)', NVG = 'VERDICT NO VERDICT (gated lane not clean)';
    // FX-4 VOIDXCHK (C-83): a VOID line on gN before PROV end, beside the same RESULT tail item (rows (a) / (b) / (j))
    const voidLine = (ls, v = 'NOT-TF A#1') => { const c = ls.slice(); c.splice(c.length - 1, 0, 'VOID ' + v.split(' ')[0] + ' lane=' + gN + ': ' + v); return c; };
    const edit = (ls, from, to) => ls.map((l) => (l === head ? l.replace(from, to) : l));
    const swap = (ls, line, from, to) => ls.map((l) => (l === line ? l.replace(from, to) : l));
    const wN = want(gN);
    const wordExit = wN === 'WITHIN' ? 0 : 3, wordPre = wN === 'WITHIN' ? 'VERDICT PASS' : 'VERDICT FINDING';
    const other = wN === 'WITHIN' ? 'SLOWER' : 'WITHIN';
    const P = (o) => ({ [gN]: o });
    const dupRes = (ls) => { const c = ls.slice(); c.splice(c.length - 1, 0, res(gN, { w: wN })); return c; };
    const AB_OK = { reps: 'A:4,B:1,AB:1', ab: '1.818[1.806..1.850]', bab: RAT[wN], wab: wN, bop: BOP5 };
    const wAlt = wN === 'FASTER' ? 'SLOWER' : 'FASTER';
    return [
        // core 3
        ['judge PASS (every gated lane its GATED word)', lines(), 0, 'VERDICT PASS gated=' + gatedIds.length + '/' + gatedIds.length, null],
        ['judge FINDING (' + g0 + ' clean ' + flip + ')', lines({ [g0]: { w: flip } }), 3, 'VERDICT FINDING wrong-gated=[' + g0 + ' ' + flip, null],
        ['judge NO VERDICT (' + gN + ' A/A 1.080)', lines(P({ aa: '1.080[1.070..1.090]' })), 2, NVG + ' not-clean=[' + gN + ' aa 1.080', null],
        // (a)-(h): one gated lane not clean, each through the check it names; (j) FINDING wins over VOID (AB-G1)
        ['judge (a) VOID NOT-TF line on ' + gN, voidLine(lines(P({ tail: ' VOID=[NOT-TF A#1]' }))), 2, NVG, gN + ' VOID(NOT-TF) + VOID-line(NOT-TF)'],
        ['judge (b) VOID=[GC-WINDOW] tag on ' + gN, voidLine(lines(P({ tail: ' VOID=[GC-WINDOW major 1]' })), 'GC-WINDOW major 1'), 2, NVG, gN + ' VOID(GC-WINDOW)'],
        ['judge (c) PROV end dropped', lines().slice(0, -1), 2, NVS, '0 PROV end lines (want 1)'],
        ['judge (d) ' + gN + ' slow 1.200[1.150..1.250]', lines(P({ slow: '1.200[1.150..1.250]' })), 2, NVG, gN + ' slow 1.200[1.150..1.250] not med'],
        ['judge (e) ' + gN + ' bop B:0.0200', lines(P({ bop: 'A:0.0000,B:0.0200,AA:0.0000,SLOW:0.0000' })), 2, NVG, gN + ' bop A:0.0000,B:0.0200'],
        ['judge (f) ' + gN + ' slow q1 1.050', lines(P({ slow: '2.000[1.050..2.100]' })), 2, NVG, gN + ' slow 2.000[1.050..2.100] not med'],
        ['judge (g) ' + gN + ' B/A q3 NaN', lines(P({ ba: RAT[wN].replace(/\.\.[^\]]*\]$/, '..NaN]') })), 2, NVS, 'RESULT lane=' + gN + ' B/A=' + RAT[wN].replace(/\.\.[^\]]*\]$/, '..NaN]') + ' off grammar (C-54'],
        ['judge (h) ' + gN + ' printed word ' + other + ', numbers kept', lines(P({ word: other })), 2, NVS, 'RESULT lane=' + gN + ' printed word=' + other + ' but B/A reads ' + wN + ' (C-54'],
        ['judge (j) FINDING ' + g0 + ' + VOID NOT-TF line on ' + gN, voidLine(lines({ [g0]: { w: flip }, [gN]: { tail: ' VOID=[NOT-TF A#1]' } })), 3, 'VERDICT FINDING wrong-gated=[' + g0 + ' ' + flip, gN + ' VOID(NOT-TF) + VOID-line(NOT-TF)'],
        // (i) run shape 12, each naming itself
        ['judge (i) K=7', edit(lines(), ' K=' + K + ' ', ' K=7 '), 2, NVS, 'K=7 (want ' + K + ')'],
        ['judge (i) K=' + (K + 1) + ' against the declared ' + K, edit(lines(), ' K=' + K + ' ', ' K=' + (K + 1) + ' '), 2, NVS, 'K=' + (K + 1) + ' (want ' + K + ')'],
        ['judge (i) C=2', edit(lines(), ' C=' + C + ' ', ' C=2 '), 2, NVS, 'C=2 (want ' + C + ')'],
        ['judge (i) inject=aa-drift', edit(lines(), ' inject=null', ' inject=aa-drift'), 2, NVS, 'inject=aa-drift (want null)'],
        ['judge (i) rung=x', edit(lines(), 'HEADER rung=ALL ', 'HEADER rung=x '), 2, NVS, 'rung=x (want ALL)'],
        ['judge (i) HEADER twice', [head, ...lines()], 2, NVS, '2 HEADER rung= lines (want 1)'],
        ['judge (i) ' + gN + ' RESULT twice', dupRes(lines()), 2, NVS, 'several RESULT lines for ' + gN],
        ['judge (i) STOP appended', [...lines(), 'STOP ORACLE: synthetic'], 2, 'VERDICT NO VERDICT (STOP ORACLE)', 'STOP ORACLE'],
        ['judge (i) CRASH appended', [...lines(), 'CRASH Error: synthetic'], 2, 'VERDICT NO VERDICT (CRASH)', 'CRASH'],
        ['judge (i) HEADER spec line dropped', lines().filter((l) => l !== specLine), 2, NVS, '0 HEADER spec lines (want 1)'],
        ['judge (i) HEADER spec lane-sha256 of another lane file', swap(lines(), specLine, sp.laneSha, '0'.repeat(64)), 2, NVS, 'lane-sha256=00000000 (want ' + sp.laneSha.slice(0, 8) + ')'],
        ['judge (i) HEADER spec transform= dropped', swap(lines(), specLine, / transform=\S+/, ''), 2, NVS, 'HEADER spec transform missing'],
        // C-11 (Q-REPS-2) 14: rows (i)-(v), AB bop, equal reps, AB reps, B/AB NaN, B above A, unparsed, forged
        ['judge Q-REPS (i) ' + gN + ' ab 1.818 (REPORTED) + B/AB agreeing', lines(P(AB_OK)), 0, 'VERDICT PASS', null],
        ['judge Q-REPS (ii) ' + gN + ' B/AB reads ' + wAlt + ' vs B/A ' + wN, lines(P({ ...AB_OK, bab: RAT[wAlt], wab: wAlt })), 2, NVG, gN + ' REPS-DRIFT B/AB ' + RAT[wAlt] + ' reads ' + wAlt],
        ['judge Q-REPS (iii) ' + gN + ' reps differ, B/AB missing', lines(P({ ...AB_OK, bab: 'n/a', wab: 'n/a' })), 2, NVS, 'RESULT lane=' + gN + ' B/AB=n/a with reps A:4,B:1,AB:1 (C-47'],
        ['judge Q-REPS (iv) ' + gN + ' printed wordAB=' + wN + ' but B/AB numbers read ' + wAlt, lines(P({ ...AB_OK, bab: RAT[wAlt], wab: wN })), 2, NVS, 'RESULT lane=' + gN + ' printed wordAB=' + wN + ' but B/AB ' + RAT[wAlt] + ' reads ' + wAlt + ' (C-51'],
        ['judge Q-REPS (v) ' + gN + ' B/AB median exactly 1.050 (WITHIN) vs B/A clearly SLOWER', lines(P({ ...AB_OK, ba: RAT.SLOWER, word: 'SLOWER', bab: '1.050[1.040..1.060]', wab: 'WITHIN' })), 2, NVG, gN + ' REPS-DRIFT B/AB 1.050[1.040..1.060] reads WITHIN but B/A 1.500[1.490..1.510] reads SLOWER'],
        ['judge Q-REPS ' + gN + ' reps differ, no AB bop', lines(P({ ...AB_OK, bop: BOP4 })), 2, NVS, 'RESULT lane=' + gN + ' bop holds 0 AB: entries with reps A:4,B:1,AB:1 (C-47'],
        ['judge Q-REPS ' + gN + ' equal reps with a finite B/AB', lines(P({ bab: '1.000[0.990..1.010]' })), 2, NVS, 'RESULT lane=' + gN + ' B/AB=1.000[0.990..1.010] with equal reps A:1,B:1 (C-47'],
        ['judge Q-REPS ' + gN + ' AB timed at A\'s reps (A:4,B:1,AB:4)', lines(P({ ...AB_OK, reps: 'A:4,B:1,AB:4' })), 2, NVS, 'RESULT lane=' + gN + ' reps A:4,B:1,AB:4 AB part 4 != B reps 1 (C-50'],
        ['judge Q-REPS ' + gN + ' reps differ, AB reps not printed', lines(P({ ...AB_OK, reps: 'A:4,B:1' })), 2, NVS, 'RESULT lane=' + gN + ' reps A:4,B:1 AB part missing (C-50'],
        ['judge Q-REPS ' + gN + ' equal reps with an AB reps field', lines(P({ reps: 'A:1,B:1,AB:1' })), 2, NVS, 'RESULT lane=' + gN + ' reps A:1,B:1,AB:1 AB part with equal reps (C-50'],
        ['judge Q-REPS ' + gN + ' B/AB q3 NaN', lines(P({ ...AB_OK, bab: '1.000[0.990..NaN]' })), 2, NVS, 'RESULT lane=' + gN + ' B/AB=1.000[0.990..NaN] not finite (C-51'],
        ['judge Q-REPS ' + gN + ' B\'s reps above A\'s (A:1,B:4,AB:4)', lines(P({ ...AB_OK, reps: 'A:1,B:4,AB:4' })), 0, 'VERDICT PASS', null],
        ['judge Q-REPS ' + gN + ' reps unparsed', lines(P({ reps: 'A:1' })), 2, NVS, gN + ' reps A:1 unparsed'],
        ['judge Q-REPS ' + gN + ' forged AB:1/4', lines(P({ ...AB_OK, reps: 'A:4,B:1,AB:1/4' })), 2, NVS, gN + ' reps A:4,B:1,AB:1/4 unparsed'],
        // C-12 / C-28 (warm) 4
        ['judge warm ' + gN + ' RESULT warm=0', lines(P({ warm: ' warm=0' })), 2, NVS, 'RESULT warm=1 missing for 1 lane(s) ' + gN + ' (warm=0)'],
        ['judge warm ' + gN + ' RESULT warm field missing', lines(P({ warm: '' })), 2, NVS, 'RESULT warm=1 missing for 1 lane(s) ' + gN + ' (no warm field)'],
        ['judge warm ' + gN + ' RAW with K+1 values', lines(P({ rawN: K + 1 })), 2, NVS, 'RAW lane=' + gN + ' B/A holds ' + (K + 1) + ' values (want K=' + K + ')'],
        ['judge warm ' + gN + ' WARM line dropped', lines().filter((l) => !l.startsWith('WARM lane=' + gN + ' ')), 2, NVS, 'WARM lines per lane not 1 for ' + gN + ':0'],
        // PROV / HEADER provenance grammar 4 (tool dialect)
        ['judge prov PROV start load dropped', swap(lines(), provS, ' load 0.00 0.00 0.00', ''), 2, NVS, 'PROV start line unparsed'],
        ['judge prov PROV end timestamp altered', swap(lines(), provE, '2026-01-01T00:00:00.000Z', 'yesterday'), 2, NVS, 'PROV end line unparsed'],
        ['judge prov HEADER arch dropped', edit(lines(), ' arch synthetic', ''), 2, NVS, 'HEADER arch missing'],
        ['judge prov HEADER node dropped', edit(lines(), ' node v0.0.0', ''), 2, NVS, 'HEADER rung= line unparsed (no node field)'],
        // R0 P5 boundary rows 12: one value ON each comparator boundary (or one step past), so a > / >= flip changes the verdict
        ['judge B1 ' + gN + ' aa median exactly 0.950', lines(P({ aa: '0.950[0.940..0.960]' })), 0, 'VERDICT PASS', null],
        ['judge B2 ' + gN + ' aa median exactly 1.050', lines(P({ aa: '1.050[1.040..1.060]' })), 0, 'VERDICT PASS', null],
        ['judge B3 ' + gN + ' slow median exactly 1.250', lines(P({ slow: '1.250[1.200..1.300]' })), 2, NVG, gN + ' slow 1.250[1.200..1.300] not med'],
        ['judge B4 ' + gN + ' slow q1 exactly 1.100', lines(P({ slow: '2.000[1.100..2.100]' })), 2, NVG, gN + ' slow 2.000[1.100..2.100] not med'],
        ['judge B5 ' + gN + ' bop B exactly 1/64', lines(P({ bop: 'A:0.0000,B:0.015625,AA:0.0000,SLOW:0.0000' })), 2, NVG, gN + ' bop A:0.0000,B:0.015625'],
        ['judge B6 ' + gN + ' B/A median exactly 1.050, WITHIN', lines(P({ ba: '1.050[1.040..1.060]', word: 'WITHIN' })), wordExit, wordPre, null],
        ['judge B7 ' + gN + ' B/A q1 exactly 1.000, WITHIN', lines(P({ ba: '1.100[1.000..1.200]', word: 'WITHIN' })), wordExit, wordPre, null],
        ['judge B8 ' + gN + ' B/A median exactly 0.950, WITHIN', lines(P({ ba: '0.950[0.940..0.960]', word: 'WITHIN' })), wordExit, wordPre, null],
        ['judge B9 ' + gN + ' B/A q3 exactly 1.000, WITHIN', lines(P({ ba: '0.900[0.800..1.000]', word: 'WITHIN' })), wordExit, wordPre, null],
        ['judge B10 ' + gN + ' aa q1 literal Infinity', lines(P({ aa: '1.001[Infinity..1.003]' })), 2, NVS, 'RESULT lane=' + gN + ' aa=1.001[Infinity..1.003] off grammar (C-54'],
        ['judge B10b ' + gN + ' slow median 1e309 digits (overflows to Infinity)', lines(P({ slow: '1' + '0'.repeat(309) + '[1.900..2.100]' })), 2, NVS, 'RESULT lane=' + gN + ' slow=1' + '0'.repeat(309) + '[1.900..2.100] off grammar (C-54 / C-56'],
        ['judge B11 ' + gN + ' bop A exactly -0 (>= 0 boundary)', lines(P({ bop: 'A:-0.0000,B:0.0000,AA:0.0000,SLOW:0.0000' })), 0, 'VERDICT PASS', null],
    ];
}
/** J2 (TASK 3): 3 rows on the CONSUMER's own judging spec (its lane ids, GATED, HEADER shape, declared K / C and its
 *  lane-sha256), through a child --verdict-file - (the real exit mapping): [name, log text, exit, prefix, substring]. */
function consumerRows(ctx) {
    const sp = ctx.jspec, gatedIds = Object.keys(sp.gated);
    const { lines } = synthLog(sp, ctx.spec.name, ctx.spec.frozen.map((f) => f.name));
    const txt = (ls) => ls.join('\n') + '\n';
    const g0 = gatedIds[0], gN = gatedIds[gatedIds.length - 1];
    const flip = sp.gated[g0] === 'SLOWER' ? 'WITHIN' : 'SLOWER';
    return [
        ['consumer PASS (every gated lane its GATED word)', txt(lines()), 0, 'VERDICT PASS gated=' + gatedIds.length + '/' + gatedIds.length, null],
        ['consumer FINDING (' + g0 + ' clean ' + flip + ')', txt(lines({ [g0]: { w: flip } })), 3, 'VERDICT FINDING wrong-gated=[' + g0 + ' ' + flip, null],
        ['consumer NO VERDICT (' + gN + ' A/A 1.080)', txt(lines({ [gN]: { aa: '1.080[1.070..1.090]' } })), 2, 'VERDICT NO VERDICT (gated lane not clean) not-clean=[' + gN + ' aa 1.080', null],
    ];
}
/** Untimed allocBop row (review r1 blocker 3): a window that scavenges must read Infinity (the null-window path); a
 *  non-allocating twin must read a finite 0 <= x < 1/64 (so the Infinity is the path, not a constant). */
function allocRow() {
    const mk = (body) => new Function('"use strict"; return function run(st, s, n, reps) { let a = 0; for (let p = 0; p < reps; p++) for (let i = 0; i < n; i++) { ' + body + ' } return a; };')();
    const sink = new Array(256).fill(null);
    const scav = { run: mk('const o = new Array(64); o[0] = i; st.sink[i & 255] = o; a = (a + o.length) | 0;'), state: { sink }, reps: 1 };
    const clean = { run: mk('a = (a + i) | 0;'), state: { sink }, reps: 1 };
    const bS = allocBop(scav, 1 << 16, 0), bC = allocBop(clean, 1 << 12, 0);
    return { ok: bS === Infinity && bC >= 0 && bC < ALLOC_MAX, txt: 'allocBop: scavenging window ' + bS + ' (want Infinity), clean window ' + fmt(bC, 4) + ' (want [0, 1/64))' };
}
/** The run's frozen HEADER line, as main prints it (C-30: a selftest run prints its own, so the frozen-only live-drift
 *  row can prove 'live not bound (frozen only)' in the same run). */
const frozenHeader = (f) => 'HEADER frozen ' + f.name + ' ' + f.frozen + ' sha256 ' + f.sha256.slice(0, 8) + ' ok; ' + (ownOpt(f, 'live') === undefined ? 'live not bound (frozen only)' : 'live ' + f.live + ' byte-identical -- ok (AB-G2)');
const FROZEN_ONLY_TAIL = ' ok; live not bound (frozen only)';
/** A child that stopped before the clock printed no HEADER rung= / PROV start / CONTROL / WINDOW line. */
const preClock = (out) => !/^(HEADER rung=|PROV start |CONTROL gc-window|WINDOW lane=)/m.test(out);
const JUDGE_ROWS = 59;         // plan-GB A2: 58 verdictOf rows on the tool-owned spec + the empty-gated belt row
const SELFTEST_UNTIMED = 5 + JUDGE_ROWS + 3;   // plan-GB A4 = 67: replay, allocRow, empty-gated, live-drift, frozen-drift, 59 judge, 3 consumer
/** U8 (C-37, extends C-21 to real output): pure, cold path. Every line of a child's output `out` (split on '\n' only) is
 *  tested ALONE against every INJECTIONS marker (the markers are non-global, so no lastIndex state). JS /m also ends a
 *  line at \r, U+2028 and U+2029, so ^ / $ can match inside such a piece: a marker matching there counts as a hit on the
 *  whole piece, and a clash there fails the row closed. Returns '' when no piece is matched by >= 2 markers, else one
 *  'marker clash ...' clause per such piece, naming the markers and the piece (cut at 460 chars). The timed loop and the
 *  untimed live-drift / frozen-drift child rows (C-58) fold it into the row the same way. */
function markerClash(out) {
    const names = Object.keys(INJECTIONS);
    let desc = '';
    for (const l of String(out).split('\n')) {
        const hit = names.filter((n) => INJECTIONS[n].marker.test(l));
        if (hit.length >= 2) desc += (desc === '' ? '' : ';') + ' marker clash: ' + hit.length + ' markers (' + hit.join(', ') + ') match one line ' + JSON.stringify(l.slice(0, 460));
    }
    return desc;
}
/** FX-7 G1 (C-91 (1), C-79 branch E as amended by C-96): pure, cold path. The warm-skew row's own checks on the child's output `out` for
 *  lane `lane` and K = `k`: (a) the round-0 WARM line's AA/A is >= WS_MIN (the skew landed in round 0); (b) the RAW
 *  line's AA field holds exactly k counted rounds; (c) every counted AA value is < WS_MIN (a leaked warm round spins AA
 *  ~2x; NaN fails closed). A missing line or field fails closed and never throws. Returns '' when all hold, else the
 *  concatenated ' ...;' clauses (c names the first offending value). Self-contained (WS_MIN, SLOW_MED, num, NUM_RE), sliceable like markerClash. */
function warmSkewWhy(out, lane, k) {
    const ls = String(out).split('\n');
    const wl = ls.find((l) => l.startsWith('WARM lane=' + lane + ' ')), rl = ls.find((l) => l.startsWith('RAW lane=' + lane + ' '));
    const w0 = wl === undefined ? NaN : num((/ AA\/A=(\S+)/.exec(wl) || [])[1]);
    const raa = rl === undefined ? null : (/ AA=(\S+)/.exec(rl) || [])[1];
    let why = '';
    if (!(w0 >= WS_MIN)) why += ' WARM AA/A ' + w0 + ' not >= ' + WS_MIN.toFixed(2) + ' (the skew did not land in round 0);';
    if (raa === undefined || raa === null || raa.split(',').length !== k) why += ' RAW AA ' + raa + ' does not hold exactly ' + k + ' counted round(s);';
    if (typeof raa === 'string') {
        const bad = raa.split(',').find((v) => !(num(v) < WS_MIN));
        if (bad !== undefined) why += ' RAW AA ' + raa + ' has counted round ' + JSON.stringify(bad) + ' not < ' + WS_MIN.toFixed(2) + ' (a leaked warm round);';
    }
    return why;
}
/** --selftest (untimed rows, then the timed children) and --selftest-untimed (the untimed rows only): 0 all ok | 1 FAIL.
 *  Every row runs (a row that cannot run is a FAIL, never a skip) and ran === total is checked. */
function selftest(ctx, untimedOnly) {
    let bad = 0, ran = 0;
    const row = (ok, txt, out) => { ran++; say(ctx, 'SELFTEST ' + txt + ' -> ' + (ok ? 'ok' : 'FAIL')); if (!ok) { bad++; if (out) for (const t of failReplay(out)) say(ctx, t); } };
    // J2 (C-30): the same pre-clock source check a timed run makes (frozen sha256 pins, live byte identity), then this
    // run's own frozen HEADER lines
    const SRC = loadSources(ctx, null);
    for (const l of ctx.spec.lanes) reachProbe(buildLane(l), SRC);   // C-77 P-9 + C-70 M17 in the selftest parent (covers --selftest-untimed)
    for (const f of ctx.spec.frozen) say(ctx, frozenHeader(f));
    const lanes = ctx.spec.lanes, l0 = lanes.find((l) => isGated(ctx, l.id));
    const runId = (l0 === undefined ? lanes[0] : l0).id;
    let TS = null;
    try { TS = selftestSpec(ctx); } catch (e) { say(ctx, 'SELFTEST tool-owned judge spec refused: ' + e.message + ' -> FAIL'); bad++; }
    const jr = TS === null ? [] : judgeRows(TS), cr = consumerRows(ctx);
    // the timed slot (G-B2 / U8): the timed children on the FIRST gated lane (K = 3, warm-skew too: C-62 (4)), + bent-oracle on
    // every lane whose B entry differs; never built under --selftest-untimed
    const cases = [];
    if (!untimedOnly && l0 !== undefined) {
        for (const name of ['bent-oracle', 'boxed', 'slow-dead', 'aa-drift', 'late-bend', 'post-bend', 'ab-drift', 'warm-skew', 'arr-bend', null]) cases.push([name, l0.id]);
        const bkey = (l) => l.B.source + '\n' + l.B.anchor + '\n' + l.bend[0] + '\n' + l.bend[1];
        const seen = new Set([bkey(l0)]);
        for (const l of lanes) if (!seen.has(bkey(l))) { seen.add(bkey(l)); cases.push(['bent-oracle', l.id]); }
    }
    // planned BEFORE any row runs (A4): a row that is never built or never runs makes ran !== total (a FAIL, never a skip)
    const untimed = SELFTEST_UNTIMED;
    const total = untimed + cases.length;
    // ---- untimed rows, FIRST
    // (1) ABOBS replay proof row (ab-gate :1171-1180)
    const stub = ['HEADER rung=x TIMED (stub)', 'ORACLE lane=x:1 (stub)', 'RESULT lane=x:1 (gated) B/A=1.249[1.247..1.250] word=SLOWER (stub)',
        'RAW lane=x:1 B/A=1.2201,1.2472,1.2491 (stub)', 'VOID AA-DRIFT lane=x:1: AA-DRIFT 1.080[1.070..1.090] (stub)', 'PROV end, a mid-line RESULT is not replayed (stub)',
        'CRASH Error: stub (stub)', 'STOP STUB: the last line before the tail (stub)', 'RESULT lane=x:2 the first tail line (stub)'];
    for (let i = 0; i < 5; i++) stub.push('filler ' + i + ' (stub)');
    stub.push('VERDICT NO VERDICT (stub)', '');
    const stubOut = stub.join('\n'), got = failReplay(stubOut), stubTail = stub.slice(-8).join('\n');
    const wantPre = [stub[1], stub[2], stub[3], stub[4], stub[6], stub[7]];
    const okReplay = stub.length - 3 > 8 && got.length === wantPre.length + 1 && wantPre.every((l, i) => got[i] === l) && got[got.length - 1] === stubTail && String(row).includes('if (out) for (const t of failReplay(out)) say(ctx, t);');
    row(okReplay, 'replay: a failing timed child\'s RESULT / RAW lines ' + (stub.length - 2) + ' / ' + (stub.length - 3) + ' lines from the end (and its ORACLE / VOID lines) are replayed, then its last-8 tail unchanged', stubOut);
    // (2) allocBop's null-window path reads Infinity (blocker 3)
    const ar = allocRow();
    row(ar.ok, ar.txt, null);
    // (3) a spec whose gated map is {} STOPs HARNESS, exit 1 (blocker 1)
    const eg = child(ctx, ['--oracle-only'], envWith(SPEC_INJECT), undefined);   // C-100: --verdict-file refuses the env itself
    const egOk = eg.status === 1 && eg.out.includes('STOP HARNESS: spec: gated must name at least one lane') && eg.vline !== null && eg.vline.startsWith('VERDICT NO VERDICT (STOP HARNESS)');
    row(egOk, 'empty-gated: exit ' + eg.status + ' (want 1) verdict ' + (eg.vline === null ? '(' + eg.nV + ' VERDICT lines)' : JSON.stringify(eg.vline.slice(0, 120))) + ' (want STOP HARNESS: spec: gated must name at least one lane)', egOk ? null : eg.out);
    // (4) live-drift, pre-clock. C-30: with no live binding the row is n/a, and passes ONLY with this run's frozen-only
    // HEADER line for every frozen entry (printed above); a gate with a live binding runs the injected child
    if (ctx.spec.frozen.some((f) => ownOpt(f, 'live') !== undefined)) {
        const sp = INJECTIONS['live-drift'];
        const r = child(ctx, ['--run', runId, '--K', '3'], envWith('live-drift'), undefined);
        const has = sp.marker.test(r.out), pre = preClock(r.out);
        // C-58: the same markerClash fold as the timed loop (no new row: counts unchanged)
        const clash = markerClash(r.out), extra = clash === '' ? '' : clash + ';';
        const ok = r.status === sp.want && has && extra === '' && pre && r.vline !== null && r.vline.startsWith(sp.verdict);
        row(ok, 'live-drift ' + runId + ': exit ' + r.status + ' (want ' + sp.want + ') marker ' + String(sp.marker) + ' ' + (has ? 'present' : 'ABSENT') + extra +
            (pre ? ', stopped before the clock' : ', REACHED THE CLOCK') + ' verdict ' + (r.vline === null ? '(' + r.nV + ' VERDICT lines)' : JSON.stringify(r.vline.slice(0, 160))) +
            ' (want ' + JSON.stringify(sp.verdict) + ')', ok ? null : r.out);
    } else {
        const n = ctx.log.filter((l) => l.startsWith('HEADER frozen ') && l.endsWith(FROZEN_ONLY_TAIL)).length, want = ctx.spec.frozen.length;
        row(n === want, 'live-drift: n/a (frozen only): HEADER frozen lines ending "' + FROZEN_ONLY_TAIL.slice(5) + '" in this run ' + n + ' (want ' + want + ', C-30)', null);
    }
    // (5) frozen-drift, pre-clock: one byte of the first frozen file flipped as read -> the frozen-sha ANCHOR STOP
    const fdSp = INJECTIONS['frozen-drift'], f0 = ctx.spec.frozen[0];
    const fd = child(ctx, ['--run', runId, '--K', '3'], envWith('frozen-drift'), undefined);
    const fdHas = fdSp.marker.test(fd.out), fdPre = preClock(fd.out);
    const fdNames = fd.out.includes('STOP ANCHOR: frozen-sha ' + f0.frozen + ' sha256 ') && fd.out.includes(' (want ' + f0.sha256.slice(0, 8) + ')');
    // C-58: the same markerClash fold as the timed loop (no new row: counts unchanged)
    const fdClash = markerClash(fd.out), fdExtra = fdClash === '' ? '' : fdClash + ';';
    const fdOk = fd.status === fdSp.want && fdHas && fdExtra === '' && fdNames && fdPre && fd.vline !== null && fd.vline.startsWith(fdSp.verdict);
    row(fdOk, 'frozen-drift ' + f0.frozen + ': exit ' + fd.status + ' (want ' + fdSp.want + ') marker ' + String(fdSp.marker) + ' ' + (fdHas ? 'present' : 'ABSENT') + fdExtra +
        (fdNames ? '' : ', the STOP does not name ' + f0.frozen + ' (want ' + f0.sha256.slice(0, 8) + ')') + (fdPre ? ', stopped before the clock' : ', REACHED THE CLOCK') +
        ' verdict ' + (fd.vline === null ? '(' + fd.nV + ' VERDICT lines)' : JSON.stringify(fd.vline.slice(0, 160))) + ' (want ' + JSON.stringify(fdSp.verdict) + ')', fdOk ? null : fd.out);
    // (6) the judge rows on the tool-owned spec, in-process (verdictOf is pure + reads its own file's sha once)
    for (const [name, ls, want, prefix, inc] of jr) {
        let v;
        try { v = verdictOf(TS, ls); } catch (e) { v = { code: null, reported: '', text: 'verdictOf threw: ' + (e && e.message) }; }
        const ok = v.code === want && v.text.startsWith(prefix) && (inc === null || v.text.includes(inc));
        row(ok, name + ': code ' + v.code + ' (want ' + want + ') verdict ' + JSON.stringify(v.text.slice(0, 160)) + ' (want ' + JSON.stringify(prefix) + (inc === null ? '' : ' with ' + JSON.stringify(inc)) + ')', ok ? null : v.reported + '\n' + v.text);
    }
    // (7) the empty-gated belt (C-14): a spec object built without judgeSpec, gated {} -> code 2 in both dialects, never 0
    if (TS !== null) {
        const cleanLs = synthLog(TS, 'selftest', ['k.js']).lines();
        const bt = verdictOf({ ...TS, gated: {} }, cleanLs), bl = verdictOf({ ...TS, gated: {}, dialect: DIALECT_7E }, cleanLs);
        const ok = bt.code === 2 && bl.code === 2 && bt.text.startsWith('VERDICT NO VERDICT (judge spec) gated is empty') && bl.text.startsWith('VERDICT NO VERDICT (judge spec) gated is empty');
        row(ok, 'judge belt empty gated: code ' + bt.code + ' (tool) / ' + bl.code + ' (' + DIALECT_7E + ') (want 2 / 2) verdict ' + JSON.stringify(bt.text.slice(0, 120)), ok ? null : bt.text + '\n' + bl.text);
    }
    // (8) the consumer's own spec: synthetic logs through a child --verdict-file - (the real exit mapping)
    for (const [name, text, want, prefix, inc] of cr) {
        const r = child(ctx, ['--verdict-file', '-'], envWith(null), text);
        const ok = r.status === want && r.vline !== null && r.vline.startsWith(prefix) && (inc === null || r.vline.includes(inc));
        row(ok, name + ': exit ' + r.status + ' (want ' + want + ') verdict ' + (r.vline === null ? '(' + r.nV + ' VERDICT lines)' : JSON.stringify(r.vline.slice(0, 160))) + ' (want ' + JSON.stringify(prefix) + (inc === null ? '' : ' with ' + JSON.stringify(inc)) + ')', ok ? null : r.out);
    }
    // ---- the timed slot: children on the FIRST gated lane
    for (const [name, lane] of cases) {
        const others = lanes.length - 1;
        const spec = name === null ? { want: 2, marker: null, verdict: 'VERDICT NO VERDICT (run shape)', names: ['rung=' + lane + ' (want ALL)', 'K=3 (want ' + ctx.jspec.K + ')', ...(others > 0 ? ['no RESULT for ' + others + ' lane(s)'] : [])] } : INJECTIONS[name];
        const k = spec.K ?? 3;
        const r = child(ctx, ['--run', lane, '--K', String(k)], envWith(name), undefined);
        const has = spec.marker === null ? !/^(STOP|CRASH) /m.test(r.out) : spec.marker.test(r.out);
        let extra = '';
        if (spec.absent !== undefined) for (const s of [].concat(spec.absent)) if (r.out.includes(s)) extra += ' ' + JSON.stringify(s) + ' PRESENT;';
        if (name === null) {
            // fix3 (re-review B1): the clean child's AB really ran at B's reps (RESULT reps=A:a,B:b,AB:b when a != b)
            const rl = r.out.split('\n').find((l) => l.startsWith('RESULT lane=' + lane + ' '));
            const rm = rl === undefined ? null : /^A:(\d+),B:(\d+)(?:,AB:(\d+))?$/.exec(field(rl, 'reps') || '');
            if (rm === null) extra += ' RESULT reps field absent or unparsed;';
            else if (rm[1] !== rm[2] ? rm[3] !== rm[2] : rm[3] !== undefined) extra += ' RESULT reps=' + field(rl, 'reps') + ' (want ' + (rm[1] !== rm[2] ? ',AB:' + rm[2] + ' at the end' : 'no AB') + ');';
        }
        // round 0 really was skewed (WARM AA/A >= WS_MIN), and the counted AA holds exactly K values (C-62 (4): K = 3), each
        // < WS_MIN (C-79 branch E (C-96); the median band is the AA-DRIFT VOID required absent); checked on the child's own
        // output (it prints RAW; an ok row echoes no RAW to the parent)
        if (name === 'warm-skew') extra += warmSkewWhy(r.out, lane, k);
        // U8 (C-37): one real child line matched by >= 2 INJECTIONS markers fails this row (no new row: counts unchanged)
        const clash = markerClash(r.out);
        if (clash !== '') extra += clash + ';';
        const ok = r.status === spec.want && has && extra === '' && r.vline !== null && r.vline.startsWith(spec.verdict) && !r.vline.includes('verdictOf crashed') &&
            (spec.names === undefined || spec.names.every((s) => r.vline.includes(s)));
        row(ok, (name === null ? 'clean' : name) + ' ' + lane + ' K=' + k + ': exit ' + r.status + ' (want ' + spec.want + ') ' +
            (spec.marker === null ? 'no STOP / CRASH ' + (has ? 'ok' : 'VIOLATED') : 'marker ' + String(spec.marker) + ' ' + (has ? 'present' : 'ABSENT')) + extra +
            ' verdict ' + (r.vline === null ? '(' + r.nV + ' VERDICT lines)' : JSON.stringify(r.vline.slice(0, 200))) + ' (want ' + JSON.stringify(spec.verdict) + ')', ok ? null : r.out);
        // the replayed RESULT / VOID line of an injection child is printed even on ok, so its numbers stay in the log (B18)
        if (ok) for (const l of r.out.split('\n')) if (/^(RESULT|STOP|WARM|VOID) /.test(l)) say(ctx, 'SELFTEST   ' + l.slice(0, 460));
    }
    if (l0 === undefined) { bad++; say(ctx, 'SELFTEST no gated lane in the spec -> FAIL'); }
    if (jr.length !== JUDGE_ROWS - 1 || cr.length !== 3) { bad++; say(ctx, 'SELFTEST rows built: judge ' + jr.length + ' + the belt (want ' + (JUDGE_ROWS - 1) + ' + 1), consumer ' + cr.length + ' (want 3) -> FAIL'); }
    if (ran !== total) { bad++; say(ctx, 'SELFTEST ran ' + ran + ' of ' + total + ' cases -> FAIL'); }
    say(ctx, 'SELFTEST ran ' + ran + ' of ' + total + ' (untimed ' + untimed + ', timed ' + (untimedOnly ? 'not run: --selftest-untimed' : cases.length) + ')');
    say(ctx, 'SELFTEST ' + (bad === 0 ? 'all ok' : bad + ' FAIL'));
    return bad === 0 ? 0 : 1;
}

// ---------------------------------------------------------------- main (ab-gate :1218-1276)
/** One run (ab-proto main() after parseCli): `o` = the checked options, every line goes through ctx. */
async function main(ctx, o) {
    const inject = process.env[INJECT_ENV] === undefined ? null : process.env[INJECT_ENV];   // read per run
    // C-100: any value, the empty string included, before the gate file loads
    if (o.verdictFile !== null && inject !== null) stop('CLI', INJECT_ENV + ' must be unset for --verdict-file (got ' + JSON.stringify(inject) + ')');
    await loadSpec(ctx, o.laneFile, inject);
    if (o.verdictFile !== null) return verdictFile(ctx, o.verdictFile);
    // M31: the host fields the HEADER rung= / PROV lines print are checked before any of them (fail closed, pre-clock)
    const qh = process.env.QUIET_LOCK_HOST;
    if (qh !== undefined && qh !== '' && !/^\S+$/.test(qh)) stop('CLI', 'QUIET_LOCK_HOST ' + JSON.stringify(qh) + ' must be one token with no whitespace (the PROV quiet-lock field)');
    const cpus = os.cpus();
    if (!Array.isArray(cpus) || cpus.length === 0 || cpus[0] === null || typeof cpus[0] !== 'object' || typeof cpus[0].model !== 'string' || cpus[0].model === '') stop('HARNESS', 'os.cpus() gives no cpu model (the HEADER rung= cpu field)');
    armNatives();
    if (o.selftest || o.selftestUntimed === true) return selftest(ctx, o.selftestUntimed === true);
    if (inject !== null && !Object.hasOwn(INJECTIONS, inject)) stop('CLI', INJECT_ENV + ' unknown: ' + inject);
    if (inject !== null && o.oracleOnly) stop('CLI', INJECT_ENV + ' is for timed runs only');
    // C-4 / C-19: no --K = the declared K; C is always the declared C (the judge checks both against the declared values)
    const K = o.K === null ? ctx.jspec.K : o.K, C = ctx.jspec.C;
    const sel = laneSelection(ctx, o.run);
    floorSweep(ctx, sel, K);   // C-59: every workFloor pair checked before loadSources, HEADER, gcControl and any clock read
    // C-83 Q-FX2-FOLD (a): pre-clock fold probe, buildLane once per selected lane (kept for P-9 below; make() runs twice per run)
    const pre = new Map();
    for (const l of ctx.spec.lanes) if (sel.includes(l.id)) pre.set(l.id, buildLane(l));
    const SRC = loadSources(ctx, inject);
    for (const L of pre.values()) reachProbe(L, SRC);   // C-77 P-9 + C-70 M17: every selected lane, pre-clock, before the HEADER
    pre.clear();   // C-85 A52: the pre-built lanes (data, records) are not kept past the probe; the lane loop builds its own
    const runName = o.run === 'ALL' ? 'ALL' : sel.join(',');   // M18: rung=ALL only for a literal --run ALL (or --oracle-only's default)
    say(ctx, 'HEADER rung=' + runName + (o.oracleOnly ? ' ORACLE-ONLY (no clock)' : ' TIMED') + ' node ' + process.version + ' arch ' + process.arch + ' v8 ' + process.versions.v8 +
        ' cpu ' + os.cpus()[0].model + ' K=' + K + ' C=' + C + ctx.jspec.shape.map(([k, v]) => ' ' + k + '=' + v).join('') + ' inject=' + inject);
    say(ctx, 'HEADER spec ' + ctx.spec.name + ' lane-file ' + ctx.laneFile + ' lane-sha256=' + ctx.laneSha + ' transform=' + ctx.transformed.join(',') +
        ' | tool ' + ME + ' sha256 ' + createHash('sha256').update(readFileSync(ME)).digest('hex').slice(0, 8));
    for (const f of ctx.spec.frozen) say(ctx, 'HEADER frozen ' + f.name + ' ' + f.frozen + ' sha256 ' + f.sha256.slice(0, 8) + ' ok; ' + (ownOpt(f, 'live') === undefined ? 'live not bound (frozen only)' : 'live ' + f.live + ' byte-identical -- ok (AB-G2)'));
    say(ctx, 'HEADER columns: A = base kernel, B = candidate, AA = A twin (fresh compilation), SLOW = A + spin at the A anchor, AB = A twin (fresh compilation) timed at B\'s reps, present only when B\'s reps differ from A\'s (then B/AB and wordAB are printed; else n/a); K + 1 rounds per window, round 0 a warm round discarded from every column (WARM line); flags ' + argvText(process.execArgv));
    for (const l of ctx.spec.lanes) say(ctx, 'HEADER lane ' + l.id + ' A=' + l.A.source + ' B=' + l.B.source + ' ops=' + l.ops + ' minWindow=' + l.minWindow + ' spin=' + l.spin + ' recLen=' + l.recLen);
    say(ctx, 'HEADER rule: per OS, PASS = every gated lane reads its GATED word with its controls valid (aa median in [' + AA_LO + ', ' + AA_HI + '], slow median > ' + SLOW_MED +
        ' and q1 > ' + SLOW_Q1 + ', B/AB (B against AB = A at B\'s reps) reading the same word as B/A when B\'s reps differ from A\'s (else REPS-DRIFT; ab = AB / A is REPORTED, no band; equal reps print ab, B/AB, wordAB = n/a), bop A, B, AA, SLOW (+ AB when present) each in [0, 1/64), all finite); FINDING = a clean gated lane reads another word (even with other gated lanes VOID); NO VERDICT = any VOID or missing gated lane, a wrong run shape (one HEADER rung=ALL TIMED with K=' + ctx.jspec.K + ' C=' + ctx.jspec.C + ' and the shape fields, inject=null, one HEADER spec line with this lane file\'s lane-sha256 and transform=, one PROV start / end, one RESULT per lane) or any STOP / CRASH. Tier scope: run() of every column and the tool\'s timedRounds were in TurboFan; a kernel entry that is not inlined into run() is not tier-checked. NO VERDICT is never a PASS.');
    say(ctx, 'HEADER GATED ' + Object.keys(ctx.spec.gated).map((id) => id + '=' + ctx.spec.gated[id]).join(' ') + '; every other lane REPORTED');
    provenance(ctx, 'start');
    if (!o.oracleOnly) await gcControl(ctx);
    if (!o.oracleOnly) armTimed(inject);   // C-23: once per timed run, after the gc-window control, before any lane
    const rows = [];
    for (const l of ctx.spec.lanes) {
        if (!sel.includes(l.id)) continue;
        const L = buildLane(l);
        const cols = makeCols(L, inject, SRC);
        rows.push(o.oracleOnly ? oracleLane(ctx, L, cols, K) : await runLane(ctx, L, cols, K, inject));
    }
    if (rows.length === 0) stop('CLI', 'no lane selected');
    // C-20 / C-76 (M7): the gate's cross-lane controls (timed runs only) see deep-frozen copies of the rows and run before
    // PROV end, so a log with their STOP never reads as complete; stop() -> STOP HARNESS -> NO VERDICT. They are synchronous:
    // a returned Promise gets a no-op rejection handler (its late rejection must not kill a runGate host), then the STOP
    if (!o.oracleOnly && ownOpt(ctx.spec, 'harnessControls') !== undefined) {
        const r = ctx.spec.harnessControls(freezeDeep(copyDeep(rows, new Map(), false), new Set()), (msg) => stop('HARNESS', msg));
        if (r instanceof Promise) r.catch(() => {});
        if (r !== undefined) stop('HARNESS', 'harnessControls must be synchronous (it returned ' + (r === null ? 'null' : typeof r) + ', want undefined)');
    }
    provenance(ctx, 'end');
    if (o.oracleOnly) {
        const code = rows.some((x) => x.gated && x.voids.length > 0) ? 2 : 0;
        let ops = 0;
        for (const x of rows) ops += x.ops;
        say(ctx, 'ORACLE-ONLY ' + runName + ': lanes=' + rows.length + ' records-checked=' + ops + ' -> ' + (code === 0 ? 'clean' : 'VOID on a gated lane'));
        return code;
    }
    const v = verdictOf(ctx.jspec, ctx.log.slice());
    say(ctx, v.reported);
    say(ctx, v.text);
    return v.code;
}

/** ab-proto :1132-1139 (the STOP / CRASH handler), per run: the STOP / CRASH line, then the judge's verdict of this run's
 *  log so far (or "no spec loaded"); the run returns 1. Never touches process.exitCode. */
async function guarded(ctx, body) {
    try {
        return await body();
    } catch (e) {
        const head = e instanceof Stop ? 'STOP ' + e.reason : 'CRASH';
        say(ctx, e instanceof Stop ? 'STOP ' + e.reason + ': ' + e.message : 'CRASH ' + (e && e.stack));
        let text;
        if (ctx.jspec === null) text = 'VERDICT NO VERDICT (' + head + ') no spec loaded';
        else { try { text = verdictOf(ctx.jspec, ctx.log.slice()).text; } catch (e2) { text = 'VERDICT NO VERDICT (' + head + ') verdictOf crashed: ' + (e2 && e2.message); } }
        say(ctx, text);
        return EXIT.STOP;
    }
}
const RUN_OPTS = ['run', 'K', 'oracleOnly', 'out'];
/** runGate(gateFile, { run, K, oracleOnly, out }) -> Promise<0|1|2|3> (EXIT). gateFile: a path (relative = against the cwd).
 *  run: 'ALL' or comma-separated lane ids; K: 1..51 (default = the declared K; any other K is a research run, NO VERDICT);
 *  oracleOnly: no clock; out: { write(s) } (default process.stdout), every printed line goes to out.write(line + '\n').
 *  A bad option is STOP CLI (exit 1, printed); only an `out` without write(s) throws (there is nowhere to print). */
export async function runGate(gateFile, opts) {
    const o = opts === undefined ? {} : opts;
    const out = o !== null && typeof o === 'object' && Object.hasOwn(o, 'out') && o.out !== undefined ? o.out : process.stdout;
    if (out === null || (typeof out !== 'object' && typeof out !== 'function') || typeof out.write !== 'function') throw new TypeError('runGate: out must be an object with a write(s) method');
    const ctx = newCtx(out);
    return guarded(ctx, () => {
        if (o === null || typeof o !== 'object' || Array.isArray(o) || (Object.getPrototypeOf(o) !== Object.prototype && Object.getPrototypeOf(o) !== null) || Object.getOwnPropertySymbols(o).length !== 0) stop('CLI', 'runGate: options must be a plain object');
        for (const k of Object.keys(o)) if (!RUN_OPTS.includes(k)) stop('CLI', 'runGate: unknown option ' + k + didYouMean(k, RUN_OPTS));
        if (typeof gateFile !== 'string' || gateFile === '') stop('CLI', 'runGate: gateFile must be a non-empty path string');
        const run = Object.hasOwn(o, 'run') ? o.run : undefined, K = Object.hasOwn(o, 'K') ? o.K : undefined, oracleOnly = Object.hasOwn(o, 'oracleOnly') ? o.oracleOnly : undefined;   // own keys only
        if (run !== undefined && typeof run !== 'string') stop('CLI', 'runGate: run must be a string (ALL or lane ids)');
        if (oracleOnly !== undefined && typeof oracleOnly !== 'boolean') stop('CLI', 'runGate: oracleOnly must be a boolean');
        const opt = finishOpts({ laneFile: gateFile, run: run === undefined ? null : run, K: K === undefined ? null : K, kGiven: K !== undefined,
            selftest: false, selftestUntimed: false, oracleOnly: oracleOnly === true, verdictFile: null });
        return main(ctx, opt);
    });
}
/** The CLI: argv as ab-proto's (incl. --selftest and --verdict-file), printed to process.stdout. */
function cli(argv) {
    const ctx = newCtx(process.stdout);
    return guarded(ctx, () => main(ctx, parseCli(argv)));
}
function isMain() {
    try { return typeof process.argv[1] === 'string' && realpathSync(process.argv[1]) === realpathSync(ME); } catch (e) { return false; }
}
// the ONLY place in this file that sets process.exitCode
// C-76 (M6): the exit code is STOP until cli() settles. This listener turns an exit before that (an unsettled top-level
// await or process.exit in the gate file) into STOP, and restores a settled nonzero code hijacked to 0 (or to a multiple of
// 256, which the OS reads as 0) by a gate's beforeExit; any other observed code stays (a late uncaught throw stays nonzero).
// Not covered: a gate's own later `exit` listener, or removeAllListeners('exit') + process.exit(0), still ends 0.
if (isMain()) {
    let settled = null;   // the settled exit code of cli(), null until it settles
    process.exitCode = EXIT.STOP;
    process.on('exit', (code) => {
        if (settled === null) {
            process.exitCode = EXIT.STOP;
            process.stderr.write('STOP HARNESS: the run never settled: the process ended before a verdict (an unsettled top-level await or a process.exit in the gate file?)\n');
        } else if (settled !== EXIT.PASS && (Number(code) & 255) === 0) process.exitCode = settled;
    });
    cli(process.argv.slice(2)).then((c) => { process.exitCode = settled = c; }, (e) => { process.stderr.write('CRASH ' + (e && e.stack) + '\n'); process.exitCode = settled = EXIT.STOP; });
}
