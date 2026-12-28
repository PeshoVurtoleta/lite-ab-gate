// test/judge.fx4.retention.test.mjs -- FX-4 group A H1a (plan-FX4A-v1 ASSERTION A5). MIT (c) Zahary Shinikchiev. DETERMINISTIC (counts, no timing).
// Split from judge.fx4.test.mjs: needs @zakkster/lite-leak and gc, so it is not a mutant-killer row suite. Own copy of the log builder (with the FX-4 producer lines).
// Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js). gc comes from --expose-gc or a v8 flag + vm context; if neither works
// the rows are `todo` and torture (node --expose-gc test/torture.mjs) owns retention.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import v8 from 'node:v8';
import vm from 'node:vm';
import { createLeakTracker, createOwnerCascadeOrphanKernel } from '@zakkster/lite-leak';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const { judgeSpec, verdictOf } = await import(pathToFileURL(TOOL).href);

const SHA = 'ab'.repeat(32);
const K = 11, C = 3;
const IDS = ['x:w', 'x:r'];
const GATED = { 'x:w': 'WITHIN' };
const SHAPE = [['ops', '64,64,64,64'], ['minWindow', '8,8,8,8']];
const SPEC = () => judgeSpec({ laneIds: IDS, gated: GATED, shape: SHAPE, K, C, laneSha: SHA });
const WITHIN = '1.000[0.990..1.010]';
const BOP4 = 'A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000';
const rawK = (v, n = K) => new Array(n).fill(v).join(',');
// FX-4B (C-75): the judged tool's own sha256 prefix, computed HERE from the file under test (never the tool's ownSha8 / synthLog)
const OWN8 = createHash('sha256').update(readFileSync(TOOL)).digest('hex').slice(0, 8);
const TOOL_TAIL = ' | tool /tmp/ABGate.js sha256 ' + OWN8;
const GATED_LINE = 'HEADER GATED x:w=WITHIN; every other lane REPORTED';
// FX-4B (C-74) RAW by construction, never a computed quantile: K=11 sorted values = 4 x q1, 3 x med, 4 x q3, so a type-7
// quantile at h = 10p reads s[2..3] = q1 (p=.25), s[5] = med, s[7..8] = q3 (p=.75) exactly. lay(q1, med, q3) -> the 11 tokens.
const lay = (q1, med, q3) => [q1, q1, q1, q1, med, med, med, q3, q3, q3, q3].join(',');
// a RESULT stat text m[q1..q3] (3 decimals) -> its RAW column by the layout above; any other text (NaN, out of order, k != K) -> the old fill
const STAT_RE = /^(-?\d+\.\d+)\[(-?\d+\.\d+)\.\.(-?\d+\.\d+)\]$/;
const rawFor = (t, fill, k) => { const m = STAT_RE.exec(t); if (k !== K || m === null || !(Number(m[2]) <= Number(m[1]) && Number(m[1]) <= Number(m[3]))) return rawK(fill, k); return lay(Number(m[2]).toFixed(4), Number(m[1]).toFixed(4), Number(m[3]).toFixed(4)); };
const T_START = '2026-11-27T10:00:00.000Z', T_END = '2026-11-27T10:00:01.000Z';
const PROV = (w, t) => 'PROV ' + w + ' ' + t + ' load 1.00 1.00 1.00 busy-node [] quiet-lock quiet';

const FROZEN_LINE = (n) => 'HEADER frozen ' + n + ' /tmp/frozen/' + n + ' sha256 abababab ok; live not bound (frozen only)';
const CONTROL_LINE = 'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok';
const SETTLE_OK = (id) => 'SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes';
const WINDOW_OK = (id) => 'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0';
const asList = (v) => (v === null ? [] : Array.isArray(v) ? v : [v]);

// o: head, spec, gatedLines[] (default one HEADER GATED x:w=WITHIN line, after HEADER frozen), gated (lane -> word map for the (gated) label), provS, provE, extra[] (after PROV end), voids[] (before PROV end), frozen[] (default one k.js line), control (default one line; null = none; array = lines),
// patch{ lane: { res, raw, warmLine, A, B, ba, word, bm, aa, slow, bop, win, reps, spin, tail, settle, window } } (settle / window: a line, an array, or null = none), k (RAW width)
function makeLog(o = {}) {
    const out = [
        o.head ?? 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null',
        o.spec ?? 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity' + TOOL_TAIL,
    ];
    out.push(...(o.frozen ?? [FROZEN_LINE('k.js')]));
    out.push(...(o.gatedLines ?? [GATED_LINE]));
    out.push(o.provS ?? PROV('start', T_START));
    out.push(...(o.control === undefined ? [CONTROL_LINE] : asList(o.control)));
    for (const id of IDS) {
        const p = (o.patch && o.patch[id]) || {};
        const k = o.k ?? K;
        out.push(...(p.settle === undefined ? [SETTLE_OK(id)] : asList(p.settle)));
        out.push(...(p.window === undefined ? [WINDOW_OK(id)] : asList(p.window)));
        out.push(p.res ?? ('RESULT lane=' + id + ((o.gated ?? GATED)[id] ? ' (gated)' : ' (reported)') +
            ' A=' + (p.A ?? '1.00[1.00..1.00]') + ' B=' + (p.B ?? '1.00[1.00..1.00]') + ' ns/op' +
            ' B/A=' + (p.ba ?? WITHIN) + ' word=' + (p.word ?? 'WITHIN') +
            ' B-A=' + (p.bm ?? '0.00[0.00..0.00]ns') +
            ' aa=' + (p.aa ?? '1.000[0.990..1.010]') + ' slow=' + (p.slow ?? '2.000[1.900..2.100]') +
            ' ab=n/a B/AB=n/a wordAB=n/a bop=' + (p.bop ?? BOP4) +
            ' win=' + (p.win ?? '8') + ' reps=' + (p.reps ?? 'A:1,B:1') + ' spin=' + (p.spin ?? '16') +
            ' warm=1' + (p.tail ?? '')));
        out.push(p.raw ?? ('RAW lane=' + id + ' B/A=' + rawFor(p.ba ?? WITHIN, '1.0000', k) + ' AA=' + rawFor(p.aa ?? '1.000[0.990..1.010]', '1.0000', k) + ' SLOW=' + rawFor(p.slow ?? '2.000[1.900..2.100]', '2.0000', k)));
        out.push(p.warmLine ?? ('WARM lane=' + id + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0000 AA/A=1.0000 SLOW/A=2.0000'));
    }
    if (o.voids) out.push(...o.voids);
    out.push(o.provE ?? PROV('end', T_END));
    if (o.extra) out.push(...o.extra);
    return out;
}
const win = (id, bytes, scav = '0') => 'WINDOW lane=' + id + ' tool-bytes=' + bytes + ' scavenges=' + scav;

// ---- A5 retention ------------------------------------------------------------------------------------------------------
// Expected code 2 on both logs comes from A1 (tool-bytes=99999 / the neon-5c tail without VOID lines); on the frozen pre-FX4 build both read 0,
// so the two retention rows are red there (B1 landed; the todo is removed).
let gcFn = typeof globalThis.gc === 'function' ? globalThis.gc : null;
if (gcFn === null) { try { v8.setFlagsFromString('--expose-gc'); gcFn = vm.runInNewContext('gc'); } catch { gcFn = null; } }
const LOGS = [
    ['the tool-bytes=99999 log', 2, () => makeLog({ patch: { 'x:w': { window: win('x:w', '99999') } } })],
    ['the neon-5c log (x:r tail [LOW-WORK foo; NAN A], no VOID lines)', 2, () => makeLog({ patch: { 'x:r': { tail: ' VOID=[LOW-WORK foo; NAN A]' } } })],
    // FX-4B A5 (plan-FX4B-v1): a C-74 mismatch (RAW B/A med 1.0006 under a 1.000 print; layout 4 x q1, 3 x med, 4 x q3 -> code 2 per A1)
    // and a foreign-sha PASS (tool sha deadbeef -> code 0 with the C-75 note per A2); on the pre-FX4B build the first reads 0 (red there)
    ['the FX-4B C-74 mismatch log (RAW B/A med 1.0006 vs B/A=1.000)', 2, () => makeLog({ patch: { 'x:w': { raw: 'RAW lane=x:w B/A=' + lay('0.9900', '1.0006', '1.0100') +
        ' AA=' + lay('0.9900', '1.0000', '1.0100') + ' SLOW=' + lay('1.9000', '2.0000', '2.1000') } } })],
    ['the FX-4B foreign-sha PASS log (tool sha deadbeef)', 0, () => makeLog({ spec: 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity | tool /tmp/ABGate.js sha256 deadbeef' })],
    // FX-6J (A9): an element holding LF (J4) and a RESULT line with no lane= head (J6) are run shape -> 2; both read 0 on the
    // pre-FX6J build, so these two rows are red there
    ['the FX-6J LF-element log', 2, () => { const L = makeLog(); L.splice(1, 0, 'HEADER note\nSTOP ORACLE: forged'); return L; }],
    ['the FX-6J stray `RESULT corrupted` log', 2, () => makeLog({ voids: ['RESULT corrupted'] })],
];
for (const [name, want, mk] of LOGS) {
    test('A5 retention: 10 cycles x 1,000 verdictOf on ' + name + ' = code ' + want + ' every call, tracker.size() === 0 after each cycle',
        { todo: gcFn === null ? 'torture (node --expose-gc) owns it: no gc available here' : false }, async () => {
            assert.ok(gcFn !== null, 'gc unavailable');
            const lines = mk();
            const spec = SPEC();
            if (want === 0) { const v0 = verdictOf(spec, lines); assert.ok(v0.text.includes('| tool deadbeef (judge '), v0.text); }
            const tracker = createLeakTracker({ name: 'fx4-judge', onLeak: () => {}, onWarning: () => {} });
            tracker.registerKernel(createOwnerCascadeOrphanKernel());
            const cycle = (c) => {
                let bad = 0;
                for (let i = 0; i < 1000; i++) {
                    const v = verdictOf(spec, lines);
                    if (v.code !== want) bad++;
                    tracker.track(v, null, 'v#' + c + ':' + i);
                }
                return bad;
            };
            for (let c = 0; c < 10; c++) {
                assert.equal(cycle(c), 0, 'cycle ' + c + ': a verdictOf call did not read code ' + want);
                for (let a = 0; a < 20 && tracker.size() > 0; a++) { gcFn(); await new Promise((r) => setTimeout(r, 20)); }
                assert.equal(tracker.size(), 0, 'cycle ' + c + ' retained results');
            }
        });
}
test('A5 control: results kept in an array are seen by the tracker (size() > 0)', { todo: gcFn === null ? 'needs gc' : false }, async () => {
    assert.ok(gcFn !== null, 'gc unavailable');
    const tracker = createLeakTracker({ name: 'fx4-judge-keep', onLeak: () => {}, onWarning: () => {} });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    const kept = [];
    const lines = makeLog();
    for (let i = 0; i < 50; i++) { const v = verdictOf(SPEC(), lines); kept.push(v); tracker.track(v, null, 'k#' + i); }
    gcFn(); await new Promise((r) => setTimeout(r, 20));
    assert.equal(tracker.size(), 50);
    kept.length = 0;
});
