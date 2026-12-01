// test/fxtf.maglev.test.mjs -- FX-TF batch B3 (plan-FXTF-v1-delta1 ASSERTION A3; SPEC C-89, C-92 (1)). MIT (c) Zahary Shinikchiev.
// The Maglev probe's teeth. Runs only when this V8 reports %IsMaglevEnabled() === true (fixtures/fxtf/v8fact.mjs, never the node
// major); === false -> every row is a named skip "A3 NO VERDICT: ...". null (unknown) is never a skip: the rows run.
//   kOptimized copy: TF_BIT = 0x08 when this V8's forced-TF word has 0x20, else 0x10 (the "optimized" bit, which a Maglev function
//       also carries) -> exit 1, STOP CLASSIFIER: Maglev probe carries TF_BIT (status <n>).   Old (7b741a68): exit 0 -> red.
//   never-forced-probe copy (every %OptimizeMaglevOnNextCall in the source disarmed) -> exit 1, STOP CLASSIFIER: Maglev probe not
//       Maglevved (status <n>).   Old: exit 0 -> red.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { TOY_GATE, run, facts, stops, cleanup, toolCopy, withTfBit } from './fixtures/fxtf/common.mjs';

after(cleanup);
const F = facts();
const SKIP = F.maglev === false ? 'A3 NO VERDICT: %IsMaglevEnabled() false on V8 ' + F.v8 + ' (built without Maglev), node ' + process.version : null;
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
