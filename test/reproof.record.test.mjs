// test/reproof.record.test.mjs -- FX-8a re-proof RECORD rows (Q-X-REPROOF (a), MERGE.md M27 / F3). DETERMINISTIC (C-3):
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>
// no clock, no timed run. The --judge re-run reads saved logs only (bench/reproof.mjs judgeMain: readHolds + judgeHolds,
// no clock, no timed child); the one child here is an untimed `node bench/reproof.mjs --judge`.
// Expected values: hold count N is read from judge.log's own `HOLD <n> ` lines (the spec: "N equals the hold count the
// judge.log reports"); SHA256SUMS is the shipped manifest (node:crypto digests computed here, not by the judge).
// SHA256SUMS lists EVERY other file under research/u9 (judge.log and holds-chain.log included): no exempt list.
// Controls: fable's 1,2,3,4,9 copy (hold-5 renamed hold-9) must fail R1; one flipped byte must fail R2. On the 1,2,3,4,9
// RENAME copy the --judge re-run prints output byte-equal to judge.log (`HOLD 5`): the judge reads n from outer.log, not
// from the dir name, so only R1 can catch the rename -- M27 / F3.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const U9 = join(ROOT, 'research', 'u9');
const HARNESS = join(ROOT, 'bench', 'reproof.mjs');
const tmps = [];
after(() => { for (const d of tmps) rmSync(d, { recursive: true, force: true }); });
const copyU9 = () => { const d = mkdtempSync(join(tmpdir(), 'abgate-u9-')); tmps.push(d); const u = join(d, 'u9'); cpSync(U9, u, { recursive: true }); return u; };

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : e.isFile() ? [join(dir, e.name)] : []);

/** R1 -> [] when hold-<n> dirs are exactly 1..N (N >= 1), no gap / duplicate / other hold-* name, and N == judge.log's count. */
export function checkHoldNumbers(dir) {
    const bad = [];
    const names = readdirSync(dir).filter((x) => x.startsWith('hold-'));
    const nums = [];
    for (const nm of names) {
        const m = /^hold-([1-9]\d*)$/.exec(nm);
        if (m === null || !statSync(join(dir, nm)).isDirectory()) bad.push('bad hold name ' + nm); else nums.push(Number(m[1]));
    }
    nums.sort((a, b) => a - b);
    if (nums.length < 1) bad.push('no hold-<n> directory');
    nums.forEach((n, i) => { if (n !== i + 1) bad.push('hold numbers not 1..N at index ' + i + ': ' + nums.join(',')); });
    const reported = [...readFileSync(join(dir, 'judge.log'), 'utf8').matchAll(/^HOLD (\d+) /gm)].map((m) => Number(m[1]));
    if (reported.join(',') !== nums.join(',')) bad.push('judge.log reports holds ' + reported.join(',') + ', dirs ' + nums.join(','));
    for (const n of nums) {
        let first = '';
        try { first = readFileSync(join(dir, 'hold-' + n, 'outer.log'), 'utf8').split('\n')[0]; } catch (e) { /* reported below */ }
        const m = /^OUTER u9-reproof hold=(\d+) /.exec(first);
        if (m === null || Number(m[1]) !== n) bad.push('hold-' + n + '/outer.log first line does not say hold=' + n);
    }
    return bad;
}

/** R2 -> [] when every SHA256SUMS entry exists with a matching sha256 and every other regular file is listed. */
export function checkSums(dir) {
    const bad = [];
    const listed = new Set();
    for (const line of readFileSync(join(dir, 'SHA256SUMS'), 'utf8').split('\n')) {
        if (line === '') continue;
        const m = /^([0-9a-f]{64})  \.\/(.+)$/.exec(line);
        if (m === null) { bad.push('malformed line: ' + line); continue; }
        listed.add(m[2]);
        let buf;
        try { buf = readFileSync(join(dir, m[2])); } catch (e) { bad.push('missing ' + m[2]); continue; }
        if (sha(buf) !== m[1]) bad.push('sha mismatch ' + m[2]);
    }
    for (const f of walk(dir)) { const r = relative(dir, f).split('\\').join('/'); if (r !== 'SHA256SUMS' && !listed.has(r)) bad.push('unlisted ' + r); }
    return bad;
}

const G_SHA = '1d4d4255d94d3e90ad9ad198d1340aef88a51f86f137aaae55d3053596f04fa8'; // README re-proof line, SPEC A30
/** judge stdout for a research dir, --tool-sha = the pinned G_SHA. */
export function judgeOut(dir) {
    return execFileSync(process.execPath, [HARNESS, '--judge', dir, '--tool-sha', G_SHA], { encoding: 'utf8', cwd: ROOT });
}
/** R3 -> [] when judge.log is byte-equal to the untimed --judge re-run. */
export function checkJudge(dir) {
    return judgeOut(dir) === readFileSync(join(dir, 'judge.log'), 'utf8') ? [] : ['judge.log != --judge re-run'];
}

test('R1: research/u9 hold dirs are 1..N, no gap, N = judge.log count', () => {
    assert.deepEqual(checkHoldNumbers(U9), []);
});
test('R2: SHA256SUMS verifies and covers every file', () => {
    assert.deepEqual(checkSums(U9), []);
});
test('R3: judge.log is byte-equal to an untimed --judge re-run', () => {
    const m = /^SHA G ([0-9a-f]{64}) /m.exec(readFileSync(join(U9, 'hold-1', 'outer.log'), 'utf8'));
    assert.ok(m !== null && m[1] === G_SHA, 'hold-1/outer.log SHA G equals the pinned G_SHA');
    assert.deepEqual(checkJudge(U9), []);
});
test('R4a control: hold-5 renamed hold-9 (1,2,3,4,9) fails R1', () => {
    const u = copyU9();
    renameSync(join(u, 'hold-5'), join(u, 'hold-9'));
    const bad = checkHoldNumbers(u);
    assert.ok(bad.length > 0 && bad.some((b) => b.includes('1,2,3,4,9')), bad.join('; '));
});
test('R4b control: one flipped byte in a hold log fails R2', () => {
    const u = copyU9();
    const f = join(u, 'hold-1', '1-P.log');
    const b = readFileSync(f); b[0] ^= 1; writeFileSync(f, b);
    assert.deepEqual(checkSums(u), ['sha mismatch hold-1/1-P.log']);
});
test('R4c control: outer.log hold=9 + judge.log HOLD 9 (regenerated) fails R1', () => {
    const u = copyU9();
    const o = join(u, 'hold-5', 'outer.log');
    writeFileSync(o, readFileSync(o, 'utf8').replace('hold=5 ', 'hold=9 '));
    const j = join(u, 'judge.log');
    writeFileSync(j, readFileSync(j, 'utf8').replace('HOLD 5 ', 'HOLD 9 '));
    const bad = checkHoldNumbers(u);
    assert.ok(bad.some((b) => b.startsWith('judge.log reports holds 1,2,3,4,9')), bad.join('; '));
    assert.ok(bad.includes('hold-5/outer.log first line does not say hold=5'), bad.join('; '));
});
test('R4d control: an unlisted file and a missing listed file fail R2', () => {
    const u = copyU9();
    writeFileSync(join(u, 'hold-1', 'extra.log'), 'x\n');
    rmSync(join(u, 'hold-2', '1-G.log'));
    assert.deepEqual(checkSums(u), ['missing hold-2/1-G.log', 'unlisted hold-1/extra.log']);
});
test('R4e control: judge.log with an appended newline fails R3', () => {
    const u = copyU9();
    const j = join(u, 'judge.log');
    writeFileSync(j, readFileSync(j, 'utf8') + '\n');
    assert.deepEqual(checkJudge(u), ['judge.log != --judge re-run']);
});
