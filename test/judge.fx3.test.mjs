// test/judge.fx3.test.mjs -- FX-3 H1 (plan-FX3-v1 TASK 6; ASSERTIONS A1, A2, A3, A5; SPEC C-83 TAILKIND (a), CR NAMED). MIT (c) Zahary Shinikchiev.
// DETERMINISTIC: verdictOf over synthetic strings; no clock, no timing number. Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js).
// Expected values come from the plan ASSERTIONS, never from running the tool. The log builder below is this file's OWN (modeled on the
// neon cross-audit makeLog), never synthLog (LEDGER law 4). Gate: lanes x:w (gated WITHIN) and x:r (reported).
// A1 rows are red on the frozen pre-FX3 build (old code in each row's comment); A3 rows are law-8 boundary rows; neon-4a/b/c, 7b, 5c are
// moved out (a PURE row suite: node: builtins + the tool): A5 retention -> judge.fx3.retention.test.mjs, FX-4 rows -> judge.fx4.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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
// FX-4B (C-75): the HEADER spec tool tail carries the sha256 prefix of the tool under test (TOOL), read here
const OWN8 = createHash('sha256').update(readFileSync(TOOL)).digest('hex').slice(0, 8);
// FX-4B (C-74): n RAW values whose type-7 med / q1 / q3 ARE the RESULT stat text's, by construction (never the tool's quantiles):
// type 7 reads sorted x[floor(h)], x[floor(h) + 1], h = (n - 1) p; so q1 fills x0..x[floor((n-1)/4)+1], q3 x[floor(3(n-1)/4)]..x[n-1],
// med the rest (K = 11: q1 x0..x3 (h = 2.5), med x4..x6 (h = 5), q3 x7..x10 (h = 7.5)). A stat that is not finite med[q1..q3] in
// order -> the pre-FX-4B constant column (fb), where the judge skips the C-74 RAW check or refuses the stat on its own
const blocksOr = (t, n, fb) => {
    const m = /^(\d+\.\d+)\[(\d+\.\d+)\.\.(\d+\.\d+)\]$/.exec(t);
    if (m === null || !(Number(m[2]) <= Number(m[1]) && Number(m[1]) <= Number(m[3]))) return rawK(fb, n);
    const i1 = Math.floor((n - 1) / 4) + 1, i3 = Math.floor(3 * (n - 1) / 4);
    return Array.from({ length: n }, (_, i) => Number(m[i <= i1 ? 2 : i >= i3 ? 3 : 1]).toFixed(4)).join(',');
};
const T_START = '2026-11-27T10:00:00.000Z', T_END = '2026-11-27T10:00:01.000Z';
const PROV = (w, t) => 'PROV ' + w + ' ' + t + ' load 1.00 1.00 1.00 busy-node [] quiet-lock quiet';

// o: head, spec, provS, provE, extra[], patch{ lane: { res, raw, warmLine, A, B, ba, word, bm, aa, slow, bop, win, reps, spin, tail } }, k (RAW width)
function makeLog(o = {}) {
    const out = [
        o.head ?? 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null',
        o.spec ?? 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity | tool /tmp/ABGate.js sha256 ' + OWN8,
        // FX-4 (C-73): the producer's HEADER frozen line (one per spec transform= entry), then PROV start, then CONTROL
        ...(o.frozen ?? ['HEADER frozen k.js /tmp/frozen/k.js sha256 abababab ok; live not bound (frozen only)']),
        ...(o.gatedLine ?? ['HEADER GATED x:w=WITHIN; every other lane REPORTED']),   // FX-4B (C-75): GATED as runGate prints it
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
        out.push(p.raw ?? ('RAW lane=' + id + ' B/A=' + blocksOr(p.ba ?? WITHIN, k, '1.0000') + ' AA=' + blocksOr(p.aa ?? '1.000[0.990..1.010]', k, '1.0000') +
            ' SLOW=' + blocksOr(p.slow ?? '2.000[1.900..2.100]', k, '2.0000')));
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
const beforeEnd = (line, o) => { const l = makeLog(o); l.splice(l.findIndex((x) => x.startsWith('PROV end')), 0, line); return l; };
const judge = (o, spec) => verdictOf(spec ?? SPEC(), makeLog(o));
const tailR = (t) => ({ patch: { 'x:r': { tail: t } } });
const LOW = ' VOID=[LOW-WORK win=8 below floor]';
const SLOWER_W = { 'x:w': { ba: '1.500[1.490..1.510]', word: 'SLOWER' } };

// ---- builder controls: it must be able to say PASS (0), FINDING (3) and NO VERDICT (2) ---------------------------------
test('CONTROL builder: the clean log reads PASS, code 0', () => {
    const v = judge();
    assert.equal(v.code, 0, v.text);
    assert.ok(v.text.startsWith('VERDICT PASS'), v.text);
});
test('CONTROL builder: a wrong-gated x:w SLOWER log reads FINDING, code 3', () => {
    const v = judge({ patch: SLOWER_W });
    assert.equal(v.code, 3, v.text);
    assert.ok(v.text.startsWith('VERDICT FINDING'), v.text);
});
test('CONTROL builder: a log with its x:r RESULT line dropped reads NO VERDICT, code 2', () => {
    const v = verdictOf(SPEC(), makeLog().filter((l) => !l.startsWith('RESULT lane=x:r')));
    assert.equal(v.code, 2, v.text);
});

// ---- A1 teeth (old code on the frozen build in each comment) -----------------------------------------------------------
const A1 = [
    ['N1a extra `VOID  lane=x:w: NOT-TF A#0` (old 0)', () => judge({ extra: ['VOID  lane=x:w: NOT-TF A#0'] }), 2],
    ['N1b `VOID NOT-TF lane=x:w:NOT-TF A#0` (old 0)', () => judge({ extra: ['VOID NOT-TF lane=x:w:NOT-TF A#0'] }), 2],
    ['N1c `VOID NOT-TF lane=ghost: NOT-TF A#0` (old 0)', () => judge({ extra: ['VOID NOT-TF lane=ghost: NOT-TF A#0'] }), 2],
    ['F12 `VOID lane=x:w: NOT-TF A#1` (old 0)', () => judge({ extra: ['VOID lane=x:w: NOT-TF A#1'] }), 2],
    ['N1d x:r tail ` VOID=[]` (old 0)', () => judge(tailR(' VOID=[]')), 2],
    ['N1e x:r tail ` VOID=[a] junk]` (old 0)', () => judge(tailR(' VOID=[a] junk]')), 2],
    ['N4d x:w win=0 spin=0 reps=A:0,B:0 (old 0)', () => judge({ patch: { 'x:w': { win: '0', spin: '0', reps: 'A:0,B:0' } } }), 2],
    ['N4e reps A:2^53,B:2^53+1 (old 0)', () => judge({ patch: { 'x:w': { reps: 'A:9007199254740992,B:9007199254740993' } } }), 2],
    ['N4f reps A:1+309 zeros, B:2+309 zeros (old 0)', () => judge({ patch: { 'x:w': { reps: 'A:1' + '0'.repeat(309) + ',B:2' + '0'.repeat(309) } } }), 2],
    ['N5a x:r tail ` VOID=[LOW-WORK win=8 below floor]` (old 2)', () => judge(tailR(LOW)), 0],
    ['N5b N5a + x:w SLOWER, text VERDICT FINDING wrong-gated=[x:w SLOWER (old 2)',
        () => judge({ patch: { ...SLOWER_W, 'x:r': { tail: LOW } } }), 3, 'VERDICT FINDING wrong-gated=[x:w SLOWER'],
    ['N7a head cpu holding K= / inject= (old 0)', () => judge({ head: 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Fake K=1 C=1 ops=4 minWindow=1 inject=aa-drift K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null' }), 2],
    ['N7c-1 PROV start 12:00 end 10:00 (old 0)', () => judge({ provS: PROV('start', '2026-11-27T12:00:00.000Z'), provE: PROV('end', '2026-11-27T10:00:00.000Z') }), 2],
    ['N7c-2 log reversed (old 0)', () => makeLog().reverse(), 2, null, true],
    ['N7c-3 reversed log and end before start (old 0)', () => makeLog({ provS: PROV('start', '2026-11-27T12:00:00.000Z'), provE: PROV('end', '2026-11-27T10:00:00.000Z') }).reverse(), 2, null, true],
    ['N8b prototype-chain spec with own laneSha (old 0)', () => {
        const sp = Object.create({ laneIds: IDS, gated: GATED, shape: SHAPE, K, C, run: 'ALL' });
        sp.laneSha = SHA;
        return judge({}, sp);
    }, 2],
    ['CR x:r tail ` VOID=[LOW-WORK a\\rb]` + matching VOID line (old 0)', () => judge({ patch: { 'x:r': { tail: ' VOID=[LOW-WORK a\rb]' } }, extra: ['VOID LOW-WORK lane=x:r: LOW-WORK a\rb'] }), 2, 'hold a CR'],
];
for (const [name, mk, code, frag, raw] of A1) {
    test('A1 ' + name, () => {
        const r = mk();
        const v = Array.isArray(r) ? verdictOf(SPEC(), r) : r;
        assert.equal(v.code, code, v.text);
        if (frag) assert.ok(v.text.includes(frag), 'want ' + JSON.stringify(frag) + ' in ' + v.text);
        void raw;
    });
}
test('A1 N8a {...SPEC(),K:1,C:1} with a K=1 head + 1-value RAW, text (judge spec) (old 0)', () => {
    const head = 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=1 C=1 ops=64,64,64,64 minWindow=8,8,8,8 inject=null';
    const v = verdictOf({ ...SPEC(), K: 1, C: 1 }, makeLog({ head, k: 1 }));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('(judge spec)'), v.text);
});

// ---- text-killer rows (law 4: a code-only row cannot see a reason swap or a masked branch) ----------------------------------
// each VOID line sits BEFORE PROV end, where the tool prints it, so the PROV-order rule cannot mask the VOID-line grammar branches.
test('X3a (preVoid in laneStateG) gated x:w tail ` VOID=[LOW-WORK bop=x]` + its VOID line reads the exact not-clean text', () => {
    const v = verdictOf(SPEC(), beforeEnd('VOID LOW-WORK lane=x:w: LOW-WORK bop=x', { patch: { 'x:w': { tail: ' VOID=[LOW-WORK bop=x]', voids: [] } } }));   // voids: [] = the beforeEnd line below is its VOID line (VOIDXCHK)
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.startsWith('VERDICT NO VERDICT (gated lane not clean) not-clean=[x:w VOID(LOW-WORK) + VOID-line(LOW-WORK)] gated-clean=0/1'), v.text);
    assert.ok(!v.text.includes('(run shape)'), v.text);
});
test('X3d (string reps in warmShape) reps A:2^53,B:2^53+1 names the C-47 reps-differ reason', () => {
    const v = judge({ patch: { 'x:w': { reps: 'A:9007199254740992,B:9007199254740993' } } });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.startsWith('VERDICT NO VERDICT (run shape)'), v.text);
    assert.ok(v.text.includes('RESULT lane=x:w ab=n/a with reps A:9007199254740992,B:9007199254740993 (C-47'), v.text);
});
for (const [name, line] of [['X3g-1 double space', 'VOID  lane=x:w: NOT-TF A#0'], ['X3g-2 no space after lane colon', 'VOID NOT-TF lane=x:w:NOT-TF A#0']]) {
    test(name + ': `' + line + '` before PROV end reads (run shape) off grammar', () => {
        const v = verdictOf(SPEC(), beforeEnd(line));
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.startsWith('VERDICT NO VERDICT (run shape)'), v.text);
        assert.ok(v.text.includes('1 VOID line(s) off grammar ' + JSON.stringify(line)), v.text);
    });
}
test('X3h unknown lane: `VOID NOT-TF lane=ghost: NOT-TF A#0` before PROV end reads (run shape), VOID line(s) for unknown lane(s) ghost', () => {
    const v = verdictOf(SPEC(), beforeEnd('VOID NOT-TF lane=ghost: NOT-TF A#0'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.startsWith('VERDICT NO VERDICT (run shape)'), v.text);
    assert.ok(v.text.includes('VOID line(s) for unknown lane(s) ghost'), v.text);
});

// ---- review r1 teeth (each row reads 0 on the frozen pre-FX3 build) ----------------------------------------------------------
test('A1 N4g x:r reps A:0,B:0 alone reads 2 (RESULT lane=x:r reps A:0,B:0 unparsed) (old 0)', () => {
    const v = judge({ patch: { 'x:r': { reps: 'A:0,B:0' } } });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('RESULT lane=x:r reps A:0,B:0 unparsed'), v.text);
});
test('A1 N1g x:r tail VOID=[LOW-WORK] (no text) reads 2, VOID tail item "LOW-WORK" not <KIND> <text> (old 0)', () => {
    const v = judge(tailR(' VOID=[LOW-WORK]'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VOID tail item "LOW-WORK" not <KIND> <text>'), v.text);
});
test('A1 N7b cpu holding inject= only (no forged K=) reads 2, holds a K= or inject= field (old 0)', () => {
    const v = judge({ head: 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Fake inject=aa-drift K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null' });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('holds a K= or inject= field'), v.text);
});
for (const [name, start] of [['HEADER rung=', 'HEADER rung='], ['HEADER spec ', 'HEADER spec '], ['PROV start ', 'PROV start '], ['RESULT lane=x:r', 'RESULT lane=x:r'], ['WARM lane=x:r', 'WARM lane=x:r'], ['RAW lane=x:r', 'RAW lane=x:r']]) {
    test('A1 N7d the ' + name + ' line moved after PROV end reads 2 (line(s) after PROV end) (old 0)', () => {
        const l = makeLog();
        const i = l.findIndex((x) => x.startsWith(start));
        const [m] = l.splice(i, 1);
        l.push(m);
        const v = verdictOf(SPEC(), l);
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.includes('line(s) after PROV end'), v.text);
    });
}
test('A1 N8c spec inheriting K (Object.create({K:1}), own other fields) on a K=1 log reads 2 (old 0)', () => {
    const sp = Object.create({ K: 1 });
    Object.assign(sp, { laneIds: IDS, gated: GATED, shape: SHAPE, C, run: 'ALL', laneSha: SHA });
    const head = 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=1 C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=null';
    const v = verdictOf(sp, makeLog({ head, k: 1 }));
    assert.equal(v.code, 2, v.text);
    // since SPEC A47 (FX-4B) the belt itself refuses an inherited JUDGE_KEYS key, so this row no longer reaches `sp = belt`
    assert.ok(v.text.includes('only on the prototype chain'), v.text);
});
// M15 (mutant X3r-specCopy, killer moved here from N8c after A47): a hand-built spec of own keys with K / C / run OMITTED is
// accepted by the belt and judged as judgeSpec's result (K = 11, C = 3, run = ALL by judgeSpec's defaults), so the clean K=11
// log reads PASS; judging the caller's object instead would compare K=11 against an absent K (red there: regression pin)
test('A1 M15 own-keys spec with K / C / run omitted is judged as its judgeSpec result: the clean log reads 0', () => {
    const v = verdictOf({ laneIds: IDS, gated: GATED, shape: SHAPE, laneSha: SHA }, makeLog());
    assert.equal(v.code, 0, v.text);
    assert.ok(v.text.startsWith('VERDICT PASS'), v.text);
});
test('A1 W warm preVoid: x:r tail ` VOID=[LOW-WORK warm=0 x]` is not read as the warm field (old 2, new 0)', () => {
    const v = judge(tailR(' VOID=[LOW-WORK warm=0 x]'));
    assert.equal(v.code, 0, v.text);
});

// ---- A3 boundaries (law 8) ---------------------------------------------------------------------------------------------
test('A3 PROV end == start reads 0', () => { const v = judge({ provE: PROV('end', T_START) }); assert.equal(v.code, 0, v.text); });
test('A3 PROV end == start - 1 ms reads 2', () => { const v = judge({ provE: PROV('end', '2026-11-27T09:59:59.999Z') }); assert.equal(v.code, 2, v.text); });
test('A3 win=1 reads 0', () => { const v = judge({ patch: { 'x:w': { win: '1' } } }); assert.equal(v.code, 0, v.text); });
test('A3 win=0 reads 2', () => { const v = judge({ patch: { 'x:w': { win: '0' } } }); assert.equal(v.code, 2, v.text); });
test('A3 win=01 reads 2', () => { const v = judge({ patch: { 'x:w': { win: '01' } } }); assert.equal(v.code, 2, v.text); });
test('A3 reps A:4,B:4 reads 0 (canonical control for the leading-zero row)', () => { const v = judge({ patch: { 'x:w': { reps: 'A:4,B:4' } } }); assert.equal(v.code, 0, v.text); });
test('A3 reps A:4,B:04 reads 2', () => { const v = judge({ patch: { 'x:w': { reps: 'A:4,B:04' } } }); assert.equal(v.code, 2, v.text); });
test('A3 minimal valid `VOID NOT-TF lane=x:w: N` (before PROV end, as the tool prints it) reads 2 (gated lane not clean), never (run shape)', () => {
    // the tool prints 'VOID ' + text.split(' ')[0] + ' lane=<id>: ' + text, so the text starts with its kind; the RESULT tail carries the same item (VOIDXCHK)
    const v = verdictOf(SPEC(), beforeEnd('VOID NOT-TF lane=x:w: NOT-TF N', { patch: { 'x:w': { tail: ' VOID=[NOT-TF N]', voids: [] } } }));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('(gated lane not clean)'), v.text);
    assert.ok(!v.text.includes('(run shape)'), v.text);
});
test('A3 the same VOID line AFTER PROV end reads 2 (run shape), line(s) after PROV end', () => {
    const v = judge({ extra: ['VOID NOT-TF lane=x:w: N'] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('(run shape)') && v.text.includes('line(s) after PROV end'), v.text);
});

// ---- belt texts (law 4: a code-only row cannot see a reason swap; regression pin, green on the frozen build too) -----------
test('BELT tool-dialect spec with an empty gated map reads 2 with the exact belt text', () => {
    const v = judge({}, { ...SPEC(), gated: {} });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VERDICT NO VERDICT (judge spec) gated is empty (C-14: never a PASS)'), v.text);
});
test('BELT tool-dialect spec whose laneSha exists only on Object.prototype reads 2 with the exact belt text', () => {
    const sp = { ...SPEC() };
    delete sp.laneSha;
    Object.prototype.laneSha = SHA;
    try {
        const v = judge({}, sp);
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.includes('VERDICT NO VERDICT (judge spec) laneSha is not 64 lowercase hex in the tool dialect (C-33)'), v.text);
    } finally { delete Object.prototype.laneSha; }
});

// ---- A2 legacy dialect unchanged ---------------------------------------------------------------------------------------
test('A2 N1f legacy dialect ` VOID=NOT-TF` on x:w reads 0 (regression pin: legacy byte-identical)', () => {
    const leg = judgeSpec({ laneIds: IDS, gated: GATED, shape: SHAPE, K, C, dialect: 'ab-gate@7e0f9262' });
    const v = judge({ patch: { 'x:w': { tail: ' VOID=NOT-TF' } } }, leg);
    assert.equal(v.code, 0, v.text);
});
