# Changelog

All notable changes to `@zakkster/lite-ab-gate` will be documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Package surface: 13 exports (`defineGate`, `judgeSpec`, `runGate`, `verdictOf`, `AA_HI`, `AA_LO`, `ALLOC_MAX`, `C_COPIES`, `EXIT`, `K_ROUNDS`, `REQUIRED_FLAGS`, `SLOW_MED`, `SLOW_Q1`) in `ABGate.js`, with hand-written types in `ABGate.d.ts` (C-1, C-26).
- CLI modes: `--run ALL`, `--run <ids>` (always NO VERDICT), `--oracle-only`, `--selftest`, `--selftest-untimed`, `--verdict-file <log|->`; exits 0 PASS / 3 FINDING / 2 NO VERDICT / 1 STOP or crash (C-15).
- Workflow template `templates/ab.yml` (two PARAM lines, dispatch-only, both OS) and the package's own `.github/workflows/ab.yml` and `ci.yml` (C-24, C-17, C-31).
- Example gate `examples/ab.gate.mjs` with its frozen kernel `examples/ab.kernel.js` (lanes `null` gated WITHIN, `double` gated SLOWER; C-24).
- `README.md` on the suite blueprint spine (lane contract, the reserved VOID kinds, the one re-dispatch rule, the node >= 26 scope of the zero-tool-bytes claim, the hoisted-loop re-proof slot, both timed scripts under `quiet-lock run --strict`), `llms.txt`, and ADRs `decisions/0001-hotloop.md`, `0002-live.md`, `0003-dialect.md` (repo only, not in the tarball) (C-16, C-18 (f)).
- npm scripts `reproof` (`node bench/reproof.mjs`) and `selftest:timed` (`node test/selftest.timed.mjs`), both STATISTICAL, outside `test`, `verify` and `prepublishOnly` (C-39); `examples/ab.kernel.js` added to `files[]`.
- `test/docs.test.mjs`: doc-truth checks (API names, constants, REQUIRED_FLAGS, wording, ASCII, license, pack list, marker counts, the re-proof slot) with in-memory mutants (C-29).
- SETTLE line `SETTLE lane=<id> passes=<n> pass-bytes=<v,..> settled=yes|no` (passes 1-3), printed per lane before the WINDOW line; under `AB_GATE_INJECT=no-settle` it reads `SETTLE lane=<id> skipped (AB_GATE_INJECT=no-settle)` (C-48).
- VOID kind `TIER-SETTLE pass-bytes b1,b2,b3 (cap 3, none read exactly 0)`: no settle pass read exactly 0 bytes; the lane's single window still runs and nothing is re-run (C-48, C-7).
- Injections `no-settle` and `settle-void`, torture-only like `tool-deopt`: the timed `--selftest` list and counts (untimed 67, timed 11) are unchanged (C-49).
- Torture row T-SETTLE on the frozen-only R1-shaped lane `bounds:1e5:1e5` (fixture `test/fixtures/settle/r1-frozen.gate.mjs`, K=3): `settled=yes`, only the last pass reads 0, WINDOW tool-bytes 0; with a must-fail `no-settle` control, a `settle-void` row and T2b (C-48). The zero-tool-bytes claim is scoped to node >= 26 (C-31).
- `test/settle.test.mjs` (tierSettle rows), 5 C-48 mutants (127 at U9E), judge.extra TIER-SETTLE rows, and `test/parity.proto.test.mjs` now declares SETTLE lines (C-48).
- `test/hotbody.parity.test.mjs` pins 5 hot-body slices against d4991c39; only the two clock reads of timedRounds may differ.
- `test/workfloor.test.mjs` (15 rows, DETERMINISTIC: `--oracle-only` or a clock trap, `test/fixtures/workfloor/clock-trap.mjs`, that throws at the first `performance.now`), and 6 C-59 mutants (133 in `test/mutants.json`): `W1-noFloorSweep`, `W2-reservedNever`, `W3-noTierSettleKind`, `W4-uncappedLadder`, `W5-sweepSkipsNonString`, `W6-noFormatRegex` (C-59).
- `test/docs.template.test.mjs` pins the exact key set of every ab-job step (`templates/ab.yml`, `.github/workflows/ab.yml`) and of every ci.yml `test` job step, quoted keys included; 71 docs.template mutants after FILL7 (C-57).
- `test/docs.template.test.mjs` pins ci.yml's jobs to exactly `test`, that job's key set and its `runs-on` (`${{ matrix.os }}`), quoted keys included; 86 docs.template mutants after FILL8 (C-63).
- `test/selftest.timed.mjs` (timed harness, outside `npm test`, run under `quiet-lock --strict`) and `test/fixtures/timed-real/lines.json` + `surface.mjs`; `test/selftest.untimed.test.mjs` gains 6 rows: 3 gate the fixture (schema + lock provenance, marker gate on real lines, staleness), 3 slice ABGate.js (markerClash on all 14 own lines, the C-60 G1 timed-loop fold + VOID replay, the C-58 untimed fold) in `npm test` (C-38, C-60).
- `test/reproof.cold.test.mjs` (10 rows) + 20 judge rows in `test/reproof.judge.test.mjs` (C-67).
- `test/docs.template.test.mjs` pins ci.yml's top-level key set (name, on, permissions, concurrency, defaults, jobs; quoted keys normalized, no top-level `env`) and its `defaults:` block byte-exact; 96 docs.template mutants after FILL9 (M87..M96, each caught by the citop row alone), 125 tests in the file (C-64).
- `test/docs.test.mjs` D14 matches verdict words case-insensitively by stem (`/\b(?:pass|fail|kill|invalid|verdict)/i`); only the exact `pre-registered PASS = median r` and `must-fail` are exempt; mutants N6-N11 (Passed, Verdict, PASS =, Fail, Killed, Invalidated); docs.test 45 -> 51 tests (FILL-D14b).
- U9A4: the re-proof harness reports r(B/AB) as REPORTED and never KILLs on it; every B/A band and STOP / INVALID rule is unchanged (C-69 / A40).
- Hoisted-loop re-proof PASS: 5 of 5 valid local `--strict` holds, median r(B/A) 0.9944 / 1.0044 / 0.9975 on the three gated lanes, each inside the pre-registered C-36 bands, every per-hold r inside its band (range 0.9857 to 1.0167); the must-fail mutant fires (median r' 1.0444 / 1.0378 / 1.0410); one run, 2026-11-27, darwin arm64 Apple M4 Pro, Node 26, QUIET at every start; STATISTICAL tier, gated once per release, hosted both-OS result separate and not yet run (C-24, U11); log `research/u9/judge.log` (C-23, C-35, C-36).
- FX-1: `test/teeth.test.mjs` (116 untimed DETERMINISTIC rows written from the SPEC, every child `--oracle-only` under the clock trap or a source slice) and 11 audit mutants in `test/mutants.json` (group `fx1-teeth`, 133 -> 144, all killed); `test/docs.test.mjs` MANIFEST gains reproof.cold, teeth, reproof.record and 2 D11 mutant rows (C-79, MERGE M19 / M25 / M26).
- FX-8a: `test/reproof.record.test.mjs` (8 rows, DETERMINISTIC): the `research/u9` hold dirs, SHA256SUMS and judge.log re-run are checked, with must-fail controls on temp copies; `bench/reproof.mjs` is not edited (C-71, Q-X-REPROOF (a), MERGE M27).
- FX-2: `test/producer.contract.test.mjs` (37 rows: 29 red plus 8 controls on the pre-FX-2 build) with 3 preload fixtures, and mutants group `fx2-contract` (29; 173 in `test/mutants.json`, all killed); `npm test` 941 (C-83).

### Changed

- runLane runs up to 3 untimed settle passes at the timed shape after sizing and before the GC window, until one pass reads exactly 0 bytes; none 0 -> VOID TIER-SETTLE, never PASS. A NaN, negative, positive or non-number read never settles; -0 counts as 0 (C-48).
- timedRounds reads the clock through a module `const PERF = performance` (the only hot-body change); armTimed pre-tiers `newSpaceUsed` and `windowProbe` (forced to TF; either not TF -> STOP CLASSIFIER) (C-48).
- `markerClash` also folds into the untimed live-drift and frozen-drift child rows; no new row, counts unchanged (C-58).
- `bench/reproof.mjs` buildMutant accepts exactly one `T[1] = (PERF|performance).now();` read (C-61).
- A lane's `workFloor` reason may not START WITH a tool VOID kind (SLOW-DEAD, AA-DRIFT, REPS-DRIFT, NOT-TF, ALLOC, GC-WINDOW, NAN, TIER-SETTLE; prefix match, so `NANO x` is refused): `STOP HARNESS: spec: <lane>.workFloor(<start>, <n>) reason "..." starts with the tool VOID kind <K> (reserved, C-59)`, VERDICT NO VERDICT (STOP HARNESS), exit 1 (C-59).
- A pre-clock sweep (after lane selection, before the sources load and before any clock read, also on `--oracle-only`) calls `workFloor` at every (start, n) pair a timed run with this K can ask (n = minWindow doubling, capped at ops / 2; starts = the K + 1 round starts), the same pairs on `--oracle-only` (more than that run itself asks: it uses only n = minWindow) and applies both the reserved-kind check and the "<KIND> <text>" format check, so a malformed reason at any of those pairs now STOPs pre-clock too (stricter). Because the sweep runs before the sources load, a gate with both an anchor problem and a reserved or malformed `workFloor` now STOPs HARNESS where it used to STOP ANCHOR (still exit 1 / NO VERDICT). A `workFloor` that throws during the sweep reads CRASH before any clock read. The pre-clock STOP holds for a `workFloor` whose answer depends only on (start, n); for any other, the per-lane check stays as a backstop, and in a timed run that check runs after sizing, so its STOP can come after clock reads. Hot body byte-identical (C-59).
- `bench/reproof.mjs` (the C-23 re-proof harness, STATISTICAL, outside `npm test`): cold settle before child 1 (C-67) with PIDS / COLD lines in outer.log, judged (cap hit -> INVALID; impossible line -> STOP); the settle needs a minimum dwell: both pids < 10 % CPU on 2 consecutive polls, the first at outer uptime >= 2000 ms (a first-sample macOS ps reading of 0.0 is not cold; Q-U9-COLDMIN), and the COLD line carries `dwell-ms`, `pair-ms` and both polls' readings; SETTLE / WINDOW grammar defects in a G / M log -> STOP (a malformed WINDOW line was already STOP; the only WINDOW change is non-numeric tool-bytes KILL -> STOP); any SETTLE line in a P log -> STOP.
- FX-2, stricter, all cold and pre-clock, hot body byte-identical (C-83, MERGE M5 M8 M12 M15 M16 M18 M21 M31). Each makes a previously accepted gate or run STOP (M18: NO VERDICT):
  - M5: a per-copy copy that still shares the source's ArrayBuffer is STOP HARNESS.
  - M16 `defineGate` / checkSpec: a frozen name must be non-empty, unique and not `__proto__` (the existing no `:` `,` whitespace check moves from loadSources into checkSpec, before any frozen file is read); a `shape` key and value must be strings, keys unique and not a HEADER rung= token.
  - M15: a lane id `__proto__` is refused (checkSpec and judgeSpec).
  - M18: HEADER `rung=ALL` only for a literal `--run ALL`; `--run <ids>` naming every lane prints the ids and is NO VERDICT.
  - M8 / M12: a `workFloor` reason with a control character (0x00-0x1f, 0x7f), `; ` or `]` is STOP HARNESS (Q-FX2-BRACKET (a)).
  - M31: a `QUIET_LOCK_HOST` that is not one non-space token is STOP CLI.
  - M21: a `foldOf` constant over every op while the ref records differ is STOP HARNESS, via a pre-clock probe after the workFloor sweep and in buildLane for `--oracle-only`; `make()` now runs twice per run. A constant fold over identical records stays legal (Q-FX2-FOLD (a) narrowed by Q-FX2-BLIND (a), A43).

### Fixed

- Selftest row `ab-drift`: the child forces B's reps (`reps >>> 1`, 1 -> 2) when sizing gave A's, so the AB column and REPS-DRIFT run on any lane and host (C-62 (1)).
- Selftest row `warm-skew`: the child primes AA's spin arm before TF (the injection had deopted AA inside the window), every column in that child carries one same-shape guard (only AA's flag is ever set), and the row also requires VOID NOT-TF absent (C-62 (2), (3)).
- Selftest row `warm-skew` runs K = 3 (median of 3 counted rounds; round 0 is still discarded and checked) (C-62 (4)).
  Measured: the local timed `--selftest` (under `quiet-lock run --strict`) reads `SELFTEST ran 78 of 78` /
  `SELFTEST all ok`, exit 0 (2026-11-26, host QUIET load1 2.07, node v26.8.2, Darwin arm64, 1 run, ABGate.js
  1a280a18).
- FX-9a doc truth (M29): `ABGate.d.ts` workFloor now says the pre-clock sweep checks only the reason format and reserved kinds and the VOID comes from the backstop `floorReason`, once per lane after sizing and before timing (the old text said "after timing"); README Testing and `llms.txt` say `npm test` makes DETERMINISTIC assertions only (a few spec tests run short K=3 timed children that assert no timing number); `llms.txt` names the module state it holds instead of "no module state" (docs only, ABGate.js unchanged).
- FX-2 (C-83, M5 M15 M31): a DataView in `make().data` is copied (a new DataView over a fresh copy of its bytes; `.slice()` threw before) and counts its bytes in `data-elements-compared`; a Buffer is copied outside the allocation pool (`Buffer#slice` shared the source's memory); scalars compare by `Object.is`, so a NaN scalar no longer STOPs ORACLE; the optional keys `live`, `workFloor`, `shape`, `harnessControls`, `K`, `C` are read as own keys only (an inherited value is ignored); an empty `os.cpus()` or no cpu model is STOP HARNESS (it threw before).
