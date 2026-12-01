// test/mocks-runner.test.mjs -- DETERMINISTIC gate for mocks/run.mjs (fake tool only, zero real V8/clock runs).
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>
// Runs inside `npm test`: validates all mocks/*/*/case.json schemas (--list, 0 tool spawns) against the exact
// per-suite counts of the suite table in mocks/README.md, gates A5 (known_text / teeth_text on every known / teeth
// case), runs the runner's 20-row deterministic --self-test (S1-S20), checks CLI refusals and the pure
// summarizeExit, and kills 9 surgical runner mutants on private
// mktemp copies (never modifying the repository tree). Child env drops NODE_OPTIONS / NODE_V8_COVERAGE /
// NODE_TEST_CONTEXT; a capped child gets SIGTERM so the runner's own cleanup runs. ASCII only, node:test only.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RUNNER = path.join(ROOT, 'mocks', 'run.mjs');
const ABGATE = path.join(ROOT, 'ABGate.js');
const RUNNER_SRC = fs.readFileSync(RUNNER, 'utf8');
const MOCKS_README = path.join(ROOT, 'mocks', 'README.md');
// Importing the runner is side-effect-free (main and signal handlers run only when it is the entry script).
const RUNNER_MOD = await import(new URL('../mocks/run.mjs', import.meta.url).href);
const SUITES = [...RUNNER_MOD.SUITE_NAMES];

// Value undefined, never delete: child_process re-adds this process's NODE_V8_COVERAGE unless the key is own.
const CHILD_ENV = { ...process.env, NODE_OPTIONS: undefined, NODE_V8_COVERAGE: undefined, NODE_TEST_CONTEXT: undefined };

function runRunner(scriptPath, args, timeout = 30000, env = CHILD_ENV) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout,
    killSignal: 'SIGTERM',
    env,
  });
}

// The suite table rows of mocks/README.md: | `verdict` | <mode> | <flags> | <clock> | <cases> | <catalog> |
function readmeSuiteCounts() {
  const counts = {};
  for (const line of fs.readFileSync(MOCKS_README, 'utf8').split('\n')) {
    const m = /^\| `([a-z]+)` \|(?:[^|]*\|){3} *([0-9]+) *\|/.exec(line);
    if (m === null || !SUITES.includes(m[1])) continue;
    assert.equal(Object.hasOwn(counts, m[1]), false, `duplicate suite row ${m[1]} in mocks/README.md`);
    counts[m[1]] = Number(m[2]);
  }
  assert.deepEqual(Object.keys(counts).sort(), [...SUITES].sort(), `mocks/README.md suite table rows: ${JSON.stringify(counts)}`);
  return counts;
}

function withMutatedRunner(label, transform, fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abgate-mocks-mut-'));
  try {
    const fakeRepo = path.join(tmp, 'repo');
    const mocksDir = path.join(fakeRepo, 'mocks');
    fs.mkdirSync(mocksDir, { recursive: true });
    fs.copyFileSync(ABGATE, path.join(fakeRepo, 'ABGate.js'));
    const mutated = transform(RUNNER_SRC);
    assert.notEqual(mutated, RUNNER_SRC, `${label}: mutant transform must change runner source`);
    const mutRunner = path.join(mocksDir, 'run.mjs');
    fs.writeFileSync(mutRunner, mutated);
    return fn(mutRunner);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function subOnce(src, target, replacement) {
  const parts = src.split(target);
  assert.equal(parts.length, 2, `anchor must occur exactly once: ${JSON.stringify(target)}`);
  return parts[0] + replacement + parts[1];
}

test('mocks/run.mjs --list validates all corpus case.json schemas; per-suite counts match mocks/README.md (0 tool spawns)', () => {
  const want = readmeSuiteCounts();
  const r = runRunner(RUNNER, ['--list']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const m = /^cases: (\d+)$/m.exec(r.stdout);
  assert.ok(m !== null, `missing cases header:\n${r.stdout}`);
  const got = {};
  for (const s of SUITES) got[s] = r.stdout.split('\n').filter((l) => l.startsWith(`${s}/`)).length;
  assert.deepEqual(got, want, 'per-suite --list counts vs the mocks/README.md suite table');
  assert.equal(Number(m[1]), SUITES.reduce((n, s) => n + want[s], 0), 'cases: header vs README total');
});

// A5 (schema keeps both keys optional, as ruled): every corpus case with `known` carries known_text, every teeth
// case carries teeth_text. Reads case.json directly, independent of the runner's validator.
function a5Violations(mocksRoot) {
  const bad = [];
  let count = 0;
  for (const s of SUITES) {
    for (const ent of fs.readdirSync(path.join(mocksRoot, s), { withFileTypes: true })) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      const raw = JSON.parse(fs.readFileSync(path.join(mocksRoot, s, ent.name, 'case.json'), 'utf8'));
      count++;
      if (raw.known !== undefined && raw.known !== null && raw.known_text === undefined) bad.push(`${s}/${ent.name}: known without known_text`);
      if (raw.kind === 'teeth' && raw.teeth_text === undefined) bad.push(`${s}/${ent.name}: teeth without teeth_text`);
    }
  }
  return { bad, count };
}

test('A5: every known case carries known_text and every teeth case carries teeth_text (with a must-fail control)', () => {
  const want = readmeSuiteCounts();
  const real = a5Violations(path.join(ROOT, 'mocks'));
  assert.deepEqual(real.bad, []);
  assert.equal(real.count, SUITES.reduce((n, s) => n + want[s], 0), 'A5 scan read every corpus case');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abgate-mocks-a5-'));
  try {
    for (const s of SUITES) fs.mkdirSync(path.join(tmp, s));
    const put = (s, name, obj) => {
      fs.mkdirSync(path.join(tmp, s, name));
      fs.writeFileSync(path.join(tmp, s, name, 'case.json'), JSON.stringify(obj));
    };
    put('verdict', 'k', { kind: 'guard', known: 'FX-1', known_got: 'PASS' });
    put('timed', 't', { kind: 'teeth', teeth_got: 'FINDING' });
    put('cli', 'ok', { kind: 'teeth', teeth_got: 'STOP', teeth_text: 'STOP CLI:' });
    assert.deepEqual(a5Violations(tmp).bad.sort(), ['timed/t: teeth without teeth_text', 'verdict/k: known without known_text']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('mocks/run.mjs summarizeExit is pure: failure 1, INCONCLUSIVE-only 2, empty 2, all ok 0', async () => {
  const { summarizeExit } = RUNNER_MOD;
  const j = (status, fail) => ({ run: { judged: { status, fail } } });
  assert.equal(summarizeExit([j('OK', false), j('LIMIT', false), j('KNOWN-MATCH', false)]), 0);
  assert.equal(summarizeExit([j('INCONCLUSIVE', false), j('MISMATCH', true)]), 1);
  assert.equal(summarizeExit([j('INCONCLUSIVE', false), j('OK', false)]), 2);
  assert.equal(summarizeExit([]), 2);
});

test('mocks/run.mjs --self-test passes all 20 deterministic fake-tool rows and cleans up tmp', () => {
  // Scoped to the child's own TMPDIR (a fresh dir), not the shared os.tmpdir(): another process cannot add or remove entries here.
  const own = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'abgate-mocks-own-'));
  try {
    const r = runRunner(RUNNER, ['--self-test'], 30000, { ...CHILD_ENV, TMPDIR: own });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(r.stdout.includes('self-test: 20/20 ok'), `unexpected self-test summary:\n${r.stdout}`);
    const left = fs.readdirSync(own);
    assert.deepEqual(left, [], `leaked temp entries in the child's TMPDIR: ${left.join(', ')}`);
  } finally {
    fs.rmSync(own, { recursive: true, force: true });
  }
});

test('mocks/run.mjs CLI and path-safety refusals exit 2', () => {
  const h = runRunner(RUNNER, ['-h']);
  assert.equal(h.status, 2);
  assert.ok(h.stdout.includes('mocks/run.mjs -- Known-answer corpus runner'));

  const typo = runRunner(RUNNER, ['--suiet', 'verdict']);
  assert.equal(typo.status, 2);
  assert.ok(typo.stderr.includes('did you mean --suite?'), typo.stderr);

  const keepIn = runRunner(RUNNER, ['--keep', path.join(ROOT, 'mocks-keep-bad')]);
  assert.equal(keepIn.status, 2);
  assert.ok(keepIn.stderr.includes('outside the repository'), keepIn.stderr);

  const jsonIn = runRunner(RUNNER, ['--json', path.join(ROOT, 'mocks-out.json')]);
  assert.equal(jsonIn.status, 2);
  assert.ok(jsonIn.stderr.includes('outside the repository'), jsonIn.stderr);

  const combo = runRunner(RUNNER, ['--list', '--explain', 'verdict/clean-pass']);
  assert.equal(combo.status, 2);
  assert.ok(combo.stderr.includes('cannot be combined'), combo.stderr);

  const noCase = runRunner(RUNNER, ['--explain', 'verdict/no-such-case-zz']);
  assert.equal(noCase.status, 2, noCase.stdout + noCase.stderr);
  assert.ok(noCase.stderr.includes('--explain: case not found'), noCase.stderr);
  assert.ok(!noCase.stderr.includes('    at '), `stack trace on --explain refusal:\n${noCase.stderr}`);
});

const MUTANTS = [
  [
    'M1 (S3): cross-line text.all relaxation',
    'S3',
    (src) => subOnce(
      src,
      'const hit = lines.find((line) => matcher.all.every((tok) => line.includes(tok)));',
      'const joined = lines.join("\\n"); const hit = matcher.all.every((tok) => joined.includes(tok)) ? joined : undefined;',
    ),
  ],
  [
    'M2 (S5): skip verdict exit-0 consistency check',
    'S5',
    (src) => subOnce(
      src,
      'if (hasStop || verdictLines.length !== 1 || !verdictLines[0].startsWith(\'VERDICT PASS\')) {',
      'if (false) {',
    ),
  ],
  [
    'M3 (S6): teeth accepts falsely matching verdict',
    'S6',
    (src) => subOnce(
      src,
      'const ok = !decoded.fatal && decoded.consistent && decoded.got === c.teethGot && decoded.got !== resolvedExp.verdict;',
      'const ok = !decoded.fatal && decoded.consistent;',
    ),
  ],
  [
    'M4 (S7): --strict-known ignored on KNOWN-MATCH',
    'S7',
    (src) => subOnce(
      src,
      'fail: Boolean(strictKnown),',
      'fail: false,',
    ),
  ],
  [
    'M5 (S7): known_got fail-closed guard removed',
    'S7',
    (src) => subOnce(
      src,
      'if (c.knownGot !== null && !c.knownGot.includes(decoded.got)) {',
      'if (false) {',
    ),
  ],
  [
    'M6 (S8): child-only kill leaks grandchild process',
    'S8',
    (src) => subOnce(
      src,
      'process.kill(-child.pid, \'SIGKILL\');',
      'child.kill(\'SIGKILL\');',
    ),
  ],
  [
    'M7 (S11): disable SCRUB_ENV deletion',
    'S11',
    (src) => subOnce(
      src,
      'for (const k of SCRUB_ENV) env[k] = undefined;',
      'for (const k of []) env[k] = undefined;',
    ),
  ],
  [
    'M8 (S12): disable --repeat verdict-flip failure',
    'S12',
    (src) => subOnce(
      src,
      'if (ctx.repeat > 1 && !last.judged.fail && seenSig.size > 1) {',
      'if (false) {',
    ),
  ],
  [
    'M9 (S14): disable assertOutsideRepo check',
    'S14',
    (src) => subOnce(
      src,
      'if (resolved === repoReal || resolved.startsWith(repoReal + path.sep)) {',
      'if (false) {',
    ),
  ],
];

for (const [label, row, transform] of MUTANTS) {
  test(`mutant ${label} is killed by --self-test ${row}`, () => {
    withMutatedRunner(label, transform, (mutRunner) => {
      const r = runRunner(mutRunner, ['--self-test', row]);
      assert.equal(r.status, 1, `expected mutant ${label} to fail --self-test ${row}, got rc=${r.status}\n${r.stdout}\n${r.stderr}`);
      assert.ok(r.stdout.includes(`SELF-TEST ${row.padEnd(4)} FAIL`), `expected FAIL row for ${row}:\n${r.stdout}`);
    });
  });
}
