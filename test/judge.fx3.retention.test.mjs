// test/judge.fx3.retention.test.mjs -- FX-3 H1 (plan-FX3-v1 ASSERTION A5). MIT (c) Zahary Shinikchiev. DETERMINISTIC (counts, no timing).
// Split from judge.fx3.test.mjs: needs @zakkster/lite-leak and gc, so it is not a mutant-killer row suite. Own copy of the log builder.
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

// o: head, spec, provS, provE, extra[], patch{ lane: { res, raw, warmLine, A, B, ba, word, bm, aa, slow, bop, win, reps, spin, tail } }, k (RAW width)
function makeLog(o = {}) {
    const out = [
        o.head ?? 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null',
        o.spec ?? 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity | tool /tmp/ABGate.js sha256 1d4d4255',
        // FX-4 (C-73): the producer's HEADER frozen line (one per spec transform= entry), then PROV start, then CONTROL
        ...(o.frozen ?? ['HEADER frozen k.js /tmp/frozen/k.js sha256 abababab ok; live not bound (frozen only)']),
        o.provS ?? PROV('start', T_START),
        ...(o.control ?? ['CONTROL gc-window: empty clean; forced gc flips major (1) -- ok']),
    ];
    for (const id of IDS) {
        const p = (o.patch && o.patch[id]) || {};
        const k = o.k ?? K;
        out.push(...(p.settle ?? ['SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes']), ...(p.window ?? ['WINDOW lane=' + id + ' tool-bytes=0 scavenges=0']));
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
        // VOIDXCHK (C-83): a well-formed RESULT VOID tail gets its matching VOID <KIND> lines (same text, same order), after WARM
        const tm = /^ VOID=\[(.+)\]$/.exec(p.tail ?? '');
        if (tm !== null && p.voids === undefined) for (const t of tm[1].split('; ')) out.push('VOID ' + t.split(' ')[0] + ' lane=' + id + ': ' + t);
        if (p.voids !== undefined) out.push(...p.voids);
    }
    out.push(o.provE ?? PROV('end', T_END));
    if (o.extra) out.push(...o.extra);
    return out;
}
const judge = (o, spec) => verdictOf(spec ?? SPEC(), makeLog(o));
const tailR = (t) => ({ patch: { 'x:r': { tail: t } } });
const LOW = ' VOID=[LOW-WORK win=8 below floor]';
const SLOWER_W = { 'x:w': { ba: '1.500[1.490..1.510]', word: 'SLOWER' } };

// ---- A5 retention ------------------------------------------------------------------------------------------------------
let gcFn = typeof globalThis.gc === 'function' ? globalThis.gc : null;
if (gcFn === null) { try { v8.setFlagsFromString('--expose-gc'); gcFn = vm.runInNewContext('gc'); } catch { gcFn = null; } }
test('A5 retention: 10 cycles x 1,000 verdictOf on N5b = code 3 every call, tracker.size() === 0 after each cycle',
    { todo: gcFn === null ? 'torture (node --expose-gc) owns it: no gc available here' : false }, async () => {
        assert.ok(gcFn !== null, 'gc unavailable');
        const lines = makeLog({ patch: { ...SLOWER_W, 'x:r': { tail: LOW } } });
        const spec = SPEC();
        const tracker = createLeakTracker({ name: 'fx3-judge', onLeak: () => {}, onWarning: () => {} });
        tracker.registerKernel(createOwnerCascadeOrphanKernel());
        const cycle = (c) => {
            let bad = 0;
            for (let i = 0; i < 1000; i++) {
                const v = verdictOf(spec, lines);
                if (v.code !== 3) bad++;
                tracker.track(v, null, 'v#' + c + ':' + i);
            }
            return bad;
        };
        for (let c = 0; c < 10; c++) {
            assert.equal(cycle(c), 0, 'cycle ' + c + ': a verdictOf call did not read code 3');
            for (let a = 0; a < 20 && tracker.size() > 0; a++) { gcFn(); await new Promise((r) => setTimeout(r, 20)); }
            assert.equal(tracker.size(), 0, 'cycle ' + c + ' retained results');
        }
    });
test('A5 control: results kept in an array are seen by the tracker (size() > 0)', { todo: gcFn === null ? 'needs gc' : false }, async () => {
    assert.ok(gcFn !== null, 'gc unavailable');
    const tracker = createLeakTracker({ name: 'fx3-judge-keep', onLeak: () => {}, onWarning: () => {} });
    tracker.registerKernel(createOwnerCascadeOrphanKernel());
    const kept = [];
    const lines = makeLog();
    for (let i = 0; i < 50; i++) { const v = verdictOf(SPEC(), lines); kept.push(v); tracker.track(v, null, 'k#' + i); }
    gcFn(); await new Promise((r) => setTimeout(r, 20));
    assert.equal(tracker.size(), 50);
    kept.length = 0;
});

