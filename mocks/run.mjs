#!/usr/bin/env node
// mocks/run.mjs -- Known-answer corpus runner for @zakkster/lite-ab-gate (repository-only).
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>
//
// Zero runtime dependencies (node: builtins only). ASCII only. Never writes inside the repository tree.
// Suites:
//   verdict  --verdict-file <log>    (untimed, no V8 flags)
//   oracle   --oracle-only           (untimed, REQUIRED_FLAGS)
//   cli      CLI / flags / selftest  (untimed, per-case node_flags)
//   timed    --run ALL | <id> [--K]  (STATISTICAL, REQUIRED_FLAGS; excluded from default run unless --timed / --suite timed)
//
// The timed suite is refused (exit 2) unless env QUIET_LOCK_HOST is a non-empty string (quiet-lock run sets it);
// timed children receive QUIET_LOCK_HOST, every other child has it scrubbed.
//
// Exit codes:
//   0  all selected cases as expected (OK / LIMIT / TEETH-OK / KNOWN; KNOWN-MATCH unless --strict-known)
//   1  any MISMATCH / TIMEOUT / SPAWN-ERROR / SIGNAL / CRASH / INCONSISTENT / TEETH-FAILED / strict KNOWN-MATCH
//   2  CLI / schema / path-safety error, -h / --help, timed suite without QUIET_LOCK_HOST, or no failure but
//      at least one INCONCLUSIVE (timed NO-VERDICT whose only VOID kinds are host noise: AA-DRIFT / SLOW-DEAD)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REQUIRED_FLAGS } from '../ABGate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = fs.realpathSync.native(path.resolve(__dirname, '..'));
const ABGATE_PATH = path.join(REPO_ROOT, 'ABGate.js');
const MOCKS_ROOT = path.join(REPO_ROOT, 'mocks');

const SUITES = Object.freeze({
  verdict: { defaultMode: 'verdict', defaultFlags: 'none', timed: false },
  oracle: { defaultMode: 'oracle', defaultFlags: 'required', timed: false },
  cli: { defaultMode: 'oracle', defaultFlags: 'none', timed: false },
  timed: { defaultMode: 'timed', defaultFlags: 'required', timed: true },
});
export const SUITE_NAMES = Object.freeze(Object.keys(SUITES));
const UNTIMED_SUITES = Object.freeze(SUITE_NAMES.filter((s) => !SUITES[s].timed));

const MODES = Object.freeze({
  verdict: Object.freeze({ words: ['PASS', 'FINDING', 'NO-VERDICT', 'STOP'], clean: ['PASS'] }),
  oracle: Object.freeze({ words: ['CLEAN', 'VOID', 'STOP'], clean: ['CLEAN'] }),
  selftest: Object.freeze({ words: ['OK', 'FAIL', 'STOP'], clean: ['OK'] }),
  timed: Object.freeze({ words: ['PASS', 'FINDING', 'NO-VERDICT', 'STOP'], clean: ['PASS'] }),
});

const KINDS = new Set(['same', 'change', 'aa', 'limit', 'guard', 'teeth']);
const TOP_KEYS = new Set([
  'suite', 'mode', 'class', 'kind', 'claim', 'tags',
  'known', 'known_got', 'known_text', 'teeth_got', 'teeth_text',
  'files', 'argv', 'node_flags', 'env',
  'expect', 'expect_by_major',
]);
const FILE_OBJ_KEYS = new Set(['src', 'dir', 'name']);
const EXPECT_KEYS = new Set(['verdict', 'text', 'forbid']);
// A text matcher (expect.text, known_text, teeth_text): every `all` token on ONE line of `stream`; when `any` is
// given, some line of `stream` holds at least one `any` entry; no line of either stream holds a `forbid` entry.
const MATCHER_KEYS = new Set(['all', 'any', 'forbid', 'stream']);
const RESERVED_PH = new Set(['node', 'node_ver', 'stage', 'out', 'abgate']);

const SCRUB_ENV = Object.freeze([
  'NODE_OPTIONS',
  'NODE_V8_COVERAGE',
  'NODE_COMPILE_CACHE',
  'NODE_DISABLE_COLORS',
  'NODE_REPL_HISTORY',
  'NODE_EXTRA_CA_CERTS',
  'AB_GATE_INJECT',
  'AB_GATE_TOOL',
  'GITHUB_ACTIONS',
  'QUIET_LOCK_HOST',
  'BASH_ENV',
  'ENV',
  'CDPATH',
  'SHELLOPTS',
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_CONFIG',
  'GIT_CONFIG_GLOBAL',
  'GIT_CONFIG_PARAMETERS',
  'GIT_CONFIG_COUNT',
  'GIT_EDITOR',
  'GIT_SEQUENCE_EDITOR',
  'EDITOR',
  'VISUAL',
]);

const KNOWN_FLAGS = Object.freeze([
  '--node', '--suite', '--tool', '--kind', '--only', '--timed',
  '--repeat', '--cap', '--keep', '--json', '--strict-known',
  '--list', '--explain', '-v', '--verbose', '--self-test',
  '-h', '--help',
]);

const SELF_TEST_ROWS = Object.freeze([
  'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8',
  'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16',
  'S17', 'S18', 'S19', 'S20',
]);

// Q-MR-TIMEDNOISE: a timed NO-VERDICT whose only VOID kinds are these reads INCONCLUSIVE (host noise), never OK / MISMATCH.
const TIMED_NOISE_VOIDS = new Set(['AA-DRIFT', 'SLOW-DEAD']);
// Q-MR-NOISESCOPE (a): the only NO-VERDICT that may read INCONCLUSIVE is `(gated lane not clean)` whose every
// not-clean=[<id> <why> + <why>, ...] reason is lane noise: VOID(..) / VOID-line(..) of noise kinds, the A/A band miss,
// or the slow-lane miss (the producer's laneStateG wording). `<id> missing` or any other reason is not noise.
const NOISE_KIND_SRC = '(?:AA-DRIFT|SLOW-DEAD)';
const NOISE_NUM_SRC = '-?[0-9]+(?:\\.[0-9]+)?';
const NOISE_TRIPLE_SRC = `${NOISE_NUM_SRC}\\[${NOISE_NUM_SRC}\\.\\.${NOISE_NUM_SRC}\\]`;
const NOISE_REASON_SRC = `(?:VOID\\(${NOISE_KIND_SRC}(?:,${NOISE_KIND_SRC})*\\)|VOID-line\\(${NOISE_KIND_SRC}(?:,${NOISE_KIND_SRC})*\\)` +
  `|aa ${NOISE_TRIPLE_SRC} not in \\[${NOISE_NUM_SRC}, ${NOISE_NUM_SRC}\\]|slow ${NOISE_TRIPLE_SRC} not med > ${NOISE_NUM_SRC} and q1 > ${NOISE_NUM_SRC})`;
const NOISE_ENTRY_SRC = `\\S+ ${NOISE_REASON_SRC}(?: \\+ ${NOISE_REASON_SRC})*`;
const NOISE_LIST_RE = new RegExp(`^${NOISE_ENTRY_SRC}(?:, ${NOISE_ENTRY_SRC})*$`);
const NOISE_VERDICT_RE = /^VERDICT NO VERDICT \(gated lane not clean\) not-clean=\[(.*)\] gated-clean=[0-9]+\/[0-9]+(?: |$)/;
const VOID_KIND_RE = /^VOID ([A-Z][A-Z0-9-]*) lane=(\S+): /;
// Env keys a timed child receives from the runner's own env after the scrub (the tool prints it in PROV).
const TIMED_PASS_ENV = Object.freeze(['QUIET_LOCK_HOST']);

const DEFAULT_CAP_SEC = 120;
const SELF_TEST_RUN_CAP_MS = 5000;
const SELF_TEST_HANG_CAP_MS = 300;
const SELF_TEST_GROUP_CAP_MS = 2000;
const CLOSE_FALLBACK_MS = 500;
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;

let activeChild = null;
let activeCleanup = null;

function killGroup(child) {
  if (child && child.pid > 1) {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch (e) {
      if (e && e.code === 'ESRCH') {
        try { child.kill('SIGKILL'); } catch {}
      }
    }
  }
}

// After a normal 'close' the leader is gone but a detached group member may linger: SIGKILL the group (ESRCH = none left).
function reapGroup(pid) {
  if (pid > 1) {
    try { process.kill(-pid, 'SIGKILL'); } catch {}
  }
}

function handleSignal(sig) {
  if (activeChild) {
    killGroup(activeChild);
    activeChild = null;
  }
  if (activeCleanup) {
    const fn = activeCleanup;
    activeCleanup = null;
    try { fn(); } catch {}
  }
  process.stderr.write(`mocks/run.mjs: interrupted (${sig})\n`);
  process.exit(2);
}

function usage() {
  return [
    'mocks/run.mjs -- Known-answer corpus runner for @zakkster/lite-ab-gate (repo-only)',
    '',
    'Usage:',
    '  node mocks/run.mjs [options]',
    '  node mocks/run.mjs --list [--suite LIST] [--kind LIST] [--only SUBSTR]',
    '  node mocks/run.mjs --explain <suite>/<case> [--node ABS]',
    '  node mocks/run.mjs --self-test [ROW] [--node ABS]',
    '  node mocks/run.mjs -h | --help',
    '',
    'Suites:',
    '  verdict  --verdict-file <log>    (untimed, no V8 flags)',
    '  oracle   --oracle-only           (untimed, REQUIRED_FLAGS)',
    '  cli      CLI / flags / selftest  (untimed, per-case node_flags)',
    '  timed    --run ALL | <id> [--K]  (STATISTICAL, REQUIRED_FLAGS; opt-in via --timed or --suite timed)',
    '',
    'Options:',
    '  --node ABS        absolute path to node binary (default: current node)',
    '  --suite LIST      comma-separated suites (verdict,oracle,cli,timed,all); alias: --tool',
    '  --timed           include the STATISTICAL timed suite (refused unless QUIET_LOCK_HOST is set: run under quiet-lock)',
    '  --kind LIST       comma-separated kinds (same,change,aa,limit,guard,teeth)',
    '  --only SUBSTR     substring filter on <suite>/<case> (AND with --suite/--kind)',
    '  --repeat K        run each selected case K times, integer 1..20 (default: 1)',
    '  --cap SEC         per-case timeout in seconds, integer 1..3600 (default: 120)',
    '  --keep DIR        retain staging dirs + tool-output.txt outside the repo',
    '  --json PATH       write run results JSON outside the repo (includes node & v8 versions)',
    '  --strict-known    exit 1 on any KNOWN-MATCH (use when closing a tracked known issue)',
    '  --list            validate selected cases and print catalog table (0 spawns)',
    '  --explain ID      show claim, standalone command, and run one case',
    '  -v, --verbose     print matched evidence line under each OK / LIMIT row',
    '  --self-test [ROW] run deterministic fake-tool self-test (S1-S20, zero real V8/clock)',
    '  -h, --help        this text (exit 2)',
    '',
    'Exit codes:',
    '  0  all selected cases as expected (OK / LIMIT / TEETH-OK / KNOWN; KNOWN-MATCH unless --strict-known)',
    '  1  any MISMATCH / TIMEOUT / SPAWN-ERROR / SIGNAL / CRASH / INCONSISTENT / TEETH-FAILED / strict KNOWN-MATCH',
    '  2  CLI, schema, or path-safety error, -h / --help, timed suite without QUIET_LOCK_HOST,',
    '     or no failure but at least one INCONCLUSIVE (timed host-noise NO-VERDICT: VOID AA-DRIFT / SLOW-DEAD only)',
  ].join('\n');
}

function isPlainObject(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
}

function didYouMean(word, candidates) {
  let best = null;
  let bestD = Infinity;
  const lo = word.toLowerCase();
  for (const c of candidates) {
    const d = editDistance(lo, c.toLowerCase());
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return bestD <= 3 ? ` (did you mean ${best}?)` : '';
}

function parsePositiveInt(raw, name, min, max) {
  if (typeof raw !== 'string' || !/^[0-9]+$/.test(raw)) {
    throw new Error(`${name}: expected integer in ${min}..${max}, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`${name}: expected integer in ${min}..${max}, got ${raw}`);
  }
  return n;
}

function assertOutsideRepo(rawPath, flagName, repoRoot = REPO_ROOT) {
  if (typeof rawPath !== 'string' || rawPath.length === 0) {
    throw new Error(`${flagName}: path must be a non-empty string`);
  }
  if (/[\0\r\n]/.test(rawPath)) {
    throw new Error(`${flagName}: control characters not allowed in path`);
  }
  const trimmed = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
  const abs = path.resolve(trimmed);

  // Refuse a symlink at the target path itself (while allowing OS symlinks like /tmp -> /private/tmp).
  let selfStat = null;
  try {
    selfStat = fs.lstatSync(abs);
  } catch (e) {
    if (!e || e.code !== 'ENOENT') {
      throw new Error(`${flagName}: cannot stat ${abs}: ${e ? e.message : 'error'}`);
    }
  }
  if (selfStat && selfStat.isSymbolicLink()) {
    throw new Error(`${flagName}: symlink not allowed at ${abs}`);
  }

  const parts = [];
  let probe = abs;
  while (true) {
    try {
      fs.lstatSync(probe);
      break;
    } catch (e) {
      if (e && e.code === 'ENOENT') {
        const parent = path.dirname(probe);
        if (parent === probe) {
          throw new Error(`${flagName}: cannot resolve parent of ${rawPath}`);
        }
        parts.unshift(path.basename(probe));
        probe = parent;
        continue;
      }
      throw new Error(`${flagName}: cannot stat ${probe}: ${e ? e.message : 'error'}`);
    }
  }
  const realBase = fs.realpathSync.native(probe);
  const resolved = parts.length === 0 ? realBase : path.join(realBase, ...parts);
  const repoReal = fs.realpathSync.native(repoRoot);
  if (resolved === repoReal || resolved.startsWith(repoReal + path.sep)) {
    throw new Error(`${flagName}: path must be outside the repository (${resolved})`);
  }
  return resolved;
}

// Every staging mkdtemp goes through here: os.tmpdir() (TMPDIR) resolved inside the repository is refused.
function stagingTmpRoot(label) {
  const raw = os.tmpdir();
  let real;
  try {
    real = fs.realpathSync.native(raw);
  } catch (e) {
    throw new Error(`${label}: cannot resolve os.tmpdir() ${JSON.stringify(raw)}: ${e ? e.message : 'error'}`);
  }
  const repoReal = fs.realpathSync.native(REPO_ROOT);
  if (real === repoReal || real.startsWith(repoReal + path.sep)) {
    throw new Error(`${label}: os.tmpdir() (${real}) is inside the repository; set TMPDIR outside it`);
  }
  return real;
}

function parseCli(argv) {
  const opts = {
    node: null,
    suites: null,
    timed: false,
    kinds: null,
    only: null,
    repeat: 1,
    capSec: DEFAULT_CAP_SEC,
    keep: null,
    json: null,
    strictKnown: false,
    list: false,
    explain: null,
    verbose: false,
    selfTest: false,
    selfTestRow: null,
    help: false,
  };
  const seen = new Set();

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      opts.help = true;
      continue;
    }
    if (a === '-v' || a === '--verbose') {
      opts.verbose = true;
      continue;
    }
    if (a === '--timed') {
      opts.timed = true;
      continue;
    }
    if (a === '--strict-known') {
      opts.strictKnown = true;
      continue;
    }
    if (a === '--list') {
      opts.list = true;
      continue;
    }
    if (a === '--self-test') {
      if (seen.has('--self-test')) throw new Error('duplicate flag --self-test');
      seen.add('--self-test');
      opts.selfTest = true;
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('-')) {
        if (!SELF_TEST_ROWS.includes(next)) {
          throw new Error(`--self-test: unknown row ${JSON.stringify(next)} (valid: ${SELF_TEST_ROWS.join(', ')})`);
        }
        opts.selfTestRow = next;
        i++;
      }
      continue;
    }
    const needVal = (flag) => {
      if (seen.has(flag)) throw new Error(`duplicate flag ${flag}`);
      seen.add(flag);
      const v = argv[++i];
      if (v === undefined) throw new Error(`${flag}: missing value`);
      return v;
    };
    if (a === '--node') {
      opts.node = needVal('--node');
    } else if (a === '--suite' || a === '--tool') {
      const v = needVal('--suite');
      const items = v.split(',').map((s) => s.trim()).filter(Boolean);
      if (items.length === 0) throw new Error(`${a}: empty list`);
      if (items.includes('all')) {
        if (items.length > 1) throw new Error(`${a}: "all" cannot be combined with other suite names`);
        opts.suites = [...SUITE_NAMES];
      } else {
        for (const s of items) {
          if (!Object.hasOwn(SUITES, s)) {
            throw new Error(`${a}: unknown suite ${JSON.stringify(s)}${didYouMean(s, [...SUITE_NAMES, 'all'])} (valid: ${SUITE_NAMES.join(', ')}, all)`);
          }
        }
        opts.suites = [...new Set(items)];
      }
    } else if (a === '--kind') {
      const v = needVal('--kind');
      const items = v.split(',').map((s) => s.trim()).filter(Boolean);
      if (items.length === 0) throw new Error('--kind: empty list');
      for (const k of items) {
        if (!KINDS.has(k)) {
          throw new Error(`--kind: unknown kind ${JSON.stringify(k)}${didYouMean(k, [...KINDS])} (valid: ${[...KINDS].join(', ')})`);
        }
      }
      opts.kinds = new Set(items);
    } else if (a === '--only') {
      const v = needVal('--only');
      if (v.length === 0) throw new Error('--only: empty substring');
      opts.only = v;
    } else if (a === '--repeat') {
      opts.repeat = parsePositiveInt(needVal('--repeat'), '--repeat', 1, 20);
    } else if (a === '--cap') {
      opts.capSec = parsePositiveInt(needVal('--cap'), '--cap', 1, 3600);
    } else if (a === '--keep') {
      opts.keep = needVal('--keep');
    } else if (a === '--json') {
      opts.json = needVal('--json');
    } else if (a === '--explain') {
      opts.explain = needVal('--explain');
    } else {
      throw new Error(`unknown argument ${JSON.stringify(a)}${didYouMean(a, KNOWN_FLAGS)}`);
    }
  }

  if (opts.help) return opts;
  if (opts.list && opts.explain !== null) {
    throw new Error('--list and --explain cannot be combined');
  }
  if (opts.explain !== null && (opts.suites !== null || opts.kinds !== null || opts.only !== null)) {
    throw new Error('--explain cannot be combined with --suite, --kind, or --only');
  }
  if (opts.selfTest && (opts.list || opts.explain !== null || opts.suites !== null || opts.kinds !== null || opts.only !== null || opts.timed || opts.keep !== null || opts.json !== null || opts.strictKnown)) {
    throw new Error('--self-test cannot be combined with corpus filter/output flags (only --node and -v are allowed)');
  }
  return opts;
}

function buildScrubbedEnv(stageTmp, baseEnv = process.env, extraEnv = null, passKeys = null) {
  const env = { ...baseEnv };
  // `= undefined`, never delete: child_process re-adds process.env.NODE_V8_COVERAGE unless the key is OWN on env.
  for (const k of SCRUB_ENV) env[k] = undefined;
  if (passKeys) {
    for (const k of passKeys) {
      if (typeof baseEnv[k] === 'string') env[k] = baseEnv[k];
    }
  }
  env.TMPDIR = stageTmp;
  env.TEMP = stageTmp;
  env.TMP = stageTmp;
  if (extraEnv) {
    for (const [k, v] of Object.entries(extraEnv)) {
      env[k] = v;
    }
  }
  return env;
}

function probeNodeBinary(rawNode) {
  const target = rawNode === null ? process.execPath : rawNode;
  if (!path.isAbsolute(target)) {
    throw new Error(`--node: must be an absolute path, got ${JSON.stringify(target)}`);
  }
  if (/[\0\r\n]/.test(target)) {
    throw new Error('--node: control characters not allowed');
  }
  let realNode;
  try {
    realNode = fs.realpathSync(target);
  } catch (e) {
    throw new Error(`--node: cannot resolve ${target}: ${e ? e.message : 'error'}`);
  }
  if (/[=\r\n\0]/.test(realNode)) {
    throw new Error(`--node: disallowed character in resolved path (${realNode})`);
  }
  const st = fs.statSync(realNode);
  if (!st.isFile()) {
    throw new Error(`--node: not a regular file (${realNode})`);
  }
  try {
    fs.accessSync(realNode, fs.constants.X_OK);
  } catch {
    throw new Error(`--node: not executable (${realNode})`);
  }
  const env = buildScrubbedEnv(os.tmpdir());
  const vr = spawnSync(realNode, ['--version'], {
    encoding: 'utf8',
    timeout: 10000,
    killSignal: 'SIGKILL',
    env,
  });
  if (vr.error || vr.status !== 0) {
    throw new Error(`--node: cannot run ${realNode} --version`);
  }
  const nodeVer = (vr.stdout || '').trim();
  const m = nodeVer.match(/^v([0-9]+)\.[0-9]+\.[0-9]+/);
  if (!m) {
    throw new Error(`--node: unparseable version ${JSON.stringify(nodeVer)} from ${realNode}`);
  }
  const v8r = spawnSync(realNode, ['-p', 'process.versions.v8'], {
    encoding: 'utf8',
    timeout: 10000,
    killSignal: 'SIGKILL',
    env,
  });
  const v8Ver = (v8r.status === 0 && !v8r.error) ? (v8r.stdout || '').trim() : 'unknown';
  return { nodeAbs: realNode, nodeVer, major: m[1], v8Ver };
}

function checkRelativePath(p, label, singleSegment) {
  if (typeof p !== 'string' || p.length === 0) {
    throw new Error(`${label}: must be a non-empty string`);
  }
  if (/[\0\r\n]/.test(p) || path.isAbsolute(p) || p.includes('\\')) {
    throw new Error(`${label}: must be a clean relative POSIX path, got ${JSON.stringify(p)}`);
  }
  const segs = p.split('/');
  if (singleSegment && segs.length !== 1) {
    throw new Error(`${label}: must be a single filename without "/", got ${JSON.stringify(p)}`);
  }
  for (const s of segs) {
    if (s === '' || s === '.' || s === '..') {
      throw new Error(`${label}: invalid path segment in ${JSON.stringify(p)}`);
    }
  }
}

function validateMatcher(raw, label, allowStderr) {
  if (typeof raw === 'string') {
    if (raw.length === 0 || raw.includes('\n') || raw.includes('\r')) {
      throw new Error(`${label}: string matcher must be non-empty single-line text`);
    }
    return { stream: 'stdout', all: [raw], any: null, forbid: [] };
  }
  if (!isPlainObject(raw)) {
    throw new Error(`${label}: matcher must be a string or { all?, any?, forbid?, stream? }`);
  }
  for (const k of Object.keys(raw)) {
    if (!MATCHER_KEYS.has(k)) {
      throw new Error(`${label}: unknown matcher key ${JSON.stringify(k)}${didYouMean(k, [...MATCHER_KEYS])}`);
    }
  }
  const stream = raw.stream === undefined ? 'stdout' : raw.stream;
  if (stream !== 'stdout' && stream !== 'stderr') {
    throw new Error(`${label}: stream must be "stdout" or "stderr", got ${JSON.stringify(stream)}`);
  }
  if (stream === 'stderr' && !allowStderr) {
    throw new Error(`${label}: stderr matcher is only allowed on kind="guard" or non-clean outcomes (STOP / NO-VERDICT / FAIL)`);
  }
  if (raw.all === undefined && raw.any === undefined) {
    throw new Error(`${label}: matcher needs all or any`);
  }
  const all = raw.all === undefined ? [] : matcherList(raw.all, `${label}: matcher.all`);
  const any = raw.any === undefined ? null : matcherList(raw.any, `${label}: matcher.any`);
  const forbid = raw.forbid === undefined ? [] : matcherList(raw.forbid, `${label}: matcher.forbid`);
  return { stream, all, any, forbid };
}

function matcherList(list, label) {
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error(`${label} must be a non-empty array of strings`);
  }
  for (const tok of list) {
    if (typeof tok !== 'string' || tok.length === 0 || tok.includes('\n') || tok.includes('\r')) {
      throw new Error(`${label} entries must be non-empty single-line strings`);
    }
  }
  return [...list];
}

function validateTextSpec(rawText, label, allowStderr) {
  const matchers = [];
  if (Array.isArray(rawText)) {
    if (rawText.length === 0) throw new Error(`${label}: text array must be non-empty`);
    for (let i = 0; i < rawText.length; i++) {
      matchers.push(validateMatcher(rawText[i], `${label}[${i}]`, allowStderr));
    }
  } else {
    matchers.push(validateMatcher(rawText, label, allowStderr));
  }
  return matchers;
}

function validateExpectObj(raw, mode, kind, label) {
  if (!isPlainObject(raw)) {
    throw new Error(`${label}: must be a plain object`);
  }
  for (const k of Object.keys(raw)) {
    if (!EXPECT_KEYS.has(k)) {
      throw new Error(`${label}: unknown key ${JSON.stringify(k)}${didYouMean(k, [...EXPECT_KEYS])}`);
    }
  }
  const modeSpec = MODES[mode];
  if (typeof raw.verdict !== 'string' || !modeSpec.words.includes(raw.verdict)) {
    throw new Error(`${label}: invalid verdict ${JSON.stringify(raw.verdict)} for mode=${mode} (valid: ${modeSpec.words.join(', ')})`);
  }
  const isClean = modeSpec.clean.includes(raw.verdict);
  const allowStderr = kind === 'guard' || !isClean;
  const needText = kind === 'change' || kind === 'guard' || kind === 'limit' || !isClean;

  let matchers = [];
  if (raw.text !== undefined) {
    matchers = validateTextSpec(raw.text, `${label}.text`, allowStderr);
  } else if (needText && kind !== 'teeth') {
    throw new Error(`${label}: text matcher is required for kind=${kind} / verdict=${raw.verdict}`);
  }

  const forbid = [];
  if (raw.forbid !== undefined) {
    if (!Array.isArray(raw.forbid) || raw.forbid.length === 0) {
      throw new Error(`${label}: forbid must be a non-empty array of strings`);
    }
    for (const s of raw.forbid) {
      if (typeof s !== 'string' || s.length === 0 || s.includes('\n') || s.includes('\r')) {
        throw new Error(`${label}: forbid entries must be non-empty single-line strings`);
      }
      forbid.push(s);
    }
  }
  return { verdict: raw.verdict, matchers, forbid };
}

function resolveNodeFlags(rawFlags, suiteName, id) {
  const spec = rawFlags === undefined ? SUITES[suiteName].defaultFlags : rawFlags;
  if (spec === 'none') return [];
  if (spec === 'required') return [...REQUIRED_FLAGS];
  if (!Array.isArray(spec)) {
    throw new Error(`${id}: node_flags must be "none", "required", or an array of strings`);
  }
  const out = [];
  for (const item of spec) {
    if (typeof item !== 'string' || item.length === 0 || /[\0\r\n]/.test(item)) {
      throw new Error(`${id}: node_flags entries must be non-empty single-line strings`);
    }
    if (item === '@REQUIRED_FLAGS') out.push(...REQUIRED_FLAGS);
    else out.push(item);
  }
  return out;
}

function validateCase(caseDir, suiteDirName, caseName) {
  const id = `${suiteDirName}/${caseName}`;
  const jsonPath = path.join(caseDir, 'case.json');
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch (e) {
    throw new Error(`${id}: cannot parse case.json: ${e ? e.message : 'error'}`);
  }
  if (!isPlainObject(raw)) {
    throw new Error(`${id}: case.json root must be a plain object`);
  }
  for (const k of Object.keys(raw)) {
    if (!TOP_KEYS.has(k)) {
      throw new Error(`${id}: unknown key in case.json: ${JSON.stringify(k)}${didYouMean(k, [...TOP_KEYS])}`);
    }
  }
  if (typeof raw.suite !== 'string' || !Object.hasOwn(SUITES, raw.suite)) {
    throw new Error(`${id}: invalid suite ${JSON.stringify(raw.suite)}`);
  }
  if (raw.suite !== suiteDirName) {
    throw new Error(`${id}: suite=${JSON.stringify(raw.suite)} does not match directory ${JSON.stringify(suiteDirName)}`);
  }
  const mode = raw.mode === undefined ? SUITES[raw.suite].defaultMode : raw.mode;
  if (typeof mode !== 'string' || !Object.hasOwn(MODES, mode)) {
    throw new Error(`${id}: invalid mode ${JSON.stringify(mode)} (valid: ${Object.keys(MODES).join(', ')})`);
  }
  if (raw.suite !== 'cli' && mode !== SUITES[raw.suite].defaultMode) {
    throw new Error(`${id}: suite=${raw.suite} requires mode=${SUITES[raw.suite].defaultMode}, got ${JSON.stringify(mode)}`);
  }
  if (typeof raw.class !== 'string' || raw.class.trim().length === 0) {
    throw new Error(`${id}: class must be a non-empty string`);
  }
  if (typeof raw.kind !== 'string' || !KINDS.has(raw.kind)) {
    throw new Error(`${id}: invalid kind ${JSON.stringify(raw.kind)}`);
  }
  if (typeof raw.claim !== 'string' || raw.claim.trim().length === 0 || /[\r\n]/.test(raw.claim)) {
    throw new Error(`${id}: claim must be a non-empty single-line string`);
  }
  let tags = [];
  if (raw.tags !== undefined) {
    if (!Array.isArray(raw.tags) || raw.tags.length === 0) {
      throw new Error(`${id}: tags must be a non-empty array of strings`);
    }
    for (const t of raw.tags) {
      if (typeof t !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(t)) {
        throw new Error(`${id}: invalid tag ${JSON.stringify(t)} (want lowercase kebab-case)`);
      }
    }
    tags = [...raw.tags];
  }

  let known = null;
  if (raw.known !== undefined && raw.known !== null) {
    if (typeof raw.known !== 'string' || raw.known.trim().length === 0) {
      throw new Error(`${id}: known must be a non-empty string or null`);
    }
    if (raw.kind === 'teeth') {
      throw new Error(`${id}: known is forbidden on kind="teeth"`);
    }
    known = raw.known;
  }

  let knownGot = null;
  if (raw.known_got !== undefined) {
    if (known === null) {
      throw new Error(`${id}: known_got is only allowed when known is set`);
    }
    const kgList = Array.isArray(raw.known_got) ? raw.known_got : [raw.known_got];
    if (kgList.length === 0) {
      throw new Error(`${id}: known_got array must be non-empty`);
    }
    for (const w of kgList) {
      if (typeof w !== 'string' || !MODES[mode].words.includes(w)) {
        throw new Error(`${id}: known_got entries must be valid verdicts in ${MODES[mode].words.join(', ')}`);
      }
    }
    knownGot = kgList;
  }
  if (known !== null && knownGot === null) {
    throw new Error(`${id}: known requires known_got (the current HEAD verdict), else every consistent verdict would read KNOWN`);
  }

  let knownText = null;
  if (raw.known_text !== undefined) {
    if (known === null) {
      throw new Error(`${id}: known_text is only allowed when known is set`);
    }
    const kgClean = knownGot.every((w) => MODES[mode].clean.includes(w));
    knownText = validateTextSpec(raw.known_text, `${id}: known_text`, raw.kind === 'guard' || !kgClean);
  }

  let teethGot = null;
  if (raw.kind === 'teeth') {
    if (typeof raw.teeth_got !== 'string' || !MODES[mode].words.includes(raw.teeth_got)) {
      throw new Error(`${id}: teeth_got must be a valid verdict in ${MODES[mode].words.join(', ')}`);
    }
    teethGot = raw.teeth_got;
  } else if (raw.teeth_got !== undefined) {
    throw new Error(`${id}: teeth_got is only allowed on kind="teeth"`);
  }

  let teethText = null;
  if (raw.teeth_text !== undefined) {
    if (raw.kind !== 'teeth') {
      throw new Error(`${id}: teeth_text is only allowed on kind="teeth"`);
    }
    teethText = validateTextSpec(raw.teeth_text, `${id}: teeth_text`, !MODES[mode].clean.includes(teethGot));
  }

  if (!isPlainObject(raw.files) || Object.keys(raw.files).length === 0) {
    throw new Error(`${id}: files must be a non-empty object`);
  }
  const files = {};
  const destSeen = new Set();
  const caseReal = fs.realpathSync(caseDir);
  for (const [ph, spec] of Object.entries(raw.files)) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(ph) || RESERVED_PH.has(ph)) {
      throw new Error(`${id}: invalid file placeholder ${JSON.stringify(ph)}`);
    }
    let src;
    let dir = 'case';
    let name = null;
    if (typeof spec === 'string') {
      src = spec;
      name = path.posix.basename(src);
      const srcDir = path.posix.dirname(src);
      if (srcDir !== '.') dir = path.posix.join('case', srcDir);
    } else if (isPlainObject(spec)) {
      for (const k of Object.keys(spec)) {
        if (!FILE_OBJ_KEYS.has(k)) {
          throw new Error(`${id}: files.${ph} unknown key ${JSON.stringify(k)}`);
        }
      }
      src = spec.src;
      if (spec.dir !== undefined) dir = spec.dir;
      name = spec.name !== undefined ? spec.name : (typeof src === 'string' ? path.posix.basename(src) : null);
    } else {
      throw new Error(`${id}: files.${ph} must be a string or object`);
    }
    checkRelativePath(src, `${id}: files.${ph}.src`, false);
    checkRelativePath(dir, `${id}: files.${ph}.dir`, false);
    checkRelativePath(name, `${id}: files.${ph}.name`, true);
    const destKey = `${dir}/${name}`;
    if (destSeen.has(destKey)) {
      throw new Error(`${id}: colliding staged destination ${destKey}`);
    }
    destSeen.add(destKey);
    const srcAbs = path.join(caseDir, src);
    let st;
    try {
      st = fs.lstatSync(srcAbs);
    } catch {
      throw new Error(`${id}: files.${ph}.src does not exist (${src})`);
    }
    if (st.isSymbolicLink() || !st.isFile()) {
      throw new Error(`${id}: files.${ph}.src must be a regular non-symlink file (${src})`);
    }
    const srcReal = fs.realpathSync(srcAbs);
    if (!srcReal.startsWith(caseReal + path.sep)) {
      throw new Error(`${id}: files.${ph}.src escapes case directory (${src})`);
    }
    files[ph] = { src, srcAbs, dir, name };
  }

  if (!Array.isArray(raw.argv) || raw.argv.length === 0 || raw.argv.some((x) => typeof x !== 'string')) {
    throw new Error(`${id}: argv must be a non-empty array of strings`);
  }
  const availPh = new Set([...RESERVED_PH, ...Object.keys(files)]);
  for (const arg of raw.argv) {
    for (const m of arg.matchAll(/\{([^}]*)\}/g)) {
      if (!availPh.has(m[1])) {
        throw new Error(`${id}: unfilled placeholder {${m[1]}} in argv`);
      }
    }
  }

  const nodeFlags = resolveNodeFlags(raw.node_flags, raw.suite, id);

  let env = null;
  if (raw.env !== undefined) {
    if (!isPlainObject(raw.env)) {
      throw new Error(`${id}: env must be a plain object of string values`);
    }
    env = {};
    for (const [k, v] of Object.entries(raw.env)) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) {
        throw new Error(`${id}: invalid env key ${JSON.stringify(k)}`);
      }
      if (typeof v !== 'string' || /[\0\r\n]/.test(v)) {
        throw new Error(`${id}: env.${k} must be a single-line string`);
      }
      env[k] = v;
    }
  }

  const expect = validateExpectObj(raw.expect, mode, raw.kind, `${id}: expect`);
  // known_got may name the fixed verdict only when expect.text and known_text both tell the two outputs apart.
  if (knownGot !== null && knownGot.includes(expect.verdict) && !(knownText !== null && expect.matchers.length > 0)) {
    throw new Error(`${id}: known_got (${knownGot.join(',')}) must not include expect.verdict (${expect.verdict}) unless known_text and expect.text are both set`);
  }
  if (teethGot !== null && teethGot === expect.verdict) {
    throw new Error(`${id}: teeth_got (${teethGot}) must differ from expect.verdict (${expect.verdict})`);
  }

  const expectByMajor = {};
  if (raw.expect_by_major !== undefined) {
    if (!isPlainObject(raw.expect_by_major)) {
      throw new Error(`${id}: expect_by_major must be an object`);
    }
    for (const [maj, majExp] of Object.entries(raw.expect_by_major)) {
      if (!/^[0-9]+$/.test(maj)) {
        throw new Error(`${id}: expect_by_major key must be numeric major, got ${JSON.stringify(maj)}`);
      }
      expectByMajor[maj] = validateExpectObj(majExp, mode, raw.kind, `${id}: expect_by_major[${maj}]`);
    }
  }

  return {
    id,
    suite: raw.suite,
    mode,
    timed: SUITES[raw.suite].timed,
    className: raw.class,
    kind: raw.kind,
    claim: raw.claim,
    tags,
    known,
    knownGot,
    knownText,
    teethGot,
    teethText,
    files,
    argv: [...raw.argv],
    nodeFlags,
    env,
    expect,
    expectByMajor,
    caseDir,
  };
}

function discoverCases(rootDir) {
  const cases = [];
  for (const suiteName of SUITE_NAMES) {
    const suiteDir = path.join(rootDir, suiteName);
    if (!fs.existsSync(suiteDir)) {
      throw new Error(`${suiteName}: suite directory missing (${suiteDir})`);
    }
    const entries = fs.readdirSync(suiteDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      const caseDir = path.join(suiteDir, ent.name);
      if (!fs.existsSync(path.join(caseDir, 'case.json'))) {
        throw new Error(`${suiteName}/${ent.name}: case directory has no case.json`);
      }
      cases.push(validateCase(caseDir, suiteName, ent.name));
    }
  }
  return cases;
}

function resolveExpect(c, major) {
  return Object.hasOwn(c.expectByMajor, major) ? c.expectByMajor[major] : c.expect;
}

function spawnCapped(cmd, args, cwd, env, capMs) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let timedOut = false;
    let done = false;
    let fallbackTimer = null;

    let child;
    try {
      child = spawn(cmd, args, {
        cwd,
        env,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      resolve({
        rc: null,
        signal: null,
        timedOut: false,
        spawnError: e ? e.message : 'spawn failed',
        stdout: '',
        stderr: '',
        ms: Math.round(performance.now() - t0),
      });
      return;
    }

    activeChild = child;
    const finish = (payload) => {
      if (done) return;
      done = true;
      clearTimeout(capTimer);
      clearTimeout(fallbackTimer);
      if (activeChild === child) activeChild = null;
      resolve(payload);
    };

    const append = (which, chunk) => {
      const s = chunk.toString('utf8');
      if (stdout.length + stderr.length + s.length > MAX_OUTPUT_BYTES) {
        truncated = true;
        return;
      }
      if (which === 'out') stdout += s;
      else stderr += s;
    };

    child.stdout.on('data', (d) => append('out', d));
    child.stderr.on('data', (d) => append('err', d));

    child.on('error', (e) => {
      finish({
        rc: null,
        signal: null,
        timedOut,
        spawnError: e ? e.message : 'spawn error',
        stdout,
        stderr,
        ms: Math.round(performance.now() - t0),
      });
    });

    child.on('close', (code, signal) => {
      reapGroup(child.pid);
      finish({
        rc: code,
        signal,
        timedOut,
        spawnError: truncated ? 'output exceeded cap' : null,
        stdout,
        stderr,
        ms: Math.round(performance.now() - t0),
      });
    });

    const capTimer = setTimeout(() => {
      timedOut = true;
      killGroup(child);
      fallbackTimer = setTimeout(() => {
        finish({
          rc: null,
          signal: 'SIGKILL',
          timedOut: true,
          spawnError: null,
          stdout,
          stderr,
          ms: Math.round(performance.now() - t0),
        });
      }, CLOSE_FALLBACK_MS);
    }, capMs);
  });
}

function decodeVerdict(c, res, capMs) {
  if (res.timedOut) {
    return { got: 'TIMEOUT', fatal: true, consistent: false, reason: `exceeded --cap (${Math.round(capMs / 1000)}s)` };
  }
  if (res.spawnError) {
    return { got: 'SPAWN-ERROR', fatal: true, consistent: false, reason: res.spawnError };
  }
  if (res.signal) {
    return { got: 'SIGNAL', fatal: true, consistent: false, reason: `killed by ${res.signal}` };
  }
  const outLines = res.stdout.split('\n');
  const errLines = res.stderr.split('\n');
  const allLines = [...outLines, ...errLines];
  const hasStop = allLines.some((l) => /^STOP [A-Z]+: /.test(l) || /^CRASH /.test(l));
  let voidKinds = null;
  let hostNoise = false;

  if (c.mode === 'verdict' || c.mode === 'timed') {
    const verdictLines = outLines.filter((l) => l.startsWith('VERDICT '));
    if (c.mode === 'timed' && res.rc === 2) {
      // Q-MR-NOISESCOPE (a): no STOP / CRASH, sole `(gated lane not clean)` VERDICT whose not-clean reasons are all
      // noise, >= 1 VOID line, every `VOID ` line on grammar and every VOID kind a noise kind.
      voidKinds = [];
      let voidBad = 0;
      for (const l of outLines) {
        if (!l.startsWith('VOID ')) continue;
        const vm = VOID_KIND_RE.exec(l);
        if (vm === null) voidBad++;
        else voidKinds.push(vm[1]);
      }
      const vl = verdictLines.length === 1 ? NOISE_VERDICT_RE.exec(verdictLines[0]) : null;
      hostNoise = !hasStop && vl !== null && NOISE_LIST_RE.test(vl[1]) && voidBad === 0 &&
        voidKinds.length > 0 && voidKinds.every((k) => TIMED_NOISE_VOIDS.has(k));
    }
    const rcMap = { 0: 'PASS', 1: 'STOP', 2: 'NO-VERDICT', 3: 'FINDING' };
    const word = rcMap[res.rc];
    if (word === undefined) {
      return { got: `CRASH(rc=${res.rc})`, fatal: true, consistent: false, reason: `unexpected exit code ${res.rc}` };
    }
    if (res.rc === 0) {
      if (hasStop || verdictLines.length !== 1 || !verdictLines[0].startsWith('VERDICT PASS')) {
        return { got: word, fatal: false, consistent: false, reason: `exit 0 without sole VERDICT PASS line (verdicts=${verdictLines.length}, stop=${hasStop})` };
      }
      return { got: word, fatal: false, consistent: true, reason: '' };
    }
    if (res.rc === 3) {
      if (hasStop || verdictLines.length !== 1 || !verdictLines[0].startsWith('VERDICT FINDING')) {
        return { got: word, fatal: false, consistent: false, reason: `exit 3 without sole VERDICT FINDING line (verdicts=${verdictLines.length}, stop=${hasStop})` };
      }
      return { got: word, fatal: false, consistent: true, reason: '' };
    }
    if (res.rc === 2) {
      if (verdictLines.length !== 1 || !verdictLines[0].startsWith('VERDICT NO VERDICT')) {
        return { got: word, fatal: false, consistent: false, reason: `exit 2 without sole VERDICT NO VERDICT line (verdicts=${verdictLines.length})` };
      }
      return { got: word, fatal: false, consistent: true, reason: '', voidKinds, hostNoise };
    }
    // rc === 1
    if (!hasStop) {
      return { got: word, fatal: false, consistent: false, reason: 'exit 1 without STOP/CRASH line' };
    }
    if (verdictLines.length > 0 && !verdictLines.every((l) => l.startsWith('VERDICT NO VERDICT'))) {
      return { got: word, fatal: false, consistent: false, reason: 'exit 1 printed non-NO-VERDICT VERDICT line' };
    }
    return { got: word, fatal: false, consistent: true, reason: '' };
  }

  if (c.mode === 'oracle') {
    const oLines = outLines.filter((l) => l.startsWith('ORACLE-ONLY '));
    const rcMap = { 0: 'CLEAN', 1: 'STOP', 2: 'VOID' };
    const word = rcMap[res.rc];
    if (word === undefined) {
      return { got: `CRASH(rc=${res.rc})`, fatal: true, consistent: false, reason: `unexpected exit code ${res.rc}` };
    }
    if (res.rc === 0) {
      if (hasStop || oLines.length !== 1 || !oLines[0].endsWith(' -> clean')) {
        return { got: word, fatal: false, consistent: false, reason: `exit 0 without sole ORACLE-ONLY ... -> clean line (lines=${oLines.length}, stop=${hasStop})` };
      }
      if (!/ lanes=[1-9][0-9]* /.test(oLines[0]) || !/ records-checked=[1-9][0-9]* /.test(oLines[0])) {
        return { got: word, fatal: false, consistent: false, reason: 'exit 0 clean line checked nothing (want lanes >= 1 and records-checked >= 1)' };
      }
      return { got: word, fatal: false, consistent: true, reason: '' };
    }
    if (res.rc === 2) {
      if (hasStop || oLines.length !== 1 || !oLines[0].endsWith(' -> VOID on a gated lane')) {
        return { got: word, fatal: false, consistent: false, reason: `exit 2 without sole ORACLE-ONLY ... -> VOID on a gated lane line (lines=${oLines.length}, stop=${hasStop})` };
      }
      return { got: word, fatal: false, consistent: true, reason: '' };
    }
    if (!hasStop) {
      return { got: word, fatal: false, consistent: false, reason: 'exit 1 without STOP/CRASH line' };
    }
    return { got: word, fatal: false, consistent: true, reason: '' };
  }

  // mode === 'selftest'
  const stOk = outLines.some((l) => l === 'SELFTEST all ok');
  const stFail = outLines.some((l) => /^SELFTEST [1-9]\d* FAIL$/.test(l));
  if (res.rc === 0) {
    if (!stOk || stFail || hasStop) {
      return { got: 'OK', fatal: false, consistent: false, reason: `exit 0 without SELFTEST all ok (ok=${stOk}, fail=${stFail}, stop=${hasStop})` };
    }
    return { got: 'OK', fatal: false, consistent: true, reason: '' };
  }
  if (res.rc === 1) {
    if (hasStop && !stFail && !stOk) {
      return { got: 'STOP', fatal: false, consistent: true, reason: '' };
    }
    if (stFail && !hasStop && !stOk) {
      return { got: 'FAIL', fatal: false, consistent: true, reason: '' };
    }
    return { got: 'FAIL', fatal: false, consistent: false, reason: `exit 1 without unambiguous STOP or SELFTEST N FAIL (stop=${hasStop}, fail=${stFail}, ok=${stOk})` };
  }
  return { got: `CRASH(rc=${res.rc})`, fatal: true, consistent: false, reason: `unexpected exit code ${res.rc}` };
}

function checkReasonAndForbid(resolvedExp, stdout, stderr) {
  const outLines = stdout.split('\n');
  const errLines = stderr.split('\n');
  const matched = [];
  const errors = [];

  for (const matcher of resolvedExp.matchers) {
    const lines = matcher.stream === 'stderr' ? errLines : outLines;
    if (matcher.all.length > 0) {
      const hit = lines.find((line) => matcher.all.every((tok) => line.includes(tok)));
      if (hit === undefined) {
        errors.push(`missing ${matcher.stream} line with ${JSON.stringify(matcher.all)}`);
      } else {
        matched.push(hit);
      }
    }
    if (matcher.any !== null) {
      const anyHit = lines.find((line) => matcher.any.some((tok) => line.includes(tok)));
      if (anyHit === undefined) {
        errors.push(`missing ${matcher.stream} line with any of ${JSON.stringify(matcher.any)}`);
      } else {
        matched.push(anyHit);
      }
    }
    for (const bad of matcher.forbid) {
      if (outLines.some((l) => l.includes(bad)) || errLines.some((l) => l.includes(bad))) {
        errors.push(`matcher forbid matched ${JSON.stringify(bad)}`);
      }
    }
  }
  for (const bad of resolvedExp.forbid) {
    const hit = outLines.find((l) => l.includes(bad)) ?? errLines.find((l) => l.includes(bad));
    if (hit !== undefined) {
      errors.push(`forbid matched ${JSON.stringify(bad)}`);
    }
  }
  return { ok: errors.length === 0, matched, errors };
}

// The verdict words a case accepts as a pass: teeth_got for teeth, expect + known_got for known, else expect.
function acceptedWords(c, resolvedExp) {
  if (c.kind === 'teeth') return [c.teethGot];
  if (c.known !== null) return [resolvedExp.verdict, ...c.knownGot];
  return [resolvedExp.verdict];
}

// Q-MR-TIMEDNOISE + Q-MR-NOISESCOPE (a): consistent timed-suite NO-VERDICT, not an accepted word, and the decoder
// read it as lane noise only (decodeVerdict hostNoise).
function isTimedNoise(c, resolvedExp, decoded) {
  return c.timed && !decoded.fatal && decoded.consistent && decoded.got === 'NO-VERDICT' &&
    !acceptedWords(c, resolvedExp).includes('NO-VERDICT') &&
    decoded.hostNoise === true;
}

// altCheck: the known_text (known case) or teeth_text (teeth case) check result, or null when the case has none.
function judgeCase(c, resolvedExp, decoded, textCheck, strictKnown, altCheck = null) {
  if (isTimedNoise(c, resolvedExp, decoded)) {
    return { status: 'INCONCLUSIVE', fail: false, detail: `host noise: VOID ${decoded.voidKinds.join(',')} (not judged)` };
  }
  if (c.kind === 'teeth') {
    const ok = !decoded.fatal && decoded.consistent && decoded.got === c.teethGot && decoded.got !== resolvedExp.verdict;
    const textOk = altCheck === null || altCheck.ok;
    let detail = '';
    if (!ok) detail = decoded.reason || `got ${decoded.got}, wanted teeth_got=${c.teethGot}`;
    else if (!textOk) detail = `teeth_text: ${altCheck.errors.join('; ')}`;
    return {
      status: ok && textOk ? 'TEETH-OK' : 'TEETH-FAILED',
      fail: !(ok && textOk),
      detail,
    };
  }
  if (c.known !== null) {
    if (decoded.fatal || !decoded.consistent) {
      return { status: decoded.fatal ? decoded.got : 'INCONSISTENT', fail: true, detail: decoded.reason || decoded.got };
    }
    // Order: the fixed expectation (verdict + text + forbid) -> KNOWN-MATCH; else known_got + known_text -> KNOWN.
    if (decoded.got === resolvedExp.verdict && textCheck.ok) {
      return {
        status: 'KNOWN-MATCH',
        fail: Boolean(strictKnown),
        detail: `known=${c.known} now matches`,
      };
    }
    if (c.knownGot !== null && !c.knownGot.includes(decoded.got)) {
      return {
        status: 'MISMATCH',
        fail: true,
        detail: decoded.got === resolvedExp.verdict
          ? `known=${c.known} fixed verdict ${decoded.got} but ${textCheck.errors.join('; ')}`
          : `known=${c.known} expected known_got=${c.knownGot.join('|')} or fixed=${resolvedExp.verdict}, got=${decoded.got}`,
      };
    }
    if (altCheck !== null && !altCheck.ok) {
      return { status: 'MISMATCH', fail: true, detail: `known=${c.known} known_text: ${altCheck.errors.join('; ')}` };
    }
    return { status: 'KNOWN', fail: false, detail: `known=${c.known} got=${decoded.got}` };
  }
  if (decoded.fatal) {
    return { status: decoded.got, fail: true, detail: decoded.reason };
  }
  if (!decoded.consistent) {
    return { status: 'INCONSISTENT', fail: true, detail: decoded.reason };
  }
  if (decoded.got === resolvedExp.verdict && textCheck.ok) {
    return { status: c.kind === 'limit' ? 'LIMIT' : 'OK', fail: false, detail: '' };
  }
  const detail = decoded.got !== resolvedExp.verdict
    ? `expect=${resolvedExp.verdict} got=${decoded.got}`
    : textCheck.errors.join('; ');
  return { status: 'MISMATCH', fail: true, detail };
}

async function runSingleInvocation(c, ctx) {
  const stageName = `${c.id.replace(/[\\/]/g, '__')}${ctx.repeatIdx > 0 ? `__r${ctx.repeatIdx}` : ''}`;
  const stage = path.join(ctx.workRoot, stageName);
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  const stageTmp = path.join(stage, 'tmp');
  fs.mkdirSync(stageTmp, { recursive: true });

  const subs = {
    node: ctx.nodeInfo.nodeAbs,
    node_ver: ctx.nodeInfo.nodeVer,
    stage: path.join(stage, 'case'),
    out: path.join(stage, 'out'),
    abgate: ctx.toolPath,
  };
  fs.mkdirSync(subs.stage, { recursive: true });

  for (const [ph, fspec] of Object.entries(c.files)) {
    const destDir = path.join(stage, fspec.dir);
    fs.mkdirSync(destDir, { recursive: true });
    const destPath = path.join(destDir, fspec.name);
    fs.copyFileSync(fspec.srcAbs, destPath);
    subs[ph] = destPath;
  }

  const argv = c.argv.map((a) => a.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, k) => subs[k]));
  const env = buildScrubbedEnv(stageTmp, ctx.baseEnv, c.env, c.timed ? TIMED_PASS_ENV : null);
  const cmd = ctx.nodeInfo.nodeAbs;
  const args = [...c.nodeFlags, ctx.toolPath, ...argv];

  const res = await spawnCapped(cmd, args, stage, env, ctx.capMs);
  if (ctx.keep) {
    const outText = res.stdout + (res.stderr ? `\n--- stderr ---\n${res.stderr}` : '');
    fs.writeFileSync(path.join(stage, 'tool-output.txt'), outText);
  }
  const resolvedExp = resolveExpect(c, ctx.nodeInfo.major);
  const decoded = decodeVerdict(c, res, ctx.capMs);
  const textCheck = checkReasonAndForbid(resolvedExp, res.stdout, res.stderr);
  const altMatchers = c.kind === 'teeth' ? c.teethText : c.knownText;
  const altCheck = altMatchers === null ? null : checkReasonAndForbid({ matchers: altMatchers, forbid: [] }, res.stdout, res.stderr);
  const judged = judgeCase(c, resolvedExp, decoded, textCheck, ctx.strictKnown, altCheck);
  return { resolvedExp, decoded, textCheck, judged, res, cmd, args, stage };
}

async function runCaseWithRepeat(c, ctx) {
  let last = null;
  let inconclusive = null;
  const seenSig = new Set();
  let totalMs = 0;
  for (let r = 0; r < ctx.repeat; r++) {
    const cur = await runSingleInvocation(c, { ...ctx, repeatIdx: r });
    totalMs += cur.res.ms;
    // An INCONCLUSIVE repeat is host noise: it is not a verdict, so it takes no part in flip detection.
    if (cur.judged.status === 'INCONCLUSIVE') inconclusive = cur;
    else seenSig.add(`${cur.judged.status}|${cur.decoded.got}`);
    last = cur;
    if (cur.judged.fail) break;
  }
  if (ctx.repeat > 1 && !last.judged.fail && seenSig.size > 1) {
    return {
      ...last,
      judged: {
        status: 'MISMATCH',
        fail: true,
        detail: `flipped across ${ctx.repeat} repeats: ${[...seenSig].join(' vs ')}`,
      },
      totalMs,
    };
  }
  if (!last.judged.fail && inconclusive !== null) {
    return { ...inconclusive, totalMs };
  }
  return { ...last, totalMs };
}

function printList(cases, major, log) {
  log(`cases: ${cases.length}`);
  for (const c of cases) {
    const exp = resolveExpect(c, major);
    const kn = c.known ? ` known=${c.known}` : '';
    const tm = c.timed ? ' [timed]' : '';
    const tg = c.tags.length ? ` {${c.tags.join(',')}}` : '';
    log(`${c.id.padEnd(44)} ${c.kind.padEnd(7)} ${exp.verdict.padEnd(11)} [${c.className}]${tm}${kn}${tg} -- ${c.claim}`);
  }
}

async function runExplain(cases, explainId, ctx) {
  const c = cases.find((x) => x.id === explainId);
  if (!c) {
    throw new Error(`--explain: case not found: ${explainId}`);
  }
  const exp = resolveExpect(c, ctx.nodeInfo.major);
  console.log(`case:   ${c.id}`);
  console.log(`suite:  ${c.suite} (mode=${c.mode}${c.timed ? ', STATISTICAL timed' : ', untimed'})`);
  console.log(`kind:   ${c.kind}`);
  console.log(`class:  ${c.className}`);
  if (c.tags.length) console.log(`tags:   ${c.tags.join(', ')}`);
  console.log(`claim:  ${c.claim}`);
  console.log(`expect: ${exp.verdict}` +
    (c.known ? ` (known=${c.known}${c.knownGot ? `, known_got=${c.knownGot.join('|')}` : ''})` : '') +
    (c.teethGot ? ` (teeth_got=${c.teethGot})` : ''));
  if (exp.matchers.length) console.log(`text:   ${JSON.stringify(exp.matchers)}`);
  if (c.knownText) console.log(`known_text: ${JSON.stringify(c.knownText)}`);
  if (c.teethText) console.log(`teeth_text: ${JSON.stringify(c.teethText)}`);
  if (exp.forbid.length) console.log(`forbid: ${JSON.stringify(exp.forbid)}`);
  if (c.env) console.log(`env:    ${JSON.stringify(c.env)}`);
  console.log('');
  const run = await runCaseWithRepeat(c, ctx);
  console.log(`command: ${run.cmd} ${run.args.join(' ')}`);
  console.log(`result:  ${run.judged.status} (got=${run.decoded.got}, rc=${run.res.rc}, ${run.totalMs}ms)` +
    (run.judged.detail ? ` -- ${run.judged.detail}` : ''));
  if (run.res.stdout.trim().length > 0) {
    console.log('--- stdout ---');
    console.log(run.res.stdout.replace(/\n$/, ''));
  }
  if (run.res.stderr.trim().length > 0) {
    console.log('--- stderr ---');
    console.log(run.res.stderr.replace(/\n$/, ''));
  }
  return summarizeExit([{ c, run }]);
}

// ---------------------------------------------------------------- deterministic fake-tool --self-test (S1-S20)
function buildFakeToolSource() {
  return [
    'import fs from "node:fs";',
    'import { spawn } from "node:child_process";',
    'const args = process.argv.slice(2);',
    'const scriptPath = args[0];',
    'const mode = args[1] || "verdict";',
    'const cfg = JSON.parse(fs.readFileSync(scriptPath, "utf8"));',
    'if (cfg.action === "hang") {',
    '  setTimeout(() => {}, 60000);',
    '} else if (cfg.action === "group-hang") {',
    '  const pidFile = args[2];',
    '  const gc = spawn(process.execPath, ["-e", "setTimeout(() => {}, 10000)"], { stdio: "inherit" });',
    '  fs.writeFileSync(pidFile, String(gc.pid));',
    '  setTimeout(() => {}, 60000);',
    '} else if (cfg.action === "group-linger") {',
    '  const pidFile = args[2];',
    '  const gc = spawn(process.execPath, ["-e", "setTimeout(() => {}, 10000)"], { stdio: "ignore" });',
    '  gc.unref();',
    '  fs.writeFileSync(pidFile, String(gc.pid));',
    '  process.stdout.write("VERDICT PASS gated=1/1 clean\\n");',
    '  process.exitCode = 0;',
    '} else if (cfg.action === "env-dump") {',
    '  const keys = cfg.keys || [];',
    '  const line = "ENV " + keys.map((k) => k + "=" + (process.env[k] === undefined ? "<unset>" : process.env[k])).join(" ");',
    '  process.stdout.write(line + "\\n");',
    '  process.stdout.write(cfg.tail || "ORACLE-ONLY ALL: lanes=1 records-checked=4 -> clean\\n");',
    '  process.exit(0);',
    '} else if (cfg.action === "seq") {',
    '  const counterFile = args[2];',
    '  const n = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;',
    '  fs.writeFileSync(counterFile, String(n + 1));',
    '  const o = cfg.outs[Math.min(n, cfg.outs.length - 1)];',
    '  if (o.stdout) process.stdout.write(o.stdout);',
    '  if (o.stderr) process.stderr.write(o.stderr);',
    '  process.exitCode = o.rc ?? 0;',
    '} else if (cfg.action === "flip") {',
    '  const counterFile = args[2];',
    '  const n = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;',
    '  fs.writeFileSync(counterFile, String(n + 1));',
    '  if (n % 2 === 0) {',
    '    process.stdout.write("VERDICT PASS gated=1/1 clean, every word as expected\\n");',
    '    process.exit(0);',
    '  } else {',
    '    process.stdout.write("VERDICT FINDING wrong-gated=[a SLOWER expected WITHIN]\\n");',
    '    process.exit(3);',
    '  }',
    '} else {',
    '  if (cfg.stdout) process.stdout.write(cfg.stdout);',
    '  if (cfg.stderr) process.stderr.write(cfg.stderr);',
    '  process.exit(cfg.rc ?? 0);',
    '}',
  ].join('\n');
}

function makeFakeCase(workRoot, name, spec) {
  return makeFakeCaseIn(path.join(workRoot, 'fake-cases'), name, spec);
}

function makeFakeCaseIn(mocksRoot, name, spec) {
  const caseDir = path.join(mocksRoot, spec.suite, name);
  fs.mkdirSync(caseDir, { recursive: true });
  for (const [fname, content] of Object.entries(spec.extraFiles || {})) {
    const fp = path.join(caseDir, fname);
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, content);
  }
  const caseJson = { ...spec };
  delete caseJson.extraFiles;
  fs.writeFileSync(path.join(caseDir, 'case.json'), JSON.stringify(caseJson, null, 2));
  return validateCase(caseDir, spec.suite, name);
}

// A fake mocks root (every suite dir present, as discoverCases requires) holding the given [name, spec] cases.
function makeFakeRoot(parent, rootName, caseSpecs) {
  const mocksRoot = path.join(parent, rootName);
  for (const s of SUITE_NAMES) fs.mkdirSync(path.join(mocksRoot, s), { recursive: true });
  for (const [name, spec] of caseSpecs) makeFakeCaseIn(mocksRoot, name, spec);
  return mocksRoot;
}

// The producer's lane-noise NO-VERDICT line (ABGate.js judge: not-clean=[<id> <why> + <why>, ...]).
const ST_NV_NOISE = 'VERDICT NO VERDICT (gated lane not clean) not-clean=[a VOID(AA-DRIFT) + VOID-line(AA-DRIFT) + ' +
  'aa 1.080[1.070..1.090] not in [0.95, 1.05], b VOID(SLOW-DEAD) + VOID-line(SLOW-DEAD) + slow 1.010[1.000..1.020] ' +
  'not med > 1.25 and q1 > 1.10] gated-clean=0/2 | cpu x | arch arm64 | node v26.0.0';
const ST_VOID_AA = 'VOID AA-DRIFT lane=a: AA-DRIFT 1.080[1.070..1.090]';
const ST_VOID_SD = 'VOID SLOW-DEAD lane=b: SLOW-DEAD 1.010[1.000..1.020]';

function restoreEnvVar(k, prev) {
  if (prev === undefined) delete process.env[k];
  else process.env[k] = prev;
}

async function pollDead(pid, capMs) {
  const t0 = performance.now();
  while (performance.now() - t0 < capMs) {
    try {
      process.kill(pid, 0);
    } catch (e) {
      if (e && e.code === 'ESRCH') return true;
    }
    await new Promise((res) => setTimeout(res, 50));
  }
  return false;
}

function assertEq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertThrows(fn, substr, msg) {
  let threw = false;
  let errMsg = '';
  try {
    fn();
  } catch (e) {
    threw = true;
    errMsg = e ? String(e.message || e) : '';
  }
  if (!threw) throw new Error(`${msg}: expected throw containing ${JSON.stringify(substr)}, but did not throw`);
  if (substr && !errMsg.includes(substr)) {
    throw new Error(`${msg}: expected error containing ${JSON.stringify(substr)}, got ${JSON.stringify(errMsg)}`);
  }
}

async function runSelfTest(nodeInfo, onlyRow, verbose) {
  const root = fs.mkdtempSync(path.join(stagingTmpRoot('--self-test'), 'abgate-mocks-selftest-'));
  const cleanup = () => { try { fs.rmSync(root, { recursive: true, force: true }); } catch {} };
  activeCleanup = cleanup;

  const fakeTool = path.join(root, 'fake-tool.mjs');
  fs.writeFileSync(fakeTool, buildFakeToolSource());

  const makeCtx = (overrides = {}) => ({
    nodeInfo,
    toolPath: fakeTool,
    workRoot: path.join(root, 'work'),
    capMs: SELF_TEST_RUN_CAP_MS,
    keep: false,
    strictKnown: false,
    repeat: 1,
    baseEnv: process.env,
    ...overrides,
  });

  const rows = [
    ['S1', 'OK across verdict PASS, oracle CLEAN, and selftest OK', async () => {
      const c1 = makeFakeCase(root, 's1-verdict', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'clean PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}', 'verdict'],
        expect: { verdict: 'PASS', text: 'VERDICT PASS gated=1/1' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1 clean\n' }) },
      });
      const r1 = await runCaseWithRepeat(c1, makeCtx());
      assertEq(r1.judged.status, 'OK', 'verdict PASS');

      const c2 = makeFakeCase(root, 's1-oracle', {
        suite: 'oracle', class: 'self', kind: 'same', claim: 'clean oracle',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}', 'oracle'], node_flags: 'none',
        expect: { verdict: 'CLEAN', text: 'ORACLE-ONLY ALL:' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'ORACLE-ONLY ALL: lanes=1 records-checked=8 -> clean\n' }) },
      });
      const r2 = await runCaseWithRepeat(c2, makeCtx());
      assertEq(r2.judged.status, 'OK', 'oracle CLEAN');

      const c3 = makeFakeCase(root, 's1-selftest', {
        suite: 'cli', mode: 'selftest', class: 'self', kind: 'same', claim: 'selftest ok',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}', 'selftest'], node_flags: 'none',
        expect: { verdict: 'OK', text: 'SELFTEST all ok' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'SELFTEST all ok\n' }) },
      });
      const r3 = await runCaseWithRepeat(c3, makeCtx());
      assertEq(r3.judged.status, 'OK', 'selftest OK');
    }],
    ['S2', 'verdict MISMATCH (expect PASS, got FINDING)', async () => {
      const c = makeFakeCase(root, 's2-mismatch', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'expects PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 3, stdout: 'VERDICT FINDING wrong-gated=[a SLOWER]\n' }) },
      });
      const r = await runCaseWithRepeat(c, makeCtx());
      assertEq(r.judged.status, 'MISMATCH', 'status');
      assertEq(r.judged.fail, true, 'fail');
    }],
    ['S3', 'single-line text.all enforcement (split lines fail, same line passes)', async () => {
      const cBad = makeFakeCase(root, 's3-split', {
        suite: 'verdict', class: 'self', kind: 'change', claim: 'tokens on one line',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'FINDING', text: { all: ['VERDICT FINDING', 'wrong-gated=[a'] } },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 3, stdout: 'VERDICT FINDING\nwrong-gated=[a SLOWER]\n' }) },
      });
      const rBad = await runCaseWithRepeat(cBad, makeCtx());
      assertEq(rBad.judged.status, 'MISMATCH', 'split lines must fail');

      const cOk = makeFakeCase(root, 's3-same', {
        suite: 'verdict', class: 'self', kind: 'change', claim: 'tokens on one line',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'FINDING', text: { all: ['VERDICT FINDING', 'wrong-gated=[a'] } },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 3, stdout: 'VERDICT FINDING wrong-gated=[a SLOWER]\n' }) },
      });
      const rOk = await runCaseWithRepeat(cOk, makeCtx());
      assertEq(rOk.judged.status, 'OK', 'same line must pass');

      // Matcher `any` (some stdout line holds one entry, independent of the `all` line) and matcher `forbid`.
      const out2 = { rc: 2, stdout: 'RESULT lane=x A=1.00 B=1.00 ns/op bop=A:0.0000,B:0.0000\nVOID TIER-SETTLE lane=x: TIER-SETTLE pass-bytes 8,8,8\nVERDICT NO VERDICT\n' };
      const anyCase = (name, text) => makeFakeCase(root, name, {
        suite: 'verdict', class: 'self', kind: 'change', claim: name,
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text },
        extraFiles: { 'cfg.json': JSON.stringify(out2) },
      });
      const st = async (name, text) => (await runCaseWithRepeat(anyCase(name, text), makeCtx())).judged.status;
      assertEq(await st('s3-any-hit', { all: ['VOID TIER-SETTLE lane=x:'], any: ['bop=B:0.0000', ',B:0.0000'] }), 'OK', 'any hit');
      assertEq(await st('s3-any-miss', { all: ['VOID TIER-SETTLE lane=x:'], any: ['bop=B:1.0000', ',B:1.0000'] }), 'MISMATCH', 'any miss');
      assertEq(await st('s3-any-only', { any: ['nope', 'pass-bytes 8,8,8'] }), 'OK', 'any without all');
      assertEq(await st('s3-matcher-forbid-hit', { all: ['VOID TIER-SETTLE lane=x:'], forbid: ['bop=A:0.0000'] }), 'MISMATCH', 'matcher forbid hit');
      assertEq(await st('s3-matcher-forbid-clear', { all: ['VOID TIER-SETTLE lane=x:'], forbid: ['VOID ALLOC lane=x:'] }), 'OK', 'matcher forbid clear');
    }],
    ['S4', 'multi-matcher, forbid rejection, and stderr guard', async () => {
      const cForbid = makeFakeCase(root, 's4-forbid', {
        suite: 'verdict', class: 'self', kind: 'guard', claim: 'forbid trips',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'STOP', text: 'STOP CLI:', forbid: ['SECRET_LEAK'] },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 1, stdout: 'STOP CLI: bad\nSECRET_LEAK\nVERDICT NO VERDICT (STOP CLI)\n' }) },
      });
      const rF = await runCaseWithRepeat(cForbid, makeCtx());
      assertEq(rF.judged.status, 'MISMATCH', 'forbid must fail');

      const cErr = makeFakeCase(root, 's4-stderr', {
        suite: 'cli', mode: 'verdict', class: 'self', kind: 'guard', claim: 'stderr matcher',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'STOP', text: [{ all: ['CRASH', 'boom'], stream: 'stderr' }] },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 1, stderr: 'CRASH Error: boom\n' }) },
      });
      const rE = await runCaseWithRepeat(cErr, makeCtx());
      assertEq(rE.judged.status, 'OK', 'stderr guard should pass');
    }],
    ['S5', 'exit-code / verdict-line consistency catches INCONSISTENT', async () => {
      const c1 = makeFakeCase(root, 's5-no-verdict-line', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'rc=0 missing VERDICT PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'hello world\n' }) },
      });
      assertEq((await runCaseWithRepeat(c1, makeCtx())).judged.status, 'INCONSISTENT', 'verdict rc=0');

      const c2 = makeFakeCase(root, 's5-oracle-bad-line', {
        suite: 'oracle', class: 'self', kind: 'same', claim: 'rc=0 missing -> clean',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'], node_flags: 'none',
        expect: { verdict: 'CLEAN' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'ORACLE-ONLY ALL: lanes=1 -> VOID on a gated lane\n' }) },
      });
      assertEq((await runCaseWithRepeat(c2, makeCtx())).judged.status, 'INCONSISTENT', 'oracle rc=0');

      const c3 = makeFakeCase(root, 's5-selftest-ambig', {
        suite: 'cli', mode: 'selftest', class: 'self', kind: 'guard', claim: 'rc=1 missing STOP or SELFTEST FAIL',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'], node_flags: 'none',
        expect: { verdict: 'FAIL', text: 'oops' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 1, stdout: 'oops\n' }) },
      });
      assertEq((await runCaseWithRepeat(c3, makeCtx())).judged.status, 'INCONSISTENT', 'selftest rc=1');

      // B6 / B9: each rc vs printed-line guarantee, one fake output per branch (each must read INCONSISTENT).
      const incons = [
        ['s5-rc0-stop', { suite: 'verdict' }, 'PASS', null, { rc: 0, stdout: 'STOP CLI: bad flag\nVERDICT PASS gated=1/1 clean\n' }],
        ['s5-rc3-no-line', { suite: 'verdict' }, 'FINDING', 'hello', { rc: 3, stdout: 'hello\n' }],
        ['s5-rc3-stop', { suite: 'verdict' }, 'FINDING', 'VERDICT FINDING', { rc: 3, stdout: 'STOP HARNESS: x\nVERDICT FINDING wrong-gated=[a SLOWER]\n' }],
        ['s5-oracle-rc2-clean-line', { suite: 'oracle', node_flags: 'none' }, 'VOID', 'ORACLE-ONLY', { rc: 2, stdout: 'ORACLE-ONLY ALL: lanes=1 records-checked=4 -> clean\n' }],
        ['s5-oracle-rc0-zero-records', { suite: 'oracle', node_flags: 'none' }, 'CLEAN', null, { rc: 0, stdout: 'ORACLE-ONLY ALL: lanes=1 records-checked=0 -> clean\n' }],
        ['s5-oracle-rc0-zero-lanes', { suite: 'oracle', node_flags: 'none' }, 'CLEAN', null, { rc: 0, stdout: 'ORACLE-ONLY ALL: lanes=0 records-checked=4 -> clean\n' }],
        ['s5-selftest-rc0-no-ok', { suite: 'cli', mode: 'selftest', node_flags: 'none' }, 'OK', null, { rc: 0, stdout: 'SELFTEST ran 3 of 3\n' }],
      ];
      for (const [name, extra, verdict, text, cfg] of incons) {
        const spec = {
          ...extra, class: 'self', kind: 'same', claim: name,
          files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
          expect: text === null ? { verdict } : { verdict, text },
          extraFiles: { 'cfg.json': JSON.stringify(cfg) },
        };
        const r = await runCaseWithRepeat(makeFakeCase(root, name, spec), makeCtx());
        assertEq(r.judged.status, 'INCONSISTENT', name);
      }
    }],
    ['S6', 'teeth negative controls: TEETH-OK and TEETH-FAILED', async () => {
      const cOk = makeFakeCase(root, 's6-teeth-ok', {
        suite: 'verdict', class: 'self', kind: 'teeth', claim: 'wrong expectation catches finding',
        teeth_got: 'FINDING', files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 3, stdout: 'VERDICT FINDING wrong-gated=[a SLOWER]\n' }) },
      });
      const rOk = await runCaseWithRepeat(cOk, makeCtx());
      assertEq(rOk.judged.status, 'TEETH-OK', 'teeth ok');
      assertEq(rOk.judged.fail, false, 'teeth ok not fail');

      const cFail = makeFakeCase(root, 's6-teeth-fail', {
        suite: 'verdict', class: 'self', kind: 'teeth', claim: 'tool falsely passes wrong expectation',
        teeth_got: 'FINDING', files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1\n' }) },
      });
      const rFail = await runCaseWithRepeat(cFail, makeCtx());
      assertEq(rFail.judged.status, 'TEETH-FAILED', 'teeth failed');
      assertEq(rFail.judged.fail, true, 'teeth failed must fail');
    }],
    ['S7', 'known + known_got fail-closed and --strict-known gating', async () => {
      const cKnown = makeFakeCase(root, 's7-known', {
        suite: 'verdict', class: 'self', kind: 'guard', claim: 'open FX-4 bug',
        known: 'FX-4/demo', known_got: 'PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1\n' }) },
      });
      const rK = await runCaseWithRepeat(cKnown, makeCtx());
      assertEq(rK.judged.status, 'KNOWN', 'known status');
      assertEq(rK.judged.fail, false, 'known exit 0');

      const cBroken = makeFakeCase(root, 's7-known-broken', {
        suite: 'verdict', class: 'self', kind: 'guard', claim: 'broken fixture must not masquerade as KNOWN',
        known: 'FX-4/demo', known_got: 'PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 1, stdout: 'STOP HARNESS: syntax error\nVERDICT NO VERDICT (STOP HARNESS)\n' }) },
      });
      const rB = await runCaseWithRepeat(cBroken, makeCtx());
      assertEq(rB.judged.status, 'MISMATCH', 'broken known fixture must fail');

      const cFixed = makeFakeCase(root, 's7-known-match', {
        suite: 'verdict', class: 'self', kind: 'guard', claim: 'now fixed',
        known: 'FX-4/demo', known_got: 'PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 2, stdout: 'VERDICT NO VERDICT (run shape)\n' }) },
      });
      const rLoose = await runCaseWithRepeat(cFixed, makeCtx({ strictKnown: false }));
      assertEq(rLoose.judged.status, 'KNOWN-MATCH', 'loose known-match');
      assertEq(rLoose.judged.fail, false, 'loose known-match does not fail');
      const rStrict = await runCaseWithRepeat(cFixed, makeCtx({ strictKnown: true }));
      assertEq(rStrict.judged.status, 'KNOWN-MATCH', 'strict known-match');
      assertEq(rStrict.judged.fail, true, 'strict known-match fails');
    }],
    ['S8', 'process-group kill on timeout reaps grandchild process', async () => {
      const pidFile = path.join(root, 'grandchild.pid');
      const c = makeFakeCase(root, 's8-group', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'group kill',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}', 'verdict', pidFile],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'group-hang' }) },
      });
      const r = await runCaseWithRepeat(c, makeCtx({ capMs: SELF_TEST_GROUP_CAP_MS }));
      assertEq(r.judged.status, 'TIMEOUT', 'timeout status');
      assertEq(fs.existsSync(pidFile), true, 'grandchild pid file written');
      const gcPid = Number(fs.readFileSync(pidFile, 'utf8').trim());
      if (!(gcPid > 1)) throw new Error(`bad grandchild pid ${gcPid}`);
      if (!(await pollDead(gcPid, 2000))) {
        try { process.kill(gcPid, 'SIGKILL'); } catch {}
        throw new Error(`grandchild pid ${gcPid} survived group kill`);
      }

      // Normal close: the leader exits 0 while a same-group grandchild (no stdio held) lingers -> reaped on 'close'.
      const lingerPid = path.join(root, 'linger.pid');
      const cL = makeFakeCase(root, 's8-linger', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'group reaped after normal close',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}', 'verdict', lingerPid],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'group-linger' }) },
      });
      const rL = await runCaseWithRepeat(cL, makeCtx());
      assertEq(rL.judged.status, 'OK', 'linger leader status');
      const lPid = Number(fs.readFileSync(lingerPid, 'utf8').trim());
      if (!(lPid > 1)) throw new Error(`bad linger pid ${lPid}`);
      if (!(await pollDead(lPid, 2000))) {
        try { process.kill(lPid, 'SIGKILL'); } catch {}
        throw new Error(`grandchild pid ${lPid} survived normal close (no group reap)`);
      }
    }],
    ['S9', 'TIMEOUT fails even on known and teeth cases', async () => {
      const cK = makeFakeCase(root, 's9-hang-known', {
        suite: 'verdict', class: 'self', kind: 'guard', claim: 'hang known',
        known: 'FX-4/hang', known_got: 'PASS',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'hang' }) },
      });
      const rK = await runCaseWithRepeat(cK, makeCtx({ capMs: SELF_TEST_HANG_CAP_MS }));
      assertEq(rK.judged.status, 'TIMEOUT', 'known hang');
      assertEq(rK.judged.fail, true, 'known hang fails');

      const cT = makeFakeCase(root, 's9-hang-teeth', {
        suite: 'verdict', class: 'self', kind: 'teeth', claim: 'hang teeth',
        teeth_got: 'FINDING', files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'hang' }) },
      });
      const rT = await runCaseWithRepeat(cT, makeCtx({ capMs: SELF_TEST_HANG_CAP_MS }));
      assertEq(rT.judged.status, 'TEETH-FAILED', 'teeth hang fails');
      assertEq(rT.judged.fail, true, 'teeth hang fail flag');
    }],
    ['S10', 'expect_by_major selects current Node major override', async () => {
      const maj = nodeInfo.major;
      const other = String(Number(maj) + 99);
      const c = makeFakeCase(root, 's10-major', {
        suite: 'verdict', class: 'self', kind: 'limit', claim: 'major override',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS', text: 'never' },
        expect_by_major: {
          [maj]: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' },
          [other]: { verdict: 'FINDING', text: 'VERDICT FINDING' },
        },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 2, stdout: 'VERDICT NO VERDICT (limit)\n' }) },
      });
      const r = await runCaseWithRepeat(c, makeCtx());
      assertEq(r.judged.status, 'LIMIT', 'major override matched LIMIT');
    }],
    ['S11', 'environment scrubbing strips host vars (NODE_V8_COVERAGE set in the runner too) while preserving case.env', async () => {
      const keys = ['NODE_OPTIONS', 'NODE_V8_COVERAGE', 'AB_GATE_INJECT', 'QUIET_LOCK_HOST', 'GITHUB_ACTIONS'];
      const c = makeFakeCase(root, 's11-env', {
        suite: 'oracle', class: 'self', kind: 'same', claim: 'scrub host env, keep case env',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'], node_flags: 'none',
        env: { GITHUB_ACTIONS: 'true' },
        expect: { verdict: 'CLEAN', text: 'ENV NODE_OPTIONS=<unset> NODE_V8_COVERAGE=<unset> AB_GATE_INJECT=<unset> QUIET_LOCK_HOST=<unset> GITHUB_ACTIONS=true' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'env-dump', keys }) },
      });
      // A timed child keeps the runner's QUIET_LOCK_HOST (the tool prints it in PROV); every other scrub key stays unset.
      const cT = makeFakeCase(root, 's11-env-timed', {
        suite: 'timed', class: 'self', kind: 'same', claim: 'timed child keeps QUIET_LOCK_HOST',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'], node_flags: 'none',
        expect: { verdict: 'PASS', text: 'ENV NODE_OPTIONS=<unset> NODE_V8_COVERAGE=<unset> AB_GATE_INJECT=<unset> QUIET_LOCK_HOST=polluted GITHUB_ACTIONS=<unset>' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'env-dump', keys, tail: 'VERDICT PASS gated=1/1 clean\n' }) },
      });
      // child_process re-adds the RUNNER's own process.env.NODE_V8_COVERAGE unless the spawn env owns the key.
      const covDir = path.join(root, 's11-cov');
      fs.mkdirSync(covDir, { recursive: true });
      const prevCov = process.env.NODE_V8_COVERAGE;
      process.env.NODE_V8_COVERAGE = covDir;
      try {
        const polluted = {
          ...process.env,
          NODE_OPTIONS: '--max-old-space-size=128',
          NODE_V8_COVERAGE: covDir,
          AB_GATE_INJECT: 'boxed',
          QUIET_LOCK_HOST: 'polluted',
          GITHUB_ACTIONS: 'false',
        };
        const r = await runCaseWithRepeat(c, makeCtx({ baseEnv: polluted }));
        assertEq(r.judged.status, 'OK', `env scrub failed: ${r.res.stdout}`);
        const rT = await runCaseWithRepeat(cT, makeCtx({ baseEnv: polluted }));
        assertEq(rT.judged.status, 'OK', `timed env pass-through failed: ${rT.res.stdout}`);
        // A case env QUIET_LOCK_HOST="" (cli/guard-empty-quiet-lock-host) reaches the child as the empty string.
        const cE = makeFakeCase(root, 's11-env-empty-host', {
          suite: 'oracle', class: 'self', kind: 'same', claim: 'case env empty QUIET_LOCK_HOST survives',
          files: { cfg: 'cfg.json' }, argv: ['{cfg}'], node_flags: 'none',
          env: { QUIET_LOCK_HOST: '' },
          expect: { verdict: 'CLEAN', text: 'AB_GATE_INJECT=<unset> QUIET_LOCK_HOST= GITHUB_ACTIONS=<unset>' },
          extraFiles: { 'cfg.json': JSON.stringify({ action: 'env-dump', keys }) },
        });
        const rE = await runCaseWithRepeat(cE, makeCtx({ baseEnv: polluted }));
        assertEq(rE.judged.status, 'OK', `empty case-env QUIET_LOCK_HOST: ${rE.res.stdout}`);
      } finally {
        restoreEnvVar('NODE_V8_COVERAGE', prevCov);
      }
    }],
    ['S12', '--repeat 3 catches non-deterministic verdict flips', async () => {
      const counterFile = path.join(root, 'flip.count');
      const c = makeFakeCase(root, 's12-flip', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'flips on repeat 2',
        known: 'FX-0/flip', known_got: ['PASS', 'FINDING'],
        files: { cfg: 'cfg.json' }, argv: ['{cfg}', 'verdict', counterFile],
        expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' },
        extraFiles: { 'cfg.json': JSON.stringify({ action: 'flip' }) },
      });
      const r = await runCaseWithRepeat(c, makeCtx({ repeat: 3 }));
      assertEq(r.judged.status, 'MISMATCH', 'repeat flip must mismatch');
      if (!r.judged.detail.includes('flipped across 3 repeats')) {
        throw new Error(`expected flip detail, got ${r.judged.detail}`);
      }
    }],
    ['S13', 'strict case.json schema refusals', async () => {
      const badDir = path.join(root, 'bad-schema', 'verdict');
      const trySpec = (name, obj, extra, errSub) => {
        const d = path.join(badDir, name);
        fs.mkdirSync(d, { recursive: true });
        for (const [k, v] of Object.entries(extra || {})) fs.writeFileSync(path.join(d, k), v);
        fs.writeFileSync(path.join(d, 'case.json'), JSON.stringify(obj));
        assertThrows(() => validateCase(d, 'verdict', name), errSub, name);
      };
      trySpec('unk-key', { suite: 'verdict', class: 'x', kind: 'same', claim: 'x', files: { a: 'a.txt' }, argv: ['{a}'], expect: { verdict: 'PASS' }, cliam: 'typo' }, { 'a.txt': 'x' }, 'did you mean claim');
      trySpec('unfilled-ph', { suite: 'verdict', class: 'x', kind: 'same', claim: 'x', files: { a: 'a.txt' }, argv: ['{missing}'], expect: { verdict: 'PASS' } }, { 'a.txt': 'x' }, 'unfilled placeholder');
      trySpec('known-on-teeth', { suite: 'verdict', class: 'x', kind: 'teeth', claim: 'x', known: 'FX-1', teeth_got: 'FINDING', files: { a: 'a.txt' }, argv: ['{a}'], expect: { verdict: 'PASS' } }, { 'a.txt': 'x' }, 'known is forbidden');
      trySpec('known-got-alone', { suite: 'verdict', class: 'x', kind: 'same', claim: 'x', known_got: 'FINDING', files: { a: 'a.txt' }, argv: ['{a}'], expect: { verdict: 'PASS' } }, { 'a.txt': 'x' }, 'known_got is only allowed');
      trySpec('stderr-on-pass', { suite: 'verdict', class: 'x', kind: 'same', claim: 'x', files: { a: 'a.txt' }, argv: ['{a}'], expect: { verdict: 'PASS', text: { all: ['x'], stream: 'stderr' } } }, { 'a.txt': 'x' }, 'stderr matcher is only allowed');
      trySpec('escape-path', { suite: 'verdict', class: 'x', kind: 'same', claim: 'x', files: { a: '../escape.txt' }, argv: ['{a}'], expect: { verdict: 'PASS' } }, {}, 'invalid path segment');
      trySpec('collide-dest', { suite: 'verdict', class: 'x', kind: 'same', claim: 'x', files: { a: 'a.txt', b: { src: 'b.txt', name: 'a.txt' } }, argv: ['{a}', '{b}'], expect: { verdict: 'PASS' } }, { 'a.txt': '1', 'b.txt': '2' }, 'colliding staged destination');
      const symDir = path.join(badDir, 'sym-file');
      fs.mkdirSync(symDir, { recursive: true });
      fs.writeFileSync(path.join(root, 'outside.txt'), 'secret');
      fs.symlinkSync(path.join(root, 'outside.txt'), path.join(symDir, 'link.txt'));
      fs.writeFileSync(path.join(symDir, 'case.json'), JSON.stringify({ suite: 'verdict', class: 'x', kind: 'same', claim: 'x', files: { a: 'link.txt' }, argv: ['{a}'], expect: { verdict: 'PASS' } }));
      assertThrows(() => validateCase(symDir, 'verdict', 'sym-file'), 'regular non-symlink', 'symlink file');

      const base = { suite: 'verdict', class: 'x', claim: 'x', files: { a: 'a.txt' }, argv: ['{a}'] };
      const ax = { 'a.txt': 'x' };
      trySpec('known-no-got', { ...base, kind: 'same', known: 'FX-1', expect: { verdict: 'PASS' } }, ax, 'known requires known_got');
      trySpec('expect-unk-key', { ...base, kind: 'same', expect: { verdict: 'PASS', forbd: ['x'] } }, ax, 'did you mean forbid');
      trySpec('known-text-no-known', { ...base, kind: 'same', known_text: 'VERDICT PASS', expect: { verdict: 'PASS' } }, ax, 'known_text is only allowed when known is set');
      trySpec('known-text-empty', { ...base, kind: 'same', known: 'FX-1', known_got: 'FINDING', known_text: '', expect: { verdict: 'PASS' } }, ax, 'string matcher must be non-empty');
      trySpec('known-text-unk-key', { ...base, kind: 'same', known: 'FX-1', known_got: 'FINDING', known_text: { all: ['x'], nay: ['y'] }, expect: { verdict: 'PASS' } }, ax, 'unknown matcher key');
      trySpec('teeth-text-on-same', { ...base, kind: 'same', teeth_text: 'VERDICT FINDING', expect: { verdict: 'PASS' } }, ax, 'teeth_text is only allowed on kind="teeth"');
      trySpec('matcher-any-empty', { ...base, kind: 'change', expect: { verdict: 'FINDING', text: { any: [] } } }, ax, 'matcher.any must be a non-empty array');
      trySpec('matcher-no-all-no-any', { ...base, kind: 'change', expect: { verdict: 'FINDING', text: { forbid: ['x'] } } }, ax, 'matcher needs all or any');
      trySpec('matcher-unk-key', { ...base, kind: 'change', expect: { verdict: 'FINDING', text: { all: ['x'], anyy: ['y'] } } }, ax, 'did you mean any');
      trySpec('known-got-fixed-no-known-text', { ...base, kind: 'guard', known: 'FX-1', known_got: 'NO-VERDICT', expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' } }, ax, 'must not include expect.verdict');
      trySpec('known-got-fixed-no-expect-text', { ...base, kind: 'same', known: 'FX-1', known_got: 'PASS', known_text: 'VERDICT PASS', expect: { verdict: 'PASS' } }, ax, 'must not include expect.verdict');
      trySpec('teeth-text-on-known', { ...base, kind: 'same', known: 'FX-1', known_got: 'FINDING', teeth_text: 'VERDICT FINDING', expect: { verdict: 'PASS' } }, ax, 'teeth_text is only allowed on kind="teeth"');

      // B7: a non-dot case dir with no case.json, and a missing suite dir, are refusals; dot dirs and files are skipped.
      const noCase = makeFakeRoot(root, 'b7-nocase', []);
      fs.mkdirSync(path.join(noCase, 'verdict', 'forgot-case-json'));
      assertThrows(() => discoverCases(noCase), 'verdict/forgot-case-json: case directory has no case.json', 'dir without case.json');
      const noSuite = makeFakeRoot(root, 'b7-nosuite', []);
      fs.rmSync(path.join(noSuite, 'timed'), { recursive: true });
      assertThrows(() => discoverCases(noSuite), 'timed: suite directory missing', 'missing suite dir');
      const skips = makeFakeRoot(root, 'b7-skips', []);
      fs.mkdirSync(path.join(skips, 'oracle', '.scratch'));
      fs.writeFileSync(path.join(skips, 'oracle', 'README.md'), 'x');
      assertEq(discoverCases(skips).length, 0, 'dot dir + README skipped');
    }],
    ['S14', 'CLI and path-boundary refusals', async () => {
      assertThrows(() => assertOutsideRepo(path.join(REPO_ROOT, 'out'), '--keep'), 'outside the repository', 'keep inside repo');
      assertThrows(() => assertOutsideRepo(path.join(REPO_ROOT, 'mocks', 'res.json'), '--json'), 'outside the repository', 'json inside repo');
      // B4: on a case-insensitive volume the repo is reachable under another case; realpathSync.native folds it.
      const upper = REPO_ROOT.toUpperCase();
      if (upper !== REPO_ROOT && fs.existsSync(upper)) {
        assertThrows(() => assertOutsideRepo(path.join(upper, 'MOCKS', 'res.json'), '--json'), 'outside the repository', 'json inside repo, other case');
      }
      const symKeep = path.join(root, 'sym-keep');
      fs.symlinkSync(os.tmpdir(), symKeep);
      assertThrows(() => assertOutsideRepo(symKeep, '--keep'), 'symlink not allowed', 'symlink keep');
      assertThrows(() => probeNodeBinary('node'), 'absolute path', 'relative node');
      assertThrows(() => parseCli(['--suiet', 'verdict']), 'did you mean --suite', 'typo flag');
      assertThrows(() => parseCli(['--list', '--explain', 'verdict/x']), 'cannot be combined', 'list + explain');
      assertThrows(() => parseCli(['--repeat', '0']), 'expected integer', 'repeat 0');
      assertThrows(() => parseCli(['--cap', '9999']), 'expected integer', 'cap 9999');
      assertThrows(() => parseCli(['--suite', 'bogus']), 'unknown suite', 'bad suite');
    }],
    ['S15', 'staging isolation with --keep outside repo', async () => {
      const keepDir = path.join(root, 'kept');
      const checked = assertOutsideRepo(keepDir, '--keep');
      fs.mkdirSync(checked, { recursive: true });
      const c = makeFakeCase(root, 's15-keep', {
        suite: 'verdict', class: 'self', kind: 'same', claim: 'keep writes tool-output.txt',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1 clean\n' }) },
      });
      const r = await runCaseWithRepeat(c, makeCtx({ workRoot: checked, keep: true }));
      assertEq(r.judged.status, 'OK', 'keep run ok');
      const outPath = path.join(r.stage, 'tool-output.txt');
      assertEq(fs.existsSync(outPath), true, 'tool-output.txt saved');
      if (!fs.readFileSync(outPath, 'utf8').includes('VERDICT PASS')) {
        throw new Error('tool-output.txt missing VERDICT PASS');
      }
    }],
    ['S16', 'JSON report payload shape and counts', async () => {
      const c = makeFakeCase(root, 's16-json', {
        suite: 'verdict', class: 'self', kind: 'limit', claim: 'limit row',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS', text: 'VERDICT PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1\n' }) },
      });
      const r = await runCaseWithRepeat(c, makeCtx());
      assertEq(r.judged.status, 'LIMIT', 'limit status');
      const payload = buildJsonReport(nodeInfo, ['verdict'], [{ c, run: r }]);
      assertEq(payload.counts.LIMIT, 1, 'counts.LIMIT');
      assertEq(payload.cases.length, 1, 'cases length');
      assertEq(payload.cases[0].id, 'verdict/s16-json', 'case id');
      assertEq(payload.node, nodeInfo.nodeVer, 'node version');
      assertEq(payload.v8, nodeInfo.v8Ver, 'v8 version');
    }],
    ['S17', 'known_text / teeth_text: KNOWN and TEETH-OK need the reason text; KNOWN-MATCH keeps expect.text', async () => {
      const findingOut = { rc: 3, stdout: 'VERDICT FINDING wrong-gated=[a SLOWER expected WITHIN]\n' };
      const knownSpec = (name, cfg, knownText) => ({
        suite: 'verdict', class: 'self', kind: 'guard', claim: name,
        known: 'FX-4/demo', known_got: 'FINDING', known_text: knownText,
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT (run shape)' },
        extraFiles: { 'cfg.json': JSON.stringify(cfg) },
      });
      const rK = await runCaseWithRepeat(makeFakeCase(root, 's17-known-text-hit', knownSpec('hit', findingOut, { all: ['VERDICT FINDING', 'a SLOWER'] })), makeCtx());
      assertEq(rK.judged.status, 'KNOWN', 'known_text hit -> KNOWN');
      const rKm = await runCaseWithRepeat(makeFakeCase(root, 's17-known-text-miss', knownSpec('miss', findingOut, 'wrong-gated=[b FASTER')), makeCtx());
      assertEq(rKm.judged.status, 'MISMATCH', 'known_text miss -> MISMATCH');
      assertEq(rKm.judged.fail, true, 'known_text miss fails');
      if (!rKm.judged.detail.includes('known_text')) throw new Error(`known_text miss detail: ${rKm.judged.detail}`);
      const fixedOut = { rc: 2, stdout: 'VERDICT NO VERDICT (run shape)\n' };
      const rF = await runCaseWithRepeat(makeFakeCase(root, 's17-fixed-ignores-known-text', knownSpec('fixed', fixedOut, 'never printed')), makeCtx());
      assertEq(rF.judged.status, 'KNOWN-MATCH', 'fixed verdict judged by expect.text, not known_text');
      const rFm = await runCaseWithRepeat(makeFakeCase(root, 's17-fixed-expect-text-miss', knownSpec('fixed-miss', { rc: 2, stdout: 'VERDICT NO VERDICT (gated lane not clean)\n' }, 'never printed')), makeCtx());
      assertEq(rFm.judged.status, 'MISMATCH', 'fixed verdict with expect.text miss -> MISMATCH');

      const teethSpec = (name, teethText) => ({
        suite: 'verdict', class: 'self', kind: 'teeth', claim: name,
        teeth_got: 'FINDING', teeth_text: teethText,
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify(findingOut) },
      });
      const rT = await runCaseWithRepeat(makeFakeCase(root, 's17-teeth-text-hit', teethSpec('hit', 'wrong-gated=[a SLOWER')), makeCtx());
      assertEq(rT.judged.status, 'TEETH-OK', 'teeth_text hit -> TEETH-OK');
      const rTm = await runCaseWithRepeat(makeFakeCase(root, 's17-teeth-text-miss', teethSpec('miss', [{ all: ['STOP ORACLE:', 'a B#'] }])), makeCtx());
      assertEq(rTm.judged.status, 'TEETH-FAILED', 'teeth_text miss -> TEETH-FAILED');
      assertEq(rTm.judged.fail, true, 'teeth_text miss fails');
      if (!rTm.judged.detail.includes('teeth_text')) throw new Error(`teeth_text miss detail: ${rTm.judged.detail}`);

      // known_got naming the fixed verdict (both texts set): expect first -> KNOWN-MATCH; else known_text -> KNOWN; else MISMATCH.
      const sameWord = (name, stdout, rc = 2) => makeFakeCase(root, name, {
        suite: 'verdict', class: 'self', kind: 'guard', claim: name,
        known: 'FX-5/M1', known_got: 'NO-VERDICT',
        known_text: { all: ['VOID TIER-SETTLE lane=s:'], forbid: ['VOID ALLOC lane=s:'] },
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: { all: ['VOID ALLOC lane=s: ALLOC B'] }, forbid: ['STOP HARNESS:'] },
        extraFiles: { 'cfg.json': JSON.stringify({ rc, stdout }) },
      });
      const sw = async (name, stdout, rc) => (await runCaseWithRepeat(sameWord(name, stdout, rc), makeCtx())).judged.status;
      assertEq(await sw('s17-same-word-fixed', 'VOID ALLOC lane=s: ALLOC B 0.5000 B/op\nVERDICT NO VERDICT\n'), 'KNOWN-MATCH', 'expect matches first');
      // Both texts match (known_text without its forbid): the ruled order reads the fixed expectation first.
      const both = makeFakeCase(root, 's17-same-word-both-match', {
        suite: 'verdict', class: 'self', kind: 'guard', claim: 'both texts match',
        known: 'FX-5/M1', known_got: 'NO-VERDICT', known_text: { all: ['VOID TIER-SETTLE lane=s:'] },
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'NO-VERDICT', text: { all: ['VOID ALLOC lane=s: ALLOC B'] } },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 2, stdout: 'VOID TIER-SETTLE lane=s: TIER-SETTLE pass-bytes 8,8,8\nVOID ALLOC lane=s: ALLOC B 0.5000 B/op\nVERDICT NO VERDICT\n' }) },
      });
      assertEq((await runCaseWithRepeat(both, makeCtx())).judged.status, 'KNOWN-MATCH', 'both texts match -> KNOWN-MATCH');
      assertEq(await sw('s17-same-word-current', 'VOID TIER-SETTLE lane=s: TIER-SETTLE pass-bytes 8,8,8\nVERDICT NO VERDICT\n'), 'KNOWN', 'known_text matches');
      assertEq(await sw('s17-same-word-known-forbid', 'VOID TIER-SETTLE lane=s: TIER-SETTLE pass-bytes 8,8,8\nVOID ALLOC lane=s: ALLOC A 0.5000 B/op\nVERDICT NO VERDICT\n'), 'MISMATCH', 'known_text forbid hit');
      assertEq(await sw('s17-same-word-neither', 'VOID REPS-DRIFT lane=s: REPS-DRIFT x\nVERDICT NO VERDICT\n'), 'MISMATCH', 'neither text');
      assertEq(await sw('s17-same-word-expect-forbid', 'STOP HARNESS: x\nVOID ALLOC lane=s: ALLOC B 0.5000 B/op\nVERDICT NO VERDICT\n'), 'MISMATCH', 'expect.forbid hit, known_text miss');
      assertEq(await sw('s17-same-word-other-verdict', 'VERDICT FINDING wrong-gated=[s SLOWER]\n', 3), 'MISMATCH', 'verdict outside known_got');
    }],
    ['S18', 'timed: refused without QUIET_LOCK_HOST; host-noise NO-VERDICT reads INCONCLUSIVE, nothing else does', async () => {
      const lines = (...l) => l.join('\n') + '\n';
      const noise = lines(ST_VOID_AA, ST_VOID_SD, ST_NV_NOISE);
      const timedSpec = (name, cfg, extra = {}) => ({
        suite: 'timed', class: 'self', kind: 'same', claim: name, node_flags: 'none',
        files: { cfg: 'cfg.json' }, argv: ['{cfg}'],
        expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify(cfg) },
        ...extra,
      });
      const judge = async (name, spec) => (await runCaseWithRepeat(makeFakeCase(root, name, spec), makeCtx())).judged;

      const jN = await judge('s18-noise', timedSpec('noise', { rc: 2, stdout: noise }));
      assertEq(jN.status, 'INCONCLUSIVE', 'AA-DRIFT + SLOW-DEAD only -> INCONCLUSIVE');
      assertEq(jN.fail, false, 'INCONCLUSIVE is not a failure');
      const jA = await judge('s18-noise-plus-alloc', timedSpec('alloc', { rc: 2, stdout: lines(ST_VOID_AA, 'VOID ALLOC lane=b: ALLOC B 0.5000 B/op', ST_NV_NOISE) }));
      assertEq(jA.status, 'MISMATCH', 'a non-noise VOID kind -> MISMATCH');
      const jV = await judge('s18-no-void-line', timedSpec('novoid', { rc: 2, stdout: lines(ST_NV_NOISE) }));
      assertEq(jV.status, 'MISMATCH', 'NO-VERDICT with no VOID line -> MISMATCH');
      const jU = await judge('s18-untimed-noise', { ...timedSpec('untimed', { rc: 2, stdout: noise }), suite: 'verdict', node_flags: undefined });
      assertEq(jU.status, 'MISMATCH', 'untimed suite never reads INCONCLUSIVE');
      const jC = await judge('s18-cli-timed-mode-noise', { ...timedSpec('cli', { rc: 2, stdout: noise }), suite: 'cli', mode: 'timed' });
      assertEq(jC.status, 'MISMATCH', 'a cli case in mode=timed is untimed: never INCONCLUSIVE');
      const jE = await judge('s18-expected-no-verdict', timedSpec('expnv', { rc: 2, stdout: noise }, { expect: { verdict: 'NO-VERDICT', text: 'VERDICT NO VERDICT' } }));
      assertEq(jE.status, 'OK', 'expected NO-VERDICT is judged, not INCONCLUSIVE');
      const jT = await judge('s18-teeth-noise', timedSpec('teeth', { rc: 2, stdout: noise }, { kind: 'teeth', teeth_got: 'FINDING' }));
      assertEq(jT.status, 'INCONCLUSIVE', 'teeth wanting FINDING -> INCONCLUSIVE, not TEETH-FAILED');

      // Q-MR-NOISESCOPE (a): only lane noise is INCONCLUSIVE; every other NO-VERDICT shape stays MISMATCH.
      const notNoise = [
        ['s18-p1-run-shape', lines(ST_VOID_AA, 'VERDICT NO VERDICT (run shape) shape=[no RESULT for 1 lane(s) b] gated-clean=1/2 | cpu x'), ''],
        ['s18-p2-crash', lines(ST_VOID_SD, ST_NV_NOISE), 'CRASH Error: boom\n'],
        ['s18-p3-stop-harness', lines('STOP HARNESS: kernel threw', ST_VOID_AA, ST_NV_NOISE), ''],
        ['s18-p4-off-grammar-void', lines(ST_VOID_AA, 'VOID ALLOC: lane=b ALLOC B 0.5000 B/op', ST_NV_NOISE), ''],
        ['s18-p5-judge-spec', lines(ST_VOID_AA, 'VERDICT NO VERDICT (judge spec) gated is empty'), ''],
        ['s18-p6-not-clean-missing', lines(ST_VOID_AA, 'VERDICT NO VERDICT (gated lane not clean) not-clean=[a VOID(AA-DRIFT) + VOID-line(AA-DRIFT), c missing] gated-clean=0/2 | cpu x'), ''],
        ['s18-p8-other-heading', lines(ST_VOID_AA, ST_NV_NOISE.replace('(gated lane not clean)', '(run shape)')), ''],
        ['s18-p7-not-clean-other-reason', lines(ST_VOID_AA, 'VERDICT NO VERDICT (gated lane not clean) not-clean=[a VOID(AA-DRIFT) + VOID-line(AA-DRIFT) + bop B:0.5000 not B each < 1/64] gated-clean=0/1 | cpu x'), ''],
        ['s18-p9-off-grammar-noise-kind', lines(ST_VOID_AA, 'VOID AA-DRIFT: lane=b AA-DRIFT 1.200', ST_NV_NOISE), ''],
        ['s18-p10-empty-not-clean', lines(ST_VOID_AA, 'VERDICT NO VERDICT (gated lane not clean) not-clean=[] gated-clean=1/1 | cpu x'), ''],
        ['s18-p11-aa-then-other', lines(ST_VOID_AA, 'VERDICT NO VERDICT (gated lane not clean) not-clean=[a VOID-line(AA-DRIFT) + aa 1.080[1.070..1.090] not in [0.95, 1.05] + bop B:0.5000 not B each < 1/64] gated-clean=0/1 | cpu x'), ''],
        ['s18-p12-slow-then-missing', lines(ST_VOID_SD, 'VERDICT NO VERDICT (gated lane not clean) not-clean=[b VOID-line(SLOW-DEAD) + slow 1.010[1.000..1.020] not med > 1.25 and q1 > 1.10, c missing] gated-clean=0/2 | cpu x'), ''],
        ['s18-p13-lowercase-kind', lines('VOID aa-drift lane=b: aa-drift 1.200', ST_NV_NOISE), ''],
      ];
      const notMismatch = [];
      for (const [name, stdout, stderr] of notNoise) {
        const j = await judge(name, timedSpec(name, stderr ? { rc: 2, stdout, stderr } : { rc: 2, stdout }));
        if (j.status !== 'MISMATCH') notMismatch.push(`${name}=${j.status}`);
      }
      if (notMismatch.length > 0) throw new Error(`not-noise rows not MISMATCH: ${notMismatch.join(', ')}`);

      // --repeat: a noisy repeat beside a clean one reads INCONCLUSIVE; beside a real failure the failure wins.
      const seqJudge = async (name, outs) => {
        const counter = path.join(root, `${name}.count`);
        const cs = makeFakeCase(root, name, { ...timedSpec(name, { action: 'seq', outs }), argv: ['{cfg}', 'timed', counter] });
        return (await runCaseWithRepeat(cs, makeCtx({ repeat: 2 }))).judged;
      };
      const jS1 = await seqJudge('s18-seq-noise-pass', [{ rc: 2, stdout: noise }, { rc: 0, stdout: 'VERDICT PASS gated=2/2 clean\n' }]);
      assertEq(jS1.status, 'INCONCLUSIVE', 'repeat noise + PASS');
      assertEq(jS1.fail, false, 'repeat noise + PASS is not a failure');
      const jS2 = await seqJudge('s18-seq-noise-alloc', [{ rc: 2, stdout: noise }, { rc: 2, stdout: lines(ST_VOID_AA, 'VOID ALLOC lane=b: ALLOC B 0.5000 B/op', ST_NV_NOISE) }]);
      assertEq(jS2.status, 'MISMATCH', 'repeat noise + ALLOC VOID');

      // A cli case in mode=timed is statistical too: refused without QUIET_LOCK_HOST like the timed suite.
      const cliRoot = makeFakeRoot(root, 's18-cli-root', [['clitimed', { ...timedSpec('clitimed', { rc: 0, stdout: 'VERDICT PASS gated=1/1 clean\n' }), suite: 'cli', mode: 'timed' }]]);
      const cliOut = [];
      const noHost = { ...process.env };
      delete noHost.QUIET_LOCK_HOST;
      assertEq(await main(['--suite', 'cli'], { mocksRoot: cliRoot, toolPath: fakeTool, nodeInfo, env: noHost, log: (l) => cliOut.push(l), err: (l) => cliOut.push(l) }), 2, 'cli mode=timed without QUIET_LOCK_HOST rc');
      if (!cliOut.some((l) => l.includes('QUIET_LOCK_HOST is unset or empty'))) throw new Error(`no cli mode=timed refusal: ${cliOut.join(' / ')}`);

      const tRoot = makeFakeRoot(root, 's18-root', [['noise', timedSpec('noise', { rc: 2, stdout: noise })]]);
      const out = [];
      const hooks = (env) => ({ mocksRoot: tRoot, toolPath: fakeTool, nodeInfo, env, log: (l) => out.push(l), err: (l) => out.push(l) });
      const baseEnv = { ...process.env };
      delete baseEnv.QUIET_LOCK_HOST;
      assertEq(await main(['--suite', 'timed'], hooks(baseEnv)), 2, 'timed without QUIET_LOCK_HOST rc');
      if (!out.some((l) => l.includes('QUIET_LOCK_HOST is unset or empty'))) throw new Error(`no refusal message: ${out.join(' / ')}`);
      if (out.some((l) => l.startsWith('mocks/run.mjs: node '))) throw new Error('refused run still printed a run header');
      out.length = 0;
      assertEq(await main(['--timed', '--only', 'noise'], hooks({ ...baseEnv, QUIET_LOCK_HOST: '' })), 2, 'timed with empty QUIET_LOCK_HOST rc');
      if (!out.some((l) => l.includes('QUIET_LOCK_HOST is unset or empty'))) throw new Error(`no refusal message (empty): ${out.join(' / ')}`);
      out.length = 0;
      const jsonOut = path.join(root, 's18-report.json');
      assertEq(await main(['--suite', 'timed', '--json', jsonOut], hooks({ ...baseEnv, QUIET_LOCK_HOST: 'quiet' })), 2, 'INCONCLUSIVE-only timed run rc');
      if (!out.some((l) => l.startsWith('mocks/run.mjs: node ') && l.endsWith(' quiet-lock=quiet'))) throw new Error(`header lacks quiet-lock=quiet: ${out.join(' / ')}`);
      if (!out.some((l) => l.startsWith('summary: 0/1 ok, 1 inconclusive'))) throw new Error(`summary: ${out.join(' / ')}`);
      const payload = JSON.parse(fs.readFileSync(jsonOut, 'utf8'));
      assertEq(payload.quietLockHost, 'quiet', 'json quietLockHost');
      assertEq(payload.counts.INCONCLUSIVE, 1, 'json counts.INCONCLUSIVE');
    }],
    ['S19', 'summarizeExit + main over a fake mocks root: MISMATCH rc 1, all-OK rc 0, INCONCLUSIVE-only rc 2', async () => {
      const j = (status, fail) => ({ run: { judged: { status, fail } } });
      assertEq(summarizeExit([]), 2, 'empty');
      assertEq(summarizeExit([j('OK', false), j('KNOWN', false), j('TEETH-OK', false)]), 0, 'all ok');
      assertEq(summarizeExit([j('OK', false), j('MISMATCH', true)]), 1, 'mismatch');
      assertEq(summarizeExit([j('INCONCLUSIVE', false), j('OK', false)]), 2, 'inconclusive');
      assertEq(summarizeExit([j('INCONCLUSIVE', false), j('TIMEOUT', true)]), 1, 'inconclusive + failure');
      assertEq(summarizeExit([j('OK', false), { run: {} }]), 1, 'unreadable result');

      const okSpec = { suite: 'verdict', class: 'self', kind: 'same', claim: 'ok', files: { cfg: 'cfg.json' }, argv: ['{cfg}'], expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1 clean\n' }) } };
      const badSpec = { ...okSpec, claim: 'mismatch', extraFiles: { 'cfg.json': JSON.stringify({ rc: 3, stdout: 'VERDICT FINDING wrong-gated=[a SLOWER]\n' }) } };
      const noiseSpec = { suite: 'timed', class: 'self', kind: 'same', claim: 'noise', node_flags: 'none', files: { cfg: 'cfg.json' }, argv: ['{cfg}'], expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 2, stdout: `${ST_VOID_AA}\n${ST_VOID_SD}\n${ST_NV_NOISE}\n` }) } };
      const out = [];
      const run = (mocksRoot, argv, env = process.env) => main(argv, { mocksRoot, toolPath: fakeTool, nodeInfo, env, log: (l) => out.push(l), err: (l) => out.push(l) });
      assertEq(await run(makeFakeRoot(root, 's19-mismatch', [['a-ok', okSpec], ['b-bad', badSpec]]), ['--suite', 'verdict']), 1, 'fake MISMATCH root rc');
      assertEq(await run(makeFakeRoot(root, 's19-ok', [['a-ok', okSpec], ['b-ok', okSpec]]), ['--suite', 'verdict']), 0, 'all-OK root rc');
      assertEq(await run(makeFakeRoot(root, 's19-inconclusive', [['n', noiseSpec]]), ['--suite', 'timed'], { ...process.env, QUIET_LOCK_HOST: 'quiet' }), 2, 'INCONCLUSIVE-only root rc');
      assertEq(await run(makeFakeRoot(root, 's19-mixed', [['a-bad', badSpec], ['n', noiseSpec]]), ['--suite', 'verdict,timed'], { ...process.env, QUIET_LOCK_HOST: 'quiet' }), 1, 'INCONCLUSIVE + MISMATCH root rc');
    }],
    ['S20', 'staging refused when os.tmpdir() (TMPDIR) resolves inside the repository', async () => {
      const okRoot = makeFakeRoot(root, 's20-root', [['a-ok', { suite: 'verdict', class: 'self', kind: 'same', claim: 'ok', files: { cfg: 'cfg.json' }, argv: ['{cfg}'], expect: { verdict: 'PASS' },
        extraFiles: { 'cfg.json': JSON.stringify({ rc: 0, stdout: 'VERDICT PASS gated=1/1 clean\n' }) } }]]);
      const inRepo = path.join(REPO_ROOT, 'mocks');
      const before = fs.readdirSync(inRepo).filter((n) => n.startsWith('abgate-mocks-'));
      const out = [];
      const prevTmp = process.env.TMPDIR;
      let rc;
      try {
        process.env.TMPDIR = inRepo;
        assertThrows(() => stagingTmpRoot('staging'), 'is inside the repository', 'stagingTmpRoot');
        process.env.TMPDIR = REPO_ROOT;
        assertThrows(() => stagingTmpRoot('staging'), 'is inside the repository', 'stagingTmpRoot at the repo root');
        process.env.TMPDIR = inRepo;
        rc = await main(['--suite', 'verdict'], { mocksRoot: okRoot, toolPath: fakeTool, nodeInfo, log: (l) => out.push(l), err: (l) => out.push(l) });
      } finally {
        restoreEnvVar('TMPDIR', prevTmp);
      }
      assertEq(rc, 2, 'main rc with TMPDIR inside repo');
      if (!out.some((l) => l.includes('is inside the repository'))) throw new Error(`no refusal message: ${out.join(' / ')}`);
      const after = fs.readdirSync(inRepo).filter((n) => n.startsWith('abgate-mocks-') && !before.includes(n));
      assertEq(after.length, 0, 'staging dirs created inside the repo');
    }],
  ];

  const selected = onlyRow ? rows.filter(([id]) => id === onlyRow) : rows;
  let failed = 0;
  for (const [id, desc, fn] of selected) {
    const t0 = performance.now();
    try {
      await fn();
      const ms = Math.round(performance.now() - t0);
      console.log(`SELF-TEST ${id.padEnd(4)} OK   (${String(ms).padStart(4)}ms)  ${desc}`);
    } catch (e) {
      failed++;
      const ms = Math.round(performance.now() - t0);
      console.log(`SELF-TEST ${id.padEnd(4)} FAIL (${String(ms).padStart(4)}ms)  ${desc}: ${e ? e.message : e}`);
      if (verbose && e && e.stack) console.log(e.stack);
    }
  }
  activeCleanup = null;
  cleanup();
  console.log(`self-test: ${selected.length - failed}/${selected.length} ok`);
  return failed === 0 ? 0 : 1;
}

function buildJsonReport(nodeInfo, suiteFilter, results, quietLockHost = null) {
  const counts = {};
  const cases = [];
  for (const { c, run } of results) {
    counts[run.judged.status] = (counts[run.judged.status] || 0) + 1;
    cases.push({
      id: c.id,
      suite: c.suite,
      mode: c.mode,
      kind: c.kind,
      class: c.className,
      tags: c.tags,
      known: c.known,
      expect: run.resolvedExp.verdict,
      got: run.decoded.got,
      status: run.judged.status,
      fail: run.judged.fail,
      detail: run.judged.detail,
      rc: run.res.rc,
      ms: run.totalMs,
    });
  }
  return {
    tool: '@zakkster/lite-ab-gate',
    node: nodeInfo.nodeVer,
    v8: nodeInfo.v8Ver,
    arch: process.arch,
    platform: process.platform,
    quietLockHost,
    suites: suiteFilter,
    counts,
    cases,
  };
}

// Pure: the run's exit code from its results. 1 = any failure; 2 = no failure but an INCONCLUSIVE, or nothing judged
// (an empty or unreadable result list is unverified, so it fails closed); 0 = every case as expected.
export function summarizeExit(results) {
  if (!Array.isArray(results) || results.length === 0) return 2;
  let inconclusive = 0;
  let unreadable = 0;
  for (const r of results) {
    const j = r && r.run ? r.run.judged : null;
    if (!j || typeof j.fail !== 'boolean' || typeof j.status !== 'string') {
      unreadable++;
      continue;
    }
    if (j.fail) return 1;
    if (j.status === 'INCONCLUSIVE') inconclusive++;
  }
  if (unreadable > 0) return 1;
  return inconclusive > 0 ? 2 : 0;
}

// hooks: INTERNAL, used only by --self-test (S17-S20) to point main at a fake mocks root; never reachable from the CLI.
//   { mocksRoot, toolPath, env, nodeInfo, log, err }
async function main(argv, hooks = {}) {
  const log = hooks.log || ((line) => console.log(line));
  const err = hooks.err || ((line) => process.stderr.write(line + '\n'));
  const hostEnv = hooks.env || process.env;
  const mocksRoot = hooks.mocksRoot || MOCKS_ROOT;
  const toolPath = hooks.toolPath || ABGATE_PATH;
  let opts;
  try {
    opts = parseCli(argv);
  } catch (e) {
    err(`mocks/run.mjs: ${e ? e.message : e}`);
    return 2;
  }
  if (opts.help) {
    log(usage());
    return 2;
  }

  let nodeInfo;
  try {
    nodeInfo = hooks.nodeInfo || probeNodeBinary(opts.node);
  } catch (e) {
    err(`mocks/run.mjs: ${e ? e.message : e}`);
    return 2;
  }

  if (opts.selfTest) {
    try {
      return await runSelfTest(nodeInfo, opts.selfTestRow, opts.verbose);
    } catch (e) {
      err(`mocks/run.mjs: ${e ? e.message : e}`);
      return 2;
    }
  }

  let keepPath = null;
  let jsonPath = null;
  try {
    if (opts.keep !== null) keepPath = assertOutsideRepo(opts.keep, '--keep');
    if (opts.json !== null) jsonPath = assertOutsideRepo(opts.json, '--json');
  } catch (e) {
    err(`mocks/run.mjs: ${e ? e.message : e}`);
    return 2;
  }

  let allCases;
  try {
    allCases = discoverCases(mocksRoot);
  } catch (e) {
    err(`mocks/run.mjs: schema error: ${e ? e.message : e}`);
    return 2;
  }

  if (opts.list) {
    let selected = allCases;
    if (opts.suites !== null) selected = selected.filter((c) => opts.suites.includes(c.suite));
    if (opts.kinds !== null) selected = selected.filter((c) => opts.kinds.has(c.kind));
    if (opts.only !== null) selected = selected.filter((c) => c.id.includes(opts.only));
    printList(selected, nodeInfo.major, log);
    return 0;
  }

  // Default run executes untimed suites only unless --timed, --suite, or --only targets timed.
  let activeSuites;
  let selected;
  if (opts.explain !== null) {
    selected = allCases.filter((x) => x.id === opts.explain);
    if (selected.length === 0) {
      err(`mocks/run.mjs: --explain: case not found: ${JSON.stringify(opts.explain)}${didYouMean(opts.explain, allCases.map((x) => x.id))}`);
      return 2;
    }
    activeSuites = [selected[0].suite];
  } else {
    if (opts.suites !== null) {
      activeSuites = opts.suites;
    } else if (opts.timed || (opts.only !== null && opts.only.includes('timed'))) {
      activeSuites = [...SUITE_NAMES];
    } else {
      activeSuites = [...UNTIMED_SUITES];
    }
    selected = allCases.filter((c) => activeSuites.includes(c.suite));
    if (opts.kinds !== null) selected = selected.filter((c) => opts.kinds.has(c.kind));
    if (opts.only !== null) selected = selected.filter((c) => c.id.includes(opts.only));
    if (selected.length === 0) {
      err('mocks/run.mjs: no cases matched filters');
      return 2;
    }
  }

  // Q-MR-TIMEDNOISE: a STATISTICAL run without a quiet-lock host verdict is refused before any staging or spawn.
  const quietLockHost = typeof hostEnv.QUIET_LOCK_HOST === 'string' && hostEnv.QUIET_LOCK_HOST.length > 0
    ? hostEnv.QUIET_LOCK_HOST : null;
  if (quietLockHost === null && selected.some((c) => c.timed || c.mode === 'timed')) {
    err('mocks/run.mjs: the STATISTICAL timed suite needs a quiet-lock host verdict (QUIET_LOCK_HOST is unset or empty); ' +
      'run it as: node ~/.claude/hooks/quiet-lock.mjs run "<what>" -- node mocks/run.mjs --suite timed');
    return 2;
  }

  let workRoot;
  let cleanup = null;
  const prevCleanup = activeCleanup;
  if (keepPath !== null) {
    fs.mkdirSync(keepPath, { recursive: true });
    workRoot = keepPath;
  } else {
    try {
      workRoot = fs.mkdtempSync(path.join(stagingTmpRoot('staging'), 'abgate-mocks-'));
    } catch (e) {
      err(`mocks/run.mjs: ${e ? e.message : e}`);
      return 2;
    }
    cleanup = () => { try { fs.rmSync(workRoot, { recursive: true, force: true }); } catch {} };
    activeCleanup = cleanup;
  }

  const ctx = {
    nodeInfo,
    toolPath,
    workRoot,
    capMs: opts.capSec * 1000,
    keep: keepPath !== null,
    strictKnown: opts.strictKnown,
    repeat: opts.repeat,
    baseEnv: hostEnv,
  };

  try {
    if (opts.explain !== null) {
      return await runExplain(selected, opts.explain, ctx);
    }

    log(`mocks/run.mjs: node ${nodeInfo.nodeVer} (v8 ${nodeInfo.v8Ver}, ${process.arch}) suites=${activeSuites.join(',')} cases=${selected.length} repeat=${opts.repeat} cap=${opts.capSec}s quiet-lock=${quietLockHost === null ? 'none' : quietLockHost}`);
    const results = [];
    let failed = 0;
    let inconclusive = 0;
    for (const c of selected) {
      const run = await runCaseWithRepeat(c, ctx);
      results.push({ c, run });
      if (run.judged.fail) failed++;
      else if (run.judged.status === 'INCONCLUSIVE') inconclusive++;
      const status = run.judged.status.padEnd(12);
      const msStr = `${String(run.totalMs).padStart(5)}ms`;
      const extra = run.judged.detail ? ` -- ${run.judged.detail}` : '';
      log(`${status} ${msStr}  ${c.id.padEnd(44)} ${c.kind.padEnd(7)} ${run.decoded.got}${extra}`);
      if (opts.verbose && run.textCheck.matched.length > 0 && !run.judged.fail) {
        for (const m of run.textCheck.matched) {
          log(`    match: ${m.slice(0, 200)}`);
        }
      }
      if (run.judged.fail) {
        const tail = (run.res.stdout + (run.res.stderr ? '\n' + run.res.stderr : '')).trim().split('\n').slice(-6);
        for (const l of tail) log(`    | ${l.slice(0, 240)}`);
      }
    }

    const report = buildJsonReport(nodeInfo, activeSuites, results, quietLockHost);
    if (jsonPath !== null) {
      fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
      fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n');
    }

    const summary = Object.entries(report.counts).map(([k, v]) => `${k}=${v}`).join(' ');
    log(`summary: ${results.length - failed - inconclusive}/${results.length} ok, ${inconclusive} inconclusive (${summary})`);
    if (!activeSuites.includes('timed')) {
      const timedCount = allCases.filter((c) => c.timed).length;
      if (timedCount > 0) {
        log(`note: ${timedCount} STATISTICAL timed case(s) skipped by default; run with --timed or --suite timed under quiet-lock`);
      }
    }
    return summarizeExit(results);
  } finally {
    activeCleanup = prevCleanup;
    if (cleanup) cleanup();
  }
}

function isEntryScript() {
  if (typeof process.argv[1] !== 'string') return false;
  try {
    return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(__filename);
  } catch {
    return false;
  }
}

if (isEntryScript()) {
  process.on('SIGINT', () => handleSignal('SIGINT'));
  process.on('SIGTERM', () => handleSignal('SIGTERM'));
  process.on('SIGHUP', () => handleSignal('SIGHUP'));
  process.exitCode = await main(process.argv.slice(2));
}
