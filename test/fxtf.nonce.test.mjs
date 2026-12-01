// test/fxtf.nonce.test.mjs -- FX-TF batch B3b (plan-FXTF-v1-delta2 ASSERTION A9; SPEC C-92 (1) "a fresh probe"). MIT (c) Zahary Shinikchiev.
// armNatives rebuilt its probes from identical source on every call; a V8 that shares feedback between same-source
// new Function closures (node 24, V8 13.6) lets pMg carry TurboFan by ~the 5th arm in one process -> false STOP CLASSIFIER.
//   (a) live tool, toy gate, 12 re-arms in ONE child: every code 0, 0 STOP lines, exit 0.  Frozen: red on node 24.
//   (b) must-fail control: the pMg line rewritten to the old same-source form -> codes[0] 0, >= 1 code 1, every code 0 or 1,
//       every STOP is the "Maglev probe carries TF_BIT" one.  Runs when sharing is true or unknown (null never skips).
//       Frozen: where sharing is not false, once() finds no new-form site -> red. On node 26 (sharing false) (b) skips
//       before once() runs, so the frozen build is green here: A10 (test/fxtf.maglev.test.mjs) is what turns 26 red.
//   (c) pure sharesOf table (the mgprobe.log rows of burst 34 FX-TF B2).
// %IsMaglevEnabled() false -> (a) and (b) are named skips; sharing false -> (b) is a named skip.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { TOOL, TOY_GATE, FXTF, run, facts, stops, cleanup, toolCopy, once } from './fixtures/fxtf/common.mjs';

after(cleanup);
const F = facts();
const NO_MAGLEV = F.maglev === false;
const nv = (n) => n + ' NO VERDICT: %IsMaglevEnabled() false on V8 ' + F.v8 + ' (built without Maglev), node ' + process.version;

/** sharesOf(same, uniq): true when same-source probes' statuses differ from the unique-source constant; false when equal; null
 *  (fails closed) for anything that is not two length-12 arrays with a constant uniq. */
function sharesOf(same, uniq) {
    if (!Array.isArray(same) || !Array.isArray(uniq) || same.length !== 12 || uniq.length !== 12) return null;
    if (!uniq.every((v) => v === uniq[0])) return null;
    return same.some((v) => v !== uniq[0]);
}
const ROW24 = [49, 49, 49, 305, 81, 81, 81, 81, 81, 81, 81, 81];
const U49 = new Array(12).fill(49);
const ROW26 = new Array(12).fill(25);

const fb = (() => {
    if (NO_MAGLEV) return null;
    const r = run(join(FXTF, 'fbshare.mjs'), []);
    const line = r.stdout.split('\n').filter((l) => l.startsWith('{')).pop();
    if (r.status !== 0 || line === undefined) throw new Error('fbshare failed (' + r.status + '): ' + r.out.slice(0, 400));
    return JSON.parse(line);
})();
const SHARES = fb === null ? null : sharesOf(fb.same, fb.uniq);

const rearm = (tool, n) => {
    const r = run(join(FXTF, 'rearm.mjs'), [tool, TOY_GATE, String(n)]);
    const line = r.stdout.split('\n').filter((l) => l.startsWith('{')).pop();
    assert.ok(r.status === 0 && line !== undefined, 'rearm child failed (' + r.status + '): ' + r.out.slice(0, 600));
    return JSON.parse(line);
};

test('A9 (a) 12 re-arms in one process: every code 0, no STOP line', (t) => {
    if (NO_MAGLEV) return t.skip(nv('A9'));
    const r = rearm(TOOL, 12);
    assert.equal(r.codes.length, 12);
    assert.deepEqual(r.codes, new Array(12).fill(0), JSON.stringify(r.stops));
    assert.deepEqual(r.stops, []);
});

test('A9 (b) control: the old same-source pMg line -> a false Maglev-carries-TF_BIT STOP after the first arm', (t) => {
    if (NO_MAGLEV) return t.skip(nv('A9 control'));
    if (SHARES === false) return t.skip('A9 control NO VERDICT: V8 ' + F.v8 + ' keeps same-source new Function feedback per closure (fact: 12 same-source Maglev probes all status ' + fb.same[0] + '), node ' + process.version);
    const NEWL = 'const pMg = new Function(\'x\', \'// ab-gate native-probe #\' + (NONCE++) + \'\\nreturn (x * 5 + 1) | 0;\');';
    const OLDL = 'const pMg = new Function(\'x\', \'return (x * 5 + 1) | 0;\');';
    const tool = toolCopy('nonce-old', (src) => once(src, NEWL, OLDL));
    const r = rearm(tool, 12);
    assert.equal(r.codes[0], 0, JSON.stringify(r.codes));
    assert.ok(r.codes.some((c) => c === 1), JSON.stringify(r.codes));
    assert.ok(r.codes.every((c) => c === 0 || c === 1), JSON.stringify(r.codes));
    assert.ok(r.stops.length >= 1);
    for (const s of r.stops) assert.match(s, /^STOP CLASSIFIER: Maglev probe carries TF_BIT \(status \d+\)$/);
});

test('A9 (c) sharesOf: node 24 row -> true, node 26 row -> false, malformed -> null', () => {
    assert.equal(sharesOf(ROW24, U49), true);
    assert.equal(sharesOf(ROW26, ROW26), false);
    assert.equal(sharesOf(ROW24, [49, 49, 49, 49, 49, 49, 49, 49, 49, 49, 49, 81]), null); // non-constant uniq
    assert.equal(sharesOf(ROW24.slice(0, 11), U49), null);                                  // length 11
    assert.equal(sharesOf(ROW24, U49.slice(0, 11)), null);
    assert.equal(sharesOf(null, null), null);                                               // non-array
    assert.equal(sharesOf('x', U49), null);
});
