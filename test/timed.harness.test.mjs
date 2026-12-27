// test/timed.harness.test.mjs -- FX-WS-DIAG (plan-FXWSDIAG-v1 TASK 3, ASSERTIONS A1-A4; SPEC C-96 (4)). The `TIMED DIAG `
// lines of the LOCAL timed harness (test/selftest.timed.mjs) and the pure parsers under them (surface.mjs timedRows /
// aaReading / AA_BAND). DETERMINISTIC: nothing is timed. The end-to-end rows spawn the harness with `--tool <stub>`: the
// stub prints canned text and exits 1, no ABGate.js child runs and no --capture is passed.
// Every AA / WARM / RESULT number built below is SYNTHETIC (shaped like the census runs r4 / r5 under
// .handoff/evidence/fxws/t0/, which kept no (ii) output and cut the (i) row): none is a measurement. The one real input is
// lines.json (its captured children), read by the "real lines" row.
// Kept apart from fx7.g1.test.mjs: the mutants.test temp layout has no selftest.timed.mjs.
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timedRows, aaReading, AA_BAND, CHILDREN, injectionsBlock } from './fixtures/timed-real/surface.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = readFileSync(join(ROOT, 'ABGate.js'), 'utf8');

// >>> synthetic fixtures (the A4 golden script slices this section: it uses SRC and nothing else of this file)
/** The text of `src` from `from` (included, exactly once) to the first `to` after it (excluded). */
function between(src, from, to) {
    const a = src.indexOf(from), z = src.indexOf(to, a + from.length);
    if (a < 0 || src.indexOf(from, a + 1) >= 0 || z < a) throw new Error('slice not found exactly once: ' + from);
    return src.slice(a, z);
}
/** The tool's own FAIL replay, so a FAIL row's block below keeps exactly what the tool keeps. */
const failReplay = new Function(between(SRC, 'const REPLAY_RE = ', '\nfunction envWith(') + '\nreturn failReplay;')();
const voidAA = (t) => 'VOID AA-DRIFT lane=null: AA-DRIFT ' + t;
/** One child's output: RESULT / RAW / WARM, its VOID lines, then what a real child ends with (RETAINED .. VERDICT). */
const childOut = (lane, aaSumm, aaRaw, aaWarm, voids = []) => ['HEADER rung=' + lane + ' TIMED (synthetic)', 'SETTLE lane=' + lane + ' passes=1 pass-bytes=0 settled=yes',
    'WINDOW lane=' + lane + ' tool-bytes=0 scavenges=0',
    'RESULT lane=' + lane + ' (gated) A=4.53[4.52..4.54] B=4.54[4.54..4.55] ns/op B/A=1.003[1.001..1.005] word=WITHIN aa=' + aaSumm + ' slow=2.869[2.866..2.872] reps=A:256,B:256',
    'RAW lane=' + lane + ' B/A=0.9988,1.0072,1.0028 AA=' + aaRaw + ' SLOW=2.8632,2.8694,2.8736',
    'WARM lane=' + lane + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=1.0142 AA/A=' + aaWarm + ' SLOW/A=2.8682',
    ...voids, 'RETAINED lane=' + lane + ' bytes=0', 'PROV end (synthetic)', 'REPORTED (never read by the verdict) ', 'VERDICT NO VERDICT (run shape) shape=[synthetic]', ''].join('\n');
/** A row and its block as selftest() prints them: ok = the RESULT / STOP / WARM / VOID lines, prefixed; FAIL = failReplay. */
const rowText = (name, lane, out, ok) => ['SELFTEST ' + name + ' ' + lane + ' K=3: exit 2 (want 2) marker synthetic verdict "synthetic" -> ' + (ok ? 'ok' : 'FAIL'),
    ...(ok ? out.split('\n').filter((l) => /^(RESULT|STOP|WARM|VOID) /.test(l)).map((l) => 'SELFTEST   ' + l) : failReplay(out))];
const JUDGE = 'SELFTEST judge (i) K=7: code 2 (want 2) verdict "synthetic" (want "K=7 (want 11)") -> ok';
const ORDER = [['bent-oracle', 'null'], ['boxed', 'null'], ['slow-dead', 'null'], ['aa-drift', 'null'], ['late-bend', 'null'], ['post-bend', 'null'],
    ['ab-drift', 'null'], ['warm-skew', 'null'], ['arr-bend', 'null'], ['clean', 'null'], ['bent-oracle', 'double']];
const selftestText = (row) => {
    const rows = ORDER.map(([n, lane]) => row(n, lane)), bad = rows.filter((r) => r[0].endsWith(' -> FAIL')).length;
    return ['HEADER frozen k.js (synthetic)', JUDGE, ...rows.flat(), 'SELFTEST ran 78 of 78 (untimed 67, timed 11)', 'SELFTEST ' + (bad === 0 ? 'all ok' : bad + ' FAIL'), ''].join('\n');
};
const CLEAN = ['1.001[0.999..1.006]', '1.0012,0.9965,1.0101', '1.0142'];
/** Step (i): every injection lands; warm-skew is given. */
const stepI = (wsRow) => selftestText((n, lane) => {
    if (n === 'warm-skew') return wsRow;
    if (['bent-oracle', 'late-bend', 'post-bend', 'arr-bend'].includes(n)) return rowText(n, lane, 'STOP ORACLE: ' + lane + ' (synthetic)\nVERDICT NO VERDICT (STOP ORACLE)\n', true);
    if (n === 'aa-drift') return rowText(n, lane, childOut(lane, '3.070[3.060..3.209]', '3.0489,3.0700,3.3461', '3.0489', [voidAA('3.070[3.060..3.209]')]), true);
    return rowText(n, lane, childOut(lane, ...CLEAN, n === 'clean' ? [] : ['VOID ' + ({ boxed: 'ALLOC', 'slow-dead': 'SLOW-DEAD' }[n] ?? 'REPS-DRIFT') + ' lane=' + lane + ': synthetic']), true);
});
const WS_OK = rowText('warm-skew', 'null', childOut('null', '1.003[1.001..1.004]', '1.0049,1.0030,0.9999', '4.8058'), true);
/** r5 shape: warm-skew FAIL, its median under the band. */
const I_R5 = stepI(rowText('warm-skew', 'null', childOut('null', '0.941[0.937..0.976]', '0.9320,1.0110,0.9410', '4.9500', [voidAA('0.941[0.937..0.976]')]), false));
const I_OK = stepI(WS_OK);
/** Step (ii), envWith(null): every injection row runs a clean child and FAILs, except those in `over`. */
const stepII = (over) => selftestText((n, lane) => over[n + ' ' + lane] ?? rowText(n, lane, childOut(lane, ...CLEAN), n === 'clean'));
/** r4 shape: the un-injected aa-drift child drifted by itself, so its row reads ok and the step counts 9 FAIL. */
const II_R4 = stepII({ 'aa-drift null': rowText('aa-drift', 'null', childOut('null', '1.061[1.031..1.080]', '1.0010,1.0610,1.0990', '1.0142', [voidAA('1.061[1.031..1.080]')]), true) });
/** 10 FAIL; the warm-skew child prints 4 VOID lines, which push its WARM line out of the tool's last-8 replay (3 would:
 *  RETAINED, PROV end, REPORTED, VERDICT and the empty last element take 5 of the 8). */
const II_10 = stepII({ 'warm-skew null': rowText('warm-skew', 'null', childOut('null', ...CLEAN, ['ALLOC', 'GC-WINDOW', 'SLOW-DEAD', 'NOT-TF'].map((k) => 'VOID ' + k + ' lane=null: synthetic')), false) });
/** The stub tool (ESM by its imports: the harness's temp copy of it has no package.json). The harness's replace site is
 *  in a comment, once; the (ii) copy is recognised by the replaced text. `--run` (step (iii)) prints $STUB_RUN for
 *  the warm-skew child and $STUB_II for the 12 others, so the (iii) line shows which child it read. */
const STUB = [
    "import { readFileSync } from 'node:fs';",
    "import { fileURLToPath } from 'node:url';",
    "// const r = child(ctx, ['--run', lane, '--K', String(k)], envWith(name), undefined);",
    "const own = readFileSync(fileURLToPath(import.meta.url), 'utf8');",
    "const f = process.argv.includes('--run') ? (process.env.AB_GATE_INJECT === 'warm-skew' ? process.env.STUB_RUN : process.env.STUB_II) : own.includes('envWith(' + 'null)') ? process.env.STUB_II : process.env.STUB_I;",
    "process.stdout.write(readFileSync(f, 'utf8'));",
    'process.exitCode = 1;', ''].join('\n');
// <<< synthetic fixtures

// ============================================================ pure rows
const V = (t) => [voidAA(t)];
/** A RAW line; B/A and SLOW hold n values (default: as many as aa, the shape the tool prints). */
const R = (aa, n = aa.split(',').length) => ['RAW lane=null B/A=' + Array(n).fill('1.0028').join(',') + ' AA=' + aa + ' SLOW=' + Array(n).fill('2.8694').join(',')];
const read = (ls, lane = 'null') => { const a = aaReading(ls, lane); return [a.med, a.dir, a.src]; };

test('timedRows: the 11 timed rows of a selftest output in order, `judge (i) K=7` dropped; an ok block has its replay prefix stripped, a FAIL block is the raw replay; a row ends at the next SELFTEST line', () => {
    const rows = timedRows(I_R5);
    assert.deepEqual(rows.map((r) => [r.name, r.lane, r.K, r.ok]), ORDER.map(([n, lane]) => [n, lane, 3, n !== 'warm-skew']));
    assert.match(JUDGE, /^SELFTEST (\S+) (\S+) K=(\d+): .* -> (ok|FAIL)$/, 'the judge row has the timed row form: only its name drops it');
    const by = (n) => rows.find((r) => r.name === n);
    assert.deepEqual(by('aa-drift').lines.map((l) => l.split(' ')[0]), ['RESULT', 'WARM', 'VOID']);
    assert.equal(by('aa-drift').lines[2], voidAA('3.070[3.060..3.209]'));
    assert.deepEqual(by('warm-skew').lines.map((l) => l.split(' ')[0]), ['RESULT', 'RAW', 'WARM', 'VOID', 'RETAINED', 'PROV', 'REPORTED', 'VERDICT']);
    assert.ok(by('warm-skew').line.endsWith(' -> FAIL'));
    assert.deepEqual(rows[rows.length - 1].lines, ['STOP ORACLE: double (synthetic)'], 'the last block stops at `SELFTEST ran`');
    assert.deepEqual(timedRows(''), []);
});

test('A3 aaReading direction (synthetic values): a VOID AA-DRIFT line is LOW / HIGH and never in-band; without it the RAW median against AA_BAND, inclusive at both ends', () => {
    assert.deepEqual(read(V('3.070[3.060..3.209]')), [3.07, 'HIGH', 'VOID']);
    assert.deepEqual(read(V('0.941[0.937..0.976]')), [0.941, 'LOW', 'VOID']);
    assert.deepEqual(read(V('0.950[0.940..0.990]')), [0.95, 'LOW', 'VOID'], 'the unrounded median was below 0.95');
    assert.deepEqual(read(V('1.050[1.010..1.080]')), [1.05, 'HIGH', 'VOID'], '1.0504 prints 1.050');
    assert.deepEqual(read([...R('1.0010,1.0020,1.0030'), ...V('1.050[1.010..1.080]')]), [1.05, 'HIGH', 'VOID'], 'the VOID line wins over RAW');
    assert.deepEqual(read(R('0.9900,0.9500,0.9000')), [0.95, 'in-band', 'RAW']);
    assert.deepEqual(read(R('1.0600,1.0000,1.0500')), [1.05, 'in-band', 'RAW']);
    assert.deepEqual(read(R('0.9900,0.9499,0.9000')), [0.9499, 'LOW', 'RAW']);
    assert.deepEqual(read(R('1.0600,1.0000,1.0501')), [1.0501, 'HIGH', 'RAW']);
    assert.deepEqual(read(R('10.0000,9.0000,1.0000')), [9, 'HIGH', 'RAW'], 'a numeric sort');
    assert.deepEqual(read(R('1.0000,1.0200')), [1.01, 'in-band', 'RAW'], 'an even count: the mean of the middle two');
    const res = childOut('null', '1.003[1.001..1.004]', '1.0000', '4.8058').split('\n').filter((l) => l.startsWith('RESULT '));
    assert.deepEqual(read(res), [1.003, 'in-band', 'RESULT']);
});

test('A3 aaReading fails closed: NaN, a malformed, cut or duplicate source line, another lane, no lines -> NaN `unknown`, never a fallback to a weaker line', () => {
    const good = R('1.0010,1.0020,1.0030');
    for (const [ls, src, what] of [
        [V('NaN[NaN..NaN]'), 'VOID', 'a NaN summary'],
        [R('NaN'), 'RAW', 'a NaN round'],
        [R('1.0010,NaN,1.0030'), 'RAW', 'one NaN round of 3'],
        [R('1.0010,,1.0030'), 'RAW', 'an empty round'],
        [[...good, ...V('0.941')], 'VOID', 'a malformed VOID line beside a good RAW line'],
        [[...good, 'VOID AA-DRIFT lane=nu'], 'VOID', 'a cut VOID line beside a good RAW line'],
        [[...V('0.941[0.937..0.976]'), ...V('0.941[0.937..0.976]')], 'VOID', 'two VOID lines'],
        [[...good, ...good], 'RAW', 'two RAW lines'],
        [['RAW lane=null B/A=1.0000 SLOW=2.8632'], 'RAW', 'a RAW line without AA='],
        [R('0.9320,1.0110', 3), 'RAW', '2 AA rounds beside 3 B/A and 3 SLOW rounds'],
        [['RAW lane=null B/A=0.9988,1.0072,1.0028 AA=0.9320,1.0110,0.9'], 'RAW', 'a RAW line cut inside its 3rd AA round'],
        [['RESULT lane=null (gated) aa=NaN[NaN..NaN]'], 'RESULT', 'a NaN RESULT median'],
        [[], 'none', 'no lines'],
        [['STOP ORACLE: null (synthetic)'], 'none', 'a stopped child'],
    ]) assert.deepEqual(read(ls), [NaN, 'unknown', src], what);
    assert.deepEqual(read(good, 'double'), [NaN, 'unknown', 'RAW'], 'a line of another lane');
    assert.deepEqual(read(V('0.941[0.937..0.976]'), 'double'), [NaN, 'unknown', 'VOID'], 'a VOID line of another lane');
    const a = aaReading([], 'null');
    assert.deepEqual([a.raw, a.warm, a.void], [null, null, null]);
    assert.equal(aaReading([...good, ...good], 'null').raw, 'unparsed (2 line(s))');
});

test('AA_BAND equals ABGate.js AA_LO / AA_HI (source text)', () => {
    const of = (name) => { const m = new RegExp('^export const ' + name + ' = ([0-9.]+);$', 'm').exec(SRC); assert.ok(m !== null, name + ' not found'); return Number(m[1]); };
    assert.deepEqual(AA_BAND, [of('AA_LO'), of('AA_HI')]);
});

test('aaReading on the real lines (lines.json): each child with a RAW line reads a median within the RESULT aa= 3-decimal print; the aa-drift child reads HIGH from its VOID line', () => {
    const { children } = JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'timed-real', 'lines.json'), 'utf8'));
    let n = 0;
    for (const c of CHILDREN) {
        const ls = children[c.key].lines, m = / aa=(\d+\.\d{3})\[/.exec(ls.find((l) => l.startsWith('RESULT ')) ?? '');
        if (m === null) continue;
        n++;
        const a = aaReading(ls, c.lane), printed = Number(m[1]);
        assert.ok(Math.abs(a.med - printed) <= 0.00055, c.key + ': ' + a.med + ' (' + a.src + ') against RESULT aa=' + printed);
        assert.equal(a.src, ls.some((l) => l.startsWith('VOID AA-DRIFT ')) ? 'VOID' : 'RAW', c.key);
    }
    assert.ok(n >= 5, 'children with a RESULT line: ' + n);
    const d = aaReading(children['aa-drift null'].lines, 'null');
    assert.deepEqual([d.src, d.dir], ['VOID', 'HIGH']);
});

// ============================================================ end to end: the harness on the stub tool
const NODE_MAJOR = Number(process.versions.node.split('.')[0]);
const HARNESS = join(ROOT, 'test', 'selftest.timed.mjs');
const EXPECTED = CHILDREN.filter((c) => c.inject !== null && c.inject !== 'tool-deopt').map((c) => c.key);
const TMP = mkdtempSync(join(tmpdir(), 'lite-ab-gate-harness-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
let nRun = 0;
/** Runs the harness -> { status, lines, diag, rest }; rest = the lines that are not DIAG or HEADER, with the seconds and the
 *  end line's load / busy-node normalised. */
function harness(i, ii, run, stub = STUB) {
    const at = (n) => join(TMP, nRun + '-' + n), env = { ...process.env, STUB_I: at('i.txt'), STUB_II: at('ii.txt'), STUB_RUN: at('run.txt') };
    nRun++;
    delete env.NODE_TEST_CONTEXT;
    const tool = env.STUB_I.replace(/i\.txt$/, 'stub.mjs');
    writeFileSync(env.STUB_I, i); writeFileSync(env.STUB_II, ii); writeFileSync(env.STUB_RUN, run); writeFileSync(tool, stub);
    const r = spawnSync(process.execPath, [HARNESS, '--tool', tool], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 1 << 24, timeout: 300000 });
    assert.equal(r.stderr, '');
    const lines = r.stdout.split('\n').filter((l) => l !== '');
    return { status: r.status, lines, diag: lines.filter((l) => l.startsWith('TIMED DIAG ')),
        rest: lines.filter((l) => !/^TIMED (DIAG|HEADER) /.test(l)).map((l) => l.replace(/\[\d+ s\]/, '[n s]').replace(/^TIMED end load1 .*$/, 'TIMED end')) };
}
/** On node < 26 the harness refuses before any child (C-31): exit 2, one line, no DIAG. true = that was asserted. */
function refusedBelow26(h) {
    if (NODE_MAJOR >= 26) return false;
    assert.deepEqual([h.status, h.lines.length, h.diag.length], [2, 1, 0]);
    assert.match(h.lines[0], /^TIMED node v\S+ < 26: /);
    return true;
}
const keyed = (diag) => diag.filter((l) => /^TIMED DIAG \(ii\) \S+ \S+: /.test(l));
const wsLine = (diag, step) => { const l = diag.filter((x) => x.startsWith('TIMED DIAG warm-skew (' + step + '): ')); assert.equal(l.length, 1, 'one warm-skew (' + step + ') line'); return l[0]; };
/** A4: the lines the harness printed before FX-WS-DIAG, for the r5 step (i) and the given step (ii). */
const PARITY = (nFail, iiOk, total) => [
    'TIMED INJECTIONS slice: INJECTIONS block not found exactly once -> FAIL',
    'TIMED (i) --selftest: exit 1 (want 0) ran-line present all-ok ABSENT "SELFTEST   VOID " lines 4 (want >= 4) [n s] -> FAIL',
    'TIMED   SELFTEST warm-skew null K=3: exit 2 (want 2) marker synthetic verdict "synthetic" -> FAIL',
    'TIMED   SELFTEST ran 78 of 78 (untimed 67, timed 11)', 'TIMED   SELFTEST 1 FAIL',
    'TIMED (ii) must-fail envWith(null) copy: exit 1 (want 1) summary "SELFTEST ' + nFail + ' FAIL" (want "SELFTEST 10 FAIL") failing timed rows ' + nFail + ' (injection rows ' + nFail +
        ', want 10) [n s] -> ' + (iiOk ? 'ok' : 'FAIL'),
    'TIMED (iii) no INJECTIONS table: children not run -> FAIL', 'TIMED children done [n s]', 'TIMED end', 'TIMED ' + total + ' FAIL'];

test('A1 / A2 / A4 harness, r5 step (i) + r4 step (ii) (synthetic): 10 (ii) key lines, one PASSED un-injected = aa-drift null; the warm-skew (i) line carries RAW AA, WARM AA/A, LOW; the other lines and exit 1 unchanged', () => {
    const h = harness(I_R5, II_R4, '');
    if (refusedBelow26(h)) return;
    assert.equal(h.status, 1);
    // A1
    const k = keyed(h.diag);
    assert.deepEqual(k.map((l) => l.slice('TIMED DIAG (ii) '.length, l.indexOf(': '))), EXPECTED);
    assert.equal(k.length, 10);
    assert.deepEqual(h.diag.filter((l) => l.includes('PASSED un-injected')), ['TIMED DIAG (ii) aa-drift null: PASSED un-injected, AA 1.061 HIGH (VOID)']);
    assert.equal(k.filter((l) => / FAILED, AA 1\.0012 in-band \(RAW\)$/.test(l)).length, 9);
    assert.equal(h.diag.filter((l) => l.includes('judge')).length, 0);
    assert.equal(h.diag.filter((l) => l === 'TIMED DIAG     ' + voidAA('1.061[1.031..1.080]')).length, 1, 'the passing row\'s block, prefix stripped');
    // A2: the failing (i) row's block + the summary line
    assert.ok(h.diag.includes('TIMED DIAG (i) warm-skew null: FAILED, AA 0.941 LOW (VOID)'));
    assert.equal(h.diag.filter((l) => l.startsWith('TIMED DIAG     RAW lane=null ') && l.includes(' AA=0.9320,1.0110,0.9410 ')).length, 1);
    assert.equal(wsLine(h.diag, 'i'), 'TIMED DIAG warm-skew (i): row FAIL, RAW AA 0.9320,1.0110,0.9410, WARM AA/A 4.9500, ' + voidAA('0.941[0.937..0.976]') + ', AA 0.941 LOW (VOID)');
    assert.equal(wsLine(h.diag, 'ii'), 'TIMED DIAG warm-skew (ii): row FAIL, RAW AA 1.0012,0.9965,1.0101, WARM AA/A 1.0142, VOID AA-DRIFT absent, AA 1.0012 in-band (RAW)');
    assert.equal(wsLine(h.diag, 'iii'), 'TIMED DIAG warm-skew (iii): child not run, RAW absent, WARM absent, VOID AA-DRIFT absent, AA NaN unknown (none)');
    assert.equal(h.lines.findIndex((l) => l.startsWith('TIMED end ')) - h.lines.indexOf(wsLine(h.diag, 'i')), 3, 'the 3 lines stand right before TIMED end');
    // A4
    assert.deepEqual(h.rest, PARITY(9, false, 4));
});

test('A4 harness, step (ii) 10 FAIL (synthetic): 10 FAILED, 0 PASSED un-injected; a WARM line outside the tool\'s last-8 replay reads `not replayed`; the other lines and exit 1 unchanged', () => {
    const h = harness(I_R5, II_10, '');
    if (refusedBelow26(h)) return;
    assert.equal(h.status, 1);
    const k = keyed(h.diag);
    assert.deepEqual([k.length, k.filter((l) => l.includes(': FAILED, ')).length], [10, 10]);
    assert.equal(h.diag.filter((l) => l.includes('PASSED un-injected') || l.includes('ABSENT')).length, 0);
    assert.equal(wsLine(h.diag, 'ii'), 'TIMED DIAG warm-skew (ii): row FAIL, RAW AA 1.0012,0.9965,1.0101, WARM not replayed, VOID AA-DRIFT absent, AA 1.0012 in-band (RAW)');
    assert.deepEqual(h.rest, PARITY(10, true, 3));
});

test('A4 harness, an empty (ii) output: 10 ABSENT + the tail line, exit 1; an ok (i) row says `RAW not replayed`; the (iii) line reads the harness\'s own warm-skew child; a duplicated (ii) row reads DUPLICATE and `unknown`, also when its rows hold different source lines; a block line is cut at 460', () => {
    const own = childOut('null', '1.003[1.001..1.004]', '1.0049,1.0030,0.9999', '4.8058');
    const h = harness(I_OK, '', own, STUB + injectionsBlock(SRC) + '\n');   // with an INJECTIONS block step (iii) runs its 13 stub children
    if (refusedBelow26(h)) return;
    assert.equal(h.status, 1);
    const k = keyed(h.diag);
    assert.deepEqual(k, EXPECTED.map((key) => 'TIMED DIAG (ii) ' + key + ': ABSENT, AA NaN unknown (none)'));
    assert.ok(h.diag.includes('TIMED DIAG (ii) tail: 10 row(s) ABSENT, the last 0 non-blank line(s) of the child'));
    assert.equal(h.diag.filter((l) => l.startsWith('TIMED DIAG (i) ')).length, 0, 'no failing (i) row');
    assert.equal(wsLine(h.diag, 'i'), 'TIMED DIAG warm-skew (i): row ok, RAW not replayed, WARM AA/A 4.8058, VOID AA-DRIFT absent, AA 1.003 in-band (RESULT)');
    assert.equal(wsLine(h.diag, 'ii'), 'TIMED DIAG warm-skew (ii): 0 rows, RAW not replayed, WARM not replayed, VOID AA-DRIFT absent, AA NaN unknown (none)');
    assert.equal(wsLine(h.diag, 'iii'), 'TIMED DIAG warm-skew (iii): child exit 1, RAW AA 1.0049,1.0030,0.9999, WARM AA/A 4.8058, VOID AA-DRIFT absent, AA 1.0030 in-band (RAW)');
    assert.equal(h.lines.filter((l) => l.startsWith('TIMED child ')).length, 13);
    // a cut child: the boxed row twice, then 50 lines -> DUPLICATE, 9 ABSENT, the last 40 lines
    const row = rowText('boxed', 'null', childOut('null', ...CLEAN), false).join('\n') + '\n';
    const d = harness(I_OK, row + row + Array.from({ length: 50 }, (x, i) => 'filler ' + i).join('\n') + '\n', '');
    assert.equal(d.status, 1);
    const dk = keyed(d.diag);
    assert.deepEqual([dk.length, dk.filter((l) => l.includes(': ABSENT, ')).length], [10, 9]);
    assert.ok(dk.includes('TIMED DIAG (ii) boxed null: DUPLICATE, AA NaN unknown (RAW)'));
    const t = d.diag.findIndex((l) => l === 'TIMED DIAG (ii) tail: 9 row(s) ABSENT, the last 40 non-blank line(s) of the child');
    assert.ok(t > 0);
    assert.deepEqual([d.diag[t + 1], d.diag[t + 40]], ['TIMED DIAG     filler 10', 'TIMED DIAG     filler 49']);
    // two rows of one key, a FAIL with a RAW line + an ok with a VOID AA-DRIFT line: neither value is the reading
    const long = 'VOID ALLOC lane=null: ' + 'x'.repeat(500), drift = voidAA('0.941[0.937..0.976]');
    const mix = ['boxed', 'warm-skew'].flatMap((n) => [...rowText(n, 'null', childOut('null', ...CLEAN, n === 'boxed' ? [long] : []), false),
        ...rowText(n, 'null', childOut('null', '0.941[0.937..0.976]', '0.9320,1.0110,0.9410', '1.0142', [drift]), true)]).join('\n') + '\n';
    const x = harness(I_OK, mix, '');
    assert.equal(x.status, 1);
    for (const key of ['boxed null', 'warm-skew null']) assert.ok(x.diag.includes('TIMED DIAG (ii) ' + key + ': DUPLICATE, AA NaN unknown (VOID)'), key);
    assert.equal(wsLine(x.diag, 'ii'), 'TIMED DIAG warm-skew (ii): 2 rows, RAW AA 1.0012,0.9965,1.0101, WARM AA/A unparsed (2 line(s)), ' + drift + ', AA NaN unknown (VOID)');
    // the 460-char cut: the mixed boxed FAIL row's long VOID line, once in its block and once in the (ii) tail (8 rows ABSENT)
    const cut = 'TIMED DIAG     ' + long.slice(0, 460);
    assert.deepEqual(x.diag.filter((l) => l.startsWith('TIMED DIAG     VOID ALLOC ')), [cut, cut]);
});
