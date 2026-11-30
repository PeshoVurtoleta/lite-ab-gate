// test/judge.fx4.retention.test.mjs -- FX-4 group A H1a (plan-FX4A-v1 ASSERTION A5). MIT (c) Zahary Shinikchiev. DETERMINISTIC (counts, no timing).
// Split from judge.fx4.test.mjs: needs @zakkster/lite-leak and gc, so it is not a mutant-killer row suite. Own copy of the log builder (with the FX-4 producer lines).
// Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js). gc comes from --expose-gc or a v8 flag + vm context; if neither works
// the rows are `todo` and torture (node --expose-gc test/torture.mjs) owns retention.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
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
const T_START = '2026-11-27T10:00:00.000Z', T_END = '2026-11-27T10:00:01.000Z';
const PROV = (w, t) => 'PROV ' + w + ' ' + t + ' load 1.00 1.00 1.00 busy-node [] quiet-lock quiet';

const FROZEN_LINE = (n) => 'HEADER frozen ' + n + ' /tmp/frozen/' + n + ' sha256 abababab ok; live not bound (frozen only)';
const CONTROL_LINE = 'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok';
const SETTLE_OK = (id) => 'SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes';
const WINDOW_OK = (id) => 'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0';
const asList = (v) => (v === null ? [] : Array.isArray(v) ? v : [v]);

// o: head, spec, provS, provE, extra[] (after PROV end), voids[] (before PROV end), frozen[] (default one k.js line), control (default one line; null = none; array = lines),
// patch{ lane: { res, raw, warmLine, A, B, ba, word, bm, aa, slow, bop, win, reps, spin, tail, settle, window } } (settle / window: a line, an array, or null = none), k (RAW width)
function makeLog(o = {}) {
    const out = [
        o.head ?? 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null',
        o.spec ?? 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity | tool /tmp/ABGate.js sha256 1d4d4255',
    ];
    out.push(...(o.frozen ?? [FROZEN_LINE('k.js')]));
    out.push(o.provS ?? PROV('start', T_START));
    out.push(...(o.control === undefined ? [CONTROL_LINE] : asList(o.control)));
    for (const id of IDS) {
        const p = (o.patch && o.patch[id]) || {};
        const k = o.k ?? K;
        out.push(...(p.settle === undefined ? [SETTLE_OK(id)] : asList(p.settle)));
        out.push(...(p.window === undefined ? [WINDOW_OK(id)] : asList(p.window)));
        out.push(p.res ?? ('RESULT lane=' + id + (GATED[id] ? ' (gated)' : ' (reported)') +
            ' A=' + (p.A ?? '1.00[1.00..1.00]') + ' B=' + (p.B ?? '1.00[1.00..1.00]') + ' ns/op' +
            ' B/A=' + (p.ba ?? WITHIN) + ' word=' + (p.word ?? 'WITHIN') +
            ' B-A=' + (p.bm ?? '0.00[0.00..0.00]ns') +
            ' aa=' + (p.aa ?? '1.000[0.990..1.010]') + ' slow=' + (p.slow ?? '2.000[1.900..2.100]') +
            ' ab=n/a B/AB=n/a wordAB=n/a bop=' + (p.bop ?? BOP4) +
            ' win=' + (p.win ?? '8') + ' reps=' + (p.reps ?? 'A:1,B:1') + ' spin=' + (p.spin ?? '16') +
            ' warm=1' + (p.tail ?? '')));
        out.push(p.raw ?? ('RAW lane=' + id + ' B/A=' + rawK('1.0000', k) + ' AA=' + rawK('1.0000', k) + ' SLOW=' + rawK('2.0000', k)));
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
    ['the tool-bytes=99999 log', () => makeLog({ patch: { 'x:w': { window: win('x:w', '99999') } } })],
    ['the neon-5c log (x:r tail [LOW-WORK foo; NAN A], no VOID lines)', () => makeLog({ patch: { 'x:r': { tail: ' VOID=[LOW-WORK foo; NAN A]' } } })],
];
for (const [name, mk] of LOGS) {
    test('A5 retention: 10 cycles x 1,000 verdictOf on ' + name + ' = code 2 every call, tracker.size() === 0 after each cycle',
        { todo: gcFn === null ? 'torture (node --expose-gc) owns it: no gc available here' : false }, async () => {
            assert.ok(gcFn !== null, 'gc unavailable');
            const lines = mk();
            const spec = SPEC();
            const tracker = createLeakTracker({ name: 'fx4-judge', onLeak: () => {}, onWarning: () => {} });
            tracker.registerKernel(createOwnerCascadeOrphanKernel());
            const cycle = (c) => {
                let bad = 0;
                for (let i = 0; i < 1000; i++) {
                    const v = verdictOf(spec, lines);
                    if (v.code !== 2) bad++;
                    tracker.track(v, null, 'v#' + c + ':' + i);
                }
                return bad;
            };
            for (let c = 0; c < 10; c++) {
                assert.equal(cycle(c), 0, 'cycle ' + c + ': a verdictOf call did not read code 2');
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
