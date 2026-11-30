// test/judge.fx4.test.mjs -- FX-4 group A H1a (plan-FX4A-v1 TASK 4; ASSERTION A1; SPEC C-84 Q-FX4-WINBYTES (a), Q-FX4-OLDLOGS (a); C-73; C-83 VOIDXCHK). MIT (c) Zahary Shinikchiev.
// DETERMINISTIC: verdictOf over synthetic strings; no clock, no timing number. PURE row suite (node: builtins + the tool only).
// Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js); run it against the frozen build for the red check.
// Expected codes and reason substrings come from the plan ASSERTIONS A1 and the reason texts in plan TASKS 2-3, never from running the tool.
// The log builder is this file's OWN (modeled on judge.fx3.test.mjs makeLog + the producer's new lines), never synthLog (LEDGER law 4).
// Gate: lanes x:w (gated WITHIN) and x:r (reported). Rows marked (control) / (legacy) read the same on the frozen pre-FX4 build; every other row is red there.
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

const FROZEN_LINE = (n) => 'HEADER frozen ' + n + ' /tmp/frozen/' + n + ' sha256 abababab ok; live not bound (frozen only)';
const CONTROL_LINE = 'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok';
const SETTLE_OK = (id) => 'SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes';
const WINDOW_OK = (id) => 'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0';
// every row below is red on the frozen pre-FX4-27c1d65 build (revert check) unless marked (control) / (legacy)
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
const judge = (o, spec) => verdictOf(spec ?? SPEC(), makeLog(o));
const win = (id, bytes, scav = '0') => 'WINDOW lane=' + id + ' tool-bytes=' + bytes + ' scavenges=' + scav;
const wP = (id, line) => ({ patch: { [id]: { window: line } } });
const sP = (id, line) => ({ patch: { [id]: { settle: line } } });
const LOWNAN = ' VOID=[LOW-WORK foo; NAN A]';
const VL = 'VOID LOW-WORK lane=x:r: LOW-WORK foo', VN = 'VOID NAN lane=x:r: NAN A';

// ---- builder controls (read the same on the frozen build) -----------------------------------------------------------------
test('CONTROL builder: the clean log with every new producer line reads PASS, code 0', () => {
    const v = judge();
    assert.equal(v.code, 0, v.text);
    assert.ok(v.text.startsWith('VERDICT PASS'), v.text);
});
test('CONTROL builder: x:w SLOWER reads FINDING, code 3', () => {
    const v = judge({ patch: { 'x:w': { ba: '1.500[1.490..1.510]', word: 'SLOWER' } } });
    assert.equal(v.code, 3, v.text);
});
test('CONTROL builder: a log with its x:r RESULT dropped reads NO VERDICT, code 2', () => {
    const v = verdictOf(SPEC(), makeLog().filter((l) => !l.startsWith('RESULT lane=x:r')));
    assert.equal(v.code, 2, v.text);
});

// ---- A1: WINDOW tool-bytes (Q-FX4-WINBYTES (a)) ---------------------------------------------------------------------------
for (const n of ['99999', '1', '-1']) {
    test('A1 gated x:w tool-bytes=' + n + ' reads 2, not-clean=[x:w WINDOW tool-bytes=' + n + ' != 0 (gated lane not clean)', () => {
        const v = judge(wP('x:w', win('x:w', n)));
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.includes('not-clean=[x:w WINDOW tool-bytes=' + n + ' != 0'), v.text);
        assert.ok(v.text.includes('(gated lane not clean)'), v.text);
        assert.ok(!v.text.includes('(run shape)'), v.text);
    });
}
test('A1 control (law 8): gated x:w tool-bytes=0 reads 0 (the 0 boundary of tool-bytes !== 0)', () => {
    const v = judge(wP('x:w', win('x:w', '0')));
    assert.equal(v.code, 0, v.text);
});
test('A1 reported x:r tool-bytes=99999: its NOT-CLEAN label, the verdict (PASS, code 0, C-15) is unaffected', () => {
    // C-15: a reported lane never reaches the verdict; the label sits in the REPORTED text only.
    const v = judge(wP('x:r', win('x:r', '99999')));
    assert.equal(v.code, 0, v.text);
    assert.ok(v.text.startsWith('VERDICT PASS'), v.text);
    assert.ok(!v.text.includes('x:r'), 'verdict text must not name the reported lane: ' + v.text);
    assert.ok(v.reported.includes('NOT-CLEAN WINDOW tool-bytes=99999 != 0'), v.reported);
});
test('A1 reported x:r tool-bytes=0 reads no NOT-CLEAN label (control)', () => {
    const v = judge();
    assert.ok(!v.reported.includes('NOT-CLEAN'), v.reported);
});

// ---- A1: window / settle line counts ----------------------------------------------------------------------------------------
test('A1 SETTLE line dropped for x:w reads 2, `SETTLE lines per lane not 1 for x:w:0`', () => {
    const v = judge(sP('x:w', null));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lines per lane not 1 for x:w:0'), v.text);
});
test('A1 SETTLE line twice for x:w reads 2, `SETTLE lines per lane not 1 for x:w:2`', () => {
    const v = judge(sP('x:w', [SETTLE_OK('x:w'), SETTLE_OK('x:w')]));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lines per lane not 1 for x:w:2'), v.text);
});
test('A1 WINDOW line dropped for x:w reads 2, `WINDOW lines per lane not 1 for x:w:0`', () => {
    const v = judge(wP('x:w', null));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('WINDOW lines per lane not 1 for x:w:0'), v.text);
});
test('A1 WINDOW line twice for x:w reads 2, `WINDOW lines per lane not 1 for x:w:2`', () => {
    const v = judge(wP('x:w', [WINDOW_OK('x:w'), WINDOW_OK('x:w')]));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('WINDOW lines per lane not 1 for x:w:2'), v.text);
});
test('A1 SETTLE for a lane not in the spec (ghost) reads 2, `SETTLE / WINDOW for unknown lane(s)`', () => {
    const v = judge({ control: [CONTROL_LINE, SETTLE_OK('ghost')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE / WINDOW for unknown lane(s)') && v.text.includes('ghost'), v.text);
});

// ---- A1: WINDOW grammar (tool-bytes integer `0|-?[1-9]\d*`, scavenges >= 0) -------------------------------------------------------
for (const [name, line] of [
    ['tool-bytes=1.5', win('x:w', '1.5')],
    ['tool-bytes=NaN', win('x:w', 'NaN')],
    ['tool-bytes=01', win('x:w', '01')],
    ['scavenges=-1 (negative)', win('x:w', '0', '-1')],
]) {
    test('A1 WINDOW ' + name + ' reads 2, `WINDOW lane=x:w line unparsed`', () => {
        const v = judge(wP('x:w', line));
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.includes('WINDOW lane=x:w line unparsed'), v.text);
    });
}
test('A1 control (law 8): WINDOW scavenges=0 and scavenges=3 both parse (tool-bytes=0) and read 0', () => {
    assert.equal(judge(wP('x:w', win('x:w', '0', '0'))).code, 0);
    const v = judge(wP('x:w', win('x:w', '0', '3')));
    assert.equal(v.code, 0, v.text);
});

// ---- A1: SETTLE grammar ------------------------------------------------------------------------------------------------------
test('A1 SETTLE passes=2 with one pass-byte value (pass-bytes=8) reads 2, `pass-bytes holds 1 values`', () => {
    const v = judge(sP('x:w', 'SETTLE lane=x:w passes=2 pass-bytes=8 settled=yes'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w pass-bytes holds 1 values'), v.text);
});
test('A1 control: SETTLE passes=2 pass-bytes=7584,0 settled=yes (the real producer line) reads 0', () => {
    const v = judge(sP('x:w', 'SETTLE lane=x:w passes=2 pass-bytes=7584,0 settled=yes'));
    assert.equal(v.code, 0, v.text);
});
test('A1 SETTLE passes=1 pass-bytes=NaN reads 2, `SETTLE lane=x:w line unparsed` (integers only)', () => {
    const v = judge(sP('x:w', 'SETTLE lane=x:w passes=1 pass-bytes=NaN settled=yes'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w line unparsed'), v.text);
});
const NO_SETTLE_LINE = 'SETTLE lane=x:w passes=3 pass-bytes=1,2,3 settled=no';
test('A1 settled=no without a VOID TIER-SETTLE reads 2 (run shape), `settled=no without VOID TIER-SETTLE`', () => {
    const v = judge(sP('x:w', NO_SETTLE_LINE));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.startsWith('VERDICT NO VERDICT (run shape)'), v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w settled=no without VOID TIER-SETTLE'), v.text);
});
test('A1 control: settled=no WITH the TIER-SETTLE tail item + its VOID line reads 2 (gated lane not clean), never (run shape)', () => {
    const item = 'TIER-SETTLE pass-bytes 1,2,3 (cap 3, none read exactly 0)';
    const v = judge({
        patch: { 'x:w': { settle: NO_SETTLE_LINE, tail: ' VOID=[' + item + ']' } },
        voids: ['VOID TIER-SETTLE lane=x:w: ' + item],
    });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('(gated lane not clean)'), v.text);
    assert.ok(!v.text.includes('(run shape)'), v.text);
});
const SKIP = 'SETTLE lane=x:w skipped (AB_GATE_INJECT=no-settle)';
test('A1 skipped with inject=null reads 2, `skipped with inject=null`', () => {
    const v = judge(sP('x:w', SKIP));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w skipped with inject=null'), v.text);
});
test('A1 control: skipped with HEADER inject=no-settle is not refused for that reason', () => {
    const head = 'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=' + K + ' C=' + C + ' ops=64,64,64,64 minWindow=8,8,8,8 inject=no-settle';
    const v = judge({ head, patch: { 'x:w': { settle: SKIP } } });
    assert.ok(!v.text.includes('skipped with inject'), v.text);
});

// ---- A1: CONTROL / HEADER frozen ---------------------------------------------------------------------------------------------
test('A1 CONTROL gc-window line missing reads 2, `0 CONTROL gc-window ok lines (want 1`', () => {
    const v = judge({ control: null });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('0 CONTROL gc-window ok lines (want 1'), v.text);
});
test('A1 CONTROL gc-window line twice reads 2, `2 CONTROL gc-window ok lines (want 1`', () => {
    const v = judge({ control: [CONTROL_LINE, CONTROL_LINE] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('2 CONTROL gc-window ok lines (want 1'), v.text);
    assert.ok(!v.text.includes('other CONTROL line'), v.text);
});
// Other side: the clean CONTROL builder row (CONTROL_LINE alone -> 0). C-84 A46 Q-FX4-CTLSTRAY (a): an extra non-gc-window CONTROL line is refused.
test('FX4A-E CONTROL gc-window plus an extra `CONTROL foo` line reads 2, `1 CONTROL gc-window ok lines (want 1` and `and 1 other CONTROL line(s)`', () => {
    const v = judge({ control: [CONTROL_LINE, 'CONTROL foo'] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('1 CONTROL gc-window ok lines (want 1'), v.text);
    assert.ok(v.text.includes('and 1 other CONTROL line(s)'), v.text);
});
// (control) C-84 A46 Q-FX4-WSHEAD (a): heads match a literal single space, so `CONTROL<TAB>foo` is not a CONTROL line and is ignored.
test('FX4A-E CONTROL gc-window plus `CONTROL<TAB>foo` reads 0 (not a CONTROL line), no `other CONTROL line`', () => {
    const v = judge({ control: [CONTROL_LINE, 'CONTROL\tfoo'] });
    assert.equal(v.code, 0, v.text);
    assert.ok(!v.text.includes('other CONTROL line'), v.text);
});
test('A1 HEADER frozen k.js dropped reads 2, `HEADER frozen lines per frozen entry not 1 for k.js:0`', () => {
    const v = judge({ frozen: [] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('HEADER frozen lines per frozen entry not 1 for k.js:0'), v.text);
});
test('A1 HEADER frozen k.js twice reads 2, `... not 1 for k.js:2`', () => {
    const v = judge({ frozen: [FROZEN_LINE('k.js'), FROZEN_LINE('k.js')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('HEADER frozen lines per frozen entry not 1 for k.js:2'), v.text);
});
test('A1 HEADER frozen ghost.js (not a transform= entry) beside k.js reads 2, `HEADER frozen ghost.js not a HEADER spec transform= entry`', () => {
    const v = judge({ frozen: [FROZEN_LINE('k.js'), FROZEN_LINE('ghost.js')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('HEADER frozen ghost.js not a HEADER spec transform= entry'), v.text);
});
test('A1 control: exactly one HEADER frozen per transform= entry (two entries a.js,b.js) reads 0', () => {
    const spec = 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=a.js:identity,b.js:edited | tool /tmp/ABGate.js sha256 1d4d4255';
    const v = judge({ spec, frozen: [FROZEN_LINE('a.js'), FROZEN_LINE('b.js')] });
    assert.equal(v.code, 0, v.text);
});

// ---- A1: a late SETTLE (after PROV end) --------------------------------------------------------------------------------------
test('A1 a SETTLE line after PROV end reads 2, `after PROV end`', () => {
    // the log still holds its own SETTLE for x:w; the late copy is the only change
    const v = judge({ extra: [SETTLE_OK('x:w')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('after PROV end'), v.text);
});
test('A1 a WINDOW line after PROV end reads 2, `after PROV end`', () => {
    const v = judge({ extra: [WINDOW_OK('x:w')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('after PROV end'), v.text);
});
// the log's only HEADER frozen / CONTROL gc-window line moved after PROV end: its count stays 1, so the late line is the only defect
test('A1 the HEADER frozen k.js line moved after PROV end reads 2, `after PROV end` naming it', () => {
    const v = judge({ frozen: [], extra: [FROZEN_LINE('k.js')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('1 line(s) after PROV end (first "HEADER frozen k.js '), v.text);
    assert.ok(!v.text.includes('per frozen entry not 1'), v.text);
});
test('A1 the CONTROL gc-window line moved after PROV end reads 2, `after PROV end` naming it', () => {
    const v = judge({ control: null, extra: [CONTROL_LINE] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('1 line(s) after PROV end (first "CONTROL gc-window: '), v.text);
    assert.ok(!v.text.includes('CONTROL gc-window ok lines'), v.text);
});

// ---- A1: VOIDXCHK (C-83 Q-FX3-VOIDXCHK: one VOID <KIND> line per tail item, same text, same order) -------------------------
test('A1 VOIDXCHK x:r tail [LOW-WORK foo; NAN A] with no VOID lines reads 2, `VOID tail [LOW-WORK foo; NAN A] != its VOID lines []`', () => {
    const v = judge({ patch: { 'x:r': { tail: LOWNAN } } });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('RESULT lane=x:r VOID tail [LOW-WORK foo; NAN A] != its VOID lines []'), v.text);
});
test('A1 VOIDXCHK control: the same tail with both matching VOID lines (tail order) reads 0', () => {
    const v = judge({ patch: { 'x:r': { tail: LOWNAN } }, voids: [VL, VN] });
    assert.equal(v.code, 0, v.text);
});
test('A1 VOIDXCHK swapped order (NAN line before LOW-WORK line) reads 2, `!= its VOID lines [NAN A; LOW-WORK foo]`', () => {
    const v = judge({ patch: { 'x:r': { tail: LOWNAN } }, voids: [VN, VL] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VOID tail [LOW-WORK foo; NAN A] != its VOID lines [NAN A; LOW-WORK foo]'), v.text);
});
test('A1 VOIDXCHK one VOID line short (only LOW-WORK) reads 2, `!= its VOID lines [LOW-WORK foo]`', () => {
    const v = judge({ patch: { 'x:r': { tail: LOWNAN } }, voids: [VL] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VOID tail [LOW-WORK foo; NAN A] != its VOID lines [LOW-WORK foo]'), v.text);
});
test('A1 VOIDXCHK a VOID line with no tail item (x:r, no VOID=[..] tail) reads 2, `VOID tail [] != its VOID lines [LOW-WORK foo]`', () => {
    const v = judge({ voids: [VL] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VOID tail [] != its VOID lines [LOW-WORK foo]'), v.text);
});
test('A1 VOIDXCHK `VOID NAN lane=x:r: LOW-WORK foo` (kind not the text first word) reads 2, `kind is not its text\'s first word`', () => {
    const v = judge({ patch: { 'x:r': { tail: ' VOID=[LOW-WORK foo]' } }, voids: ['VOID NAN lane=x:r: LOW-WORK foo'] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes("VOID NAN lane=x:r kind is not its text's first word"), v.text);
});
test('A1 VOIDXCHK control: the same tail with `VOID LOW-WORK lane=x:r: LOW-WORK foo` (kind = first word) reads 0', () => {
    const v = judge({ patch: { 'x:r': { tail: ' VOID=[LOW-WORK foo]' } }, voids: [VL] });
    assert.equal(v.code, 0, v.text);
});

// ---- legacy dialect: the new checks do NOT apply (regression pin: legacy byte-identical) ----------------------------------------
const LEG = () => judgeSpec({ laneIds: IDS, gated: GATED, shape: SHAPE, K, C, dialect: 'ab-gate@7e0f9262' });
test('A2 legacy dialect log WITHOUT SETTLE / WINDOW / CONTROL / HEADER frozen keeps its code 0 (regression pin)', () => {
    const v = judge({ frozen: [], control: null, patch: { 'x:w': { settle: null, window: null }, 'x:r': { settle: null, window: null } } }, LEG());
    assert.equal(v.code, 0, v.text);
});
test('A2 legacy dialect log carrying a nonzero WINDOW tool-bytes keeps its code 0 (the tool-bytes check is tool-dialect only; regression pin)', () => {
    const v = judge(wP('x:w', win('x:w', '99999')), LEG());
    assert.equal(v.code, 0, v.text);
});

// ======================================================================================================================
// ---- FX-4A RETRY rows (burst 22; SPEC C-84 Amended A45: Q-FX4-SETTLEOK (a), Q-FX4-STRAY (a); C-73) -----------------------
// Expected codes / substrings come from the maintainer ruling text, never from the judge code (LEDGER law 4).
const RUNSHAPE = 'VERDICT NO VERDICT (run shape)';
const settleL = (passes, bytes, w) => 'SETTLE lane=x:w passes=' + passes + ' pass-bytes=' + bytes + ' settled=' + w;
const unparsed = (v) => { assert.equal(v.code, 2, v.text); assert.ok(v.text.includes('SETTLE lane=x:w line unparsed'), v.text); };
const contradicts = (v, w, bytes) => {
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w settled=' + w + ' contradicts pass-bytes ' + bytes), v.text);
    assert.ok(v.text.includes('(C-73: settled=yes iff only the last pass reads 0; settled=no iff 3 passes, none 0)'), v.text);
};
// settled=no needs its TIER-SETTLE tail item + VOID line to get past the (separate) without-TIER-SETTLE check
const noSettleOpts = (bytes) => {
    const item = 'TIER-SETTLE pass-bytes ' + bytes + ' (cap 3, none read exactly 0)';
    return { patch: { 'x:w': { settle: settleL(3, bytes, 'no'), tail: ' VOID=[' + item + ']' } }, voids: ['VOID TIER-SETTLE lane=x:w: ' + item] };
};

// ---- A: passes range 1..3 ----
test('FX4A-A passes=4 (pass-bytes=1,1,1,0 settled=yes) reads 2, `SETTLE lane=x:w line unparsed`', () => unparsed(judge(sP('x:w', settleL(4, '1,1,1,0', 'yes')))));
test('FX4A-A passes=0 (pass-bytes=0 settled=yes) reads 2, `SETTLE lane=x:w line unparsed`', () => unparsed(judge(sP('x:w', settleL(0, '0', 'yes')))));
test('FX4A-A control: passes=3 pass-bytes=5,5,5 settled=no with TIER-SETTLE tail + line is not (run shape)', () => {
    const v = judge(noSettleOpts('5,5,5'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('(gated lane not clean)'), v.text);
    assert.ok(!v.text.includes('(run shape)'), v.text);
});

// ---- B: settled=yes iff only the last pass reads 0 ----
test('FX4A-B settled=yes passes=1 pass-bytes=500 reads 2, contradicts', () => contradicts(judge(sP('x:w', settleL(1, '500', 'yes'))), 'yes', '500'));
test('FX4A-B settled=yes passes=2 pass-bytes=0,0 reads 2, contradicts (an earlier 0)', () => contradicts(judge(sP('x:w', settleL(2, '0,0', 'yes'))), 'yes', '0,0'));
test('FX4A-B settled=yes passes=4 pass-bytes=1,1,1,0 reads 2 (passes out of range: unparsed)', () => unparsed(judge(sP('x:w', settleL(4, '1,1,1,0', 'yes')))));
test('FX4A-B control: passes=2 pass-bytes=7584,0 settled=yes reads 0', () => assert.equal(judge(sP('x:w', settleL(2, '7584,0', 'yes'))).code, 0));
test('FX4A-B control: passes=1 pass-bytes=0 settled=yes reads 0', () => assert.equal(judge(sP('x:w', settleL(1, '0', 'yes'))).code, 0));

// ---- C: settled=no iff 3 passes, none 0 ----
test('FX4A-C control: settled=no passes=3 pass-bytes=1,2,3 with TIER-SETTLE tail + line is not (run shape)', () => {
    const v = judge(noSettleOpts('1,2,3'));
    assert.equal(v.code, 2, v.text);
    assert.ok(!v.text.includes('(run shape)'), v.text);
});
test('FX4A-C settled=no passes=2 pass-bytes=4,5 reads 2, contradicts', () => contradicts(judge(sP('x:w', settleL(2, '4,5', 'no'))), 'no', '4,5'));
test('FX4A-C settled=no passes=3 pass-bytes=5,0,5 (a 0 among them) reads 2, contradicts', () => contradicts(judge(sP('x:w', settleL(3, '5,0,5', 'no'))), 'no', '5,0,5'));

// ---- D: a frozen name repeated inside transform= ----
const specT = (t) => 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=' + t + ' | tool /tmp/ABGate.js sha256 1d4d4255';
test('FX4A-D duplicate name k.js twice in transform= (one HEADER frozen k.js) reads 2, `not 1 for k.js`', () => {
    const v = judge({ spec: specT('k.js:identity,k.js:edited'), frozen: [FROZEN_LINE('k.js')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('not 1 for k.js'), v.text);
});
test('FX4A-D control: two distinct names, each with its HEADER frozen line, reads 0', () => {
    const v = judge({ spec: specT('a.js:identity,b.js:edited'), frozen: [FROZEN_LINE('a.js'), FROZEN_LINE('b.js')] });
    assert.equal(v.code, 0, v.text);
});

// ---- E: STRAY SETTLE / WINDOW lines are run shape (Q-FX4-STRAY (a)) ----
// reason texts pinned (coder-named, B1): off grammar / before PROV start
const OFFG = ['SETTLE / WINDOW line(s) off grammar', '(C-84 Q-FX4-STRAY: want SETTLE lane=<id> <text> / WINDOW lane=<id> <text>)'];
const BEFP = ['SETTLE / WINDOW line(s) before PROV start', 'C-84 Q-FX4-STRAY: the tool prints them after PROV start'];
const stray = (name, o, subs) => test('FX4A-E STRAY ' + name + ' reads 2 (run shape)', () => {
    const v = judge(o);
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.startsWith(RUNSHAPE), v.text);
    for (const t of subs) assert.ok(v.text.includes(t), t + ' :: ' + v.text);
});
stray('an extra `SETTLE foo` line', { voids: ['SETTLE foo'] }, OFFG);
// A45 says "starting SETTLE " (M11: VOID\t ignored); C-84 A46 Q-FX4-WSHEAD (a): heads match a literal single space, so a TAB-separated head is not a SETTLE line
test('FX4A-E control: an extra TAB-separated SETTLE line beside the real one is ignored, reads 0, no "off grammar"', () => {
    const v = judge({ voids: ['SETTLE\tlane=x:w passes=1 pass-bytes=0 settled=yes'] });
    assert.equal(v.code, 0, v.text);
    assert.ok(!v.text.includes('off grammar'), v.text);
});
test('FX4A-E the lane ONLY SETTLE line TAB-separated reads 2, `SETTLE lines per lane not 1 for x:w:0`', () => {
    const v = judge(sP('x:w', 'SETTLE\tlane=x:w passes=1 pass-bytes=0 settled=yes'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lines per lane not 1 for x:w:0'), v.text);
});
stray('a SETTLE line before PROV start (the lane own SETTLE moved there)', { patch: { 'x:w': { settle: null } }, frozen: [FROZEN_LINE('k.js'), SETTLE_OK('x:w')] }, BEFP);
stray('an extra `WINDOW foo` line', { voids: ['WINDOW foo'] }, OFFG);
stray('the lane own SETTLE line with a TAB after lane=<id>', sP('x:w', 'SETTLE lane=x:w\tpasses=1 pass-bytes=0 settled=yes'), OFFG);
stray('the lane own WINDOW line with a TAB after lane=<id>', wP('x:w', 'WINDOW lane=x:w\ttool-bytes=0 scavenges=0'), OFFG);
stray('a WINDOW line before PROV start (the lane own WINDOW moved there)', { patch: { 'x:w': { window: null } }, frozen: [FROZEN_LINE('k.js'), WINDOW_OK('x:w')] }, BEFP);
// the head separator is ` ` OR end of line: a bare `SETTLE lane=x:w` is the lane's SETTLE line (head on grammar), its empty text unparsed
test('FX4A-E the lane own SETTLE line bare (`SETTLE lane=x:w`, nothing after the head) reads 2, `SETTLE lane=x:w line unparsed`, not off grammar', () => {
    const v = judge(sP('x:w', 'SETTLE lane=x:w'));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w line unparsed'), v.text);
    assert.ok(!v.text.includes('off grammar'), v.text);
});

// ---- F: pin the existing checks (reviewer r1 no-killing-row list; green on r1) ----
test('FX4A-F pass-bytes value with a leading zero (01) reads 2, line unparsed', () => unparsed(judge(sP('x:w', settleL(1, '01', 'yes')))));
test('FX4A-F settled=maybe reads 2, line unparsed', () => unparsed(judge(sP('x:w', settleL(1, '0', 'maybe')))));
test('FX4A-F passes=1 pass-bytes=1,0 (count != passes) reads 2, `holds 2 values`', () => {
    const v = judge(sP('x:w', settleL(1, '1,0', 'yes')));
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:w pass-bytes holds 2 values'), v.text);
});
test('FX4A-F passes=01 reads 2, line unparsed', () => unparsed(judge(sP('x:w', settleL('01', '0', 'yes')))));
test('FX4A-F CONTROL gc-window with `major (0)` reads 2 (no ok line: `0 CONTROL gc-window ok lines (want 1`)', () => {
    const v = judge({ control: CONTROL_LINE.replace('major (1)', 'major (0)') });
    assert.equal(v.code, 2, v.text);
});
test('FX4A-F HEADER frozen line that does not parse reads 2, `HEADER frozen k.js line unparsed`', () => {
    const v = judge({ frozen: ['HEADER frozen k.js garbage'] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('HEADER frozen k.js line unparsed'), v.text);
});
test('FX4A-F HEADER frozen line whose sha is not 8 hex reads 2, `HEADER frozen k.js line unparsed`', () => {
    const v = judge({ frozen: [FROZEN_LINE('k.js').replace('abababab', 'abab')] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('HEADER frozen k.js line unparsed'), v.text);
});

// ---- G: B2 review r1 -- the killer rows of the fail-open mutants (each the file's own builder, one defect) ----
const unparsedW = (v) => { assert.equal(v.code, 2, v.text); assert.ok(v.text.includes('WINDOW lane=x:w line unparsed'), v.text); };
const frozenUnparsed = (v) => { assert.equal(v.code, 2, v.text); assert.ok(v.text.includes('HEADER frozen k.js line unparsed'), v.text); };
test('FX4A-G settled=no on x:r with a VOID line of ANOTHER kind (LOW-WORK, no TIER-SETTLE) reads 2, `settled=no without VOID TIER-SETTLE`', () => {
    const v = judge({ patch: { 'x:r': { settle: 'SETTLE lane=x:r passes=3 pass-bytes=1,2,3 settled=no', tail: ' VOID=[LOW-WORK foo]' } }, voids: ['VOID LOW-WORK lane=x:r: LOW-WORK foo'] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('SETTLE lane=x:r settled=no without VOID TIER-SETTLE'), v.text);
});
test('FX4A-G VOIDXCHK tail [LOW-WORK foo] with `VOID LOW-WORK lane=x:r: LOW-WORK bar` (same kind, other text) reads 2, `!= its VOID lines [LOW-WORK bar]`', () => {
    const v = judge({ patch: { 'x:r': { tail: ' VOID=[LOW-WORK foo]' } }, voids: ['VOID LOW-WORK lane=x:r: LOW-WORK bar'] });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VOID tail [LOW-WORK foo] != its VOID lines [LOW-WORK bar]'), v.text);
});
test('FX4A-G SETTLE with trailing junk after settled=yes reads 2, `SETTLE lane=x:w line unparsed`', () => unparsed(judge(sP('x:w', 'SETTLE lane=x:w passes=1 pass-bytes=0 settled=yes junk'))));
test('FX4A-G SETTLE with junk before passes= reads 2, `SETTLE lane=x:w line unparsed`', () => unparsed(judge(sP('x:w', 'SETTLE lane=x:w junk passes=1 pass-bytes=0 settled=yes'))));
test('FX4A-G WINDOW with trailing junk after scavenges= reads 2, `WINDOW lane=x:w line unparsed`', () => unparsedW(judge(wP('x:w', 'WINDOW lane=x:w tool-bytes=0 scavenges=0 junk'))));
test('FX4A-G WINDOW with junk before tool-bytes= reads 2, `WINDOW lane=x:w line unparsed`', () => unparsedW(judge(wP('x:w', 'WINDOW lane=x:w junk tool-bytes=0 scavenges=0'))));
test('FX4A-G CONTROL gc-window line with trailing junk after `-- ok` reads 2, `0 CONTROL gc-window ok lines (want 1`', () => {
    const v = judge({ control: CONTROL_LINE + ' junk' });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('0 CONTROL gc-window ok lines (want 1'), v.text);
});
test('FX4A-G HEADER frozen k.js with a live tail that is neither form (`live /src/k.js differs -- FAIL`) reads 2, `HEADER frozen k.js line unparsed`', () => {
    const l = FROZEN_LINE('k.js').replace('live not bound (frozen only)', 'live /src/k.js differs -- FAIL');
    assert.ok(l !== FROZEN_LINE('k.js'));
    frozenUnparsed(judge({ frozen: [l] }));
});
test('FX4A-G HEADER frozen k.js with a 9-hex sha (ababababa) reads 2, `HEADER frozen k.js line unparsed`', () => {
    const l = FROZEN_LINE('k.js').replace('sha256 abababab ok', 'sha256 ababababa ok');
    assert.ok(l !== FROZEN_LINE('k.js'));
    frozenUnparsed(judge({ frozen: [l] }));
});
