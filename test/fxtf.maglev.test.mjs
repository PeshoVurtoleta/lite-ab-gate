// test/fxtf.maglev.test.mjs -- FX-TF batch B3 (plan-FXTF-v1-delta1 ASSERTION A3; SPEC C-89, C-92 (1)). MIT (c) Zahary Shinikchiev.
// The Maglev probe's teeth. Runs only when this V8 reports %IsMaglevEnabled() === true (fixtures/fxtf/v8fact.mjs, never the node
// major); === false -> every row is a named skip "A3 NO VERDICT: ...". null (unknown) is never a skip: the rows run.
//   kOptimized copy: TF_BIT = 0x08 when this V8's forced-TF word has 0x20, else 0x10 (the "optimized" bit, which a Maglev function
//       also carries) -> exit 1, STOP CLASSIFIER: Maglev probe carries TF_BIT (status <n>).   Old (7b741a68): exit 0 -> red.
//   never-forced-probe copy (every %OptimizeMaglevOnNextCall in the source disarmed) -> exit 1, STOP CLASSIFIER: Maglev probe not
//       Maglevved (status <n>).   Old: exit 0 -> red.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { TOOL, TOY_GATE, FXTF, run, facts, stops, cleanup, toolCopy, withTfBit } from './fixtures/fxtf/common.mjs';

after(cleanup);
const F = facts();
const SKIP = F.maglev === false ? 'A3 NO VERDICT: %IsMaglevEnabled() false on V8 ' + F.v8 + ' (built without Maglev), node ' + process.version : null;
const SKIP_A10 = SKIP === null ? null : SKIP.replace('A3 ', 'A10 ');   // A10 reports its own NO VERDICT (review b1b r1 nit 1)
const hex = (n) => '0x' + n.toString(16);

test('A3 kOptimized copy: TF_BIT = the optimized bit -> exit 1, STOP CLASSIFIER: Maglev probe carries TF_BIT (status <n>)', (t) => {
    if (SKIP !== null) return t.skip(SKIP);
    const kOpt = (F.tf & 0x20) !== 0 ? 0x08 : 0x10;
    const tool = toolCopy('kopt', (src) => withTfBit(src, hex(kOpt)));
    const r = run(tool, [TOY_GATE, '--oracle-only']);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    const s = stops(r.out);
    assert.equal(s.length, 1, JSON.stringify(s));
    assert.match(s[0], /^STOP CLASSIFIER: Maglev probe carries TF_BIT \(status \d+\)$/);
});
test('A3 never-forced probe copy (%OptimizeMaglevOnNextCall disarmed) -> exit 1, STOP CLASSIFIER: Maglev probe not Maglevved (status <n>)', (t) => {
    if (SKIP !== null) return t.skip(SKIP);
    // `void` keeps `%OptimizeMaglevOnNextCall(f)` a valid statement; a source without the intrinsic is left unchanged (exit 0 -> red)
    const tool = toolCopy('noforce', (src) => src.split('%OptimizeMaglevOnNextCall').join('void'));
    const r = run(tool, [TOY_GATE, '--oracle-only']);
    assert.equal(r.status, 1, r.out.slice(0, 600));
    const s = stops(r.out);
    assert.equal(s.length, 1, JSON.stringify(s));
    assert.match(s[0], /^STOP CLASSIFIER: Maglev probe not Maglevved \(status \d+\)$/);
});

// A10 (plan-FXTF-v1-delta2; V8-independent): armNatives' probes are fresh SOURCE text, not just fresh objects.
// 3 re-arms: tracked 9 (3 probes x 3), distinct 9, each source `// ab-gate native-probe #<n>` + the retyped body, never the
// `// ab-gate #` / `reach-probe` tags the realm-map hook keys on, all codes 0. Frozen: distinct 3 -> red. mutant mgNonce: distinct 7.
test('A10 armNatives probe sources are distinct per arm: 9 tracked, 9 distinct, nonce-prefixed, no hook tags', (t) => {
    if (SKIP_A10 !== null) return t.skip(SKIP_A10);
    const r = run(join(FXTF, 'rearm.mjs'), [TOOL, TOY_GATE, '3', '--srcs']);
    const line = r.stdout.split('\n').filter((l) => l.startsWith('{')).pop();
    assert.ok(r.status === 0 && line !== undefined, r.out.slice(0, 600));
    const j = JSON.parse(line);
    assert.deepEqual(j.codes, [0, 0, 0], JSON.stringify(j.stops));
    assert.equal(j.srcs.length, 9);
    assert.equal(new Set(j.srcs).size, 9);
    for (const s of j.srcs) {
        assert.match(s, /^\/\/ ab-gate native-probe #\d+\nreturn \(x \* [357] \+ 1\) \| 0;$/);
        assert.ok(!s.includes('// ab-gate #') && !s.includes('reach-probe'), s);
    }
});
