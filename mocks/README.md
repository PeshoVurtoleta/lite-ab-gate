# mocks/ -- Known-Answer Corpus for `@zakkster/lite-ab-gate`

Repository-only known-answer verification corpus modeled on `@zakkster/lite-utils`'s `mocks/` runner,
adapted to `ABGate.js`'s four operational surfaces and informed by V8 `mjsunit` (minimal single-mechanism
compiler/GC/deopt reproducers) and TC39 `test262` (declarative case metadata, IEEE-754 edge values,
TypedArray/Buffer/DataView isolation, prototype-chain boundaries, and negative controls). All fixtures
are original ASCII-only code written specifically for `ABGate.js`.

## Packaging & Tier Separation

- **Repository-only**: `mocks/` is excluded from `package.json` `files[]` (`npm pack` stays at the
  exact 10 published entries verified by `test/docs.test.mjs`).
- **Deterministic vs. Statistical (`C-3`)**:
  - `npm test` NEVER runs real V8/timed corpus cases. It runs only `test/mocks-runner.test.mjs`,
    which exercises `node mocks/run.mjs --self-test` against a deterministic fake tool inside
    `os.tmpdir()` plus runner-contract mutants. It reads no real-V8 case, but it does `--list` the corpus
    and checks the per-suite counts in the Suites table below against it.
  - `node mocks/run.mjs` (default) runs the **untimed suites** (`verdict`, `oracle`, `cli` -- 114 cases,
    zero clock dependence).
  - The **`timed`** suite (`14` V8 JIT/GC/deopt/timing cases) is **STATISTICAL** and opt-in
    (`--timed` or `--suite timed`). The runner refuses it (exit 2) unless `QUIET_LOCK_HOST` is a
    non-empty string (also any cli case with `mode: "timed"`), so run it under `quiet-lock run`. Its value is printed in the run header
    (`quiet-lock=`) and in `--json` (`quietLockHost`).

## Quick Commands

```sh
# Validate all case.json schemas and list the 128-case catalog (0 spawns)
node mocks/run.mjs --list

# Run the deterministic fake-tool runner self-test (S1-S20)
node mocks/run.mjs --self-test

# Run all untimed suites against ABGate.js (verdict, oracle, cli)
node mocks/run.mjs

# Run untimed suites and fail if any tracked known defect starts passing
node mocks/run.mjs --strict-known

# Inspect and run one case with full stdout/stderr and standalone command
node mocks/run.mjs --explain oracle/guard-neg-zero-vs-pos-zero

# Run the STATISTICAL timed suite under quiet-lock
node ~/.claude/hooks/quiet-lock.mjs run "ab-gate timed mocks" -- node mocks/run.mjs --suite timed

# Write machine-readable JSON outside the repository
node mocks/run.mjs --json /tmp/abgate-mocks.json
```

## Suites

| Suite | Mode | V8 Flags | Clock | Cases | Catalog |
| --- | --- | --- | --- | ---: | --- |
| `verdict` | `--verdict-file <log>` | none | untimed | 52 | [mocks/verdict/README.md](verdict/README.md) |
| `oracle` | `--oracle-only` | `REQUIRED_FLAGS` | untimed | 43 | [mocks/oracle/README.md](oracle/README.md) |
| `cli` | CLI / flags / `--selftest-untimed` | per-case | untimed | 19 | [mocks/cli/README.md](cli/README.md) |
| `timed` | `--run ALL` | `REQUIRED_FLAGS` | STATISTICAL | 14 | [mocks/timed/README.md](timed/README.md) |

## Case Kinds & Runner Statuses

Every case folder contains `case.json` plus self-contained fixture files (`gate.mjs`, `kernel.js`,
`live.js`, `log.txt`) that work both via `mocks/run.mjs` (staged into a clean `os.tmpdir()` directory)
and directly by hand (`node ABGate.js ...`). The `verdict` logs are generated: `mocks/verdict/gen-logs.mjs`
regenerates every `gate.mjs` + `log.txt` from one per-case defect table, and `mocks/verdict/check-logs.mjs`
checks every log against the producer's full grammar (each case = its clean twin + ONE defect).

- **Kinds**:
  - `same` -- valid baseline or boundary case expected to pass cleanly (`PASS` / `CLEAN` / `OK`).
  - `aa` -- identical-code null lane (`A = B`) verifying no false `FINDING`.
  - `change` -- deliberate behavioral difference (`FINDING`, `VOID`, `NO-VERDICT`).
  - `guard` -- fail-closed refusal (`STOP`, `NO-VERDICT`, prototype/isolation protection).
  - `limit` -- documented structural limitation of a mode (prints `LIMIT`, exit 0).
  - `teeth` -- negative control with a deliberately wrong `expect.verdict` and exact `teeth_got`
    (prints `TEETH-OK` only when the tool disagrees as `teeth_got`; prints `TEETH-FAILED` exit 1
    if the tool falsely agrees).
- **Tracked open items (`known` + `known_got` + `known_text`)**:
  - `known` requires `known_got` (refused otherwise). `known_got` records the CURRENT HEAD verdict and
    the optional `known_text` pins the CURRENT reason; `expect.verdict` + `expect.text` record the FIXED
    behaviour. Order: `expect` (verdict + text + forbid) -> `KNOWN-MATCH`; else a verdict in `known_got`
    whose `known_text` matches -> `KNOWN`; else `MISMATCH` (so a broken fixture, or the right verdict
    for another reason, never masquerades as `KNOWN`). `known_got` may name `expect.verdict` only when
    both `known_text` and `expect.text` are set.
  - When a future fix closes a `known` case, the runner prints `KNOWN-MATCH` (exit 0 normally,
    exit 1 under `--strict-known` to prompt removing the `known` tag).
  - Teeth: `TEETH-OK` needs `teeth_got` AND the optional `teeth_text` match, else `TEETH-FAILED`.
- **`INCONCLUSIVE`** (timed only; Q-MR-NOISESCOPE): a NO-VERDICT that is none of the case's accepted words,
  with no STOP / CRASH line, a single `VERDICT NO VERDICT (gated lane not clean)` line whose every not-clean
  reason is lane noise (`VOID(..)` / `VOID-line(..)` of AA-DRIFT / SLOW-DEAD, the A/A band miss, the slow-lane
  miss), at least one VOID line, and every `VOID ` line on grammar with an AA-DRIFT or SLOW-DEAD kind. A
  `missing` lane, any other reason, run shape, judge spec, CRASH or STOP stays `MISMATCH`. Under `--repeat`, a
  noisy repeat beside clean ones reads INCONCLUSIVE and any failing repeat wins. Never OK, never `MISMATCH`;
  counted separately; exit 2 when there is no failure (a failure still exits 1).
- **Text matchers** (`expect.text`, `known_text`, `teeth_text`): a string, an object, or an array of them.
  Object keys: `all` (every token on ONE line; required unless `any` is given), `any` (some line holds
  at least one entry), `forbid` (no line of stdout or stderr holds an entry), `stream` (`stdout` default /
  `stderr`). `expect.forbid` is the case-level forbid list.

## Runner Safety Guarantees

- Zero runtime dependencies (`node:` builtins only); pure ASCII.
- Never writes inside the repository tree: `--keep` and `--json` refuse paths inside the repo or through
  symlinks (`lstatSync` + `realpathSync.native`, which also folds case on case-insensitive volumes), and
  staging refuses an `os.tmpdir()` / `TMPDIR` that resolves inside the repo.
- Scrubbed child environment: each listed key is set to `undefined`, never deleted (child_process would
  re-add a deleted `NODE_V8_COVERAGE`). Keys: `NODE_OPTIONS`, `NODE_V8_COVERAGE`, `AB_GATE_INJECT`,
  `GITHUB_ACTIONS`, `QUIET_LOCK_HOST` (passed through to timed children only) and 10 named `GIT_*` /
  editor vars (not a prefix). Per-case `env` is applied last; an empty value reaches the child as "".
- Process-group kill (`detached: true`, `process.kill(-pid, 'SIGKILL')`) on `--cap` timeout, after every
  normal close, and on `SIGINT` / `SIGTERM` / `SIGHUP`.
- Exit-code / verdict-line consistency check (`INCONSISTENT` if exit code disagrees with the printed
  `VERDICT` / `ORACLE-ONLY` / `SELFTEST` / `STOP` line). An oracle clean line must show `lanes >= 1`
  and `records-checked >= 1`. A case dir without `case.json`, an unknown key, or a missing suite dir is a
  schema error (exit 2).
- Runner exit codes: 0 every case OK / KNOWN / TEETH-OK / LIMIT (KNOWN-MATCH too, unless `--strict-known`);
  1 any failure; 2 usage / schema refusal, timed without `QUIET_LOCK_HOST`, or no failure but at least one
  `INCONCLUSIVE`.
