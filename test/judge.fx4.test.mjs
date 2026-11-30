// test/judge.fx4.test.mjs -- FX-4 group A H1a (plan-FX4A-v1 TASK 4; ASSERTION A1; SPEC C-84 Q-FX4-WINBYTES (a), Q-FX4-OLDLOGS (a); C-73; C-83 VOIDXCHK). MIT (c) Zahary Shinikchiev.
// DETERMINISTIC: verdictOf over synthetic strings; no clock, no timing number. PURE row suite (node: builtins + the tool only).
// Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js); run it against the frozen build for the red check.
// Expected codes and reason substrings come from the plan ASSERTIONS A1 and the reason texts in plan TASKS 2-3, never from running the tool.
// The log builder is this file's OWN (modeled on judge.fx3.test.mjs makeLog + the producer's new lines), never synthLog (LEDGER law 4).
// Gate: lanes x:w (gated WITHIN) and x:r (reported). Rows marked (control) / (legacy) read the same on the frozen pre-FX4 build; every other row is red there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
// every row below is red on the frozen pre-FX4-27c1d65 build (revert check) unless marked (control) / (legacy)
const asList = (v) => (v === null ? [] : Array.isArray(v) ? v : [v]);

// o: head, spec, gatedLines[] (default one HEADER GATED x:w=WITHIN line, after HEADER frozen), gated (lane -> word map for the (gated) label), provS, provE, extra[] (after PROV end), voids[] (before PROV end), frozen[] (default one k.js line), control (default one line; null = none; array = lines),
// patch{ lane: { res, raw, warmLine, A, B, ba, word, bm, aa, slow, bop, win, reps, spin, tail, settle, window, abf (the ab / B/AB / wordAB fields) } } (settle / window: a line, an array, or null = none), k (RAW width)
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
            ' ' + (p.abf ?? 'ab=n/a B/AB=n/a wordAB=n/a') + ' bop=' + (p.bop ?? BOP4) +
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
    const spec = 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=a.js:identity,b.js:edited' + TOOL_TAIL;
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
const specT = (t) => 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=' + t + '' + TOOL_TAIL;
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

// ======================================================================================================================
// ---- FX-4B rows (plan-FX4B-v1 TASK 5; ASSERTIONS A1 / A2; SPEC C-74, C-75, C-84 A44 Q-FX4-TOOLSHA (a) / Q-FX4-NSOP (a), A47 Q-FX4B-HASOWN (a)) ----
// Every row below is red on the frozen pre-FX4B-502fcaa build (e3988a7e) unless marked (control). Expected codes and texts come
// from the ASSERTIONS and the C-74 / C-75 reason texts; RAW is laid out by construction (lay(), 4 / 3 / 4), never a computed quantile.
// The neon-4a/4b/4c/7b rows (formerly `todo: 'FX-4'` in judge.fx4.todo.test.mjs) and neon-5c (moved with them) live here now.
const RUNSHAPE_B = 'VERDICT NO VERDICT (run shape)';
const shape2 = (v, ...subs) => {
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.startsWith(RUNSHAPE_B), v.text);
    for (const t of subs) assert.ok(v.text.includes(t), t + ' :: ' + v.text);
};
const AA_LAY = lay('0.9900', '1.0000', '1.0100'), SLOW_LAY = lay('1.9000', '2.0000', '2.1000');
// the x:w RAW line with its B/A column given (AA / SLOW laid out for their default prints aa=1.000[0.990..1.010], slow=2.000[1.900..2.100])
const rawW = (ba, tail = '') => 'RAW lane=x:w B/A=' + ba + ' AA=' + AA_LAY + ' SLOW=' + SLOW_LAY + tail;
const rawP = (ba, tail) => ({ patch: { 'x:w': { raw: rawW(ba, tail) } } });
const WARM_W = (aa) => 'WARM lane=x:w round 0 (discarded, not in any median) A/A=' + aa + ' B/A=1.0000 AA/A=1.0000 SLOW/A=2.0000';
const SPEC_HDR = (tail) => 'HEADER spec test lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity' + tail;
const C74_ORDER = ' quartiles out of order (C-74: want q1 <= med <= q3)';
const C75_MISSING = 'HEADER spec tool sha256 missing (want | tool <path> sha256 <8 hex>, C-75)';

test('FX4B control: the builder log (RAW laid out for every RESULT stat, one HEADER GATED, own tool sha) reads PASS, code 0, no tool-sha note', () => {
    const v = judge();
    assert.equal(v.code, 0, v.text);
    assert.ok(!v.text.includes('(judge '), v.text);
});

// ---- A1 teeth: the neon rows -------------------------------------------------------------------------------------------------
test('neon-4a inverted quartiles on x:w (B/A=1.500[2.000..0.100]) read 2, `quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { ba: '1.500[2.000..0.100]', word: 'SLOWER' } } }), 'RESULT lane=x:w B/A=1.500[2.000..0.100]' + C74_ORDER);
});
test('neon-4b negative B/A on x:w (word=FASTER) reads 2, `B/A=-1.000[-2.000..-0.500] not > 0 (C-74)`', () => {
    shape2(judge({ patch: { 'x:w': { ba: '-1.000[-2.000..-0.500]', word: 'FASTER' } } }), 'RESULT lane=x:w B/A=-1.000[-2.000..-0.500] not > 0 (C-74)');
});
test('neon-4c negative ns/op on x:w reads 2, `A=-5.00[-6.00..-4.00] not > 0` and the same for B (Q-FX4-NSOP (a))', () => {
    shape2(judge({ patch: { 'x:w': { A: '-5.00[-6.00..-4.00]', B: '-5.00[-6.00..-4.00]' } } }),
        'RESULT lane=x:w A=-5.00[-6.00..-4.00] not > 0 (C-74)', 'RESULT lane=x:w B=-5.00[-6.00..-4.00] not > 0 (C-74)');
});
test('neon-7b minimal HEADER spec (no tool sha) reads 2, `HEADER spec tool sha256 missing` (Q-FX4-TOOLSHA (a))', () => {
    shape2(judge({ spec: 'HEADER spec bogus lane-sha256=' + SHA + ' transform=fake:identity,fake:edited' }), C75_MISSING);
});
test('FX4B-A1 the builder spec line with its ` | tool` tail cut reads 2, `tool sha256 missing` (isolated: the only defect)', () => {
    shape2(judge({ spec: SPEC_HDR('') }), C75_MISSING);
});
test('FX4B-A1 a 7-hex tool sha (deadbee) reads 2, `tool sha256 missing` (malformed = missing, Q-FX4-TOOLSHA (a))', () => {
    shape2(judge({ spec: SPEC_HDR(' | tool /tmp/ABGate.js sha256 deadbee') }), C75_MISSING);
});
test('FX4B-A1 a bare ` AB` RAW token on equal reps reads 2, `RAW lane=x:w token "AB" has no =`', () => {
    shape2(judge(rawP(lay('0.9900', '1.0000', '1.0100'), ' AB')), 'RAW lane=x:w token "AB" has no = (C-74: want <COL>=<K values>)');
});
test('FX4B-A1 HEADER GATED x:w=SLOWER against a WITHIN spec reads 2, `HEADER GATED x:w=SLOWER (want x:w=WITHIN, C-75)`', () => {
    shape2(judge({ gatedLines: ['HEADER GATED x:w=SLOWER; every other lane REPORTED'] }), 'HEADER GATED x:w=SLOWER (want x:w=WITHIN, C-75)');
});
test('FX4B-A1 no HEADER GATED line reads 2, `0 HEADER GATED lines (want 1, C-75)`', () => {
    shape2(judge({ gatedLines: [] }), '0 HEADER GATED lines (want 1, C-75)');
});
test('FX4B-A1 two HEADER GATED lines (both equal to the spec) read 2, `2 HEADER GATED lines (want 1, C-75)`', () => {
    shape2(judge({ gatedLines: [GATED_LINE, GATED_LINE] }), '2 HEADER GATED lines (want 1, C-75)');
});
test('FX4B-A1 HEADER GATED x:w=MAYBE reads 2, `HEADER GATED line unparsed`', () => {
    shape2(judge({ gatedLines: ['HEADER GATED x:w=MAYBE; every other lane REPORTED'] }),
        'HEADER GATED line unparsed (want HEADER GATED <id>=<WORD> ..; every other lane REPORTED, C-75)');
});
test('FX4B-A1 RAW B/A med 1.0006 against a 1.000 print reads 2, `but RAW B/A reads 1.00060[0.99000..1.01000]`', () => {
    shape2(judge(rawP(lay('0.9900', '1.0006', '1.0100'))), 'RESULT lane=x:w B/A=1.000[0.990..1.010] but RAW B/A reads 1.00060[0.99000..1.01000] (C-74: each within 0.00055)');
});

// ---- A1 teeth: Q-FX4B-HASOWN (a) -- judgeBelt reads own keys only --------------------------------------------------------------
const protoSpec = (k) => {
    const base = SPEC(), o = Object.create({ [k]: base[k] });
    for (const key of Object.keys(base)) if (key !== k) o[key] = base[key];
    return o;
};
for (const k of ['laneIds', 'shape', 'gated']) {
    test('FX4B-A1 HASOWN a judging spec whose ' + k + ' sits only on the prototype chain reads 2, `judge spec key(s) ' + k + ' only on the prototype chain`', () => {
        const sp = protoSpec(k);
        assert.ok(!Object.hasOwn(sp, k) && sp[k] !== undefined);
        const v = verdictOf(sp, makeLog());
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.includes('judge spec key(s) ' + k + ' only on the prototype chain (C-84 Q-FX4B-HASOWN: own keys only)'), v.text);
    });
}
test('FX4B-A1 HASOWN control: the same keys all OWN on a plain object read 0', () => {
    const base = SPEC(), sp = {};
    for (const key of Object.keys(base)) sp[key] = base[key];
    const v = verdictOf(sp, makeLog());
    assert.equal(v.code, 0, v.text);
});

// ---- A2 boundaries (law 8): RAW vs RESULT tolerance 0.0005 -> 0, 0.0006 -> 2, on med / q1 / q3, both signs ----------------------
// print B/A=1.000[0.990..1.010]; one quantile group of RAW moved by +-0.0005 / +-0.0006; the 5-decimal re-derived text typed by hand
for (const [which, q1, med, q3, code, reads] of [
    ['med +0.0005', '0.9900', '1.0005', '1.0100', 0, null],
    ['med -0.0005', '0.9900', '0.9995', '1.0100', 0, null],
    ['med +0.0006', '0.9900', '1.0006', '1.0100', 2, '1.00060[0.99000..1.01000]'],
    ['med -0.0006', '0.9900', '0.9994', '1.0100', 2, '0.99940[0.99000..1.01000]'],
    ['q1 +0.0005', '0.9905', '1.0000', '1.0100', 0, null],
    ['q1 -0.0005', '0.9895', '1.0000', '1.0100', 0, null],
    ['q1 +0.0006', '0.9906', '1.0000', '1.0100', 2, '1.00000[0.99060..1.01000]'],
    ['q1 -0.0006', '0.9894', '1.0000', '1.0100', 2, '1.00000[0.98940..1.01000]'],
    ['q3 +0.0005', '0.9900', '1.0000', '1.0105', 0, null],
    ['q3 -0.0005', '0.9900', '1.0000', '1.0095', 0, null],
    ['q3 +0.0006', '0.9900', '1.0000', '1.0106', 2, '1.00000[0.99000..1.01060]'],
    ['q3 -0.0006', '0.9900', '1.0000', '1.0094', 2, '1.00000[0.99000..1.00940]'],
]) {
    test('FX4B-A2 RAW B/A ' + which + ' off the 1.000[0.990..1.010] print reads ' + code + (code === 0 ? ' (control)' : ', `but RAW B/A reads ' + reads + '`'), () => {
        const v = judge(rawP(lay(q1, med, q3)));
        if (code === 0) { assert.equal(v.code, 0, v.text); assert.ok(!v.text.includes('C-74'), v.text); }
        else shape2(v, 'RESULT lane=x:w B/A=1.000[0.990..1.010] but RAW B/A reads ' + reads + ' (C-74: each within 0.00055)');
    });
}

// ---- A2 boundaries: quartile order ----------------------------------------------------------------------------------------------
test('FX4B-A2 control: equal quartiles B/A=1.000[1.000..1.000] (RAW all 1.0000) read 0', () => {
    const v = judge({ patch: { 'x:w': { ba: '1.000[1.000..1.000]' } } });
    assert.equal(v.code, 0, v.text);
});
test('FX4B-A2 q1 = med + 0.001 (B/A=1.000[1.001..1.010]) reads 2, `quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { ba: '1.000[1.001..1.010]' } } }), 'RESULT lane=x:w B/A=1.000[1.001..1.010]' + C74_ORDER);
});
test('FX4B-A2 q3 = med - 0.001 (B/A=1.000[0.990..0.999]) reads 2, `quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { ba: '1.000[0.990..0.999]' } } }), 'RESULT lane=x:w B/A=1.000[0.990..0.999]' + C74_ORDER);
});

// ---- A2 boundaries: > 0 on a ratio, a RAW value, a WARM value -------------------------------------------------------------------
// the ratio rows sit on the REPORTED lane x:r (a B/A of 0.001 on the gated WITHIN lane would be a FINDING); word FASTER = med < AA_LO and q3 < 1
test('FX4B-A2 control: x:r B/A=0.001[0.001..0.001] word=FASTER (RAW all 0.0010) reads 0', () => {
    const v = judge({ patch: { 'x:r': { ba: '0.001[0.001..0.001]', word: 'FASTER' } } });
    assert.equal(v.code, 0, v.text);
});
test('FX4B-A2 x:r B/A=0.000[0.000..0.000] reads 2, `RESULT lane=x:r B/A=0.000[0.000..0.000] not > 0 (C-74)`', () => {
    shape2(judge({ patch: { 'x:r': { ba: '0.000[0.000..0.000]', word: 'FASTER' } } }), 'RESULT lane=x:r B/A=0.000[0.000..0.000] not > 0 (C-74)');
});
// the lowest RAW value s[0] is outside every type-7 quantile at K=11 (q1 reads s[2..3]), so only the > 0 check sees it
const lowRaw = (v0) => [v0, '0.9900', '0.9900', '0.9900', '1.0000', '1.0000', '1.0000', '1.0100', '1.0100', '1.0100', '1.0100'].join(',');
test('FX4B-A2 control: one RAW B/A value 0.0001 (below q1, quantiles unchanged) reads 0', () => {
    const v = judge(rawP(lowRaw('0.0001')));
    assert.equal(v.code, 0, v.text);
});
test('FX4B-A2 one RAW B/A value 0.0000 reads 2, `RAW lane=x:w B/A value 0.0000 not > 0 (C-74)`', () => {
    shape2(judge(rawP(lowRaw('0.0000'))), 'RAW lane=x:w B/A value 0.0000 not > 0 (C-74)');
});
test('FX4B-A2 control: WARM A/A=0.0001 reads 0', () => {
    const v = judge({ patch: { 'x:w': { warmLine: WARM_W('0.0001') } } });
    assert.equal(v.code, 0, v.text);
});
test('FX4B-A2 WARM A/A=0.0000 reads 2, `WARM lane=x:w value A/A=0.0000 not > 0 (C-74)`', () => {
    shape2(judge({ patch: { 'x:w': { warmLine: WARM_W('0.0000') } } }), 'WARM lane=x:w value A/A=0.0000 not > 0 (C-74)');
});

// ---- A2 boundaries: tool sha (C-75: a well-formed foreign sha is printed, never refused) -----------------------------------------
test('FX4B-A2 a foreign tool sha (deadbeef) reads 0 with ` | tool deadbeef (judge <own8>: another build, provenance not checked, C-75)`', () => {
    assert.notEqual(OWN8, 'deadbeef');
    const v = judge({ spec: SPEC_HDR(' | tool /tmp/ABGate.js sha256 deadbeef') });
    assert.equal(v.code, 0, v.text);
    assert.ok(v.text.includes('| tool deadbeef (judge '), v.text);
    assert.ok(v.text.includes(' | tool deadbeef (judge ' + OWN8 + ': another build, provenance not checked, C-75)'), v.text);
});
test('FX4B-A2 control: the judge own sha (computed here from the tool file) prints no `(judge ` note', () => {
    const v = judge({ spec: SPEC_HDR(' | tool /elsewhere/ABGate.js sha256 ' + OWN8) });
    assert.equal(v.code, 0, v.text);
    assert.ok(!v.text.includes('(judge '), v.text);
});

// ---- A2 boundaries: a 2-lane GATED map, entries compared sorted ----------------------------------------------------------------
const GATED2 = { 'x:w': 'WITHIN', 'x:r': 'WITHIN' };
const SPEC2 = () => judgeSpec({ laneIds: IDS, gated: GATED2, shape: SHAPE, K, C, laneSha: SHA });
test('FX4B-A2 control: 2-lane spec, HEADER GATED in spec order reads 0', () => {
    const v = judge({ gated: GATED2, gatedLines: ['HEADER GATED x:w=WITHIN x:r=WITHIN; every other lane REPORTED'] }, SPEC2());
    assert.equal(v.code, 0, v.text);
});
test('FX4B-A2 2-lane spec, HEADER GATED reordered (x:r first) reads 0 (order does not matter)', () => {
    const v = judge({ gated: GATED2, gatedLines: ['HEADER GATED x:r=WITHIN x:w=WITHIN; every other lane REPORTED'] }, SPEC2());
    assert.equal(v.code, 0, v.text);
});
test('FX4B-A2 2-lane spec, HEADER GATED naming only x:w reads 2, `HEADER GATED x:w=WITHIN (want x:r=WITHIN x:w=WITHIN, C-75)` (sorted)', () => {
    shape2(judge({ gated: GATED2 }, SPEC2()), 'HEADER GATED x:w=WITHIN (want x:r=WITHIN x:w=WITHIN, C-75)');
});

// ---- neon-5c (moved from judge.fx4.todo.test.mjs; group A, C-83 VOIDXCHK; red on the pre-FX4 build, regression pin here) ----------
const NAN = 'NaN[NaN..NaN]';
const NAN_R = { A: NAN, ba: NAN, word: 'NONE', bm: NAN + 'ns', aa: NAN, slow: NAN, tail: ' VOID=[LOW-WORK foo; NAN A]' };
test('neon-5c x:r NaN stats with tail VOID=[LOW-WORK foo; NAN A] and no VOID line read 2, `VOID tail [LOW-WORK foo; NAN A] != its VOID lines []`', () => {
    const v = judge({ patch: { 'x:r': NAN_R } });
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('VOID tail [LOW-WORK foo; NAN A] != its VOID lines []'), v.text);
});
test('neon-5c control: the same NaN x:r log with its 2 matching VOID lines (tail order, before PROV end) reads 0', () => {
    const v = judge({ patch: { 'x:r': NAN_R }, voids: [VL, VN] });
    assert.equal(v.code, 0, v.text);
});

// ---- A1 teeth: the opus cross-audit T5.log (C-74), a real producer log whose RESULT B/A was printed from the aa column ----------
// test/fixtures/fx4/T5.log = audit/2026-11-27-crossaudit-opus/work/T5.log byte-identical (audit/ is gitignored), sha256
// 51ce003afe4182eecdff6e23a847cfef2434f53df3342ad4d145068142bf4720. Judging spec from the B1 census + T5's own HEADER lines:
// laneIds [null, double], both gated WITHIN (FINDINGS.md:26/84 "double gated WITHIN"; T5's HEADER GATED line), K=11 C=3,
// ops=4096,4096 minWindow=64,64 (T5 HEADER rung=), laneSha = T5's HEADER spec lane-sha256, tool dialect.
// Expected (orchestrator / B1 census): live 2 with the RAW-mismatch text; the frozen pre-FX4B build reads 0 (red there).
const T5_PATH = join(ROOT, 'test', 'fixtures', 'fx4', 'T5.log');
test('FX4B-A1 opus T5.log (double B/A printed 0.977 while RAW B/A reads 1.669) reads 2, `but RAW B/A reads 1.66900[1.63660..1.72205]`', () => {
    const buf = readFileSync(T5_PATH);
    assert.equal(createHash('sha256').update(buf).digest('hex'), '51ce003afe4182eecdff6e23a847cfef2434f53df3342ad4d145068142bf4720');
    const lines = buf.toString('utf8').split('\n').filter((l) => l !== '');
    const sp = judgeSpec({ laneIds: ['null', 'double'], gated: { null: 'WITHIN', double: 'WITHIN' }, shape: [['ops', '4096,4096'], ['minWindow', '64,64']], K: 11, C: 3,
        laneSha: '567e64b50f4760984e7a5a123ba2d51ab8b8c57ca133b6d0098b66eac04ea337' });
    const v = verdictOf(sp, lines);
    assert.equal(v.code, 2, v.text);
    assert.ok(v.text.includes('RESULT lane=double B/A=0.977[0.964..1.009] but RAW B/A reads 1.66900[1.63660..1.72205]'), v.text);
});

// ======================================================================================================================
// ---- FX-4B review r1 teeth (each row kills a named fail-open mutant; red on the frozen pre-FX4B build unless (control)) ----
const BA_LAY = lay('0.9900', '1.0000', '1.0100');
const rawCols = (id, o = {}) => 'RAW lane=' + id + ' B/A=' + (o.ba ?? BA_LAY) + ' AA=' + (o.aa ?? AA_LAY) + ' SLOW=' + (o.slow ?? SLOW_LAY) + (o.ab === undefined ? '' : ' AB=' + o.ab);
// a reps-differ x:r lane (C-34: AB present exactly when B's reps differ from A's): ab / B/AB / wordAB printed, bop + RAW + WARM carry AB
const abLane = (abf, abRaw) => ({ patch: { 'x:r': {
    reps: 'A:4,B:1,AB:1', abf, bop: BOP4 + ',AB:0.0000', raw: rawCols('x:r', { ab: abRaw }),
    warmLine: 'WARM lane=x:r round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0000 AA/A=1.0000 SLOW/A=2.0000 AB/A=1.8000' } } });
const ABF = 'ab=1.800[1.790..1.810] B/AB=1.000[0.990..1.010] wordAB=WITHIN';

// 1. the ab / aa / slow re-derivation (mutants: ['ab','AB'] / ['aa','AA'] / ['slow','SLOW'] dropped from STAT_RAW)
test('FX4B-r1 control: reps-differ x:r with ab=1.800[1.790..1.810] and RAW AB laid out at 1.7900 / 1.8000 / 1.8100 reads 0', () => {
    const v = judge(abLane(ABF, lay('1.7900', '1.8000', '1.8100')));
    assert.equal(v.code, 0, v.text);
});
test('FX4B-r1 reps-differ x:r RAW AB med 1.8006 under ab=1.800 reads 2, `but RAW AB reads 1.80060[1.79000..1.81000]`', () => {
    shape2(judge(abLane(ABF, lay('1.7900', '1.8006', '1.8100'))), 'RESULT lane=x:r ab=1.800[1.790..1.810] but RAW AB reads 1.80060[1.79000..1.81000] (C-74: each within 0.00055)');
});
test('FX4B-r1 x:w RAW AA med 1.0006 under aa=1.000 reads 2, `aa=1.000[0.990..1.010] but RAW AA reads 1.00060[0.99000..1.01000]`', () => {
    shape2(judge({ patch: { 'x:w': { raw: rawCols('x:w', { aa: lay('0.9900', '1.0006', '1.0100') }) } } }),
        'RESULT lane=x:w aa=1.000[0.990..1.010] but RAW AA reads 1.00060[0.99000..1.01000] (C-74: each within 0.00055)');
});
test('FX4B-r1 x:w RAW SLOW med 2.0006 under slow=2.000 reads 2, `but RAW SLOW reads 2.00060[1.90000..2.10000]`', () => {
    shape2(judge({ patch: { 'x:w': { raw: rawCols('x:w', { slow: lay('1.9000', '2.0006', '2.1000') }) } } }),
        'RESULT lane=x:w slow=2.000[1.900..2.100] but RAW SLOW reads 2.00060[1.90000..2.10000] (C-74: each within 0.00055)');
});

// 2. TOOL_SHA_RE anchors: each tail below is not ` | tool <path> sha256 <8 lowercase hex>` at end of line -> missing (run shape)
for (const tail of [' | tool /tmp/ABGate.js sha256 deadbeef1', ' | tool /tmp/ABGate.js sha256 DEADBEEF', ' | tool /tmp/ABGate.js sha256 deadbeef x',
    ' | tool /tmp/ABGate.js deadbeef', ' sha256 deadbeef']) {
    test('FX4B-r1 HEADER spec tail ' + JSON.stringify(tail) + ' reads 2, `HEADER spec tool sha256 missing`', () => shape2(judge({ spec: SPEC_HDR(tail) }), C75_MISSING));
}

// 3. GATED_LINE_RE `$` / literal suffix, and JUDGED_HEADS 'HEADER GATED '
const GATED_UNPARSED = 'HEADER GATED line unparsed (want HEADER GATED <id>=<WORD> ..; every other lane REPORTED, C-75)';
test('FX4B-r1 HEADER GATED with junk after the suffix (`REPORTED x`) reads 2, unparsed', () => {
    shape2(judge({ gatedLines: [GATED_LINE + ' x'] }), GATED_UNPARSED);
});
test('FX4B-r1 HEADER GATED with a lower-case suffix (`every other lane reported`) reads 2, unparsed', () => {
    shape2(judge({ gatedLines: ['HEADER GATED x:w=WITHIN; every other lane reported'] }), GATED_UNPARSED);
});
test('FX4B-r1 the only HEADER GATED line after PROV end reads 2, `line(s) after PROV end (first "HEADER GATED`', () => {
    shape2(judge({ gatedLines: [], extra: [GATED_LINE] }), 'line(s) after PROV end (first "HEADER GATED');
});

// 4. the 0.00055 edge itself (RAW_EPS): sorted s[2] = 0.9905, s[3] = 0.9906 -> type-7 q1 = 0.99055 by hand, exactly 0.00055 off
// the 0.990 print. In doubles |0.99055 - 0.990| = 0.00055000000000005 > 0.00055, so with RAW_EPS = 0 this row reads 2.
test('FX4B-r1 control: RAW B/A q1 exactly 0.00055 off the 0.990 print reads 0, no `C-74` (the tolerance is inclusive)', () => {
    const v = judge(rawP('0.9900,0.9900,0.9905,0.9906,1.0000,1.0000,1.0000,1.0100,1.0100,1.0100,1.0100'));
    assert.equal(v.code, 0, v.text);
    assert.ok(!v.text.includes('C-74'), v.text);
});

// 5. STAT_ORDER / STAT_POS over every field, RAW > 0 over every column
test('FX4B-r1 x:w B-A=0.00[0.01..0.02]ns reads 2, `B-A=0.00[0.01..0.02]ns quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { bm: '0.00[0.01..0.02]ns' } } }), 'RESULT lane=x:w B-A=0.00[0.01..0.02]ns' + C74_ORDER);
});
test('FX4B-r1 x:w A=1.00[1.01..1.02] reads 2, `A=1.00[1.01..1.02] quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { A: '1.00[1.01..1.02]' } } }), 'RESULT lane=x:w A=1.00[1.01..1.02]' + C74_ORDER);
});
// s[0] of AA is outside every K=11 quantile (q1 reads s[2..3]), so only the RAW > 0 check sees it
test('FX4B-r1 x:w RAW AA first value 0.0000 reads 2, `RAW lane=x:w AA value 0.0000 not > 0 (C-74)`', () => {
    const aa = ['0.0000', '0.9900', '0.9900', '0.9900', '1.0000', '1.0000', '1.0000', '1.0100', '1.0100', '1.0100', '1.0100'].join(',');
    shape2(judge({ patch: { 'x:w': { raw: rawCols('x:w', { aa }) } } }), 'RAW lane=x:w AA value 0.0000 not > 0 (C-74)');
});
test('FX4B-r1 reps-differ x:r B/AB=1.000[1.010..0.990] reads 2, `B/AB=1.000[1.010..0.990] quartiles out of order`', () => {
    shape2(judge(abLane('ab=1.800[1.790..1.810] B/AB=1.000[1.010..0.990] wordAB=WITHIN', lay('1.7900', '1.8000', '1.8100'))),
        'RESULT lane=x:r B/AB=1.000[1.010..0.990]' + C74_ORDER);
});
test('FX4B-r1 reps-differ x:r B/AB=0.000[0.000..0.000] wordAB=FASTER reads 2, `B/AB=0.000[0.000..0.000] not > 0 (C-74)`', () => {
    shape2(judge(abLane('ab=1.800[1.790..1.810] B/AB=0.000[0.000..0.000] wordAB=FASTER', lay('1.7900', '1.8000', '1.8100'))),
        'RESULT lane=x:r B/AB=0.000[0.000..0.000] not > 0 (C-74)');
});

// ======================================================================================================================
// ---- FX-4B B2 anchor-probe teeth (plan-FX4B-v1 TASK 7): each row kills a named fx4-judge mutant; red on the mutated build and on
// the frozen pre-FX4B-502fcaa build unless marked (control). Same builders and texts as above; RAW laid out by construction.
// 6. STAT_ORDER entries B / aa / slow / ab (mutants X4B-SO-B, X4B-SO-aa, X4B-SO-slow, X4B-SO-ab)
test('FX4B-B2 x:w B=1.00[1.01..1.02] reads 2, `B=1.00[1.01..1.02] quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { B: '1.00[1.01..1.02]' } } }), 'RESULT lane=x:w B=1.00[1.01..1.02]' + C74_ORDER);
});
test('FX4B-B2 x:w aa=1.000[1.010..0.990] reads 2, `aa=1.000[1.010..0.990] quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { aa: '1.000[1.010..0.990]' } } }), 'RESULT lane=x:w aa=1.000[1.010..0.990]' + C74_ORDER);
});
test('FX4B-B2 x:w slow=2.000[2.100..1.900] reads 2, `slow=2.000[2.100..1.900] quartiles out of order`', () => {
    shape2(judge({ patch: { 'x:w': { slow: '2.000[2.100..1.900]' } } }), 'RESULT lane=x:w slow=2.000[2.100..1.900]' + C74_ORDER);
});
test('FX4B-B2 reps-differ x:r ab=1.800[1.810..1.790] reads 2, `ab=1.800[1.810..1.790] quartiles out of order`', () => {
    shape2(judge(abLane('ab=1.800[1.810..1.790] B/AB=1.000[0.990..1.010] wordAB=WITHIN', lay('1.7900', '1.8000', '1.8100'))),
        'RESULT lane=x:r ab=1.800[1.810..1.790]' + C74_ORDER);
});

// 7. STAT_POS entries aa / slow / ab, and the q1 conjunct of `> 0` (mutants X4B-SPOS-aa, X4B-SPOS-slow, X4B-SPOS-ab, X4B-POS-q1Ge); the RAW
// columns laid out at the print (0.0000 values add their own RAW reason; each row asserts the RESULT reason)
test('FX4B-B2 x:r aa=0.000[0.000..0.000] reads 2, `RESULT lane=x:r aa=0.000[0.000..0.000] not > 0 (C-74)`', () => {
    shape2(judge({ patch: { 'x:r': { aa: '0.000[0.000..0.000]' } } }), 'RESULT lane=x:r aa=0.000[0.000..0.000] not > 0 (C-74)');
});
test('FX4B-B2 x:r slow=0.000[0.000..0.000] reads 2, `RESULT lane=x:r slow=0.000[0.000..0.000] not > 0 (C-74)`', () => {
    shape2(judge({ patch: { 'x:r': { slow: '0.000[0.000..0.000]' } } }), 'RESULT lane=x:r slow=0.000[0.000..0.000] not > 0 (C-74)');
});
test('FX4B-B2 reps-differ x:r ab=0.000[0.000..0.000] reads 2, `RESULT lane=x:r ab=0.000[0.000..0.000] not > 0 (C-74)`', () => {
    shape2(judge(abLane('ab=0.000[0.000..0.000] B/AB=1.000[0.990..1.010] wordAB=WITHIN', lay('0.0000', '0.0000', '0.0000'))),
        'RESULT lane=x:r ab=0.000[0.000..0.000] not > 0 (C-74)');
});
test('FX4B-B2 x:r B/A=0.010[0.000..0.020] word=FASTER (only q1 at 0) reads 2, `B/A=0.010[0.000..0.020] not > 0 (C-74)`', () => {
    shape2(judge({ patch: { 'x:r': { ba: '0.010[0.000..0.020]', word: 'FASTER' } } }), 'RESULT lane=x:r B/A=0.010[0.000..0.020] not > 0 (C-74)');
});

// 8. RAW > 0 over the SLOW and AB columns (mutants X4B-RAWP-noSlowAB, X4B-RAWP-noAB); s[0] is outside every K=11 quantile
test('FX4B-B2 x:w RAW SLOW first value 0.0000 reads 2, `RAW lane=x:w SLOW value 0.0000 not > 0 (C-74)`', () => {
    const slow = ['0.0000', '1.9000', '1.9000', '1.9000', '2.0000', '2.0000', '2.0000', '2.1000', '2.1000', '2.1000', '2.1000'].join(',');
    shape2(judge({ patch: { 'x:w': { raw: rawCols('x:w', { slow }) } } }), 'RAW lane=x:w SLOW value 0.0000 not > 0 (C-74)');
});
test('FX4B-B2 reps-differ x:r RAW AB first value 0.0000 reads 2, `RAW lane=x:r AB value 0.0000 not > 0 (C-74)`', () => {
    const ab = ['0.0000', '1.7900', '1.7900', '1.7900', '1.8000', '1.8000', '1.8000', '1.8100', '1.8100', '1.8100', '1.8100'].join(',');
    shape2(judge(abLane(ABF, ab)), 'RAW lane=x:r AB value 0.0000 not > 0 (C-74)');
});

// 9. summ3G sorts numerically (mutant X4B-S-sortLex: a default string sort puts 10.x before 9.x)
test('FX4B-B2 control: x:w slow=10.000[9.500..10.500] with RAW SLOW laid out across the 9 -> 10 digit boundary reads 0, no `C-74`', () => {
    const v = judge({ patch: { 'x:w': { slow: '10.000[9.500..10.500]' } } });
    assert.equal(v.code, 0, v.text);
    assert.ok(!v.text.includes('C-74'), v.text);
});

// 10. GATED_LINE_RE / GATED_ENTRY_RE grammar: each line below is refused as unparsed, never compared as a map (mutants
// X4B-GE-noCaret / X4B-GE-noDollar / X4B-GE-noAnchors / X4B-GE-anyId / X4B-GE-plusStar / X4B-GL-oneOrTwo), and the FASTER word
// parses (X4B-GE-noFaster)
for (const [name, gl] of [
    ['trailing junk on the word (x:w=WITHINX)', 'HEADER GATED x:w=WITHINX; every other lane REPORTED'],
    ['a leading non-id character (!x:w=WITHIN)', 'HEADER GATED !x:w=WITHIN; every other lane REPORTED'],
    ['an empty lane id (=WITHIN)', 'HEADER GATED =WITHIN; every other lane REPORTED'],
]) {
    test('FX4B-B2 HEADER GATED entry with ' + name + ' reads 2, `HEADER GATED line unparsed`', () => shape2(judge({ gatedLines: [gl] }), GATED_UNPARSED));
}
test('FX4B-B2 HEADER GATED with a duplicated entry (x:w=WITHIN x:r=WITHIN x:r=WITHIN) reads 2, `HEADER GATED x:r=WITHIN x:r=WITHIN x:w=WITHIN (want x:r=WITHIN x:w=WITHIN, C-75)`', () => {
    shape2(judge({ gated: GATED2, gatedLines: ['HEADER GATED x:w=WITHIN x:r=WITHIN x:r=WITHIN; every other lane REPORTED'] }, SPEC2()),
        'HEADER GATED x:r=WITHIN x:r=WITHIN x:w=WITHIN (want x:r=WITHIN x:w=WITHIN, C-75)');
});
test('FX4B-B2 control: 2-lane spec x:w WITHIN + x:r FASTER, HEADER GATED x:w=WITHIN x:r=FASTER, x:r B/A=0.500 FASTER reads 0', () => {
    const g = { 'x:w': 'WITHIN', 'x:r': 'FASTER' };
    const v = judge({ gated: g, gatedLines: ['HEADER GATED x:w=WITHIN x:r=FASTER; every other lane REPORTED'], patch: { 'x:r': { ba: '0.500[0.490..0.510]', word: 'FASTER' } } },
        judgeSpec({ laneIds: IDS, gated: g, shape: SHAPE, K, C, laneSha: SHA }));
    assert.equal(v.code, 0, v.text);
});

// 11. TOOL_SHA_RE literals: the ' | ' separator, the word tool, a non-empty path (mutants X4B-TS-anySep / X4B-TS-noToolWord / X4B-TS-pathStar)
for (const tail of [' ; tool /tmp/ABGate.js sha256 deadbeef', ' | /tmp/ABGate.js sha256 deadbeef', ' | tool  sha256 deadbeef']) {
    test('FX4B-B2 HEADER spec tail ' + JSON.stringify(tail) + ' reads 2, `HEADER spec tool sha256 missing`', () => shape2(judge({ spec: SPEC_HDR(tail) }), C75_MISSING));
}
test('FX4B-B2 HEADER spec tail " x| tool /tmp/ABGate.js sha256 deadbeef" (no space before the bar) reads 2, `HEADER spec tool sha256 missing` (mutant X4B-TS-noLead)', () => {
    shape2(judge({ spec: SPEC_HDR(' x| tool /tmp/ABGate.js sha256 deadbeef') }), C75_MISSING);
});
// GATED_LINE_RE `^` (mutant X4B-GL-noCaret): startsWith checks only the prefix; an unanchored regex would match a later well-formed tail
test('FX4B-B2 HEADER GATED  HEADER GATED x:w=WITHIN (double space, a well-formed GATED tail) reads 2, `HEADER GATED line unparsed`', () => shape2(judge({ gatedLines: ['HEADER GATED  HEADER GATED x:w=WITHIN; every other lane REPORTED'] }), GATED_UNPARSED));
