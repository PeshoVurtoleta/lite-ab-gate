// test/fxtf.test.mjs -- FX-TF batch B3 (plan-FXTF-v1 ASSERTIONS A1 / A4, DELTA 1 A2; SPEC C-89, C-90 (3), C-92). MIT (c) Zahary Shinikchiev.
// The tool under test is env AB_GATE_TOOL (default <repo>/ABGate.js); expected values are the plan ASSERTIONS' literals and STOP
// texts, never a run of the implementation. Children: process.execPath with the tool's REQUIRED flags; --oracle-only reads no clock.
// 0 skips on every leg. Skips never key on the node major: the V8 facts come from fixtures/fxtf/v8fact.mjs (the V8 under test).
//   A1  tfBitFor (sliced from the tool source): '12.4.254.21-node.33' 64, '13.6.233.10-node.18' 64, '14.0.999.1' 64, '14.1.1.0' 32,
//       '14.6.202.33-node.28' 32, '15.0.0.0' 32, 'x' / '' / '14' / undefined 0; anchors: `const TF_BIT = tfBitFor(process.versions.v8);`
//       once, identCheck( at 2 call sites + its definition.      Old (7b741a68): no tfBitFor -> red.
//   A2  (a) live toy --oracle-only exit 0 with HEADER rung=, no /Maglev/ line on stdout or stderr (Maglev off: default on a Maglev-less V8,
//           --no-maglev otherwise, its fact re-read); a default run also exits 0.   Old: red where the V8 has TF bit 0x40 (node 22 / 24).
//       (b) a copy with the wrong TF bit (0x20 when this V8's forced-TF word lacks it, else 0x40) -> exit 1, exactly 1 STOP CLASSIFIER
//           TF_BIT self-check failed; control: the right bit -> exit 0.   Old: passes (a must-fail control of the copy mechanism).
//       (c) a copy whose process.versions.v8 reads "garbage" -> the unparsable STOP; a copy whose %IsMaglevEnabled() reads as a string -> `IsMaglevEnabled
//           unavailable`.   Old: red everywhere.
//   A4  swap-at-import gate (fixtures/fxtf/swap.gate.mjs; delegating GCProfiler / getHeapSpaceStatistics replacements) under --oracle-only
//       -> exit 1, `swapped (armNatives)`; each of both / gcp / ghs; control: no swap -> exit 0.   Old: no STOP -> red.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { TOOL, SRC, TOY_GATE, run, facts, stops, count, cleanup, once, toolCopy, withTfBit, swapGate } from './fixtures/fxtf/common.mjs';

after(cleanup);
const F = facts();
const TF = F.tf;

// ============================================================ A1
function tfBitFor() {
    const a = SRC.indexOf('function tfBitFor(');
    assert.ok(a >= 0 && SRC.indexOf('function tfBitFor(', a + 1) < 0, 'function tfBitFor( must exist exactly once');
    const z = SRC.indexOf('\n}\n', a);
    assert.ok(z > a, 'tfBitFor must close');
    return new Function('"use strict";\n' + SRC.slice(a, z + 2) + '\nreturn tfBitFor;')();
}
test('A1 tfBitFor (sliced): V8 >= 14.1 -> 32, below -> 64, unparsable -> 0', () => {
    const f = tfBitFor();
    const table = [['12.4.254.21-node.33', 64], ['13.6.233.10-node.18', 64], ['14.0.999.1', 64], ['14.1.1.0', 32],
        ['14.6.202.33-node.28', 32], ['15.0.0.0', 32], ['x', 0], ['', 0], ['14', 0], [undefined, 0],
        [' 14.1.0', 0], ['v14.1.0', 0], ['14.10.0', 32], ['14.1', 0], [null, 0]];
    for (const [v, want] of table) assert.equal(f(v), want, 'tfBitFor(' + JSON.stringify(v) + ')');
});
test('A1 anchors: `const TF_BIT = tfBitFor(process.versions.v8);` once; identCheck( at 2 call sites + its definition', () => {
    assert.equal(count(SRC, 'const TF_BIT = tfBitFor(process.versions.v8);'), 1);
    assert.equal(count(SRC, 'const TF_BIT = 32;'), 0, 'the literal initializer is gone');
    assert.equal(count(SRC, 'function identCheck('), 1);
    const code = SRC.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
    assert.equal(count(code, 'identCheck('), 3, 'identCheck( in code lines: 1 definition + 2 call sites');
});

// ============================================================ A2
const TOY_ARGS = ['--oracle-only'];
const noMaglev = (r, what) => {
    assert.ok(!/Maglev/.test(r.stdout), what + ': /Maglev/ on stdout: ' + r.stdout.slice(0, 300));
    assert.ok(!/Maglev/.test(r.stderr), what + ': /Maglev/ on stderr: ' + r.stderr.slice(0, 300));
};
function assertClean(r, what) {
    assert.equal(r.status, 0, what + ': ' + r.out.slice(0, 600));
    assert.ok(/^HEADER rung=/m.test(r.out), what + ': HEADER rung= missing');
    assert.equal(stops(r.out).length, 0, what + ': ' + JSON.stringify(stops(r.out)));
}
test('A2 (a) Maglev off: live toy --oracle-only exits 0 with HEADER rung=, no /Maglev/ line on stdout or stderr', () => {
    // maglev true -> --no-maglev (the fact re-read under it must be false); false / unknown (null) -> default flags (unknown is never a skip)
    const extra = F.maglev === true ? ['--no-maglev'] : [];
    if (F.maglev === true) assert.equal(facts(extra).maglev, false, '--no-maglev must switch %IsMaglevEnabled() off');
    const r = run(TOOL, [TOY_GATE, ...TOY_ARGS], extra);
    assertClean(r, 'maglev off (' + (extra.join(' ') || 'default') + ')');
    noMaglev(r, 'maglev off');
});
test('A2 (a) default flags: live toy --oracle-only exits 0 with HEADER rung= (Maglev on or off, per this V8)', () => {
    assertClean(run(TOOL, [TOY_GATE, ...TOY_ARGS]), 'default');
});
const rightBit = (TF & 0x40) !== 0 ? 0x40 : 0x20;
const wrongBit = (TF & 0x20) === 0 ? 0x20 : 0x40;
test('A2 (b) control: a copy with the bit this V8 uses (0x' + rightBit.toString(16) + ') exits 0', () => {
    const tool = toolCopy('right', (t) => withTfBit(t, '0x' + rightBit.toString(16)));
    assertClean(run(tool, [TOY_GATE, ...TOY_ARGS]), 'right bit');
});
test('A2 (b) wrong bit: a copy with TF_BIT = 0x' + wrongBit.toString(16) + ' -> exit 1, exactly one STOP CLASSIFIER: TF_BIT self-check failed', () => {
    const tool = toolCopy('wrong', (t) => withTfBit(t, '0x' + wrongBit.toString(16)));
    const r = run(tool, [TOY_GATE, ...TOY_ARGS]);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    assert.deepEqual(stops(r.out), ['STOP CLASSIFIER: TF_BIT self-check failed']);
});
test('A2 (c) unparsable: a copy whose process.versions.v8 reads "garbage" -> exit 1, STOP CLASSIFIER: TF_BIT: v8 version "garbage" unparsable (C-89)', () => {
    const tool = toolCopy('garbage', (t) => t.split('process.versions.v8').join("'garbage'"));   // every read of the version (the initializer and the STOP text's <json>)
    const r = run(tool, [TOY_GATE, ...TOY_ARGS]);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    assert.deepEqual(stops(r.out), ['STOP CLASSIFIER: TF_BIT: v8 version "garbage" unparsable (C-89)']);
});
test('A2 (c) non-boolean intrinsic: a copy whose %IsMaglevEnabled() reads "maybe" -> exit 1, STOP CLASSIFIER: IsMaglevEnabled unavailable', () => {
    const tool = toolCopy('nonbool', (t) => {
        assert.ok(count(t, '%IsMaglevEnabled()') >= 1, 'the tool must read %IsMaglevEnabled()');
        return t.split('%IsMaglevEnabled()').join('("maybe")');
    });
    const r = run(tool, [TOY_GATE, ...TOY_ARGS]);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    assert.deepEqual(stops(r.out), ['STOP CLASSIFIER: IsMaglevEnabled unavailable']);
});

test('A2 (c) throwing intrinsic: a copy whose %IsMaglevEnabled() is an unknown intrinsic -> exit 1, STOP CLASSIFIER: IsMaglevEnabled unavailable', () => {
    const tool = toolCopy('throws', (t) => {
        assert.equal(count(t, '%IsMaglevEnabled()'), 1, 'the tool must read %IsMaglevEnabled() at exactly one site');
        return t.split('%IsMaglevEnabled()').join('%IsMaglevEnabledNoSuch()');
    });
    const r = run(tool, [TOY_GATE, ...TOY_ARGS]);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    assert.deepEqual(stops(r.out), ['STOP CLASSIFIER: IsMaglevEnabled unavailable']);
});

// ============================================================ A4
const SWAP_STOP = 'STOP CLASSIFIER: node:v8 GCProfiler / getHeapSpaceStatistics swapped (armNatives)';
for (const mode of ['both', 'gcp', 'ghs']) {
    test('A4 IDENT: swap-at-import gate (FXTF_SWAP=' + mode + ', delegating replacement) under --oracle-only -> exit 1, swapped (armNatives)', () => {
        const r = run(TOOL, [swapGate(), ...TOY_ARGS], [], { FXTF_SWAP: mode });
        assert.equal(r.status, 1, r.out.slice(0, 600));
        assert.deepEqual(stops(r.out), [SWAP_STOP]);
    });
}
test('A4 IDENT control: the same gate with no swap (FXTF_SWAP=none) exits 0 -- the delegating gate itself is valid', () => {
    assertClean(run(TOOL, [swapGate(), ...TOY_ARGS], [], { FXTF_SWAP: 'none' }), 'no swap');
});
