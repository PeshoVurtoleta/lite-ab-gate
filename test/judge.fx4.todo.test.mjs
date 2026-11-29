// test/judge.fx4.todo.test.mjs -- FX-3 H1 round 3: the neon cross-audit rows owned by unit FX-4 (plan-FX3-v1 TASK 6). MIT (c) Zahary Shinikchiev.
// Every row is `todo: 'FX-4'` (neon-4a/4b/4c = M9 numeric sanity, 7b = tool sha in HEADER spec, 5c = tail vs VOID-line cross-check, VOIDXCHK).
// FX-4 turns them into real rows (removes the todo) when it lands. Expected codes come from the audit findings, not from the tool.
// Tool under test: env AB_GATE_TOOL. Own copy of the log builder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
        o.provS ?? PROV('start', T_START),
    ];
    for (const id of IDS) {
        const p = (o.patch && o.patch[id]) || {};
        const k = o.k ?? K;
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
    out.push(o.provE ?? PROV('end', T_END));
    if (o.extra) out.push(...o.extra);
    return out;
}
const judge = (o, spec) => verdictOf(spec ?? SPEC(), makeLog(o));
const tailR = (t) => ({ patch: { 'x:r': { tail: t } } });
const LOW = ' VOID=[LOW-WORK win=8 below floor]';
const SLOWER_W = { 'x:w': { ba: '1.500[1.490..1.510]', word: 'SLOWER' } };

// ---- FX-4 owned (todo): the neon cross-audit rows this unit does not fix -----------------------------------------------
const FX4 = 'FX-4';
test('neon-4a inverted quartiles on x:w (B/A=1.500[2.000..0.100]) read 2', { todo: FX4 }, () => {
    const v = judge({ patch: { 'x:w': { ba: '1.500[2.000..0.100]', word: 'SLOWER' } } }); assert.equal(v.code, 2, v.text);
});
test('neon-4b negative B/A on x:w (word=FASTER) reads 2', { todo: FX4 }, () => {
    const v = judge({ patch: { 'x:w': { ba: '-1.000[-2.000..-0.500]', word: 'FASTER' } } }); assert.equal(v.code, 2, v.text);
});
test('neon-4c negative ns/op on x:w reads 2', { todo: FX4 }, () => {
    const v = judge({ patch: { 'x:w': { A: '-5.00[-6.00..-4.00]', B: '-5.00[-6.00..-4.00]' } } }); assert.equal(v.code, 2, v.text);
});
test('neon-7b minimal HEADER spec (no tool sha) reads 2', { todo: FX4 }, () => {
    const v = judge({ spec: 'HEADER spec bogus lane-sha256=' + SHA + ' transform=fake:identity,fake:edited' }); assert.equal(v.code, 2, v.text);
});
test('neon-5c x:r NaN stats with tail VOID=[LOW-WORK foo; NAN A] and no VOID line (tail vs VOID-line cross-check) read 2', { todo: FX4 }, () => {
    const nan = 'NaN[NaN..NaN]';
    const v = judge({ patch: { 'x:r': { A: nan, ba: nan, word: 'NONE', bm: nan + 'ns', aa: nan, slow: nan, tail: ' VOID=[LOW-WORK foo; NAN A]' } } });
    assert.equal(v.code, 2, v.text);
});
