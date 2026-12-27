// test/fx7.g1.test.mjs -- FX-7 G1 B2 (plan-FX7 G1 TASKS 3-5, ASSERTIONS A2 / A3; SPEC C-79 branch E, C-91 (1), C-38) and
// FX-WS B2 (plan-FXWS-v1 TASK 4, A1 / A2; C-79 branch E as amended by C-96: every counted AA round < WS_MIN).
// DETERMINISTIC: source text + lines.json / surface.mjs (row 4) (no child process, no clock). The killer file of the fx7-g1 (MW1-MW3) and fx-ws (WS1-WS8) mutants, kept apart
// from selftest.untimed.test.mjs so its mutants.test control file set is green on its own (the selftest.untimed set
// inherited the C-38 lines.json reds until the strict re-capture, done in 962c682).
//   1. The warm-skew marker (INJECTIONS, sliced from ABGate.js): 0 matches on WARM lines (all below WS_MIN) at AA/A 1.0550 / 1.0588 /
//      1.0733 / 1.4999, 1 on 1.5000 / 2.9242 / 4.8857; must-fail: the pre-FX7 marker (the tracked 838cb01e copy in
//      test/fixtures/fx5/frozen-838cb01e/, byte-identical marker and warm-skew block in 74c91a33) matches 1.0550 / 1.0588 / 1.0733.
//   2. warmSkewWhy, sliced from ABGate.js (between 'function warmSkewWhy(' and the next top-level '/**'), bound to WS_MIN /
//      AA_HI / num read from the same source text (never hard-coded; AA_HI is unused since C-96 and stays bound for the
//      mutants that bring it back): round 0 >= WS_MIN inclusive, counted < WS_MIN exclusive, a leaked warm round at the
//      first / middle / last index; must-fail: the pre-FX7 inline block (838cb01e) passes a counted 2.8337 round and the
//      1.4999 round 0; the 699cac7f function (test/fixtures/fxws/warmSkewWhy-699cac7f.txt, sha pinned) refuses the real
//      counted 1.0594 / 1.0690 / 1.0756 noise rounds with its "not <= 1.05" reason.
//   3. SLOW_MED drift guard: surfaceSha hashes only the INJECTIONS block + PINS, so a SLOW_MED edit would move WS_MIN
//      without moving the hard-coded marker `1\.[0-4]`; the live marker must match a WARM line at WS_MIN and not 1e-4 under
//      it; must-fail: a source copy with SLOW_MED = 1.30 reads red.
//   4. surface.mjs: its WS_MIN pin equals ABGate.js's WS_MIN (evaluated from the source text); childGate's C-79 branch E
//      (C-96) clause, and realControls' two controls of it, on the warm-skew child (lines.json with that child's RAW AA replaced, so this row does not read the capture's own values).
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { injectionsOf, childGate, realControls, WS_MIN as SURFACE_WS_MIN } from './fixtures/timed-real/surface.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = readFileSync(join(ROOT, 'ABGate.js'), 'utf8');
const OLD = readFileSync(join(ROOT, 'test', 'fixtures', 'fx5', 'frozen-838cb01e', 'ABGate.js'), 'utf8');
/** FX-WS: warmSkewWhy as it stood at 699cac7f (clause (c) `<= AA_HI`), cut from that build by B0. */
const WHY_699 = readFileSync(join(ROOT, 'test', 'fixtures', 'fxws', 'warmSkewWhy-699cac7f.txt'), 'utf8');
const WHY_699_SHA = '8f89753788566eb00c2ef7cc10d2875d54f384e3abc3ddba23d537f941e9ff0e';
const LINES = join(ROOT, 'test', 'fixtures', 'timed-real', 'lines.json');

/** The text of `src` from `from` (included, exactly once) to the first `to` after it (excluded). */
function between(src, from, to) {
    const a = src.indexOf(from);
    assert.ok(a >= 0 && src.indexOf(from, a + 1) < 0, 'slice start not found exactly once: ' + from);
    const z = src.indexOf(to, a + from.length);
    assert.ok(z > a, 'slice end not found: ' + to);
    return src.slice(a, z);
}
/** An exact-once replacement (a control copy of the source text). */
function once(src, from, to) {
    const i = src.indexOf(from);
    assert.ok(i >= 0 && src.indexOf(from, i + 1) < 0, 'control site must match exactly once: ' + from);
    return src.slice(0, i) + to + src.slice(i + from.length);
}
/** A top-level numeric `export const NAME = <number>;` of the source text. */
function constOf(src, name) {
    const m = new RegExp('^export const ' + name + ' = ([0-9.]+);$', 'm').exec(src);
    assert.ok(m !== null, name + ' not found');
    return Number(m[1]);
}
/** WS_MIN evaluated from the source text: its own line, over SLOW_MED read from the same text. */
function wsMinOf(src) {
    const m = /^const WS_MIN = ([^;\n]+);$/m.exec(src);
    assert.ok(m !== null, 'const WS_MIN line not found');
    return new Function('SLOW_MED', 'return (' + m[1] + ');')(constOf(src, 'SLOW_MED'));
}
/** num (NUM_RE + num) sliced from the source text. */
const numOf = (src) => new Function(between(src, 'const NUM_RE = ', '\nconst fin3 = ') + '\nreturn num;')();
/** warmSkewWhy sliced from the source text, bound to its WS_MIN / AA_HI / num. */
const whyOf = (src, fn = between(src, 'function warmSkewWhy(', '\n/**')) => new Function('WS_MIN', 'AA_HI', 'num', fn + '\nreturn warmSkewWhy;')(
    wsMinOf(src), constOf(src, 'AA_HI'), numOf(src));
/** The pre-FX7 inline warm-skew block (838cb01e), wrapped as (out, lane, k) -> its `extra` clauses. */
const oldWhyOf = (src) => {
    const body = between(src, "        if (name === 'warm-skew') {\n", '        // U8 (C-37): one real child line');
    const f = new Function('r', 'lane', 'k', 'name', 'AA_HI', 'num', "let extra = '';\n" + body + '\nreturn extra;');
    const aaHi = constOf(src, 'AA_HI'), num = numOf(src);
    return (out, lane, k) => f({ out }, lane, k, 'warm-skew', aaHi, num);
};
const warm = (lane, v) => 'WARM lane=' + lane + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0522 AA/A=' + v + ' SLOW/A=3.3233';
const raw = (lane, aa) => 'RAW lane=' + lane + ' B/A=0.9947,0.9954,1.0121 AA=' + aa + ' SLOW=2.8183,2.8014,2.8924';
const out = (...ls) => ['RESULT lane=x (gated) stub', ...ls, 'VERDICT NO VERDICT (run shape) shape=[stub]', ''].join('\n');
const matches = (m, vs) => vs.map((v) => (m.test(warm('null', v)) ? 1 : 0));

test('FX-7 G1 A2 warm-skew marker: 0 on WARM 1.0550 / 1.0588 / 1.0733 / 1.4999 (all below WS_MIN), 1 on 1.5000 / 2.9242 / 4.8857; must-fail: the pre-FX7 marker matches 1.0550 / 1.0588 / 1.0733', () => {
    const m = injectionsOf(SRC)['warm-skew'].marker, old = injectionsOf(OLD)['warm-skew'].marker;
    assert.ok(m instanceof RegExp && old instanceof RegExp);
    assert.notEqual(m.source, old.source, 'the live marker is not the pre-FX7 one');
    assert.deepEqual(matches(m, ['1.0550', '1.0588', '1.0733', '1.4999']), [0, 0, 0, 0]);
    assert.deepEqual(matches(m, ['1.5000', '2.9242', '4.8857']), [1, 1, 1]);
    assert.deepEqual(matches(m, ['0.9569', '1.0000', '1.0500', '1.0031']), [0, 0, 0, 0], 'in-band values');
    // the own injected line of selftest.untimed's SYNTH (1.9124) still matches
    assert.equal(m.test('WARM lane=jl:clean round 0 (discarded, not in any median) A/A=1.0000 B/A=0.9981 AA/A=1.9124 SLOW/A=2.4410'), true);
    // must-fail: the pre-FX7 marker reads the un-skewed round-0 (clean null 1.0550 / 1.0588, slow-dead 1.0733) lines as skewed (the b26 capture refusal)
    assert.deepEqual(matches(old, ['1.0550', '1.0588', '1.0733']), [1, 1, 1]);
});

test('FX-7 G1 A2 warmSkewWhy (sliced, WS_MIN / AA_HI / num from the source text): the C-79 branch E cases (C-96: counted < WS_MIN); no throw on a missing line / field; must-fail: the pre-FX7 block passes 2.8337 and W1.4999, 699cac7f refuses 1.0594 / 1.0690 / 1.0756', () => {
    assert.equal(wsMinOf(SRC), 1 + 2 * (constOf(SRC, 'SLOW_MED') - 1));
    const why = whyOf(SRC), x = 'x';
    assert.equal(why(out(raw(x, '1.0008,1.0016,1.0006'), warm(x, '2.9242')), x, 3), '');
    assert.equal(why(out(raw(x, '1.0500,1.0500,1.0500'), warm(x, '1.5000')), x, 3), '', 'round 0 >= WS_MIN inclusive, counted < WS_MIN exclusive');
    // FX-WS A1: real per-round noise above AA_HI passes (the median band is the VOID AA-DRIFT line, not this check)
    const NOISE = [
        ['0.9659,1.0594,1.0057', '5.0193', 'the r1 SELFTEST warm-skew child'],
        ['1.0336,1.0488,1.0690', '5.0193', 'a warm-skew child of capture 624cae14'],
        ['1.0756,1.0166,1.0638', '5.1012', 'the B15 warm-skew child (.handoff/evidence/B15-probe-prime-K3.log:306-307)'],
        ['0.9930,1.0095,1.0724', '5.0193', 'tool-deopt, injected (NOT-TF), REPORTED: not an un-injected child'],
    ];
    for (const [aa, w, what] of NOISE) assert.equal(why(out(raw(x, aa), warm(x, w)), x, 3), '', what);
    // FX-WS A2: the counted boundary, one row per side of the comparator, then real leaks and NaN
    const LEAK = ' not < 1.50 (a leaked warm round);';
    assert.equal(why(out(raw(x, '1.0000,1.4999,1.0000'), warm(x, '2.9242')), x, 3), '', 'counted 1.4999 is below WS_MIN');
    for (const v of ['1.5000', '2.8337', 'NaN']) {
        assert.equal(why(out(raw(x, '1.0010,' + v + ',1.0020'), warm(x, '2.9242')), x, 3), ' RAW AA 1.0010,' + v + ',1.0020 has counted round "' + v + '"' + LEAK);
    }
    // the leak at index 0 (a real child of the no-round-0-discard mutant OM8, .handoff/evidence/fxtf/scratch/tree64/audit/
    // 2026-11-27-crossaudit-opus/work/T4.log:14) and its mirror at the last index: every counted round is read
    for (const aa of ['4.7369,0.9928,1.0103', '1.0103,0.9928,4.7369']) {
        assert.equal(why(out(raw(x, aa), warm(x, '4.7369')), x, 3), ' RAW AA ' + aa + ' has counted round "4.7369"' + LEAK);
    }
    const w14 = why(out(raw(x, '1.0008,1.0016,1.0006'), warm(x, '1.4999')), x, 3);
    assert.equal(w14, ' WARM AA/A 1.4999 not >= 1.50 (the skew did not land in round 0);');
    const two = why(out(raw(x, '1.0008,1.0016'), warm(x, '2.9242')), x, 3);
    assert.equal(two, ' RAW AA 1.0008,1.0016 does not hold exactly 3 counted round(s);');
    // a missing WARM / RAW line, a RAW line without AA=: a reason each, never a throw
    let r = '';
    assert.doesNotThrow(() => { r = why(out(raw(x, '1.0008,1.0016,1.0006')), x, 3); });
    assert.match(r, /^ WARM AA\/A NaN not >= 1\.50 /);
    assert.doesNotThrow(() => { r = why(out(warm(x, '2.9242')), x, 3); });
    assert.equal(r, ' RAW AA null does not hold exactly 3 counted round(s);');
    assert.doesNotThrow(() => { r = why(out('RAW lane=x B/A=0.9947,0.9954,1.0121 SLOW=2.8183,2.8014,2.8924', warm(x, '2.9242')), x, 3); });
    assert.equal(r, ' RAW AA undefined does not hold exactly 3 counted round(s);');
    assert.doesNotThrow(() => { r = why('', x, 3); });
    assert.ok(r.includes(' WARM AA/A NaN not >= ') && r.includes(' RAW AA null does not hold '), r);
    // the lane prefix: lines of lane xy never satisfy lane x
    const xy = why(out(raw('xy', '1.0008,1.0016,1.0006'), warm('xy', '2.9242')), x, 3);
    assert.ok(xy.includes(' WARM AA/A NaN not >= ') && xy.includes(' RAW AA null does not hold '), xy);
    assert.equal(why(out(raw('xy', '1.0008,1.0016,1.0006'), warm('xy', '2.9242')), 'xy', 3), '');
    // must-fail: the pre-FX7 inline block passes a counted 2.8337 round and a 1.4999 round 0
    const old = oldWhyOf(OLD);
    assert.equal(old(out(raw(x, '1.0008,1.0016,1.0006'), warm(x, '2.9242')), x, 3), '', 'the old block runs on a good child');
    assert.equal(old(out(raw(x, '1.0010,2.8337,1.0020'), warm(x, '2.9242')), x, 3), '');
    assert.equal(old(out(raw(x, '1.0008,1.0016,1.0006'), warm(x, '1.4999')), x, 3), '');
    // must-fail (FX-WS A1): the 699cac7f function refuses the same noise rounds
    assert.equal(createHash('sha256').update(WHY_699).digest('hex'), WHY_699_SHA, 'the 699cac7f fixture');
    const w699 = whyOf(SRC, WHY_699);
    assert.equal(w699(out(raw(x, '1.0008,1.0016,1.0006'), warm(x, '2.9242')), x, 3), '', 'the 699cac7f function runs on a good child');
    for (const [i, bad] of [[0, '1.0594'], [1, '1.0690'], [2, '1.0756']]) {
        assert.equal(w699(out(raw(x, NOISE[i][0]), warm(x, NOISE[i][1])), x, 3), ' RAW AA ' + NOISE[i][0] + ' has counted round "' + bad + '" not <= 1.05;', NOISE[i][2]);
    }
});

test('FX-7 G1 SLOW_MED drift guard: the live marker matches a WARM line at WS_MIN (from the source text) and not 1e-4 under it; must-fail: SLOW_MED = 1.30 reads red', () => {
    const guard = (src) => {
        const ws = wsMinOf(src), m = injectionsOf(src)['warm-skew'].marker;
        return [m.test(warm('null', ws.toFixed(4))), m.test(warm('null', (ws - 1e-4).toFixed(4)))];
    };
    assert.deepEqual(guard(SRC), [true, false], 'the marker threshold is WS_MIN at the printed precision');
    const drift = once(SRC, '\nexport const SLOW_MED = 1.25;\n', '\nexport const SLOW_MED = 1.30;\n');
    assert.equal(wsMinOf(drift).toFixed(4), '1.6000');
    assert.notDeepEqual(guard(drift), [true, false], 'a SLOW_MED edit splits the marker from WS_MIN: the guard must read red');
});

test('FX-7 G1 surface.mjs: WS_MIN pin equals ABGate.js WS_MIN; childGate (C-79 branch E, C-96) on the warm-skew child: counted AA < WS_MIN ok, 1.5000 / 2.8337 / NaN / 2 values / no RAW red; realControls misses neither warm-skew control', () => {
    assert.equal(SURFACE_WS_MIN, wsMinOf(SRC));
    const table = injectionsOf(SRC), d = JSON.parse(readFileSync(LINES, 'utf8'));
    const ws = (fn) => {
        const c2 = {};
        for (const k of Object.keys(d.children)) c2[k] = { ...d.children[k], lines: d.children[k].lines.slice() };
        c2['warm-skew null'].lines = fn(c2['warm-skew null'].lines);
        return childGate(table, c2).filter((s) => s.startsWith('warm-skew null: '));
    };
    const setAA = (aa) => (ls) => ls.map((l) => (l.startsWith('RAW lane=null ') ? l.replace(/ AA=\S+/, ' AA=' + aa) : l));
    assert.equal(d.children['warm-skew null'].lines.filter((l) => l.startsWith('RAW lane=null ')).length, 1);
    assert.deepEqual(ws(setAA('1.0008,1.0016,1.0006')), []);
    assert.deepEqual(ws(setAA('0.9659,1.0594,1.0057')), [], 'a noise round above AA_HI passes (C-96)');
    assert.deepEqual(ws(setAA('1.0000,1.4999,1.0000')), [], 'counted < WS_MIN exclusive');
    for (const v of ['1.5000', '2.8337', 'NaN']) assert.deepEqual(ws(setAA('1.0010,' + v + ',1.0020')), ['warm-skew null: RAW AA counted round "' + v + '" not < 1.50 (C-79 branch E, C-96)']);
    assert.deepEqual(ws(setAA('1.0010,1.0020')), ['warm-skew null: RAW AA=1.0010,1.0020 holds 2 counted round(s) (want K = 3)']);
    const none = ws((ls) => ls.filter((l) => !l.startsWith('RAW ')));
    assert.ok(none.includes('warm-skew null: 0 RAW lines (want 1: C-79 branch E reads its counted AA)'), none.join('\n'));
    // realControls' two warm-skew controls (1.5000 / NaN) are rejected by this clause (its other controls: selftest.untimed)
    assert.deepEqual(realControls(table, d.children).miss.filter((s) => s.startsWith('control warm-skew null RAW AA ')), []);
});
