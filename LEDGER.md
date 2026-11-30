# lite-ab-gate -- the ledger

*Every design refused, every defect caught, every measurement trap, and the laws they produced,
for the reusable STATISTICAL timing A/B gate. Each entry names the file, path or source ledger
entry it rests on; nothing here comes from memory. Nothing here is re-litigated without a new
mechanism that clears every gate the original decision cleared.*

Scope: `@zakkster/lite-ab-gate` (pre-1.0, version 0.0.0, 2026-11-24; see ROADMAP.md). Repository
`github.com/PeshoVurtoleta/lite-ab-gate`. The method was extracted from LiteBisect
`bench/ab-gate.mjs` 7e0f9262 and proven on a prototype (ab-proto 74f1a3d4) before this package's
code existed. Entries written before this package's first commit name files and dates only. Most
of what the package knows today it INHERITED (section I) or MEASURED on the prototype (section X).
Inherited and X entries are evidence measured on other code; they bind the design here, but a
number from them is never quoted as this package's number.

## How to read this file

- Section 0 (the laws) first. Each law names the LiteBisect law it restates and the entries
  that prove it.
- Entry ids, never renumbered:
  - `I<n>` inherited from another ledger (source named);
  - `X<n>` research entries measured on the prototype before this package's code existed;
  - `A<n>` designs refused or parked;
  - `B<n>` defects found and fixed;
  - `C<n>` measurement lessons from this package's own runs on ABGate.js;
  - `D<n>` process lessons.
- Sources: `git log`, ROADMAP.md, RESEARCH.md, `research/timing-ab/`, `.handoff/` (gitignored), and
  the LiteBisect ledger under `LiteBisect/LEDGER.md`.
- Tiers: DETERMINISTIC gates run in `npm test` / `npm run verify` every time; STATISTICAL
  gates run once per release candidate, interleaved A/B on hosted CI (workflow
  `.github/workflows/ab.yml`); REPORTED numbers gate nothing.

## How to add an entry

1. Take the next free id in the section (never renumber). Place it at the end of its section.
   Classes: I (inherited), X (research, measured on the prototype), A (refused or parked),
   B (defect fixed), C (measurement on this package's code), D (process lesson).
2. Title in one line with its status and date, e.g. *(RULED 2026-11-24)*. Then: **What
   happened**, **Root cause** (or **Reason**), **Evidence** (path, and the commit once the
   package is a repo), **Law** (number in section 0, or "none new"), **Gate** (file + test /
   tier name, or "none yet").
3. A measurement enters only from a run log of that cycle, with date, host (or CI run id),
   load, Node / V8 and run count as the log states them. An estimate is labelled "nominal".
4. An entry names what would reopen it: a new engine behaviour, a new consumer, a new gate
   result. The reopening change must clear every gate the entry lists.
5. Inherited entries (`I<n>`) quote the source ledger id and path. When this package re-measures
   one, the result becomes a `C<n>` entry and the `I<n>` entry points to it. The same holds for
   `X<n>`: an X entry was measured on the prototype, and stays the prototype's number until a
   `C<n>` entry re-measures it on ABGate.js.

---

## 0. The laws (read this first)

Laws 1-6 are LiteBisect's laws 5, 7, 8, 9, 10 and 11 restated for this package; laws 7 and 8
are new here (X5, X1). Each becomes this package's own law once a `C<n>` entry confirms it.

1. **A timing verdict needs its controls and a range, never one run.** Several independent
   compilations per column, an A/A twin, a must-fail SLOW control, each lane on its own instance,
   the median of K interleaved rounds plus IQR, ranges quoted across runs. A PRELIMINARY host is
   recorded, not argued. *(LiteBisect law 5; LiteBisect I4, I5, I7)*
2. **Branch prediction and memory ordering do not transfer across CPUs.** A timing measured on
   one CPU is that CPU's; a "faster" claim needs x86 too, so a release verdict needs both OS
   families in one hosted dispatch (C-24 workflow, U4). *(LiteBisect law 7; LiteBisect I1, I6)*
3. **A zero-box entry is not a zero-box path, and an allocation gate must be able to see the
   box.** A double crossing a call V8 does not inline boxes; a gate whose control flips only on a
   JIT decision checks the tier or reports no verdict. *(LiteBisect law 8; LiteBisect I2, I8)*
4. **A gate fails open until a control proves it closed, and the expected value never comes from
   the thing it checks.** Every checker row has a control that fails on that row alone; a crashed
   or never-run mutant is a FAIL; the oracle shares no code with the code under test.
   *(LiteBisect law 9; LiteBisect I5, B1)*
5. **Every refusal and every rung names its kill rule before the run.** Every outcome of a
   pre-registered rule is defined, including a harness failure. *(LiteBisect law 10; LiteBisect I8; X5)*
6. **A probe harness is reviewed before its numbers count.** *(LiteBisect law 11; LiteBisect I7)*
7. **A harness failure on a runner is STOP -> NO VERDICT, never host evidence, and nothing the
   workflow runs depends on a local absolute path.** A hosted run that cannot read its own inputs
   has measured the harness, not the host. *(X5; SPEC C-17, C-25)*
8. **One boundary row per comparator.** A control row far from its comparator boundary cannot see
   a `>` / `>=` flip; the judge carries a row on each boundary. *(X1; SPEC C-9)*

Gate consequence: no X number is this package's number until a `C<n>` entry re-measures it on
ABGate.js. No single green gate authorises a release.

---

## I. Inherited entries (measured on other packages; not re-run here)

Source: `LiteBisect/LEDGER.md` (all ids below
verified to exist there on 2026-11-24).

### I1. The K = 11 / A/A 0.95..1.05 gate shape fails CLOSED on a contended host *(LiteBisect A8, REFUSED 2026-11-12)*
- **Quoted title:** "A8. The K = 11 / A/A 0.95..1.05 gate shape on a contended host".
- **Evidence:** LiteBisect/LEDGER.md A8.
- **Here:** the A/A band is a validity gate (SPEC C-8); the band is not widened to get a verdict.

### I2. The ab gate's live-path control could not see the seam, and 8 verdict checks had no control *(LiteBisect B13, FOUND 2026-11-12)*
- **Quoted title:** "B13. The ab gate's live-path control could not see the seam, and 8 verdict checks had no control".
- **Evidence:** LiteBisect/LEDGER.md B13.
- **Here:** a control whose expected outcome is also the broken path's proves nothing (laws 4, 7).

### I3. A red ab.yml selftest row could not be diagnosed: the child's RESULT line was discarded *(LiteBisect B18, FOUND 2026-11-23)*
- **Quoted title:** "B18. A red ab.yml selftest row could not be diagnosed: the child's RESULT line was discarded".
- **Evidence:** LiteBisect/LEDGER.md B18 (fixed there by failReplay).
- **Here:** a failing selftest control must leave its numbers.

### I4. Hosted A/A drift voided gated lanes on both OS in the ab.yml re-dispatch *(LiteBisect B19, FOUND 2026-11-23)*
- **Quoted title:** "B19. Hosted A/A drift voided gated lanes on both OS in the ab.yml re-dispatch".
- **Evidence:** LiteBisect/LEDGER.md B19; ab.yml run 45087568692.
- **Here:** the per-run A/A twin is the noise gate (SPEC C-7); a NO VERDICT run may be re-dispatched once.

### I5. On hosted x86 and an arm64 VM the 13 gated words hold; low-margin lanes move per CPU *(LiteBisect C11, MEASURED 2026-11-12)*
- **Quoted title:** "C11. On hosted x86 and an arm64 VM the 13 gated words hold; x86 differs at the low-margin walk:256:1 and fw:2048 and in the feeds-write size".
- **Evidence:** LiteBisect/LEDGER.md C11; ab-research.yml run 43127032794 (REPORTED).
- **Here:** law 2; a hosted policy is per OS.

---

## X. Research entries (measured on the prototype before this package's code existed)

X numbers belong to the ab-proto prototype (74f1a3d4) until a `C<n>` entry re-measures them on
ABGate.js. Evidence paths point into `research/timing-ab/` in this package; the original
LitePerfGate path (`LitePerfGate/.handoff/research/timing-ab/<same relative path>`), and sha where the draft gave one, are kept in parentheses.

### X1. ab-gate's judge parametrizes behind declared data: 45 / 45 verdict rows + 10 / 10 boundary rows byte-identical *(MEASURED 2026-11-23, timing-ab research burst R0; UNTIMED, deterministic)*
- **What happened:** LiteBisect bench/ab-gate.mjs 7e0f9262 was inventoried for a reusable timing A/B gate. A prototype
  judge `verdictOfG(spec, lines)` took ab-gate's verdictOf / laneState / word with three LiteBisect inputs moved into
  declared data (lane ids, the GATED word map, the HEADER shape fields NQ2 / minWindow). On ab-gate's own fixture rows
  F1-F45 (sliced from its source, not retyped) the prototype's VERDICT line, REPORTED line and exit equal the original
  child `--verdict-file` byte for byte on 45 / 45. Three bent specs (one gated word flipped, one shape field dropped,
  band [0.90, 1.10]) differ on 43 / 43 / 45 rows. Review r1 found that no F-row sits on a comparator boundary (5 `>` /
  `>=` mutants kept 45 / 45); 10 boundary rows B1-B10 were added: parity 10 / 10, and each of 10 comparator flips
  differs on >= 1 B-row.
- **Reason:** the judge reads only printed lines and constants; every LiteBisect dependence is a value, not a code path.
  PROGRESS R0.3 lists 15 seams; the 5 on the verdict path (S-1, S-2, S-11, S-13, S-14) become declared data; the
  producer seams were classified by reading, not run (R1).
- **Evidence:** research/timing-ab/r0-verdict-parity.mjs 16693c6e, log research/timing-ab/r0-verdict-parity.log
  935bec9f (original: LitePerfGate/.handoff/research/timing-ab/r0-verdict-parity.mjs, .../r0-verdict-parity.log)
  (node v26.8.2, darwin, 2026-11-23T08:54:02Z; review r2 body 3d52d13a + the additive P6 guard; r1 before review d34aa61f / fded6dc4),
  research/timing-ab/PROGRESS.md R0 (original: LitePerfGate/.handoff/research/timing-ab/PROGRESS.md). Not a
  timing number: no tier label needed.
- **Law:** LiteBisect law 9 (a control per check row; the bent specs and comparator flips are the probe's own
  must-fail controls). Candidate new lesson: a control row far from its comparator boundary cannot see a `>` / `>=`
  flip -- one boundary row per comparator.
- **Reopens with:** a verdictOf check row added to ab-gate after 7e0f9262 without its F-row; a seam found that makes a
  verdict depend on a package value that cannot be declared data; R1 finding a producer path whose extraction changes
  a RESULT line on the same lane.

### X2. A twin timed at the candidate's few reps is not A: per-op cost 1.81x at reps 8, 1.19x at reps 1 -- judge both ratios, never band the twin *(MEASURED 2026-11-24, timing-ab R1; PRELIMINARY, local QUIET host, 5-run strict hold + 2 calibration runs)*
- **What happened:** R1's candidate (LiteOhlc's hand-rolled baseline) is ~45x / ~5600x slower than A, so it runs at its
  own reps (8 / 1) while A runs at 256. Review flagged that as an uncontrolled bias; the first ruling (Q-REPS (a)) added
  AB = A compiled fresh and timed at B's reps, banded at [0.95, 1.05] against A. Measured ab = AB / A was 1.81x (reps 8)
  and 1.19x (reps 1) in every run: rule (a) would void both lanes 5 / 5. The maintainer re-ruled Q-REPS-2: the word is
  computed on B/A and on B/AB and must agree (else VOID REPS-DRIFT); ab is REPORTED only.
- **Reason:** at few reps a call's fixed cost (call, setup, loop entry) is not amortized; that cost is A's own, not
  noise, so a band on it measures the reps choice, not drift.
- **Evidence:** research/timing-ab/r1/ab-proto.mjs 74f1a3d4, research/timing-ab/r1/logs/hold-1..5.log (ab 1.801-1.820 / 1.155-1.197; B/A and B/AB both
  SLOWER 5 / 5), research/timing-ab/r1/logs/fix2-run-all.log (originals: LitePerfGate/.handoff/research/timing-ab/r1/...);
  PROGRESS R1.3, R1.6. Node v26.8.2, Apple M4 Pro, load1 1.17-1.44.
- **Law:** STATISTICAL tier (a stated statistic, a must-fail control). Candidate lesson: a control column that changes
  the work per call (reps) is a second comparison, not a twin -- judge it as a ratio, do not band it.
- **Reopens with:** a lane where B/A and B/AB disagree on a quiet host (REPS-DRIFT with no other cause); a reps policy
  that equalizes reps without making the slow side's window impractically long.

### X3. The ab-gate method survives a non-LiteBisect lane: R1 strict hold 5 / 5 PASS with every control live *(MEASURED 2026-11-24, timing-ab R1; PRELIMINARY, local QUIET host, one quiet-lock run --strict hold, 5 runs; the hoisted-loop re-measure on ABGate.js is C1)*
- **What happened:** the extracted prototype (ab-proto 74f1a3d4, zero package names) gated LiteOhlc boundsInto (a class
  method, frozen copies, no edit to LiteOhlc) on 3 lanes after a law-11 review (r1 REJECTED, r2 REJECTED, r3
  APPROVED). The hold read VERDICT PASS gated=3/3 in 5 / 5 runs; kill rule clauses all clear: A/A VOID 0 / 5, SLOW-DEAD
  0 / 5, every selftest injection read its marker (63 / 63), NULL lane (B = a fresh compilation of A) WITHIN 5 / 5
  (B/A 0.997-1.006).
- **Reason:** kernels as whole source text compiled per copy with setup in the copy's scope make a class method a
  valid A / AA / SLOW column; the judge reads printed lines only (X1).
- **Evidence:** research/timing-ab/r1/logs/hold-selftest.log, hold-1..5.log (originals: LitePerfGate/.handoff/research/timing-ab/r1/logs/...)
  (2026-11-24T00:29:33Z-00:32:18Z, load1 1.17-1.44,
  busy-node none, node v26.8.2, Apple M4 Pro, K = 11 + 1 warm, C = 3); each log re-judged by `--verdict-file` 5 / 5
  PASS; PROGRESS R1.6. Medians of run medians: B/A 44.36 (w = 1e3), 5661 (w = 1e5), 1.001 (NULL).
- **Law:** LiteBisect law 9 (a control per check), law 11 (review before numbers count). Hosted behavior untested (R2).
- **Reopens with:** a hosted run (R2) reading A/A VOID or SLOW-DEAD in > 1 of 5; the Q4 fixed-position AB outlier
  (~111-126x at counted round 3, reps-1 lane, 7 / 7 runs) explained as a defect that can flip a word.

### X4. Saved hosted logs: ubuntu A/A is as tight as a quiet M4 Pro, the macOS VM is not, and no offline rule rescues the voided dispatch without weakening *(MEASURED 2026-11-24, timing-ab R2a; UNTIMED re-analysis of saved hosted logs, numbers REPORTED)*
- **Note (2026-11-24):** R2b CLOSED unrun 2026-11-24 (C-7). The "Reopens with" item naming R2b's re-pair
  dispatches is closed with it: no in-job re-pairing exists in this package.
- **What happened:** r2/r2a-hosted.mjs re-judged LiteBisect's saved ab.yml / ab-research.yml logs (43145179770,
  45079558712 ubuntu, 45087568692, 43127032794; 7 legs x 23 lanes) from their RAW per-round ratios after reproducing
  every printed RESULT, VOID set and VERDICT. Per-lane A/A IQR width: ubuntu legs 0.0028-0.0037 (0.35-0.46x the R1
  local QUIET hold's 0.0081); macOS VM legs 0.0139 / 0.0562 / 0.1734 (1.7x / 6.9x / 21x) in 3 / 3 dispatches. Three
  rules fixed before the numbers: drop round 0 (MW) rescued 2 of 4 macOS VOIDs and lost one clean lane; trimming
  out-of-band rounds (MT) rescued none and voided 9 lanes of a passing leg; judging the word on both B/A and B/AA (MJ)
  rescued all 5 VOIDs but left 345 of 365 injected A/A drifts clean. Kill rule fired (W2 untestable:
  no SLOW-DEAD lane in the inputs).
- **Reason:** the macOS VM's drift is wide per-round spread (AA 0.39-1.64 per round), which trimming and dropping a
  round cannot repair; the ubuntu VOID was a tight offset (11 / 11 rounds 0.917-0.953), which a round rule cannot see
  as noise at all. MJ "works" only by ignoring the A/A band wherever the word has margin.
- **Evidence:** research/timing-ab/r2/r2a-hosted.mjs, research/timing-ab/r2/logs/r2a-*.log (originals:
  LitePerfGate/.handoff/research/timing-ab/r2/..., shas in PROGRESS R2a.1); input shas there. Not a timing run:
  REPORTED re-analysis of hosted numbers.
- **Law:** LiteBisect law 5 / A8 (the band is not widened to get a verdict -- MJ would amount to that); law 10 (kill rule
  before the numbers). Candidate lesson: a hosted-runner policy is per OS -- one dispatch can hold a quiet x64 leg and
  a noisy arm64 VM leg.
- **Reopens with:** R2b's re-pair dispatches (the only mechanism left that saved logs cannot test); a macOS hosted leg
  whose A/A IQR width stays under 2x the quiet host's in 3 dispatches; a measured mechanism for the ubuntu offset.

### X5. The R2b design would have read a harness STOP as "hosted unusable", and its NULL control measured the wrong draw *(FOUND 2026-11-24, timing-ab R2b design review r1; DESIGN, nothing built or dispatched)*
- **What happened:** the R2b v2 rule (r2/frozen/R2B-DESIGN-0543b542.md) planned hosted dispatches of the R1 lane file.
  Review found (a) r1/ohlc-lane.mjs:17 points its live-file check at an absolute local path, so every hosted leg would
  STOP ANCHOR, and the v2 K3 clause counted a STOP leg as "not PASS" -> NOT USABLE: a harness defect would have been
  recorded as a host verdict; (b) the selftest's live-drift marker 'STOP ANCHOR: live ' also matches the "live ...
  unreadable" STOP, so that row reads ok on the broken path; (c) the always-re-paired NULL lane estimates the second
  draw unconditionally, while the optional-stopping risk is the second draw GIVEN a first VOID, which no clause used.
- **Reason:** the design reused a locally validated lane file without checking what it reads from the host; and the
  control was chosen for the bias's name, not its conditional form.
- **Evidence:** research/timing-ab/PROGRESS.md R2b.1 (blockers D1-D6, #7-#13); research/timing-ab/r1/ab-proto.mjs 74f1a3d4 :137 / :320;
  research/timing-ab/r1/ohlc-lane.mjs 2377d193 :17, :128-129 (originals: LitePerfGate/.handoff/research/timing-ab/...).
- **Law:** LiteBisect law 9 (a control whose expected outcome is also the broken path's proves nothing: B13); law 10
  (every outcome of a pre-registered rule defined, incl. harness failure). Candidate lesson: a hosted study needs a K0
  "harness failed -> NO VERDICT, never host evidence" clause, and a control for optional stopping must sample the
  conditional draw.
- **Reopens with:** an R2b v3 rule whose review finds no outcome without a mapping and no clause that cannot fire.

### X6. ab-proto's old gcWindow closure allocates 2688 x (K + 1) B (the window reads 3000 + 2688 x (K + 1) B): 224 B per live entry per round *(MEASURED 2026-11-24, U2 G-A B0 census (b); REPORTED allocation COUNTS on the PROTOTYPE, not on ABGate.js; local, QUIET per the census, not --strict)*
- **What happened:** an instrumented copy of the frozen ab-proto (74f1a3d4 -> scratch copy fcf9688b; 3-line patch)
  read new-space used size around `fn()` inside gcWindow on `toy:clean` (12 live entries per round, K + 1 rounds). The
  K = 1, 3, 7, 11 points fit `bytes = 3000 + 2688 x (K + 1)` exactly: slope 2688 B per round = 224 B per live entry
  per round (the entry's timed call AND its per-round optStatus tier poll; the census does not split the two),
  intercept 3000 B = the measurement's own cost. K = 3 read 13752 B in 3 of 3 runs, 0 scavenges; K = 11 reads 35256 B.
  The closure runs unoptimized, so its doubles box. Companion count (census (a)): `performance.now()` into a
  Float64Array slot in a TurboFan loop reads 0 B per 1e5 calls on node v26.8.2; the boxed control (PACKED array) reads
  15.9996 B per call, so the window sees a box.
- **Reason:** this is the must-fail baseline for C-23: the hoisted timed loop must read 0 tool bytes against it.
- **Evidence:** .handoff/evidence/U2-GA-census.md, U2-GA-census-b-1.log, -2, -3, -K1, -K7, -K11 (6 runs), census-a.log
  (gitignored run logs). Provenance as the census states it: darwin arm64, Apple M4 Pro, node v26.8.2 (v8
  14.6.202.34-node.28), 2026-11-24 05:59-06:00 UTC, quiet-lock run (no --strict), host verdict QUIET, load1 per run:
  b-1/-2/-3 1.44, K1 1.82, K7 1.76, K11 1.76, census-a 1.44, baseline 2.21, busy-node none. Provenance: incomplete -- missing:
  the hosted / x86 result, and any run on ABGate.js.
- **Law:** law 3 (an allocation gate must be able to see the box); law 4 (the baseline is a must-fail control).
- **Reopens with:** a C entry re-measuring the window on ABGate.js; a node / V8 where census (a) reads > 0 B
  (e.g. node 22, C-31) or the per-entry bytes change.

---

## A. Designs refused or parked

(none yet)

## B. Defects found and fixed

### B1. `npm test` passed on a tree with no tests *(FOUND 2026-11-24, U1 TASK 0 coder; FIXED U1, C-29)*
- **What happened:** the scaffold's test script `node --test "test/*.test.mjs"` exited 0 with "tests 0" on node
  v26.8.2 when no test file existed. The plan assumed npm test fails until the engine lands (C-18 (a)).
- **Reason:** node --test treats an empty match as a passing run.
- **Evidence:** .handoff/evidence/U1-task0.log (gitignored; the run log).
- **Law:** law 4 (a gate fails open until a control proves it closed); suite law "Fail closed on every unverified state".
- **Gate:** test/import.test.mjs imports ../ABGate.js, so npm test fails until the engine exists. The U10 docs test
  asserts a test-file floor.
- **Reopens with:** a test glob or runner change that again lets an empty run pass.

### B2. Fail-closed workflow steps were checked by presence only, so `continue-on-error` / `|| true` / `set +e` / `|| echo` slipped through *(FOUND 2026-11-25, G-C B2 review r1 / r2; FIXED r3; REOPENED 2026-11-26 by FILL5 retry r3 probe P99, ruled C-57; FIXED 2026-11-26 burst 10 (FILL7, C-57); remainder (top-level keys + defaults block) FIXED burst 12 (FILL9, C-64))*
- **What happened:** the docs.template test for templates/ab.yml and the ci.yml check asserted that the fail-closed
  steps were present. Review r1 REJECTED 2 LITERAL findings (presence-only fail-closed checks; ci concurrency on
  main); r2 REJECTED 1 LITERAL (`|| echo` and `set +eo` still slipped); r3 APPROVED. The suite was then 13 checks / 60 mutants (now 13 checks / 96 mutants (M1..M96), see Gate) (M1..M60; was 37 at FILL3: U8 B3 added stopgate + M30..M33, FILL3 added M34..M37, the FILL5 retry added M38..M60; .handoff/COMMIT_MSG-U8B3.txt, COMMIT_MSG-FILL3.txt, B13).
- **Root cause:** a check that a step exists does not see a neutralizer attached to it (`continue-on-error`, `|| true`,
  `set +e`, `|| echo`); the check passed on a workflow whose failure could not fail the job.
- **Evidence:** .handoff/HISTORY.md (burst 3, G-C B2); .handoff/evidence/U4-GCB2-docs-template.log,
  U4-GCB2r2-docs-template.log, U4-GCB2r3-docs-template.log (gitignored run logs).
- **Law:** law 4 (a gate fails open until a control proves it closed).
- **Gate:** test/docs.template.test.mjs (a mutant per neutralizer form). FILL7 (C-57, review r1 2 LITERAL -> r2
  APPROVED): every step of the ab job (both ab files) and of the ci.yml `test` job is pinned to a literal key set,
  quoted keys normalized (`"k":` / `'k':`), step names / order / count pinned, a step-level `if:` read at the step's
  own indent only; 13 checks / 71 mutants (M61..M71 added, M61 = P99), 96 tests in the file. FILL8 (C-63, review
  r1 1 LITERAL -> r2 APPROVED, burst 10): ci.yml jobs exactly `test`, its key set exactly JOB_KEYS_CI (quoted keys
  normalized), runs-on exact; quoted job-level `"continue-on-error": true` / `"if": false` now caught; 13 checks /
  86 mutants (M72..M86), 113 tests in the file. Open remainder (FILL8 review): ci.yml has no top-level key allowlist
  and no exact `defaults:` block -- a top-level `env: NODE_OPTIONS: --test-only` (measured: tests 1, pass 1, exit 0)
  and a quoted `"shell": bash -c true {0}` under defaults pass every check; ruled C-64. FIXED burst 12 (FILL9, C-64):
  ci.yml top-level key set pinned (name, on, permissions, concurrency, defaults, jobs; quoted keys normalized) and the
  defaults block byte-exact; now 13 checks / 96 mutants (M1..M96), M87..M96 each caught by the citop row alone, 125
  tests in the file (counted from test/docs.template.test.mjs: 96 mutant rows M1..M96, 125 tests by `node --test`).
- **Reopens with:** a new way to neutralize a step's exit status that no mutant covers.

### B3. A d.ts gate outside the `npm test` glob and a test that skips when tsc is absent were vacuous passes *(FOUND 2026-11-25, G-A B3 review r1; FIXED r2)*
- **What happened:** review r1 REJECTED 3 LITERAL findings: the types test sat outside the `test/*.test.mjs` glob, so
  `npm test` never ran it; the consumer test skipped when tsc was absent, so a tree without tsc passed; and mutant M04b
  survived. r2 APPROVED.
- **Root cause:** a gate that is not run, or that turns itself off when its tool is missing, reports green on a tree it
  never checked (the same class as B1).
- **Evidence:** .handoff/HISTORY.md (burst 3, G-A B3); .handoff/evidence/U4-GAB3-teeth.log, U4-GAB3r2-teeth.log
  (gitignored run logs).
- **Law:** law 4; suite law "Fail closed on every unverified state".
- **Gate:** test/types.exports.test.mjs, test/types/consumer.local.mjs (tsc; LOCAL ONLY, outside the npm test glob,
  fails without tsc -- not a CI gate), test/spec.test.mjs (teeth M04..M32), and the
  import globals check (C-32) in test/import.test.mjs.
- **Reopens with:** a type gate moved outside the glob, or a test that can pass without running its tool.

### B4. U3 E1: three fail-open input paths in the engine port *(FOUND 2026-11-24, U3 review r1; FIXED r2)*
- **What happened:** review r1 REJECTED 3 LITERAL fail-opens in ABGate.js (rung E1): a stale gate-file module cache
  against a fresh lane-sha256, and runGate options and gate-spec keys read through the prototype. Fixed in r2 with no
  spec change (SPEC addendum A3): the gate file is imported by content hash (`?sha256=<laneSha>`) so lane-sha256 names
  the spec that ran; runGate options and every gate-spec object must be plain objects (own keys only; prototype /
  Symbol keys -> STOP CLI / STOP HARNESS).
- **Root cause:** an import cache keyed by path let the lane sha and the code that ran differ; own-key reads were not
  enforced on caller-supplied objects.
- **Evidence:** .handoff/HISTORY.md (burst 2, U3); .handoff/lite-ab-gate/SPEC.md addendum A3; .handoff/evidence/
  U3-*.log and U3r2-*.log (gitignored run logs).
- **Law:** law 4; suite law "Options: a PLAIN object only".
- **Gate:** test/spec.test.mjs ('defineGate: every object must be plain ...' and 'runGate: non-plain options ...') for
  the two prototype paths; the content-hash import has no standing test yet (one-off check (1) plus its must-fail on
  step copy ed6c1190 in .handoff/evidence/U3r2-targets.log).
- **Reopens with:** a new input path that reads through the prototype, or an import that the content hash does not cover.

### B5. U4-E2: the torture check lacked an isolating control, an independent baseline floor and a measured window *(FOUND 2026-11-24, U4-E2 review r1; FIXED r2)*
- **What happened:** review r1 REJECTED 3 LITERAL findings in the rung E2 torture: the end TF check had no isolating
  control; the baseline floor `> 0` was not independent; and a -1 sentinel was read as 0 B. r2 APPROVED. Only these
  three findings are recorded in HISTORY; the fix detail is in the r2 logs.
- **Root cause:** each check could pass without the thing it names being measured (a sentinel read as a clean 0).
- **Evidence:** .handoff/HISTORY.md (burst 2, U4-E2); .handoff/evidence/U4E2r2-*.log (gitignored run logs).
- **Law:** law 3 and law 4.
- **Gate:** test/torture.mjs (T1 controls: boxed, tool-deopt, frozen-loop must read red).
- **Reopens with:** a new torture row without a control that fails on that row alone.

### B6. U2 r1: mask.mjs masked an all-NaN run equal and over-masked the PROV grammar *(FOUND 2026-11-24, U2 review r1; FIXED in the literal fix round, re-review APPROVED)*
- **What happened:** review r1 REJECTED the golden mask (test/fixtures/golden/mask.mjs): an all-NaN run and three PROV
  mutants masked equal to the golden. Fixed: mask.mjs masks values only, non-finite values and PROV grammar stay
  visible; mask teeth 18 / 18 per U2-GA-fix1.log.
- **Root cause:** a mask that hides too much turns a comparison into one that cannot see NaN or a broken PROV line
  (null is not zero).
- **Evidence:** .handoff/HISTORY.md (burst 1, U2); .handoff/COMMIT_MSG-U2.txt; .handoff/evidence/
  U2-GA-mask-teeth.log (r1 run, 14 cases), U2-GA-fix1.log (fix round, 18 / 18 incl. all-NaN + 3 PROV rows; mask.mjs
  3bce8fbe -> dadc6cfc) (gitignored). Details of the r1 findings beyond these two are not recorded in HISTORY.
- **Law:** law 4; suite law "Fail closed on every unverified state".
- **Gate:** none yet as a standing test: the 18-row mask teeth run is one-off (U2-GA-fix1.log);
  test/parity.proto.test.mjs has no NaN / PROV row.
- **Reopens with:** a new value kind or line the mask hides without a mutant that differs.

### B7. U5 r1: judgeSpec / verdictOf read options through the prototype chain, so Object.prototype.dialect flipped the CLI judge to legacy *(FOUND 2026-11-25, U5 review r1; FIXED r2)*
- **What happened:** review r1 REJECTED 1 LITERAL fail-open in the J1 judge: the dialect key was read through the
  prototype, so `Object.prototype.dialect` made the CLI judge run the legacy dialect (which skips the 4 tool-only
  checks, C-27). r2 APPROVED (937a15a5).
- **Root cause:** own-key reads were not enforced on the judge's options (the same class as B4).
- **Evidence:** .handoff/HISTORY.md (burst 4, U5); .handoff/evidence/U5r2-diff.log,
  U5r2-parity-abgate.log, U5r2-teeth-preFix.log (gitignored).
- **Law:** law 4; suite law "Options: a PLAIN object only".
- **Gate:** test/parity.abgate.test.mjs 'r2 own keys only: a polluted Object.prototype.dialect never flips the tool
  dialect to legacy (C-27 / C-33)' (must-fail: U5r2-teeth-preFix.log).
- **Reopens with:** another judge input read through the prototype.

### B8. U6 r1: `ran === total` in the untimed selftest had no must-fail control *(FOUND 2026-11-25, U6 review r1; FIXED r2)*
- **What happened:** review r1 REJECTED 1 LITERAL: the --selftest-untimed check that every row ran (`ran === total`)
  had no control that fails on that check alone. r2 APPROVED (d4991c39).
- **Root cause:** a completeness check with no must-fail control could pass without counting anything.
- **Evidence:** .handoff/HISTORY.md (burst 4, U6); .handoff/evidence/U6r2-teeth.log,
  U6r2-test.log (gitignored).
- **Law:** law 4 (every checker row has a control that fails on that row alone).
- **Gate:** test/selftest.untimed.test.mjs 'ran === total must-fail: a build that drops one untimed row (allocBop)
  reads "ran 66 of 67 cases -> FAIL", exit 1' (must-fail: U6r2-teeth.log; it is the killer of the test/mutants.json
  ran === total mutant).
- **Reopens with:** a selftest count or completeness check added without its own must-fail.

### B9. U7: 4 RAW / WARM AB gaps in the J1 judge, 3 confirmed fail-opens plus the WARM AB / A rule *(FOUND 2026-11-25, U7; ruled C-34 / A7; status: FIXED by U5b retry 2, burst 7, review r1 APPROVED, commit f6ac483; retry r1 had been REJECTED DESIGN (C-47), diff parked .handoff/rejected/U5b2)*
- **What happened:** the U7 coder found, and the U7 reviewer confirmed, 4 gaps in the J1 judge: RAW AB missing with
  reps differing; a non-numeric RAW value; RAW AB present with equal reps (3 confirmed fail-opens); and the WARM AB / A
  rule, which the maintainer ruled in Q-WARMAB (a) "WARM mirrors AB". C-34: in the tool dialect the AB column rule
  of C-11 holds on RESULT, RAW and WARM, RAW AB has exactly K values, every RAW value parses as a finite number; a
  violation -> NO VERDICT (code 2).
- **Root cause:** the AB rule was checked on the RESULT line only, and there only as C-11 lane cleanliness (a reported lane got a NOT-CLEAN label that never reaches the verdict, B11 / C-47); RAW and WARM were not held to it, and RAW values
  were not required to be numeric.
- **Evidence:** .handoff/HISTORY.md (burst 4, U7); .handoff/lite-ab-gate/SPEC.md C-34, addendum A7.
- **Law:** law 4; suite law "null is not zero".
- **Gate:** test/judge.extra.test.mjs: 14 C-34 rows (49 rows in all: 8 U7 + 14 C-34 + 6 C-42 + 16 C-47 + 5 C-50, plus 4 C-11
  REPORTED-label API tests, per .handoff/COMMIT_MSG-U5b3.txt); test/mutants.json C-34 (8 mutants; 63 / 63 killed per the
  same message). Review r1 (.handoff/overlay-U5b3/REVIEW-r1.md) reran the head judge.extra against base d4991c39: 43 of 56
  tests red = 39 rows (all 14 C-34, the 5 C-42 and 15 C-47 violation rows, all 5 C-50) + the 4 REPORTED-label tests; the 8
  U7 rows and the C-42 / C-47 controls green (FILL6 review re-run; r1's split "6 C-42 + 13 C-34" mis-partitions the same 43). Commit f6ac483.
- **Reopens with:** a RAW / WARM shape the C-34 rule does not reject reopens it.

### B10. U5b r1: a REPORTED lane with unparsed or duplicated RESULT reps skipped the C-34 AB rule and read PASS *(FOUND 2026-11-25 burst 5, U5b review r1 DESIGN; ruled C-42 / SPEC A9; FIXED by U5b retry 2, burst 7, review r1 APPROVED, commit f6ac483)*
- **What happened:** review r1 REJECTED the U5b diff (head ABGate.js 2205b4e3). A lane with exactly one RESULT whose reps
  cannot be parsed (`reps=A:4,B:1,AB:1x`, or reps printed twice) got differ = null, so the RAW / WARM AB rule was never
  checked; the verdict read PASS (code 0) even with RAW AB= and WARM AB/A= on that lane (reviewer probes P1, P1b, P1c).
  The coder's comment "already NO VERDICT / NOT-CLEAN there" held only for GATED lanes. Also 1 LITERAL: no row printed
  AB twice, so 2 mutants survived (test-only). The maintainer ruled C-42: run shape NO VERDICT on ANY lane.
- **Root cause:** a REPORTED lane's NOT-CLEAN label never reaches the verdict; a check that only labels a reported lane
  is fail-open (C-14, null is not zero).
- **Evidence:** .handoff/rejected/U5b.restored-1795635615114/REVIEW-r1.md (the parked U5b diff, also named .handoff/rejected/U5b in HISTORY);
  .handoff/lite-ab-gate/SPEC.md C-42, addendum A9; .handoff/HISTORY.md (burst 5).
- **Law:** law 4; suite law "null is not zero".
- **Gate:** test/judge.extra.test.mjs: 6 C-42 rows (incl. the no-reps-field row the r1 LITERAL asked for); test/mutants.json
  C-42 (5 mutants, incl. C42e; 63 / 63 killed per .handoff/COMMIT_MSG-U5b3.txt). The 2 C-42 judge.rows / selftest expectations
  moved from "(gated lane not clean)" to "(run shape)" are re-pinned oracle edits (reviewed). Review r1
  (.handoff/overlay-U5b3/REVIEW-r1.md): the 5 C-42 violation rows red on d4991c39, the C-42 control green. Commit f6ac483.
- **Reopens with:** a reps shape the C-42 rule does not reject reopens it.

### B11. U5b retry r1: RESULT ab / B/AB / wordAB / bop AB columns unchecked on REPORTED lanes (two PASS probes) *(FOUND 2026-11-25 burst 6, U5b retry review r1 DESIGN; ruled C-47 / SPEC A12; FIXED by U5b retry 2, burst 7, review r1 APPROVED, commit f6ac483)*
- **What happened:** review r1 of the retry (head ABGate.js 9156bd9a) REJECTED DESIGN. The C-34 AB rule was enforced on a
  REPORTED lane for RAW and WARM but not for RESULT. Probe (a): y:r reps=A:4,B:1,AB:1 with RESULT ab / B/AB / wordAB =
  n/a and no AB entry in bop; probe (b): y:r equal reps but RESULT carrying ab / B/AB / wordAB values. Both read
  `VERDICT PASS gated=1/1` code 0; only the `reported` label said NOT-CLEAN. The same RESULT on the gated lane read NO
  VERDICT. B9's wording ("checked on the RESULT line only") read the other way, so the reviewer asked for a ruling;
  the maintainer ruled C-47: run shape NO VERDICT on any lane. Also 1 LITERAL (no row with a RESULT lacking a reps
  field; reviewer mutant R1 survived 100 / 100) and nits (mutant R2; Number() reps compare; d.ts / CHANGELOG omit C-34 / C-42).
- **Root cause:** same mechanism as B10: a reported lane's NOT-CLEAN label never reaches the verdict. Lesson: the retry fixed the instance (unparsed reps, C-42) but not the class: any reported-lane line-family check
  that only labels is fail-open. When a check is added for one line family, sweep every other family the same rule names
  (RESULT, RAW, WARM, bop) on reported lanes before submitting.
  In retry 2 the coder's own B11 sweep found two more such gaps: the RESULT reps AB part (ruled C-50, fixed in the same
  unit) and RESULT grammar (ab / B/AB not finite, wordAB, bop printed twice; ruled C-51, unit U5c), both still
  label-only on reported lanes.
- **Evidence:** .handoff/rejected/U5b2/REVIEW-r1.md (diff parked in .handoff/rejected/U5b2); .handoff/lite-ab-gate/SPEC.md
  C-47, addendum A12.
- **Law:** law 4; suite law "null is not zero".
- **Gate:** test/judge.extra.test.mjs: 16 C-47 rows and 5 C-50 rows (law-8 boundaries on the AB-entry count and AB:n = B +- 1),
  plus the 4 C-11 REPORTED-label API tests; test/mutants.json C-47 (11 mutants, C47a..k) and C-50 (3, C50a..c); 63 / 63
  killed, per .handoff/COMMIT_MSG-U5b3.txt; re-pins: 3 C-47 + 3 C-50 judge.rows / selftest judgeRows rows, (gated lane not
  clean) -> (run shape). Review r1 (.handoff/overlay-U5b3/REVIEW-r1.md): the 15 C-47 violation rows, all 5 C-50 rows and the 4
  REPORTED-label tests red on d4991c39 (the C-47 control green); 60 fail-open probes ({y:r, y:g} x 30 conditions) all in scope fail closed. Open there: the C-51
  leads (y:r PASS with a label only) go to U5c.
  U5c (burst 7; review r1 REJECTED 2 LITERAL, r2 APPROVED ae062f12; commit f6ac483) closed the C-51 leads with C-40 / C-41 / C-51 / C-54 / C-55 / C-56:
  test/judge.extra.test.mjs 115 rows (asserted at :340) + 7 label tests (:359-:427) + the real-log row (:440); test/mutants.json 122 mutants, all killed (122 entries counted in the file; kill log
  .handoff/evidence/U5c4-mutants.log); 16 gated re-pins with U5b3.
- **Reopens with:** a line family on a reported lane that still only labels reopens it (C-51 grammar is U5c's).

### B12. U9 B1: review findings on bench/reproof.mjs (r1: 3 fail-opens + 2 gate-teeth LITERAL; r2: 1 fail-open; r3: 2-line round) *(FOUND 2026-11-25 burst 5, U9 B1 review r1 / r2; FIXED r3, commit 224bf19)*
- **What happened:** the U9 B1 coder delivered the C-23 re-proof probe (91 deterministic rows, mutation harness 62 / 62).
  Review r1 REJECTED 5 LITERAL: three fail-opens (mixed Node versions, a missing harness line excluded silently, an
  unenforced attempt budget), fixture symmetry (asymmetric G1-only / P1-only rows were missing), and 16 judge guards
  without rows (gate teeth). r2 REJECTED 1 LITERAL fail-open: a cross-hold B/AB check had been removed as "dead code".
  r3 APPROVED after a 2-line round. The per-finding review text is NOT on disk (overlay-U9B1 holds head-r1 / head-r2
  code only, no review notes); the above is what HISTORY.md and COMMIT_MSG-U9B1.txt state, plus the overlay-U9B1 head-r1 / head-r2 test diff for the asymmetric rows.
- **Root cause:** not recorded beyond the finding names above.
- **Evidence:** .handoff/HISTORY.md (burst 5, U9 B1); .handoff/COMMIT_MSG-U9B1.txt; .handoff/evidence/U9-B1/ (gitignored run logs); .handoff/overlay-U9B1 head-r1 vs head-r2 test/reproof.judge.test.mjs (G1-only / P1-only rows first appear in head-r2).
- **Law:** law 4 (a guard needs a row that fails on it alone).
- **Gate:** test/reproof.judge.test.mjs (91 deterministic rows on judgeHolds in bench/reproof.mjs; npm test); the judge mutation harness (62 / 62 per COMMIT_MSG-U9B1.txt) is a one-off run (.handoff/evidence/U9-B1/task4-judge-mutants*.log), not a standing test.
- **Reopens with:** a judge guard in bench/reproof.mjs with no row that fails on it alone.

### B13. FILL5: the runner-identity guard `: "${ImageOS:?unset}"` could be satisfied ahead of itself by five routes; the docs.template test pinned only the guard line *(FOUND 2026-11-25 burst 7, FILL5 review r1 + r2, both REJECTED; ruled C-52 / C-53; parked .handoff/rejected/FILL5; status: FIXED by the FILL5 retry, burst 8 (r3 REJECTED 5 LITERAL, fix round APPROVED))*
- **What happened:** the guard in templates/ab.yml and the dogfood .github/workflows/ab.yml (`: "${ImageOS:?unset}"`) is the
  runner-identity check. FILL3 review r1 (nit 3, FILL5's goal) found route (1) and review of the FILL5 test-only diff
  (test/docs.template.test.mjs) found routes (2)-(5): five routes that set
  ImageOS before the guard reads it while the pinned guard line stays intact: (1) another line before the guard in the
  run block (e.g. `ImageOS="${ImageOS:-unknown}"`); (2) an `ImageOS:` key in the step env after a blank or comment line
  (the env scan stopped there; a YAML comment does not end a mapping); (3) an earlier step writing `ImageOS=x` to
  $GITHUB_ENV; (4) a job-level or top-level `env:`; (5) job `container:` (its own env or image ENV) or `runs-on:
  self-hosted`. r1 and r2 each REJECTED (2 LITERAL + 1 DESIGN each). The maintainer ruled C-52 (pin the job env key set,
  fail any top-level env) and C-53 (pin the ab job key set and `runs-on: ${{ matrix.os }}`).
- **Root cause:** the test pinned the single guard line, not what can reach that line's value; an identity guard is only
  as strong as everything that can set the variable it reads.
- **Evidence:** .handoff/rejected/FILL5/REVIEW.md (r1 + r2; r2 verified 66 / 66, each mutant killed by its own check alone;
  unverified there: GitHub's parser on escaped / explicit-key YAML forms, and container env reaching run: steps);
  .handoff/lite-ab-gate/SPEC.md C-52, C-53, addenda A15, A16.
- **Law:** law 4 (a guard needs a control that fails on it alone); law 7 (a runner whose identity is not proven is STOP, not host evidence).
- **Fix (FILL5 retry, burst 8, 2026-11-26):** r3 REJECTED 5 LITERAL: 12 of 16 PyYAML probes passed (quoted step keys, a
  column-0 comment ending a step scan, an unnamed first step, bare CR / NEL line breaks, a quoted defaults.run.shell; plus a jobs-list row with no control (r3 blocker 5)). The fix round was APPROVED: 14 of 16 probes fail closed, 2 inert (max-parallel, a P16 matrix
  container). Outside B13 (B2's class; B2 reopened): P99, a quoted "continue-on-error": true on the selftest step (the old failclosed regex
  rows match unquoted keys only); ruled C-57 (A20, Q-STEPKEYS (a): pin every step's key set), implementing unit FILL7.
  Lesson (r3): a YAML line model fails open wherever YAML's grammar is wider than the model (quoted keys, CR / NEL,
  comments); pin exact key sets and bytes rather than deny-listing forms.
- **Gate:** test/docs.template.test.mjs 6edd3c6f: 13 checks, 60 mutants (M1..M60; 96 since FILL9), 80 tests in the file, 5 controls (3 from FILL5: :624, :634, :643); npm test
  542 / 542 on HEAD + that file (.handoff/overlay-FILL5b/npm-test-head-r2.log). M55..M60 each fail exactly the failclosed
  check (REVIEW-r3b.md). The "13 checks / 37 mutants" count in B2 above is updated (60 here; 96 after FILL9, see B2).
- **Evidence (fix):** .handoff/overlay-FILL5b/REVIEW-r3.md, REVIEW-r3b.md (r1 / r2 text: REVIEW-r1r2.md).
- **Reopens with:** a sixth route to ImageOS ahead of the guard reopens it.

### B14. U5c sweep: the RESULT grammar class (unknown, out-of-order or duplicated RESULT fields, 310-digit and non-finite numerics) *(FOUND 2026-11-25 burst 7, U5c coder sweeps; ruled C-54 / C-55 / C-56 (C-51 came from the U5b retry 2 sweep, A15); FIXED by U5c, review r1 REJECTED 2 LITERAL, r2 APPROVED, commit f6ac483)*
- **What happened:** after B11 the coder ran two sweep loops over the RESULT line before review: sweep 1 found the
  gaps behind C-54 (printed word vs the word B/A reads; B/A, aa, slow, A, B, B-A in NUM_RE grammar; win / spin integers; the (gated) / (reported) tag) and C-55 (negative bop value is grammar,
  Infinity stays the ALLOC label); sweep 2 found unknown / out-of-order fields and 310-digit numerics still passing, the last edge, C-56 (RESULT holds exactly the producer's fields, each
  once, in the producer's order; every numeric finite). Each was a reported-lane label-only path: PASS with a NOT-CLEAN
  label. Review r1 REJECTED 2 LITERAL (a forged `ns/op=` token read PASS; 5 reviewer mutants survived: -0.0001 bop,
  word over NaN B/A, partial NaN, two VOID tails, -Infinity bop); r2 APPROVED (ae062f12).
- **Root cause:** same mechanism as B10 / B11 (a reported lane's label never reaches the verdict); the fix was to
  sweep every field of the family, not the instance (B11 lesson applied: two sweep loops before review).
- **Evidence:** .handoff/HISTORY.md (burst 7, U5c); .handoff/evidence/U5c*-*.log (U5c4-killers.log, U5c4-npm-test.log);
  SPEC C-51, C-54, C-55, C-56, addenda A18, A19.
- **Law:** law 4; suite law "null is not zero".
- **Gate:** test/judge.extra.test.mjs (115 rows at :340, 7 label tests :359-:427, the real-log row :440);
  test/mutants.json 122 mutants, all killed by test/mutants.test.mjs (DETERMINISTIC, npm test; U5c4-npm-test.log 516 / 516), incl. 6 u5c-review mutants (the 5 r1 survivors + B1-nsopKeyed), each with its own row (U5c4-killers.log).
- **Reopens with:** a RESULT field or value shape the C-51 / C-54..C-56 grammar accepts that the producer cannot print.

### B15. The first local timed dogfood --selftest was red on 2 rows (ab-drift: equal reps, no AB; warm-skew: the injection deopts AA) *(FOUND 2026-11-26 burst 8, U8 B1 A1 run; diagnosed + ruled C-62 / SPEC A23 burst 9; status: FIXED by B15 (C-62), burst 9, review APPROVED)*
- **What happened:** the timed `examples/ab.gate.mjs --selftest` (quiet-lock --strict, QUIET) read `SELFTEST 2 FAIL` on
  f839f311 and on the pre-U9E build 2ffb7147 alike (pre-existing). `ab-drift null K=3`: marker VOID REPS-DRIFT ABSENT.
  `warm-skew null K=1`: `VOID AA-DRIFT` PRESENT. The U8 TASK 0 discovery run and A1 had stayed PENDING since burst 5,
  so the rows were built and reviewed against the prototype's lane, not this example's.
- **Root cause:** (ab-drift, structural) the first gated lane `null` has A = B, so both columns size to the reps cap
  (256) on any host; C-11 then drops AB and the REPS-DRIFT check never runs. The prototype passed because its first
  gated lane had reps A:256,B:8. (warm-skew) `__labWarm[0]` is 0 through the oracle pass, TF, warm rounds, sizing and
  settle, so AA is TF-compiled with the spin arm never run; round 0 deopts AA (VOID NOT-TF AA#0..2) and the counted
  round runs below TF (aa 5.934 on f839f311). The row checked only AA-DRIFT absent, so the NOT-TF went unseen.
  Mechanism (plan-B15 TASK 0 --trace-deopt probe, B15-probe-warmskew.log): 6 bailouts of AA's `run` / `kInto` between
  SETTLE and WINDOW, reason "Insufficient type feedback for generic named access"; the clean probe reads 0
  (B15-probe-clean.log). C-62 (3): the prime alone read counted AA 1.02-1.08 (PRELIMINARY: 2026-11-26, load1 15.28 / 14.29, node v26.8.2, Darwin arm64, 2 runs K=1 + K=3, scratch 32a8ebac; B15-probe-prime-K1.log, B15-probe-prime-K3.log), so every column of
  the warm-skew child carries one guard of the same shape, only AA's reading `__labWarm` (maintainer Q-WARMSKEW-GUARD (a)).
  Second cause (C-62 (4), maintainer Q-WARMSKEW-K (a)): single-sample K=1 noise; the first counted round after the skew
  round reads high (1.0667 / 1.0305 in B15-A3-warmskew-K3-r1.log / -r2.log), so the row runs K = 3.
- **Evidence:** .handoff/evidence/burst8-A1-selftest-strict-r2.log, burst8-diag-preU9E-selftest-strict.log;
  .handoff/lite-ab-gate/plan-B15-v1.md; research/timing-ab/r1/logs/fix3-selftest.log:70, hold-selftest.log:70.
  Hosted: no hosted run of this tool's selftest exists (I4 / X4 are LiteBisect logs) -- UNKNOWN.
- **Law:** law 4 (a must-fail row whose precondition never holds is a control that fails open); law 5. Process
  lesson: a PENDING timed discovery run is a blocker for the units built on it, not a footnote.
- **Gate:** the timed selftest rows `ab-drift` / `warm-skew` (STATISTICAL tier, run under quiet-lock --strict; C-62:
  ab-drift forces B's reps when equal; warm-skew primes AA before TF and requires VOID NOT-TF absent too). Measured
  on 616d91c3 (K=1 row; superseded by C-62 (4)): `SELFTEST ran 78 of 78` / `SELFTEST all ok` (2026-11-26, quiet-lock host QUIET load1 1.23, baseline 2.21, node v26.8.2,
  Darwin arm64, 1 run, ABGate.js 616d91c3; burst9-B15-selftest-strict.log, .prov.log). Revert mutants: M1 (no REPS-DRIFT push) / M2 (no
  forced reps) -> marker ABSENT; M3 (no WARM reset) aa 5.325 K1 / 4.838 K3; M4 (no prime) aa 5.507 / 5.433 + NOT-TF; M5 (no
  symmetric guard) aa 1.087 / 1.097 K1, 1.089 K3 -- all RED (quiet-lock QUIET load1 1.45-1.60, node v26.8.2, Darwin arm64,
  1 run each; B15-review-mutants-verdicts.txt); the HEAD control 616d91c3 K=1 itself read aa 1.074 (the A3 kill). A3 on
  1a280a18 (quiet-lock --strict QUIET load1 2.84, 1 run each): counted AA median 1.0007 (r1) and 1.0044 (r2), WARM AA/A
  4.79 / 5.34, tool-bytes 0, no VOID; r3 (QUIET load1 2.07) median 1.0004; the full --selftest on
  1a280a18 (quiet-lock --strict, QUIET load1 2.07, 1 run) reads `SELFTEST ran 78 of 78 (untimed 67, timed 11)` /
  `SELFTEST all ok`, exit 0 (burst9-B15c-selftest-strict.log, .prov.log). M5 is a STATISTICAL catch, not
  DETERMINISTIC. Nit: C-62 (3) has no DETERMINISTIC gate yet (an untimed column-text check is a FILLER).
- **Reopens with:** a selftest row whose injection precondition (differing reps, a TF counted round) is not checked
  by the row itself.

### B16. A lane's workFloor reason could forge a tool VOID kind (ALLOC, SLOW-DEAD, AA-DRIFT, TIER-SETTLE ...) *(FOUND 2026-11-26 burst 8, U8 B1 review r1 nit 3 / coder F1; RULED C-59 / SPEC A21, A26; FIXED by WF1, burst 10)*
- **What happened:** a lane's `workFloor` could return a reason that starts with a tool VOID kind, and the run printed it as
  a `VOID <kind> lane=...` line, indistinguishable from the tool's own marker. The U8 B1 sweep forged `VOID AA-DRIFT`,
  `VOID SLOW-DEAD` and `VOID ALLOC` through an adversarial workFloor (3 FOREIGN findings, exit 1).
- **Root cause:** the workFloor reason check was shape-only ("<KIND> <text>"), applied only at the first non-null
  (start, n) pair, and only after sizing; no check knew the tool's own kinds, and a later pair was never looked at.
- **Evidence:** .handoff/evidence/U8-B1-sweep.log (lines 59-61); .handoff/evidence/C59/ (torture.log, golden-compare.log,
  B3-*.log); .handoff/lite-ab-gate/plan-C59-v1.md; SPEC C-59, A26.
- **Law:** law 4 (the expected value never comes from the thing it checks: a tool VOID kind came from the lane under test); law 5 (the reserved-kind STOP is an outcome defined before the run, never a VOID read after it); law 7 (a lane-spec failure is STOP -> NO VERDICT, never host evidence such as a forged VOID ALLOC); suite law "Fail closed on every unverified state".
- **Gate:** test/workfloor.test.mjs R1-R8 + R2b, R8b, R8c (DETERMINISTIC, npm test: `--oracle-only` or a clock trap, no
  timed number); mutants W1-W6 in test/mutants.json (group C-59, 133 total). WF1 review r1 REJECTED 3 LITERAL gate-teeth
  gaps (uncapped ladder, sweep format check, format regex) -> r2 APPROVED.
- **Reopens with:** a tool VOID kind emitted outside TOOL_VOID_KINDS (R7 reads only pushes whose first literal is a single-quoted kind followed by a space, `voids.push('KIND ...`, concatenated or not; a kind followed by a colon (`'ZZZ: ' + x`), a double-quoted string, a template literal or a variable is a known gap, FILLER).

### B17. The self-busy launcher: the re-proof harness's busy-node rule skipped only its own pid, so both calibration holds read busy-node INVALID at 1-G start *(FOUND 2026-11-26 burst 11, U9 calibration holds; RULED C-67 / SPEC A32, A33, A34; status: FIXED by U9A2 da95e45, burst 12; re-run calibration hold 0 ran burst 13: INVALID on the PIDS outer itself, see B18 (RULED, fix unit U9A3))*
- **What happened:** `bench/reproof.mjs` `busyNodes` and the child PROV busy list skipped only their own pid. Both
  calibration holds read busy-node INVALID at `1-G start`. C-67 (A32) attributes this to a launcher node process (the
  quiet-lock wrapper, the outer's parent). Neither harness wrote a PIDS line, so no pid is confirmed. 311761f (2026-11-25,
  load start 2.90, Node v26.8.2): outer.log `BUSY start []`, with the busy pid only in the 1-G.log PROV start line,
  `JUDGE invalid 1-G start busy-node [11.4 75921 node] quiet-lock quiet`. That hold also read a 3-M VOID (NOT-TF), twin
  t=0.9792 INVALID and G tool-bytes=4320 KILL, `JUDGE hold 0 KILL`. b418c3a (2026-11-26, load start 1.82, Node v26.8.2):
  `JUDGE invalid 1-G start busy-node [10.9 81404 node] quiet-lock quiet`, exit 2, `U9 PENDING valid=0/5 attempts=1`;
  calA.log names it as the only reason.
- **Root cause:** the busy-node rule excluded one pid (its own), not the launcher above it. A launcher node process can read
  >= 10% CPU while it spawns, so a quiet host looked busy at the first child. The C-67 fix settles BOTH the outer's own pid
  and its parent before child 1, intended to cover either candidate for the unlogged pid (the outer was not covered: B18); the new PIDS line names it from now on.
- **Evidence:** .handoff/evidence/U9-cal/hold-0/outer.log, 1-G.log; .handoff/evidence/U9-cal-b418c3a/hold-0/outer.log, 1-G.log;
  .handoff/evidence/U9-B2/calA.log; SPEC C-67 (A32 ruling, A33 / A34 planner + review choices).
- **Fix (U9A2):** before child 1 the outer polls `ps` until its own pid and its parent both read < 10% CPU (COLD: max 10,
  500 ms, cap 60 polls) and writes `PIDS outer=<pid> parent=<ppid>` and `COLD ... settled=yes|no` to outer.log. The
  judge's busy-node rule is unchanged. COLD `settled=no` at the cap -> INVALID; an impossible COLD line -> STOP. SETTLE /
  WINDOW grammar defects in a G / M log now STOP; any SETTLE line in a P log -> STOP (m7 / m8 survivors, named in
  plan-U9A2-v1; no review artifact). A malformed WINDOW line was already STOP at a9a81a5, the only WINDOW change is
  non-numeric tool-bytes KILL -> STOP. Review r1 REJECTED 4 LITERAL (missing controls, one fail-open accepting
  impossible COLD readings); r2 APPROVED.
- **Law:** law 6 (a harness is reviewed before its numbers count) and law 4; none new.
- **Gate:** test/reproof.judge.test.mjs (110 tests; the 13 C6 gates, 3 C5 rows and 3 r2 rows fail on the old harness
  c20ee2d5) and test/reproof.cold.test.mjs (6 tests); DETERMINISTIC tier, `npm test`.
- **Reopens with:** a wrapper or launcher that is not the outer's direct parent, or a busy-node source the PIDS line does
  not name; the change must clear both test files above.

### B18. The C-67 cold settle accepted a first-sample ps reading of 0.0 for the outer, so the outer's own start-up burst read busy-node at child 1 *(FOUND 2026-11-26 burst 13, U9A2 calibration hold 0; RULED C-67 minimum dwell / SPEC A36, A37 (Q-U9-COLDMIN (a)); status: FIXED in the tree by U9A3, burst 14, commit pending)*
- **What happened:** U9A2 calibration hold 0 (b418c3a / ABGate.js 1d4d4255, harness bench/reproof.mjs 396542ec,
  2026-11-26 09:43-09:47Z, load1 1.46, baseline 2.34, QUIET, Node v26.8.2, not counted). outer.log:
  `PIDS outer=89404 parent=89397`, `COLD polls=1 cap=60 interval-ms=500 outer=0 parent=8.5 settled=yes`. The hold exited 2
  INVALID: `JUDGE invalid 1-G start busy-node [11.8 89404 node]` -- the busy pid is the PIDS outer itself. Every other PROV
  list was empty; children exited 0; 3-M VOID 0, G tool-bytes 0 on 6 / 6, 9 SETTLE lines settled=yes.
- **Root cause:** a macOS ps pcpu reading is a decayed average, and a process with no history reads 0.0. REPORTED probe (1 run):
  macOS ps pcpu of a node process 10 ms old reads 0.0; after a 300 ms burst it reads 66.5 at 311 ms, 12.6 at 824 ms, 2.2 at
  1341 ms, 0.5 at 1849 ms, <= 0.2 from ~3 s. The C-67 cold settle accepted the first-sample 0.0 for the outer at poll 1,
  and child 1's PROV read the outer at 11.8 at most 0.11 s later (outer.log DATE 09:43:54.956Z precedes COLD; 1-G.log
  PROV start 09:43:55.067Z); no ps sample exists in between, so whether 11.8 was rising or decaying is unverified.
- **Evidence:** .handoff/evidence/U9-B2/calA2.log; .handoff/evidence/U9-cal-b418c3a-2/hold-0/outer.log, 1-G.log; .handoff/research/u9a2-cold/RESULT.txt (probe, 1 run).
- **Law:** a macOS ps pcpu reading is a decayed average; a sample taken before the process has history (or one single sample) is
  not evidence of cold. Law 4 (the settle accepted a reading that cannot show cold); no new numbered law yet.
- **Gate:** none yet (U9A3 adds it). Ruled 2026-11-26 (maintainer, AskUserQuestion; plan-U9A2-v1 RISK routed it):
  Q-U9-COLDMIN = "(a) Minimum dwell (Recommended)" -- settled only after both pids read < 10 on 2 consecutive polls, the
  first at outer uptime >= 2000 ms (500 ms polls, cap 60 unchanged); parseOuter STOPs on settled=yes with fewer polls
  than that allows; busy-node stays strict on every pid. Not chosen: (b) exempt the PIDS outer + parent from child PROV
  busy lists, (c) both, (d) leave U9 PENDING. Fix unit U9A3. 0 of 8 counted U9 attempts spent (NEXT.md burst 13 state;
  no research/u9 dir exists).
- **Fix (U9A3, burst 14):** bench/reproof.mjs 396542ec -> 88699a64; coldSettle(read, sleep, pids, now) settles on a
  cold PAIR of polls whose first poll is at floor(uptime ms) >= 2000; COLD line `... dwell-ms=2000 pair-ms=<int>
  prev-outer= prev-parent= outer= parent= settled=`; parseOuter STOPs on the old grammar, polls outside 2..60, dwell-ms
  != 2000, pair-ms < (polls-2) x 500, settled disagreeing with the 4 readings. Review r1 REJECTED 3 LITERAL -> r2
  APPROVED. Calibration hold 0 -3 (2026-11-26 16:28-16:31Z, QUIET load1 2.71, baseline 2.34, Node v26.8.2, 1 run, not
  counted): COLD polls=6 pair-ms=2154 settled=yes; every PROV busy list empty (the cold part of plan ASSERTION 7' PASS);
  the hold itself read KILL on r(B/AB), see C2.
- **Gate:** test/reproof.cold.test.mjs H2-H5, H7-H10 and test/reproof.judge.test.mjs J1, J2 + 7 migrated rows (red on
  396542ec); the burst-13 outer.log lines are a literal must-fail (H7: malformed -> STOP).
- **Reopens with:** a calibration or counted hold whose PROV busy list holds a PIDS pid after a settled COLD line; a
  non-macOS host whose ps pcpu is not a decayed average. Must clear both reproof test files.

### B19. FX-4A: the judge trusted the SETTLE line's own settled= word, so three SETTLE lines the producer cannot print read PASS *(FOUND 2026-11-30 burst 21, FX-4A review r1 DESIGN; RULED Q-FX4-SETTLEOK (a) + Q-FX4-STRAY (a), SPEC C-84 / A45; retry r2 burst 22 REJECTED (gate teeth: 1 LITERAL + 1 DESIGN), RULED Q-FX4-CTLSTRAY (a) + Q-FX4-WSHEAD (a), A46, parked .handoff/rejected/FX4A; status: FIXED in the tree 2026-11-30 burst 23 (retry 2 APPROVED, ABGate.js e3988a7e; mutants fx4a-judge 41), committed 502fcaa)*
- **What happened:** FX-4A B1 (ABGate.js 3e09ff14) parsed `SETTLE lane=<id> passes=<n> pass-bytes=<v,..> settled=yes|no`
  and accepted any settled= word whose field grammar parsed: `passes=1 pass-bytes=500 settled=yes`, `passes=2
  pass-bytes=0,0 settled=yes` and `passes=4 pass-bytes=1,1,1,0 settled=yes` read PASS; plus passes was unbounded and a
  frozen name repeated inside transform= was not refused (2 LITERAL). The retry (e3988a7e) checks it: settled=yes iff only
  the last pass reads '0'; settled=no iff passes=3 and none reads '0'; passes 1..3; off-grammar or pre-PROV-start SETTLE /
  WINDOW lines are run shape. Retry r2 review: REJECTED, one LITERAL (no row kills the `(?: |$)` separator after
  lane=<id>: a lane whose only SETTLE / WINDOW line has a TAB after its id would read PASS under that mutant) and one
  DESIGN (the `CONTROL foo` other-line comparator had no killing row; ruled Q-FX4-CTLSTRAY (a), A46: refuse it, pin
  it with rows on both sides). Retry 2 (tests only, engine unchanged) added the 2 TAB-after-lane=<id> STRAY rows,
  `CONTROL foo` -> 2 and its `CONTROL<TAB>foo` -> 0 control; every new non-control row is red on e1bfb474, the mutants
  dropping `(?: |$)` and `|| ctl.length !== ctlOk` are each killed by their rows only; review retry 2 APPROVED.
  B2 (the fx4a-judge mutant group) review r1 REJECTED 9 LITERAL: anchor drops in SETTLE_RE / WINDOW_RE / CONTROL_RE /
  FROZEN_RE, the TIER-SETTLE kind test and a kind-only VOIDXCHK compare each survived (6 anchor drops the full suite
  minus mutants.test, 915 tests; the FROZEN_RE live-tail drop and the other 2 the judge.fx4 file, where they read PASS);
  9 FX4A-G rows + 9 mutants added and X4i split into X4i1 / X4i2 (31 -> 41, tests only), r2 APPROVED.
- **Root cause:** the judge checked a self-describing line's grammar, not its self-consistency against the producer's own
  rule (tierSettle ABGate.js:788-793, SETTLE print :895): a word the line states about its own numbers is a claim, and law
  4 says the expected value never comes from the thing it checks. The second round is law 8 per comparator again (D4):
  each new regex part needs its own killing row.
- **Evidence:** .handoff/HISTORY.md burst 21 + burst 22 + burst 23; .handoff/fx4/ (r1) and .handoff/fx4/r2/ (census, mocks,
  review probe); .handoff/fx4/rt2/ and .handoff/fx4/b2/ (burst 23 reviews); SPEC A45, A46.
- **Law:** none new (laws 4 and 8; C-75 self-consistency).
- **Gate:** test/judge.fx4.test.mjs 85 rows (3 builder controls, A1 40, A2 2, FX-4A retry sections A-G 40) +
  test/judge.fx4.retention.test.mjs; mutants group fx4a-judge (41, all killed; declared text-only / equivalent skips
  listed in test/mutants.json note).
- **Reopens with:** a producer SETTLE / WINDOW / CONTROL line whose words the judge accepts without re-deriving them from
  the line's own numbers.

## C. Measurements (this package's own runs on ABGate.js)

Placement: the U9D numbers below were measured on ABGate.js d4991c39 (frozen copy of HEAD 224bf19), so they are section C,
not X.

### C1. U9D: the C-43 `tool-bytes=4320` on `bounds:1e5:1e5` is lane-kernel JIT bytes, and AB copies tier `boundsInto` up at their 4th call *(FOUND 2026-11-25 burst 6, U9D probe; RULED C-48 / C-49; status: FIXED by U9E B1 fc90801 + B2 / B3 gates, burst 9; the frozen-G calibration re-run was done; U9 PASS 2026-11-27, see Re-proof result)*
- **What happened:** G (ABGate.js d4991c39) printed `WINDOW lane=bounds:1e5:1e5 tool-bytes=4320` in the calibration run
  (toy lanes 0). The probe split it: 4320 B = 8 synchronous TurboFan compiles of 8 distinct `boundsInto` SFIs (LiteOhlc
  Ohlc.js, the lane's non-inlined callee; 8 of the 12 A-family copies) inside the window, mean 540 B each; tool 0 B. The
  lane alone reads 7968 (the same 8 plus one Maglev compile of Node's lazy `globalThis.performance` getter, which is on
  the timedRounds clock path and so tool-owned, <= 144 B). K=21 also read 7968 (one-time, not per round). Side finding:
  AB copies (reps 1) compile `boundsInto` in their 4th call: RAW AB rounds 1-2 read 1.31-1.47 against about 1.15
  settled, and round 3 reads 107-128x (a 1.2-1.8 ms synchronous compile inside AB's clock span) in b-g2 / b-k21 /
  b-trace / b-all-trace and in the calibration hold-0 G, M, P runs; flat after the DRY / PRECENSUS passes.
  Provenance (FINDING.md): darwin arm64 Apple M4 Pro, node v26.8.2 (v8 14.6.202.34-node.28), 2026-11-25 19:43-19:53 UTC,
  G's REQUIRED_FLAGS, runs through quiet-lock (not --strict): p1 / batch1 / batch2 started QUIET (load1 2.53 / 2.12 /
  1.65, baseline 2.21); p0 QUIET (load1 2.64); empty.mjs ran without the lock at load1 3.2-4.4 (PRELIMINARY, byte counts
  only). Byte counts are host-independent. The probe timed nothing on purpose; the RAW AB round ratios are incidental
  RAW lines of non-strict runs (PRELIMINARY), read from the logs the FINDING names, not re-run here: b-g2 / b-k21 /
  b-trace / b-all-trace (window above) and the U9 calibration hold-0 G, M, P runs (.handoff/evidence/U9-cal/hold-0/, from
  2026-11-25 06:47 UTC; 1-G.log PROV load1 2.90, busy-node [11.4 75921 node]).
- **Root cause:** G brings each entry's `run` to TurboFan and checks `run`'s tier at the window edges, but not its
  non-inlined callees; the NOT-TF check cannot see a callee tier-up inside the window.
- **Evidence:** .handoff/research/U9D/FINDING.md and its logs/ (harness review r1 REJECTED LITERAL, r2 APPROVED at
  40309b36); .handoff/lite-ab-gate/plan-U9E-v1.md; SPEC C-43, C-48, C-49, addenda A13, A14.
- **Law:** law 3 (a TF entry is not a TF path; an allocation gate must be able to see the box). Ruled mechanism: C-48
  (untimed settle passes before the window until one reads exactly 0 B, cap 3, else VOID TIER-SETTLE; the C-36 / C-43 KILL
  on tool-bytes > 0 stands; the `performance` read hoisted to a module const); C-49 (the injections no-settle and
  settle-void are torture-only, out of the timed --selftest list).
- **Fix:** U9E B1 (fc90801): runLane runs up to 3 untimed settle passes before the GC window until one reads exactly 0 B,
  else VOID TIER-SETTLE; `SETTLE lane=<id> passes=<n> pass-bytes=<v,..> settled=yes|no`; the `performance` read is a
  module const. A 0 B window needs settled callee tiers: a TF entry is not a TF path (law 3).
- **Gate:** `npm run torture` (DETERMINISTIC, in npm run verify) T-SETTLE on the frozen-only R1-shaped lane `bounds:1e5:1e5` (test/fixtures/settle/r1-frozen.gate.mjs,
  K=3; settled=yes, only the last pass 0, WINDOW tool-bytes 0) with the must-fail `no-settle` control, a `settle-void` row
  and T2b (burst9-U9EB2-torture-r3.log; node >= 26, C-31); test/settle.test.mjs; 5 C-48 mutants in test/mutants.json (127
  total, burst9-U9EB3-mutants-r2.log); judge.extra TIER-SETTLE rows; test/hotbody.parity.test.mjs (DETERMINISTIC, npm test;
  burst9-U9EB3-npmtest-r2.log).
- **Re-proof result (2026-11-27 burst 16; STATISTICAL, local, one run of 5 holds):** U9 PASS valid=5/5 attempts=5 on the frozen G b418c3a / ABGate.js 1d4d4255 vs frozen ab-proto 74f1a3d4 (harness bench/reproof.mjs 1d8173fd), one `quiet-lock run --strict` per hold, 07:34-07:50Z, QUIET at every start, darwin arm64 Apple M4 Pro 12 cores, Node 26 (.handoff/COMMIT_MSG-U9B2.txt). Median r(B/A): bounds:1e5:1e3 0.9944, bounds:1e5:1e5 1.0044, null:1e5:1e3 0.9975, inside the pre-registered C-36 bands; per-hold r 0.9857 to 1.0167; twin t 0.9903 to 1.0262; must-fail mutant median r' 1.0444 / 1.0378 / 1.0410. Log: research/u9/judge.log. The U9E part of this entry is closed.
- **Reopens with:** a callee tier-up inside the window on a settled lane reopens it (the frozen-G calibration re-run condition is met by the U9 PASS above).
### C2. Calibration hold 0 on G b418c3a reads r(B/AB) 1.075-1.093 on bounds:1e5:1e5 in 3 of 3 runs: a per-hold band KILL *(FOUND 2026-11-26 burst 14, U9A3 calibration hold 0 -3; RULED Q-U9-ABBAND (a) diagnose first, SPEC C-68 / A38; DIAGNOSED 2026-11-26 burst 15, research unit U9F; RULED Q-U9F-BAND (a), SPEC C-69 / A39; R3 repeat NOT REPRODUCED 2026-11-27 burst 16, hoist attribution UNCONFIRMED; RE-RULED Q-U9A4-R3B REPORTED, mechanism open, SPEC C-69 / A40; status: FIXED by U9A4 (cbece6d))*
- **What happened:** calibration hold 0 -3 (G = frozen b418c3a / ABGate.js 1d4d4255, harness 88699a64, 2026-11-26
  16:28-16:31Z, QUIET load1 2.71, baseline 2.34, Node v26.8.2, darwin arm64 Apple M4 Pro 12 cores, V8 14.6.202.34-node.28, 1 run, not counted) exited 3: `JUDGE kill
  bounds:1e5:1e5 r(B/AB)=1.0927 outside [0.95, 1.05]`. Same lane, same G, earlier calibrations: 1.0752 (-1) and
  1.0898 (-2) (-1 2026-11-26 05:23Z load1 1.82; -2 09:43Z load1 1.46; same host / Node, 1 run each); both holds were INVALID first, which hid the KILL. On the pre-C-48 G d4991c39 (U9-cal): 1.0172 (2026-11-25 06:47Z, WHY QUIET load1 2.80, LOAD start 2.90, 1 run). r(B/A)
  on that lane: 0.9905 / 0.9899 / 0.9904. Calibration numbers are VOID as evidence of the re-proof (law 6); they are
  recorded as the reason for the diagnosis.
- **Reason (burst-14 candidate, REFUTED by U9F R2; kept for the record):** reps A:256 B:1 AB:1; per-run ab (A fresh at B's reps / A) reads 1.079 / 1.102 on
  G and 1.106 on M but 1.185 / 1.208 on P, so B/AB = (B/A) / ab reads about 9 % higher on G. Candidate: the C-48 settle
  passes (G only) tier the AB copies' callee `boundsInto` before the window (C1 side finding: AB copies tier up at their
  4th call), so G's AB column is warmer than the frozen prototype's.
- **Evidence:** .handoff/evidence/U9-B2/calA3.log (RESULT block), calA3-console.log;
  .handoff/evidence/U9-cal-b418c3a-3/hold-0/ (5 logs + outer.log); -2 and -1 outer.log JUDGE lines; U9-cal/hold-0.
- **Law:** law 5 (the per-hold B/AB band was pre-registered by plan-U9-v1 SPEC :13-14 (the statistic "same for B/AB") and its ASSERTION 1 "B/AB the same on both bounds lanes";
  it is not changed after seeing data without the mechanism); law 6.
- **Gate:** test/reproof.judge.test.mjs C-69 rows (C-69, N1, N2, N3 and the `boundary: one hold r(B/AB) = ...` rows) + the cal -3 fixture (test/fixtures/reproof/b418c3a-3, row 'cal -3 (real, G b418c3a)'). (Gate: none yet at burst 14.) Ruled 2026-11-26 burst 14 (maintainer, AskUserQuestion): Q-U9-ABBAND = "(a) Diagnose first
  (Recommended)": "No counted hold. A research unit U9F (like U9D)
  probes the mechanism: G vs P AB column with and without the C-48 settle (AB_GATE_INJECT=no-settle), untimed byte
  counts plus a few quiet-lock runs, a FINDING + LEDGER entry, then the maintainer rules the band. U9 B2 and U10b stay
  blocked." Not chosen: "(b) Band B/A only", "(c) Keep the band, run U9", "(d) Leave U9 PENDING".
  0 of 8 counted U9 attempts spent.
- **Root cause (U9F, .handoff/research/U9F/FINDING.md; PRELIMINARY, REPORTED):** not the settle. R1 (untimed,
  deterministic, 4/4 processes per arm): the settle does change the tier at the window edge -- G has TF on 12/12
  A-family `boundsInto` callees at OPEN and compiles none inside the window; G under AB_GATE_INJECT=no-settle and P have 8
  (AA x3, AB x3, A#1, A#2) at Maglev and compile them inside the window; TF 12/12 at CLOSE everywhere. R2 (one
  `quiet-lock run --strict`, 5 rounds x 5 arms, 2026-11-26 19:53-20:09Z, QUIET load1 1.28, baseline 2.34): G without the
  settle reads G's AB level, rho_N = 1.0138 against rho_P = 1.0866 (A/A 1.0194, must-fail AB x 1.10 1.1022) -> the
  candidate is DEAD. R3 (one `--strict` run, 21:08-21:25Z, QUIET load1 1.48): reverting only C-48's other change -- G's
  timedRounds reads the clock through `const PERF = performance` (G.js:711), P reads the global `performance` at each
  clock read, one lookup inside the span -- reads P's level, rho_Q = 1.0525 against rho_P = 1.0705, ratio 0.9832 (abPost 0.9984;
  A/A 0.9675, must-fail 1.0876) -> CONFIRMED by the pre-registered rule, margin 0.0025 over its 1.05 bar, resting on pooling G with G' (rho_Q 1.029 against G alone). So P's AB
  column (reps 1, ~16 us span) carries a fixed in-span clock cost (~1.3 us, nominal, derived) that G removed on purpose;
  B/A is untouched (P/G 1.004 / 1.006). Not shown: why that read costs microseconds (Node's lazy `performance` accessor is
  the suspect, never isolated). Side finding: without the settle the in-run AB IQR is ~3x wider (round 1-3 tier-up, C1).
  The inherited X2 "1.19x at reps 1" was measured on P and includes this in-span read (G reads ~1.08-1.14 here); X2 stays
  the prototype's number.
- **Evidence (U9F):** .handoff/research/U9F/ INTAKE.md (+ amendments 1, 2, each before its rung), PROGRESS.md,
  RESULT-R1.txt / RESULT-R2.txt / RESULT-R3.txt, logs/r1-r3, bits.mjs (status-bit oracle; its first draft failed on V8's
  compilation cache sharing one SFI across identical `new Function` sources, fixed before R1), mkvariant.mjs;
  .handoff/PROPOSAL-U9F.md. Host darwin arm64 Apple M4 Pro, Node v26.8.2, 1 run per rung.
- **Law (U9F):** law 1 (the A/A twin and a must-fail arm made a 1.4 % vs 8.7 % split readable); law 5 (each rung's rule
  was written before it ran; R2's DEAD stopped the settle story). No new numbered law yet; the lesson: a clock read inside
  the span is part of what a short column measures -- compare AB columns only between tools that read the clock the
  same way.
- **Band ruling:** 2026-11-26 burst 15 (maintainer, AskUserQuestion): Q-U9F-BAND = "(a) B/AB REPORTED (Recommended)":
  the re-proof stops KILLing on r(B/AB) on every lane (printed, tagged REPORTED); every B/A band and the REPS-DRIFT word
  check stay. Fix unit U9A4, gated on one repeat of U9F R3 reading CONFIRMED (any other outcome stops U9A4). Not chosen:
  (b) freeze P' = P + hoist, (c) repeat R3 before ruling, (d) band 1e5:1e3 only.
- **R3b, the U9A4 gate (2026-11-27 burst 16; PRELIMINARY, REPORTED):** one more `--strict` R3 run (06:30-06:47Z, start
  QUIET load1 2.67, end 2.25, but 8 of 25 cases started at load1 >= baseline + 1; exits 25/25, busy-node empty; same
  four shas) read NOT REPRODUCED: rho_P 1.0461 (<= 1.05), rho_Q 1.0078 (A/A 1.0257, must-fail 1.1245); B/AB P/G 0.9496,
  Q/G 0.9817; B/A P/G 1.0005. This meets the "Reopens with" condition below (rho_Q <= 1.02): the hoist does NOT
  explain the gap on this run, so the root cause above is UNCONFIRMED (R3 CONFIRMED by 0.0025, R3b against). What
  stands in every rung: G's AB column reads 5-8 % cheaper than P's (B/AB P/G 0.920 / 0.933 / 0.950) while B/A agrees.
  Attempt 1 read 76 (nothing ran): waitrun.sh waited for lock free only; it now waits for free AND QUIET.
- **Re-ruling:** 2026-11-27 burst 16 (maintainer, AskUserQuestion): Q-U9A4-R3B = "REPORTED, mechanism open (Recommended)": keep the C-69
  harness change (B/AB REPORTED, every B/A band and STOP / INVALID rule unchanged) on the reproducible G-vs-P AB
  offset, mechanism OPEN. Not chosen: "Research rung U9G first", "Band 1e5:1e3 only", "Stop and park U9A4".
- **Reopens with:** a rerun of R3 whose rho_Q <= 1.02 (MET by R3b; the mechanism is open, see above); a Node whose
  global `performance` read inside the span costs nothing; a change to either tool's clock read path.

### C3. The FX-2 M21 pre-clock fold probe moves exactly 6144 B out of T-SETTLE pass 1 and the no-settle window; timedRounds' compiled code is unchanged *(MEASURED 2026-11-29 burst 20; C-70 NO ISSUE; scope one lane, one host)*
- **What happened:** the burst-19 FX-2 reviewer saw the probe move exactly 6144 B out of T-SETTLE pass 1 and out of the no-settle control window on `bounds:1e5:1e5`, which left C-70 (timedRounds' feedback must not change) open. Here: SETTLE pass-bytes 9696,0 (frozen 1d4d4255) -> 3552,0 (fx2b1 aabd79a1); no-settle WINDOW tool-bytes 9024 -> 2880 (burst 19 read 9784 -> 3552 under torture). Gated: WINDOW tool-bytes 0 and settle reaches 0 in every build.
- **Root cause:** the 6144 B are the first-call allocations of the probe's own functions (buildLane, make, isInt, foldOf, foldBlind), which now run pre-clock; the window no longer pays them. The noprobe build (e5dc550f = fx2b1 minus the probe call) gets them back exactly: 9696,0 and 9024. HEAD 390087f3 differs from fx2b1 only at :1701, a cold selftest read after timedRounds, so timedRounds' file offset is the same.
- **Evidence:** .handoff/evidence/fx2/diag/RESULT.md; .handoff/evidence/fx2/diag/prov.log and diag/diag2/prov.log (darwin arm64, node v26.8.2, quiet lock held (run, not --strict: no QUIET / NOISY status recorded), load1 2.58 at the start of diag.sh (diag/prov.log) and 1.13 at the end of diag2.sh (diag2/prov.log) per the uptime lines; the byte counts and code identity do not depend on host load, no other busy node); diag.sh x1 (3 settle runs per build, identical byte counts 3 of 3) then diag2.sh (3 runs per build). timedRounds compiled code: one manual TURBOFAN_JS compile and no deopt in all three builds; Instructions size 2772 and Inlined functions count 4 identical in 9 of 9 runs; --trace-turbo-inlining decisions (301 lines) identical in 6 of 6 diffs; disassembly identical instruction for instruction in 6 of 6 diffs vs frozen run 1 after exactly three normalizations: (a) the raw encoding column (heap-constant immediates; frozen run 1 vs run 2 already differ there), (b) ModuleContext[166] -> [170] (FX-2 added 4 module-level bindings, same slot loads), (c) 57 script source offsets shifted by exactly +3056, the shift of `function timedRounds(` in the file (47782 -> 50838); the other 12 offsets are unchanged. Compile durations are noise (each build ranged about 5 to 7 ms across 3 traced runs).
- **Law:** none new; consistent with law 3 (an allocation gate reads the path it measures; here the moved bytes are a first-call cost, not a window cost).
- **Gate:** none yet (diagnosis; one lane `bounds:1e5:1e5`, gate test/fixtures/settle/r1-frozen.gate.mjs, K=3, one host, node 26.8.2; not a claim about other lanes). U9 re-proof numbers come from the pre-probe build 1d4d4255 (C-71) and are unaffected.
- **Reopens with:** a change to the probe site or to timedRounds' callers, or another lane showing a pass-1 byte shift. See D3 (the probe's origin).

## D. Process lessons

### D1. A6 "no row changes" was asserted without grepping the oracle's API test *(FOUND 2026-11-25, U5 pre-coder / review r1; CORRECTED in SPEC A6; process)*
- **What happened:** SPEC addendum A6 (C-33, laneSha required in the tool dialect) said no oracle row changes. That was
  false: the oracle row 'judgeSpec throws on bad input' built its ok spec without laneSha, so under C-33 it would
  throw. The U5 reviewer ruled the row wrong and approved the one-line fix (ok gains laneSha: SHA); oracle d17e8ea6 ->
  3296ca10.
- **Root cause:** a contract change was declared to leave the oracle untouched without grepping the oracle's API test
  for every spec it builds.
- **Evidence:** .handoff/lite-ab-gate/SPEC.md addendum A6 (CORRECTION); .handoff/HISTORY.md (burst 4).
- **Law:** none new (law 4: the oracle is read, not assumed).
- **Gate:** none (process): a spec change that tightens an input names the oracle rows that build that input, by grep.
- **Reopens with:** a second spec change found to break an oracle row it said it left alone.

### D2. A wait wrapper waited for the lock only, so a `--strict` call was refused NOISY *(FOUND 2026-11-27 burst 16, U9F R3b attempt 1; process)*
- **What happened:** R3b attempt 1 exited 76 (NOISY, refused before running, nothing ran) because waitrun.sh waited for the quiet-lock to be free but not for the host to be QUIET; attempt 2 ran after the fix.
- **Root cause:** a `--strict` call needs lock free AND host QUIET; the wrapper checked the lock alone.
- **Evidence:** .handoff/research/U9F/waitrun.sh (fixed; v1 kept as waitrun.sh.v1), R3b attempt 1 exit 76 (.handoff/research/U9F/logs/r3b/outer-attempt1-exit76.log).
- **Law:** none new (the quiet-host rule: BUSY = 75, NOISY = 76 under `--strict`).
- **Gate:** none yet (process).
- **Reopens with:** another wait wrapper or a burst script that calls `--strict` after waiting on the lock alone, or a `--strict` exit 76 caused by a wrapper that did not wait for QUIET.

### D3. plan-FX2-v1's constant-foldOf refusal would have STOPped a legitimate lane; the B1 TASK 0 census caught it before any code landed *(FOUND 2026-11-29 burst 19, FX-2 B1 TASK 0 census; RULED Q-FX2-BLIND (a), SPEC A43 / C-83; process)*
- **What happened:** plan-FX2-v1 refused any `foldOf` that returns one int32 for every op (M21, Q-FX2-FOLD (a)). The B1 TASK 0 census over the real lanes found the r1 lane `bounds:1e5:1e5`: all 1024 ref records are byte-identical, so its fold is legitimately constant and the v1 rule would have STOPped a valid gate. No code had landed yet.
- **Root cause:** the rule was written from the blind-fold failure mode alone, with no census of the lanes that exist; a constant fold is only blind when the records it should distinguish differ.
- **Evidence:** .handoff/evidence/fx2/recsame.log (all 1024 ref records identical on `bounds:1e5:1e5`); SPEC A43; the probe this rule added is measured in C3; commit message of FX-2 (fd9d086).
- **Law:** none new (it confirms the existing rule: a refusal is census-checked against the real lanes before it is coded).
- **Gate:** test/producer.contract.test.mjs rows `A4 M21: foldOf () => 7 over records that differ only at op 1023 field 1 -> exit 1 STOP HARNESS (oracle-only and timed preClock)` (the narrowed rule fires), `A4 M21 control (Q-FX2-BLIND): ref writes the same record for every op AND foldOf is constant -> --oracle-only exit 0, -> clean` (the legal case stays accepted) and `A4 M21 control: the unmodified toy ...`; mutants group `fx2-contract` (all killed).
- **Reopens with:** a lane whose records are identical for every op but whose fold must still read them, or a new refusal rule that rejects a shape a real lane (a census row) legitimately has.

### D4. FX-3 review r1 found comparators and killers without their own single-family row; the mutants layout has no node_modules *(FOUND 2026-11-30 burst 20, FX-3 review r1; process)*
- **What happened:** FX-3 review r1 REJECTED the first test round for 5 missing-teeth items: the warmShape reps regex, the tail item's `<text>` part, the cpu `inject=` half, the single JUDGED_HEADS line families, and the `sp = belt` hand-off each had no row that failed on its own mutation. A fix round (test-only) added them, bringing group `fx3-judge` from 13 to 18 mutants (191 total).
- **Root cause:** law 8 (one boundary row per comparator) was applied to the rules as a whole, not to each new comparator or each family of a list; and `test/mutants.test.mjs` copies the test files into a temp dir (`layout()`), which has no `node_modules`, so a file that a mutant must be killed by has to import only `node:` built-ins and the tool: the retention row (it imports lite-leak) was split out of `judge.fx3.test.mjs` for that reason, and the FX-4 todo rows because a killer file set may hold no todo or skipped row (`test/mutants.test.mjs` control, `p.skipped + p.todo === 0`).
- **Evidence:** .handoff/HISTORY.md burst 20 (FX-3 line, r1 REJECTED 5 LITERAL, "split into pure row suite + retention + fx4.todo for the mutants layout"); `layout()` and the `p.skipped + p.todo` control in test/mutants.test.mjs; the FX-3 commit message (27c1d65).
- **Law:** none new (law 8 applies per comparator and per family).
- **Gate:** test/judge.fx3.test.mjs (pure row suite), mutants group `fx3-judge` (all killed).
- **Reopens with:** a new judge comparator without its own row, or a killer file that needs a non-built-in import.

### D5. An "equivalent mutant" was dropped by reading, not by a run; it was a fail-open *(FOUND 2026-11-30 burst 24, FX-4B B2 review r1; tests FIXED in B2 r2, efd3655; process)*
- **What happened:** the coder declared a mutant (`GATED_LINE_RE` without its `^`; the code itself was already anchored from FX-4B B1, 1fa5f632) equivalent ("lines are filtered by startsWith") and did not register it. Review r1 showed the mutant is not equivalent but a fail-open: startsWith checks only the line prefix, and an unanchored regex matches a later `HEADER GATED ` inside the same line. Fixed in B2 r2 (tests only; ABGate.js changed only comments and whitespace; GATED_LINE_RE was anchored from FX-4B B1, 1fa5f632): the killer row `FX4B-B2 HEADER GATED  HEADER GATED x:w=WITHIN` (test/judge.fx4.test.mjs:846) was added and the mutant `X4B-GL-noCaret` registered and killed (efd3655).
- **Root cause:** the equivalence was argued by reading the code, not run.
- **Evidence:** .handoff/fx4b/review-b2/ (the review round files: `mut.mjs`, `run1.sh`, `all.mjs` / `all2.mjs`, `tok.mjs`, `m/`, `test/`); mutants group `fx4-judge` in test/mutants.json.
- **Law:** 4.
- **Gate:** mutants group `fx4-judge` (106, all killed).
- **Reopens with:** a mutant dropped as equivalent without a run log (the mutant applied plus the suite).
