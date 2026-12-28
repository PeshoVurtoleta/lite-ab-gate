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
- Sources: `git log`, ROADMAP.md, RESEARCH.md, `research/timing-ab/`, `.handoff/` (gitignored),
  the LiteBisect ledger under `LiteBisect/LEDGER.md`, and the LiteUtils ledger under `LiteUtils/LEDGER.md` (I6-I7).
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

Source: `LiteBisect/LEDGER.md` for I1-I5 (all ids verified to exist there on 2026-11-24);
`LiteUtils/LEDGER.md` for I6-I7 (ids #159 / #160 verified there on 2026-12-01).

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

### I6. LEAD L-1: Maglev code size is not repeatable run to run on one build for some real functions -- a candidate mechanism for hosted A/A drift (I4) *(LiteUtils #160, FOUND 2026-11-28; LEAD, UNVERIFIED for lite-ab-gate, recorded 2026-12-01)*
- **Quoted title:** "#160 F-C6-1 (burst c6): Maglev code size is not repeatable run to run on one build for some real functions."
- **What happened (there):** LiteLogLogN `predecessor`'s context-specialized Maglev code read 3212 or 3228 B across
  runs of one staged build on node v26.8.2 and v26.3.1 (REPORTED there: untimed, quiet-lock, --runs 5 per side +
  diagnostic --runs 10, 2026-11-28 01:41-01:47Z, load1 1.26-1.80, darwin-arm64), while its TurboFan size repeated
  within every side; the non-target RoaringSet `add` flipped 5960 | 5968 B. `--single-threaded` gave the same split, so
  LiteUtils calls background-thread timing unlikely; the cause is UNVERIFIED there. Separately, LiteUtils commit
  052ea34 (research driver for code-size-diff D2): on hosted CI (research-capture run 46351241745, node v26.13.1
  linux-x64, 2 vCPU) two runs of one build differed in a Maglev compile (`run 1 x0 | run 2 x1 maglev 756B`), so the
  tool's null control refused (NO-VERDICT); the fix rewrote the driver so it no longer sits on a tier-up race
  (straight-line bodies called well past the Maglev and TurboFan call counts); 052ea34 calls the race a plausible
  mechanism, not a proven one (no local must-fail control; the next hosted dispatch is the test).
- **Reason (why it matters here):** I4's ubuntu A/A drift was UNEXPLAINED (no contention in PROV load1; LiteBisect
  B19), and this package has seen Maglev at the timed window on paths without the C-48 fix: C1 (G d4991c39: one Maglev
  compile of Node's lazy `globalThis.performance` getter on the timedRounds clock path; U9E hoisted that read to a
  module const) and C2 / U9F R1 (without the settle, the `boundsInto` callees of 8 A-family copies -- AA x3, AB x3, A#1,
  A#2 -- sit at Maglev at the window edge and are TurboFan-compiled inside the window; with the settle, none compiles
  inside the window). Lead: if a copy's Maglev code, or when its compile lands, differs run to run, an A/A twin can
  drift with no load change. Not shown for ABGate.js: no run of this package has measured it. Related, also unmeasured
  as a mechanism: the 2026-11-30 dogfood N2 (a branchy-random A/A read 0.988 in one local run of the spin-48 gate and
  1.107, one-sided over all 11 rounds, in the next run of the spin-128 variant; AA's text is unspun in both;
  .handoff/research/post-1.0-prior-art/dogfood-lite-bisect/EVAL.md, PRELIMINARY).
- **Probe that would test it (A/A only, untimed for the compile record):** per copy, `--trace-opt` / `--trace-deopt`
  (or code-creation size per round) on a saved hosted leg vs a quiet local run of the same build: does any A or AA
  copy compile at Maglev, or change its Maglev code size, inside rounds 1..K, and does that run line up with the
  round where AA/A moves? Kill rule: no Maglev event and no size change in any drifting run -> the lead is dead.
- **Evidence:** LiteUtils/LEDGER.md #160 (and its `.handoff/research/post-1.0/csd-c6/LiteLogLogN/DIAG-maglev-drift.md`,
  local there); LiteUtils commit 052ea34; this file I4, C1, C2.
- **Law:** none new (laws 1 and 5 apply: a mechanism enters only with its kill rule and a run).
- **Gate:** none yet (a LEAD: no design change without a new mechanism measured on ABGate.js). Reopens as a `C<n>`
  entry when the probe runs on this package.
- *Addendum 2026-12-26 (REPORTED, untimed; C11):* the local half of this lead's probe ran on ABGate.js 699cac7f. Maglev
  code of one family of `run` copies (pair S, P1 probe gate) read 2248 B in 4 of 8 processes and 2240 B in 4, all copies
  together; TurboFan code was identical in 8 of 8; the example and P2 gates read identical Maglev sizes in 8 of 8. A
  process-level size change cannot by itself move AA/A within a run. The hosted half (a Maglev compile inside rounds
  1..K of a drifting leg) is not measured: I6 -> see C11; the hosted half stays a LEAD.
- **Placement (F1; .handoff/research/learning-resources/RESEARCH.md F1; Q-LR-PLACE (a) "Extend P-3", ruled 2026-12-12):** code placement is a second untimed, per-process variable: the TurboFan code objects had the same
  offsets within a 16 KB page in 15 of 20 processes, and SLOW's code size differed in 3 of 20; NOT shown that placement moves any
  ab-gate ratio (20 processes, --oracle-only --log-code, node v26.8.2, host PRELIMINARY; not reviewed).


### I7. LEAD L-2: a byte-identical function body can compile to different code when the text around it changes -- a scope note on the NULL lane *(LiteUtils #159 point (2), FOUND 2026-11-28; LEAD, UNVERIFIED for lite-ab-gate, recorded 2026-12-01)*
- **Quoted title:** "#159 code-size-diff C6 real-code rung (burst c6): no wrong verdict on 37 real rows, but the real code broke two premises the canned drivers held (tier reach; run-to-run size, #160)."
- **What happened (there):** point (2): LiteYggdrasil `getMeasure`, byte-identical body, read TurboFan 2180 -> 2196 B
  (REPORTED there: untimed, quiet-lock, --runs 5, 2026-11-28 01:26-01:47Z, load1 1.01-2.39, N1 v26.8.2, re-runs on N2
  v26.3.1, darwin-arm64) in a commit that added module-scope consts, a class and a constructor field; cause
  UNVERIFIED. LiteUtils' rule: a known-SAME target needs the code around it unchanged, not just its body.
- **Reason (why it matters here):** each column copy compiles `"use strict"` + a nonce comment + the column's WHOLE
  transformed source text + setup + run + one in one `new Function` scope (`compileColumn`, ABGate.js:540-544 at
  71ac716 / 838cb01e; on the FX-5A tree 74c91a33 the text moved to `columnSource`, :550-552 (:552-554 at 962c682 / 7b741a68)). The A/A twin (AA), the
  AB column and the NULL lane (B = a fresh compilation of A, X3) all compile A's source text (SLOW too, plus its spin
  at A's anchor), so they control same-text noise only. When a lane's A and B name DIFFERENT sources (e.g. a frozen
  before-file and an after-file), B's kernel is compiled inside B's surrounding text: a kernel whose body is unchanged
  could compile differently because the surrounding text changed, and the gate would credit that to B. When A and B
  name the SAME source (the 2026-11-30 lite-bisect dogfood gate), the module text around each kernel is the same, but
  the scope still differs in the nonce comment, each side's own setup / run / one (there, run and one call a different
  function, and f64:hint-local's B has its own setup) and any selftest injection, so the lead is narrower there, not
  ruled out. Whether such a context change moves TIME (not only code size) is not shown anywhere.
- **Control that would expose it (not built into the tool; run once as probe P2b, see the Addendum):** an A' copy = A's
  kernel compiled inside B's surrounding text (or B's kernel inside A's text), timed against A: A'/A outside the A/A
  band would say "context, not kernel". Kill rule: on a lane whose A and B sources differ only outside the kernel, A'/A
  inside the A/A band on a quiet host -> no effect.
- **Evidence:** LiteUtils/LEDGER.md #159 point (2); ABGate.js compileColumn / columnSource as cited above.
- **Law:** none new (law 4: a control whose expected outcome is also the broken path's proves nothing -- AA cannot
  see a context difference it never compiles).
- **Gate:** none yet (a LEAD and a scope note; no design change without a new mechanism measured on ABGate.js).
  Reopens as a `C<n>` entry when an A' control runs on this package on a quiet host, or shows an effect (amended
  2026-12-26 burst 45, maintainer in chat: P2b ran the control on a PRELIMINARY host and showed none).
- *Addendum 2026-12-26 (REPORTED; P2a untimed, P2b timed PRELIMINARY):* probe P2a (--oracle-only --log-code, ABGate.js
  699cac7f) compared a byte-identical kernel in two module texts (ctxA / ctxB): the kMix copies compiled to equal code
  sizes. The timed half, P2b (frozen ABGate.js 699cac7f, 3 x --run ALL, 2026-12-26, node v26.8.2, M4 Pro, PRELIMINARY:
  load1 4.4-4.5, baseline 1.34), read ctx:k B/A 1.001 / 0.986 / 0.990, WITHIN in 3 of 3 with A/A valid (1.011-1.022),
  and the null lane ctx:same WITHIN in 3 of 3: no time effect from surrounding text SEEN on this kernel. The kill rule
  above asks for a quiet host, so it is not met: I7 stays a LEAD and a code-size scope note. Evidence:
  .handoff/research/literature-2026-12-26/probes/P2/, .handoff/research/literature-2026-12-26/probes/RESULTS.md,
  .handoff/research/literature-2026-12-26/PROBES-RUN-2026-12-26.md (P2b).
- **Placement (F1; .handoff/research/learning-resources/RESEARCH.md F1; Q-LR-PLACE (a) "Extend P-3", ruled 2026-12-12):** C = 3 compilations in one process do not sample code placement, and a re-run mostly repeats the
  same placement (untimed, 20 processes, node v26.8.2, host PRELIMINARY; not reviewed); no timing effect is shown.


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

### A1. FX-5A: a run() that throws only in the probe realm counts as reached (fail-open lead, accepted) *(FOUND 2026-11-30 burst 26, FX-5A planner DELTA plan-FX5A-v2-delta.md RISK 2; PARKED, SPEC A52 / C-85; status: OPEN lead -- FX-5A committed 962c682 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); REOPENED 2026-12-03 (Q-RX-P9BUF (a), SPEC C-97))*
- **What happened:** A51 moved the P-9 reach probe into its own vm realm. A52 (Q-FX5A-HOSTG (a), "ECMAScript globals only") says a realm compile / top-level / setup() throw is STOP HARNESS, but a run() throw in the probe still counts as reached (SPEC A52: "fail-open lead for a run() that throws only in the realm: LEDGER"). A lane whose run() throws in the realm only (for example because it touches a host global the realm lacks) is therefore taken as having read its entry output, so the reach check is skipped for it. The planner DELTA flagged it as RISK 2; the maintainer ruled the HOSTG option, not a fix for this lead.
- **Reason:** the realm has no host globals by design (option (b), injecting a fixed host list from the main realm, would let main-realm maps into the probe and was not chosen); the realm cannot tell "run() threw because the lane is wrong" from "threw because the realm is bare".
- **Evidence:** .handoff/lite-ab-gate/SPEC.md A52; .handoff/lite-ab-gate/plan-FX5A-v2-delta.md (RISK 2); .handoff/HISTORY.md burst 26. The A59 sweep (.handoff/evidence/b28/SWEEP-A59.md) listed realm B14 `T` as a go path with no row; retry 4 added one in the parked FX5A4 diff: producer.fx5 'A59 go-t' (run() throws only in the realm, wrong B -> --oracle-only exit 0, clean), which pins the lead and does not refuse it.
- **Law:** law 7 (a harness failure is STOP -> NO VERDICT, never evidence) -- this lead is the one place the probe reads a failure as reached.
- **Gate:** test/producer.fx5.test.mjs 'A59 go-t' pins the fail-open behaviour.
- **Reopens with:** a lane that throws in the probe realm only and passes the reach check; or a ruling to refuse a realm-only run() throw. Must clear producer.fx5 and the fx5-producer mutants.
- **Addendum 2026-12-03 (Q-RX-P9BUF (a), SPEC C-97 FX-RX; status: REOPENED, closes when FX-RX lands):** the "Reopens with" above is met. realmData (ABGate.js:710 at 699cac7f) sends a Buffer into the probe realm as Uint8Array, so a run() calling a Buffer-only method throws there, reads 'T' = reached, and STOP ANCHOR never fires (exit 0 on a B that skips its anchored entry): a SUPPORTED input, not only a host global (.handoff/audit-merge/extra-2026-12-03/TRIAGE.md row R4d; rerun-untimed-699cac7f.txt, 2026-12-03, untimed, node v26.8.2). Ruled (maintainer, in chat, 2026-12-03): "Differential probe, fail closed (Recommended)": when the neutralized probe returns 'T', probeOnce runs the UN-neutralized column source in a fresh realm; if that also returns 'T', P-9 cannot verify reach -> STOP HARNESS ("run() throws in the probe realm even with its entry intact; the probe realm has ECMAScript globals only and a Buffer arrives as Uint8Array (C-85)"). A neutralized-only 'T' stays reached (law 7). Flips 'A59 go-t' from a pin to a refusal row; LEDGER A1 closes. Cost: one more realm per lane only on the 'T' path; a Buffer-method kernel must use Uint8Array-compatible calls or is refused.


### A2. FX-5A: P-7 (a late-bend --selftest child per non-first lane) was NOT adopted; the pre-clock probe P-9 covers every lane instead *(DECLINED 2026-11-29 burst 18, Q-X-REACH (a), SPEC C-77 / C-82; recorded burst 32 2026-12-01)*
- **What happened:** the D-XAUDIT-1 cross audit finding M3 (fable-3): run() was never proven to enter its anchored entry except on the first gated lane, so a copied column could time the wrong entry and read clean; the audit's P-7 late-bend child caught it in run 5. Q-X-REACH offered (a) P-9 (a pre-clock, untimed probe on every selected lane, A and B), (b) P-7 only (--selftest runs one late-bend child per lane other than the first gated one, one K=3 timed child each; a direct --run stays unchecked), (c) both, (d) docs only. The maintainer ruled (a). P-7 is not adopted (C-77: "P-7 not adopted (LEDGER entry in the unit)"; C-82 asks every decline for a LEDGER entry in its unit; plan-FX5A-v1 TASK 9 named this one).
- **Reason:** P-9 runs before any clock read on --run, --oracle-only, --selftest and --selftest-untimed, so it covers a direct --run that P-7 would leave unchecked, and it is untimed, so a K=3 noise or build effect cannot false-FAIL it (MERGE.md Q-X-REACH note, L-12). P-7 also carried a precondition: lead L-12 (the `warm-skew first` row that read FAIL in the same validating run) had to be explained first; T-F then settled L-12 (B25).
- **Evidence:** .handoff/audit-merge/MERGE.md (Q-X-REACH, row M3); SPEC C-77, C-82, A49, A54 (the P-9 mechanics are B22 and C-85).
- **Law:** none new (law 7: a harness failure is STOP -> NO VERDICT).
- **Gate:** none for P-7 (declined). P-9 is gated by test/producer.fx5.test.mjs (80 rows) and the 52 fx5-producer mutants (node 26 only); test/fx5-realm.timed.mjs (STATISTICAL) is PENDING: not run since burst 27 (last run on 74c91a33).
- **Reopens with:** a reach failure P-9 cannot see (the reps-hoist and constant-fold hazards of neon-12 are documented as not detected) that a per-lane late-bend child would catch, and a ruling that clears the same gates.

### A3. FX-5B: the PEAK reader was parked; log:8 is a documented MIN miss, and A1d is its row *(PARKED 2026-12-01 burst 37, Q-FX5B-CENSUS (a) "Ship O2: min", SPEC C-86 / A78; status: PARKED, ABGate.js 699cac7f)*
- **What happened:** the B0 census read the fable lane `log:8` (audit/2026-11-27-crossaudit-fable/work/p9/leak2.gate.mjs) as MIN 0 / PEAK Infinity / HEAD 0, in 3 of 3 runs. The shipped reader takes the MIN over valid windows 1..4, so an allocation that skips any one valid window (e.g. one every 8th run() call) is not seen: the MIN reads that quiet window; an allocation present in every window is seen (a documented min miss). The PEAK reader would see it, and was parked: on 29 CLEAN lanes the PEAK read >= 1/64 or Infinity on 1 and the MIN on 0 (TABLE.txt :367, :386-387).
- **Reason:** the ruling shipped MIN and recorded the miss; PEAK read Infinity on a clean lane in one run (see C7).
- **Evidence:** .handoff/evidence/fx5b/census/TABLE.txt (`# MIN ... on CLEAN lanes: 0`, `# PEAK ... on CLEAN lanes: 1`; CENSUS f315b9fe = frozen dd97de33 + patch 1,2,C; QUIET, 3 runs, 70 lanes, 29 CLEAN); census/OUTCOME-RULED.txt (line 1 `OUTCOME O2`, the MIN-MISS line); .handoff/lite-ab-gate/plan-FX5B-v2-delta.md DELTA-4 item 6.
- **Law:** law 4 (the coverage claim is read from the census outcome, not assumed).
- **Gate:** test A1d (the 32 periodic-burst cells, all read 0 by design: the documented miss).
- **Reopens with:** a consumer whose lane allocates in a periodic burst, or a PEAK / burst-aware reader that clears the census (0 clean-lane misses) and A1d.

### A4. FX-5B: growth of a resizable ArrayBuffer is invisible to ALLOC; documented, no code change *(FOUND 2026-12-03, outside report, TRIAGE R4e; RULED Q-RX-RAB (a) "Document + LEDGER", SPEC C-97 (FX-RX); status: accepted gap, docs owed)*
- **What happened:** a resizable ArrayBuffer grown by resize() is not counted in process.memoryUsage().arrayBuffers: +0 B at create / resize / fill / shrink while rss moved +2,097,152 B (R4e; untimed, re-run by the triage 2026-12-03, node v26.8.2, V8 14.6.202.34-node.28, REPORTED). In the report author's timed probe T2 (not re-run; 1 run, host PRELIMINARY) a B that resizes 2 MiB per call read bop B:0.0000, WINDOW tool-bytes=0, TIER-SETTLE settled.
- **Reason:** ruled (maintainer, in chat, 2026-12-03): README / llms.txt / ADR 0001 say the bytes-per-op reader does not see growth of a resizable ArrayBuffer (V8 14.6 does not count it in arrayBuffers; REPORTED, the triage's re-run); this entry records it; no code change. Not chosen: also STOP HARNESS on a resizable buffer in lane.data (does not cover a buffer setup() creates); an rss term (rss is noisy and process-wide).
- **Evidence:** .handoff/audit-merge/extra-2026-12-03/TRIAGE.md (row R4e, Q-RX-RAB); rerun-untimed-699cac7f.txt (same folder); .handoff/research/outside-2026-12-03/timed-logs/T2.log.
- **Law:** law 3 (an allocation gate must be able to see what it gates).
- **Gate:** none (documented gap).
- **Reopens with:** a consumer whose lane grows a resizable ArrayBuffer, or a V8 / Node reading that counts the growth (it must clear the FX-5B census and the ALLOC rows).

### A5. LEAD: a tenuring deopt between allocBop's forceOpt and b1's first counted window can under-read B/op (UNVERIFIED) *(FOUND 2026-12-02, measure-refs research pass, source reading only; RULED Q-MR-ALLOCTIER (a) "LEAD now, P-5 before the D-XAUDIT-2 freeze", SPEC C-87 / C-98; status: OPEN lead)*
- **What happened:** nothing has been observed. By reading ABGate.js 699cac7f: a flip to tenured deoptimizes run()'s TurboFan code; allocWindow has no tier check (allocBop forces TF once per start, :376). A deopt after :376 and before b1's first counted window (:380), with run() re-tiered by bN (:381), can under-read B/op (:382). UNVERIFIED; no run.
- **Reason:** recorded as a lead; the cold per-window tier check without a probe (option (b)) and post-1.0 (option (c)) were not chosen.
- **Probe (P-5, untimed counts, outcomes pre-registered):** runs in a slot outside the unit list that the orchestrator schedules before the D-XAUDIT-2 freeze. A FINDING becomes a D-XAUDIT-2 finding (C-87 merge), fixed by a cold per-window tier check in allocWindow (run() not TF before or after a counted window's run() -> that window is invalid; < 2 valid -> null -> Infinity, VOID ALLOC); not reproduced (a qualifying run reached) -> closed with the run; NOT REACHED -> stays OPEN. Outcome definitions: PROPOSAL-measure-refs.md section 2.
- **Evidence:** .handoff/research/measure-refs/PROPOSAL-measure-refs.md (rank 3b, P-5, Q-MR-ALLOCTIER, section 4 Rulings); RESEARCH.md beside it, section 5.3 item 4 (its review log says the last round's text was not re-reviewed after application).
- **Law:** law 3.
- **Gate:** none yet (a LEAD).
- **Reopens with:** (it is open) the P-5 run.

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
  main); r2 REJECTED 1 LITERAL (`|| echo` and `set +eo` still slipped); r3 APPROVED. The suite was then 13 checks / 60 mutants (now 13 checks / 110 mutants (M1..M110), see Gate) (M1..M60; was 37 at FILL3: U8 B3 added stopgate + M30..M33, FILL3 added M34..M37, the FILL5 retry added M38..M60; .handoff/COMMIT_MSG-U8B3.txt, COMMIT_MSG-FILL3.txt, B13).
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
  tests in the file (counted from test/docs.template.test.mjs: 96 mutant rows M1..M96, 125 tests by `node --test`). FX-6
  (C-81 / C-76, burst 47, f76f014) added M97..M110 (uses, gate-step rule, ci lines): 13 checks / 110 mutants (M1..M110),
  155 tests in the file (.handoff/evidence/b47/b3/r2-new.log: 155 / 155).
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
- **Gate:** test/docs.template.test.mjs 6edd3c6f: 13 checks, 60 mutants (M1..M60; 96 since FILL9, 110 since FX-6), 80 tests in the file, 5 controls (3 from FILL5: :624, :634, :643); npm test
  542 / 542 on HEAD + that file (.handoff/overlay-FILL5b/npm-test-head-r2.log). M55..M60 each fail exactly the failclosed
  check (REVIEW-r3b.md). The "13 checks / 37 mutants" count in B2 above is updated (60 here; 96 after FILL9, 110 after FX-6, see B2).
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

### B18. The C-67 cold settle accepted a first-sample ps reading of 0.0 for the outer, so the outer's own start-up burst read busy-node at child 1 *(FOUND 2026-11-26 burst 13, U9A2 calibration hold 0; RULED C-67 minimum dwell / SPEC A36, A37 (Q-U9-COLDMIN (a)); status: FIXED by U9A3, burst 14, committed e777683)*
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

### B20. FX-5A r1 DESIGN: the same-realm `new Function` P-9 probe shares object-literal maps with the timed copies and can generalize a timed state field *(FOUND 2026-11-30 burst 25, FX-5A review r1 DESIGN; RULED Q-FX5A-REALM (a), SPEC A51; status: in the tree with FX-5A retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682)*
- **What happened:** FX-5A review r1 (overlay .handoff/overlay/fx5a, ABGate.js 624cae14) REJECTED with 1 LITERAL (C-77 "every selected lane, A and B" had no two-lane / throw-A-wrong-B rows; mutants mainFirstLaneOnly / selftestFirstLane / catchBreak survived) and 1 DESIGN: the P-9 probe compiled its copy with `new Function` in the main realm, and same-realm `new Function` shares object-literal maps per native context, so a probe that stores a fractional value into a state field can generalize the field representation (Double -> Tagged) that the timed copies then use (shown standalone on node 26, .handoff/fx5a-review/mapgen.mjs). The maintainer ruled (a): the probe and its M17 check run in a fresh vm.createContext realm with its own maps, only primitives cross, plus a timed must-fail fixture and a slice row. The retry's measurements then replaced both checks (C4); the realm's data boundary then needed the teeth chain B21.
- **Root cause:** the probe was a measurement tool that could change the state it measures: the timed copies of the lane share V8 hidden-class state (object-literal maps) with the probe.
- **Evidence:** .handoff/HISTORY.md burst 25; SPEC A51 (options (b) accept + document, (c) same realm, probe on a fresh-shape state, not chosen); .handoff/fx5a-review/mapgen.mjs.
- **Law:** none new (law 3, law 4); lesson: a probe must not change the thing it checks.
- **Gate:** the retry's gates are producer.fx5 rows, X5-16 / X5-23 (the r2 nit X5-16v) mutants and the A6 trace row (see C4).
- **Reopens with:** any probe that runs lane code in the main realm before the timed copies exist.

### B21. FX-5A realm data boundary: the same teeth class was REJECTED three times (r2 MU1 / MU2, r3 MY1 / MY3 / MY4, r4 nine value-erasing mutants); each fix per mutant left the next sibling *(FOUND 2026-11-30 bursts 26-28, FX-5A reviews r2 / r3 / r4; RULED Q-FX5A-ESC (a) A59, Q-FX5A-ESC2 (a) A60; status: in the tree with FX-5A retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682)*
- **What happened:** r2 (burst 26, ABGate.js 9f4a02ca) REJECTED LITERAL: realm data paths ABGate.js:611 (`Buffer.from(v.buffer, v.byteOffset, v.byteLength)` -> `Buffer.from(v.buffer)`, MU1) and :581 (`new G[tag](u.buffer)` -> `new G[tag](u.length)`, MU2) survived all 47 producer.fx5 rows, because only hostdata.gate.mjs carried a view and its kernel ignored data. Fix: rd-wrong / rd-ok on kv.js. r3 (burst 27, 74c91a33) REJECTED LITERAL: MY1 (byteLength dropped: rd's tab ended at its buffer's end), MY3 (DataView rebuilt from a fresh buffer: no fixture fed a DataView), MY4 (`D[k] = v` -> `D[k] = 0`: no kernel read a scalar). Fix: rx-wrong / rx-ok on kx.js, X5-24..26. The maintainer ruled (A59) retry 4 plus a sweep of EVERY branch of the boundary (35 branches B1-B35 listed in .handoff/evidence/b28/SWEEP-A59.md: accepted-unfed kinds, refused kinds with no STOP row, go-path rows, unreachable backstops). r4 (burst 28, same 74c91a33, 58 files) REJECTED LITERAL anyway: the kernels read data through value-erasing operations (`| 0`, BigInt.asIntN(32, x), truthiness, XOR on int32 scalars), so 9 value-changing mutants survived with producer.fx5 77 / 77 green: Uint32 <-> Int32 and BigUint64 <-> BigInt64 rebuilds (:581), encoder `v | 0` (:605), realm `v || 0` / `v + 0` / boolean -> number (:577), `Object.keys(d).reverse()` (:603, key order read by no row). A lane that must STOP ANCHOR exits 0 under any of them (fail-open).
- **Root cause:** the sweep proved each branch is READ; it did not prove each VALUE is distinguished. A kernel that folds data through an operation which erases value differences (sign, -0, NaN vs 0, boolean vs number, key order) lets a value-changing mutant pass; fixing the named mutants closes the named survivors only. A59's per-branch sweep still fed int32-ish values.
- **Evidence:** .handoff/fx5a-review/r2/REVIEW-r2.md, r3/REVIEW-r3.md, r4/REVIEW-r4.md; .handoff/evidence/b28/SWEEP-A59.md; SPEC A57, A59, A60; .handoff/HISTORY.md bursts 26-28. r4 reviewer scratch (kq.js, kq-wrong / kq-ok, all 9 mutants caught by the rq demo): .handoff/fx5a-review/r4/demo/. Frozen 838cb01e on the r4 head rows: 35 pass / 42 fail (every wrong row red there, controls green).
- **Law:** none new (law 4; law 8 per branch). Lesson: a sweep that proves each branch is read does not prove each value is distinguished; the oracle must be value-exact. A60 therefore adds an identity oracle: the rq setup checks EVERY data key by identity (key order, typeof, view tag, Object.is per element / scalar against the gate's constants) folded into run()'s result, closing the class as a whole, with rq-wrong / rq-ok on kq.js and 9 registered mutants.
- **Gate:** test/producer.fx5.test.mjs rq / rd / rx rows and mutants group fx5-producer (X5-21 / X5-22, X5-24..X5-52).
- **Reopens with:** a realm data kind, view field or scalar value class the identity oracle does not check, or a mutant that survives it.

### B22. FX-5A P-9: the reach compare refused two LEGAL lane classes with STOP ANCHOR (an A43-legal lane, then a zero-sum lane) *(FOUND 2026-11-30 bursts 25-26, FX-5A B1 test lanes + outside-review finding #8; RULED Q-FX5-P9BLIND (a) + Q-FX5-P9WIN (a) SPEC A49, Q-FX5A-ZEROSUM (a) SPEC A54; status: in the tree with FX-5A retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682)*
- **What happened:** (1) A49, burst 25: FX-5A B1 (ABGate.js 4ce49b6e) shipped census clean (18 / 18) but two test lanes read STOP ANCHOR: test/producer.contract M21 control (fold acc + 7, all records identical: the A43 / Q-FX2-BLIND legal shape, D3) and test/teeth D4k (minWindow 1, op-0 record [0, 0]). A run() whose fold never reads the entry output cannot prove reach, so P-9 now refuses the A43-legal lane (STOP ANCHOR, pre-clock): A43 stays true for M21 (no STOP HARNESS), but C-77 refuses what A43 allowed. Maintainer ruled (a) STOP stands (not (b) exempt it with a "reach not proven" note); the M21 control row is re-pinned to STOP ANCHOR plus a twin control whose fold reads the output (exit 0), and the probe window becomes max(minWindow, NQ) ops (not minWindow alone; option (b) was keep minWindow and re-pin D4k). (2) A54, burst 26: outside-review finding #8 (.handoff/audit-merge/extra-2026-11-30/TRIAGE.md row 8), confirmed present in the realm build d9e48ff7 (ABGate.js:643 `r === want`): a legal lane whose reference fold equals the anchor-neutralized output (for example sums to 0 mod 2^32) read a false STOP ANCHOR. Ruled (a): when r1 === want1 on [0, NQ), probe a second window [0, NQ + 1) in a fresh realm; STOP ANCHOR only if the neutralized run() matches the reference on BOTH windows; the two wants must differ (equal wants -> STOP HARNESS "probe cannot discriminate", pre-clock). Options (b) an anchor hit counter and (c) both were not chosen.
- **Root cause:** (1) the P-9 rule was written from the reach-proof need alone and not census-checked against every lane the tests already hold as legal (the D3 class, again); (2) a single-window equality is a necessary, not sufficient, test of "the kernel did not read its output".
- **Evidence:** SPEC A49, A54; .handoff/HISTORY.md bursts 25 and 26; .handoff/audit-merge/extra-2026-11-30/TRIAGE.md row 8. The zero-sum rows zs-a / zs-b (red = STOP ANCHOR on 624cae14 / d9e48ff7, .handoff/evidence/fx5a-retry/b3b-oldcode.log; exit 0 after the fix) sit next to zs-wrong (exactly 1 STOP ANCHOR, want1 0 / want2 -1, every P-9 build; exit 0 on the pre-P-9 838cb01e, its control row) and the reach-wrong rows, both sides.
- **Law:** none new (law 4: a refusal is census-checked against the real lanes; law 8).
- **Gate:** test/producer.fx5.test.mjs (zs-a / zs-b / zs-wrong, ze), test/producer.contract.test.mjs M21 control and its twin.
- **Reopens with:** a legal lane class P-9 still refuses, or a reach-wrong lane the two-window rule accepts.

### B23. mutants.test's control requires 0 skipped rows, but producer.fx5 skips node-scoped rows: npm test would be red on 4 of 8 CI legs once FX-5A lands *(FOUND 2026-11-30 burst 28, FX-5A review r4 DESIGN; RULED Q-FX5A-SKIP (a), SPEC A60; status: in the tree with FX-5A retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682)*
- **What happened:** test/mutants.test.mjs:173 in the FX5A4 diff (:159 at HEAD) asserts `p.skipped + p.todo === 0` on the control for the producer.fx5 file set. producer.fx5 skips the A6 trace rows off node 26 (since A53, the trace format is node 26's) and, new in r4, 3 rh (Float16Array) rows on node 22. On the ci.yml node 22 leg the control fails (A6 rows + 3 rh rows skipped), on node 24 it fails on the A6 rows: npm test red on 4 of 8 legs. Read from source, not run (no node 22 / 24 on the host). Ruled (a): the fx5-producer mutant group and its control file set run only on node 26 (the pin node); on other majors that group reports one named NO VERDICT skip, never PASS; every other mutant group stays on all legs. Not chosen: (b) all of mutants.test on the pin node, (c) the control accepts NO VERDICT skips plus per-mutant node scoping.
- **Root cause:** a "control accepts no skips" rule and a "this row is NO VERDICT off node N" rule were each right alone; the review of the node-scoped rows did not check the control that counts them. The A6 skip dates from A53 and went unraised through r3.
- **Evidence:** .handoff/fx5a-review/r4/REVIEW-r4.md BLOCKER 2; SPEC A60; D4 (the same control rejected a todo row in a killer file).
- **Law:** none new (law 4; deterministic tier: a gate that skips on a CI leg reports NO VERDICT, never PASS).
- **Gate:** fx5Runs, test/mutants.test.mjs:81 (the node scoping).
- **Reopens with:** a new node-scoped row in a mutant killer file, or a CI leg whose npm test is red on the skip count.

### B24. copyView calls v.slice() on a cross-realm DataView: TypeError crash with no STOP line *(FOUND 2026-11-30 burst 28, FX-5A A59 sweep orchestrator checks; pre-existing at HEAD 838cb01e; status: FIXED by FX-6J (C-94), ABGate.js 45625534, review r2 APPROVED, burst 49; in the tree, not yet committed; before that OPEN and masked by FX-5A)*
- **Fix (2026-12-28, burst 49):** `copyView` STOPs HARNESS on a view with no `slice`, with the text `realmData` already
  prints for the same value. The bullets below up to Law are the original record at the HEADs they name.
- **What happened:** ABGate.js:501 (838cb01e, HEAD) copyView calls `v.slice()` on a DataView from another realm (`instanceof DataView` is false there, TA_TAG is undefined), which is a TypeError crash: exit non-zero (fail-closed by the exit code) but no STOP line, unlike the other refused data kinds, which print the same STOP HARNESS text. copyData (:505) runs in buildEntry (:548); on the FX-5A build (74c91a33) copyData (:512) runs after reachProbe (:647). On the FX-5A build (74c91a33) realmData's branch B33 (:610 `!REALM_VIEWS.has` -> STOP HARNESS) refuses it first, pre-clock, so the crash is masked there.
- **Root cause:** copyView tests `instanceof DataView` / `slice`, which fails across realms; no row feeds a cross-realm DataView.
- **Evidence:** .handoff/evidence/b28/SWEEP-A59.md ("Orchestrator checks"); ABGate.js 838cb01e :501, :505. No fixture reproduces it at HEAD yet (not run by this entry).
- **Law:** none new (the fail-closed rule: a refusal is a STOP, not a crash).
- **Gate:** test/producer.cold.test.mjs P6 (DETERMINISTIC), mutant F6J-31.
- **Reopens with:** a lane-data value that `copyView` cannot copy and that crashes with no STOP line.

### B25. The warm-skew selftest marker matched clean discarded round-0 lines (a false positive, not lead L-12); fixed with WS_MIN = 1.50 and the branch-E row rule *(FOUND 2026-11-30 burst 25 as the A56 capture refusal; diagnosed burst 30 (plan-FX7-v1 G1 TASK 0d); settled by T-F burst 31 2026-12-01, outcome E; RULED Q-FX7-WSMARK (a), SPEC C-91 (1) / C-79 branch E / A65; status: FIXED in ABGate.js 7b741a68 (FX-7 G1 B1 + B2 APPROVED); committed 962c682; REOPENED 2026-12-02 burst 42 (SPEC C-96 / A83, Q-B25-REOPEN (a)); FIXED by FX-WS B1 (ABGate.js 46a8dcda, review r1 APPROVED, burst 44; SPEC A89))*
- **What happened:** the warm-skew row's marker matched a WARM line whose AA/A was above 1.05 (AA_HI) (the regex left out 0.x, 1.0[0-4] and 1.0500). Children without the warm-skew injection print a discarded round 0 above 1.05 on some runs (discarded round-0 lines: clean null 1.0588, .handoff/evidence/fx5/b2-capture-r2.log:66, 2026-11-30T07:01Z, host QUIET load1 1.44, node v26.8.2, build 624cae14; clean null 1.0550 and slow-dead 1.0733, .handoff/evidence/fx5a-retry/timed/capture.log:66 / :21, 2026-11-30T09:12Z, host QUIET load1 1.69, node v26.8.2, build 9f4a02ca; one run each), so the marker matched them and the row refused a good capture (the A56 capture read FAIL); the b25 and b26 records called that shape lead L-12 (corrected in D8). L-12 itself is the warm-skew child's COUNTED AA drifting after round 0. T-F (12 runs, strict hold) settled it as outcome E: the warm-skew first row was ok in 9 of 9 (3 legs x 3), every counted RAW AA <= 1.05 (max upper bound 1.0456), the twin ok 3 of 3. The fix: a cold, unexported const WS_MIN = 1 + 2 x (SLOW_MED - 1) = 1.50 (AA's round-0 arm spins 2 x spin, SLOW 1 x spin); the marker tail is now `(?!0\.|1\.[0-4])` (AA/A >= 1.5000); warmSkewWhy reads the row: round 0 AA/A >= WS_MIN, RAW AA holds exactly K = 3 values, every counted RAW AA <= AA_HI, NaN fails closed. Mutants 390 -> 393 (fx7-g1 MW1-MW3).
- **Root cause:** the floor was set by resemblance to "a little above the A/A band" instead of from the injection's own arithmetic (2 x spin vs 1 x spin), so it sat inside the range a clean discarded warm round can reach; no census of un-injected round-0 values existed.
- **Evidence:** TF-VERDICT E: .handoff/evidence/fx7-L12/tf/VERDICT.txt, CLASSIFY.txt, logs/SUMMARY.txt (12 runs under quiet-lock run --strict, host QUIET load1 1.98 at start (baseline 1.34), per-run load1 1.29-1.76, node v26.8.2, 2026-12-01T00:23:56Z..00:27:10Z). REPORTED WARM round-0 census from those runs (gates nothing): un-injected children max 1.0615 (r1 toy clean), min 0.9073; injected warm-skew min 2.8337 (combo + combo-ns legs) / 4.7738 (toy); aa-drift 1.97-3.29. Derived-max method (ok rows print no RAW line): counted AA derived as 2 x q3 - med (type-7 quantile, K = 3), margin +-0.0016. Strict re-capture on 7b741a68: .handoff/evidence/b32/capture.log (2026-12-01T01:15Z, host QUIET load1 2.12 at start, node v26.8.2, 1 run, TIMED all ok): warm-skew child counted AA 1.0049, 1.0030, 0.9999, round 0 AA/A 4.8058; npm test 1489 / 1489. STALE CAPTURE: the previous lines.json capture, on build 624cae14 (a build T-F never ran), had a warm-skew child with counted RAW AA 1.0336, 1.0488, 1.0690; 1.0690 > AA_HI, so the branch-E rule reads that capture FAIL. It is kept at .handoff/evidence/b32/lines.json.pre-capture; the re-capture on 7b741a68 replaced it. Not a T-F result: T-F ran 838cb01e and 74c91a33.
- **combo finding:** every combo@74c91a33 T-F run would read no `SELFTEST ran` line: FX-5A's P-9 (ABGate.js reachProbe, C-77) refuses combo lane `second` with STOP ANCHOR before any row runs (.handoff/evidence/fx7-L12/tf/PROV.txt:22-24, .handoff/evidence/fx7-L12/tf/preflight-74c91a33.log) -- combo plants exactly the copy-paste slip P-9 was built to catch. That is why the derived combo-ns gate (combo without the slipped lane) exists and ran on both builds.
- **B15 amendment:** B15 (the first timed dogfood warm-skew row, C-62) set the injection (AA spins while __labWarm[0] is set) but not its round-0 floor; WS_MIN is that floor, derived from the spin ratio, and the marker is anchored to it.
- **Law:** none new (law 1: controls and a range; a marker is anchored to its own mechanism).
- **Gate:** test/fx7.g1.test.mjs (source text; the frozen 699cac7f warmSkewWhy as the old-code control; boundary rows 1.4999 / 1.5000 / NaN; surface.mjs row 4) with mutants MW1-MW3 (fx7-g1) and WS1-WS8 (fx-ws, registered by FX-WS B2); all 11 killed, fx7.g1 control 4 / 4 (.handoff/evidence/fxws/b2/mutants.log, 2026-12-26T05:16Z; the run's one fail is the selftest.untimed control, stale until the re-capture; review .handoff/evidence/b44/fxws-b2/REVIEW-b2-r1.md); the timed row is checked by test/selftest.timed.mjs under quiet-lock run --strict (on 46a8dcda: ok in the strict FX-WS-DIAG run and the strict FX-5C-A re-capture, 2026-12-26, DIAG result below).
- **Reopens with:** K1 / K2 / K3 on a shipped build (K1: a counted AA of an un-injected child >= 1.50; K2: a warm-skew round-0 AA/A < 1.50, or an aa-drift counted AA < 1.50; K3: a warm-skew child counted AA >= 1.50); an un-injected discarded round 0 AA/A >= 1.50 (the marker would match it; kept from the first close); an un-injected counted AA >= 1.50 in a --strict QUIET run; ANY timed selftest on a hosted runner (WS_MIN is a QUIET-local bound; WSPAIR is required before a hosted timed selftest).
- **Reopened:** 2026-12-02 burst 42. The FX-5C-A B2 strict capture on 699cac7f (quiet-lock run --strict, host QUIET
  load1 1.48 at start, 2.11 at end, node v26.8.2, 2026-12-02T00:03Z, 1 run) refused on exactly one row: the --selftest
  warm-skew row read counted RAW AA 0.9659, 1.0594, 1.0057 (1.0594 > AA_HI 1.05, warmSkewWhy clause (c)); its round-0
  arm landed. Same run, other children: tool-deopt null (its own injection deopts the tool mid-window, VOID NOT-TF)
  counted AA 0.9930, 1.0095, 1.0724; slow-dead null max 1.0122. REPORTED census of 7 runs (6 --capture, 1 harness) in
  the 9 evidence logs whose RAW lines follow a `child <name> <lane> K=` header (fx7-L12/b26/capture.log and
  fx7-L12/b25-capture-r2-warmskew.log are byte-identical copies of fx5a-retry/timed/capture.log and
  fx5/b2-capture-r2.log; one run each, mixed builds): counted AA above 1.05 in slow-dead 1/21 (max 1.0520) and
  tool-deopt 1/21 (max 1.0724); warm-skew child 1/21 (max 1.0690). Direct child runs (no header) are outside it, e.g.
  B15-probe-prime-K3.log warm-skew counted AA 1.0756. So clause (c)'s per-round <= AA_HI form fires on noise, not only
  on a leaked warm round (injected round 0 reads AA/A >= 2.83 in the T-F runs above, >= 4.6594 in those 7 runs).
  Evidence: .handoff/evidence/fx5c/b2/STOP.txt, capture-r1-REFUSED.log. Status: closed by FX-WS B1 (below).
- **Re-closed:** 2026-12-26 burst 44, FX-WS B1 (ABGate.js 699cac7f -> 46a8dcda, review r1 APPROVED,
  .handoff/evidence/b44/fxws-b1/REVIEW-b1-r1.md). warmSkewWhy clause (c): every counted RAW AA <= AA_HI ->
  every counted RAW AA < WS_MIN 1.50 (a leaked warm round; NaN fails closed). The A/A band applies to the median
  (VOID AA-DRIFT required absent, C-62 (2)); AA_HI stays exported and unchanged.
- **Census (REPORTED, gates nothing):** FX-WS TASK 0f, frozen 699cac7f, 5 runs of test/selftest.timed.mjs under
  quiet-lock run --strict, host QUIET (load1 1.65 before / 1.40 after, baseline 1.34), node v26.8.2, busy node none,
  2026-12-02T04:58:16Z..05:11:03Z. No K hit. The old clause (c) refused twice in the 5 runs: r1 SELFTEST 1.0542
  (outside the n 15 below) and r4 childGate 1.0605. Counted AA: un-injected (clean null, clean double, boxed, slow-dead,
  ab-drift) n 75, min 0.9101, max 1.0360, above 1.05: 0; warm-skew child n 15, min 0.9844, max 1.0605, above 1.05: 1;
  tool-deopt (injected, VOID NOT-TF) n 15, min 0.9282, max 1.0371, above 1.05: 0; aa-drift (injected) n 15, min 2.8779,
  max 3.4148. Warm-skew round-0 AA/A n 5: min 4.6852, max 5.3296 (earlier minima: 4.6594 over 7 captures, 2.8337 over
  the T-F legs). Evidence: .handoff/evidence/fxws/t0/census-classify.txt, CENSUS-VERDICT.txt, census.prov.txt.
- **Archive sweep (REPORTED, untimed, swept 2026-12-02T00:19Z, mixed builds and hosts):** 7 distinct runs, 21 counted
  values per child. Max and count above 1.05 per child: slow-dead 1.0520, 1; tool-deopt (injected) 1.0724, 1; warm-skew
  1.0690, 1; boxed 1.0424, 0; ab-drift 1.0240, 0. Clean children (14 lines, 7 runs, n 42): max 1.0330, 0. aa-drift
  (injected): max 3.3461, 21 of 21 values >= 1.50. Evidence: .handoff/evidence/fxws/t0/SUMMARY.txt (SECONDARY table),
  archive.json. Outside those runs, a direct warm-skew child (scratch build 32a8ebac, 2026-11-26T02:10Z, node v26.8.2,
  PRELIMINARY: load1 15.28, another node at 16.2% CPU, 1 run, K=3) read counted AA 1.0756, 1.0166, 1.0638
  (.handoff/evidence/B15-probe-prime-K3.log:306, :28).
- **Two census leads, taken to FX-WS-DIAG (SPEC C-96 (4); DIAG result below):** r4 (ii), the must-fail envWith(null)
  copy read
  "SELFTEST 9 FAIL" (want 10: one injection row passed with injections off; 9 of 10); r5 (i), warm-skew had
  "VOID AA-DRIFT" present (the B1 review reads it as a median LOW, below 0.95, not a leak). Neither bears on clause (c).
- **DIAG result (REPORTED; 1 strict run, 2026-12-26T21:43Z, host QUIET: load1 1.31, baseline 1.34, no busy node; ab-gate
  46a8dcda, selftest.timed 290b08fb, Apple M4 Pro, node v26.8.2, K=3; .handoff/evidence/b46/diag/run1b.log):** neither
  lead reproduced: (ii) read "SELFTEST 10 FAIL" (10 of 10 rows FAILED with injections off); warm-skew (i) AA 1.006
  in-band, VOID AA-DRIFT absent. Per Q-WS-DIAG-GREEN (a) both stay REPORTED-unexplained. New in that run: the
  un-injected bent-oracle null child in (ii) printed a natural "VOID AA-DRIFT lane=null: AA-DRIFT 1.066". The aa-drift
  row's marker accepts any AA-DRIFT value (its injected child's median reads 2.883-3.157, census r1-r5 and this run), so
  a natural drift on the un-injected aa-drift child would read 9 of 10: a hypothesis for r4, not confirmed. Ruled a lead
  (maintainer, 2026-12-26); a marker floor is a later unit. The strict FX-5C-A re-capture then ran green
  (2026-12-26T21:46Z, host QUIET load1 2.08, baseline 1.34; lines.json tool 46a8dcda / surface 8e7ca17b;
  .handoff/evidence/b46/diag/capture1.log).
- **Hosted lead and H-a (REPORTED; .handoff/research/measure-refs/FXWS-NOTE.md item 2):** the hosted log
  r4-macos-rung-all.log (ab-gate 7e0f9262, cpu Apple M1 (Virtual), node v26.8.2, K=11, PROV start 2026-11-12T00:27Z load
  9.10 15.58 13.85, 1 log) has 5 un-injected counted AA >= 1.50: walk:256:1 r6 / r7 (1.6139, 1.6502), walk:4096:1 r9
  (1.5793), walk:65536:4 r7 (1.9968), fw:16 r8 (1.5148). In 3 of the 4 lanes AA moved far more than SLOW / A and B / A
  in that round (those within ~7% of their lane medians, except walk:256:1 r7 SLOW / A 11.5831 vs 9.055). Hypothesis H-a
  (not confirmed): a ~10-15 ms host stall / slow-core episode over two ADJACENT AA copies on a contended VM. Layout bias
  (LEDGER I7) is a per-run constant: it moves the median (AA-DRIFT), never one round to 2x.
- **Ruled, not built (SPEC C-98):** Q-MR-WSPAIR (a): P-2, "every counted AA_x < SLOW_x of the same round" (NaN fails
  closed, one boundary row per comparator), is the post-1.0 candidate replacement for the per-round clause, required
  before any hosted timed selftest; 1.0 ships WS_MIN. Q-MR-ADJ (a): the untimed probe P-1 tests H-a in the 1.1 research
  burst; until then H-a is a hypothesis.

### B26. armNatives rebuilt its probes from identical source on every call; node 24 (V8 13.6) shares feedback between same-source closures, so by about the 5th arm in one process pMg carried TurboFan: a false STOP CLASSIFIER *(FOUND 2026-12-01 burst 34, FX-TF B2 review (node 24 workfloor R1); FIXED burst 35 (FX-TF B1b, ABGate.js dd97de33; review APPROVED (its C3 re-check of dd97de33 read IDENTICAL in burst 35, LEDGER C6) .handoff/evidence/fxtf/REVIEW-b1b-r1.md + REVIEW-b2b-r1.md))*
- **What happened:** with Maglev on, armNatives forces a Maglev probe (pMg) and STOPs CLASSIFIER `Maglev probe carries TF_BIT` if it reads TurboFan. In one process, re-arming repeatedly on node 24 read 49 on arms 1-3, 305 (no TF_BIT) on arm 4, 81 from arm 5 (test/workfloor.test.mjs R1 on node 24 read `STOP CLASSIFIER: Maglev probe carries TF_BIT (status 81)` in .handoff/evidence/fxtf/b2/node24-workfloor.log). Probe in .handoff/evidence/fxtf/b2/mgprobe.log: node v24.22.3 same-source status 49,49,49,305,81,81,81,81,81,81,81,81; with ' // fact ' + i appended (unique source) 49 x12; node v26.8.2 25 x12 either way (same-source feedback is not shared on V8 14.6).
- **Root cause:** the plan (RISK 5) and the code comment both stated "a fresh probe", but "fresh" was implemented as a fresh function object, not fresh source text; V8 13.6 keys feedback on source text, so identical text shared it. No row ran more than one arm on a sharing V8.
- **Fix:** pTf, pIn and pMg are each built from `'// ab-gate native-probe #' + (NONCE++) + '\n' + <same body>`; bodies byte-identical.
- **Evidence:** .handoff/evidence/fxtf/b2/mgprobe.log, .handoff/evidence/fxtf/b2/node24-workfloor.log; fix and gates: REVIEW-b1b-r1.md, REVIEW-b2b-r1.md; the full suite with the fix: .handoff/evidence/fxtf/b2b/test-node26.log (node v26.8.2, 1 run: 1536 tests, 1535 pass, 0 fail, 1 named skip).
- **Law:** 4 (gate the property that makes the thing fresh, source identity, on a V8-independent row).
- **Gate:** test/fxtf.nonce.test.mjs A9 (12 re-arms in one child: 0 STOP; must-fail control = the old same-source pMg line), test/fxtf.maglev.test.mjs A10 (distinct probe sources), test/torture.mjs T-TF (distinct probe sources === tracked), mutant `mgNonce` (group fx-tf-maglev). The A9 (b) control is a named NO VERDICT where sharing is false (node 26).
- **Reopens with:** a V8 that caches feedback by something other than source text (then a distinct source no longer makes a probe fresh).

### B27. The ALLOC reader's own reads cost bytes that moved with the tier (3944 -> 2904 -> 2568 B per window); dd97de33's min + Math.max(0, ..) clamp hid it *(FOUND 2026-12-01, FX-5B planner DELTA-4 / B0 census; FIXED in ABGate.js 699cac7f (B1 r2 APPROVED), SPEC C-86 / A77)*
- **What happened:** the reader's own heap reads allocate, and that cost fell as the reader tiered up: 3944, then 2904, then 2568 B per window (B0 smoke, 1 run, host provenance not recorded). dd97de33 took a min and clamped the net at 0 (`Math.max(0, ..)`), so a tier-dependent self-cost could read as a clean 0 or as a false positive depending on when the window ran. The same entry is DELTA-2 TASK 8's "B27 reader self-cost" entry (one entry, not two).
- **Root cause:** the self-cost was neither measured nor subtracted, and the clamp turned a negative net into a clean reading.
- **Fix:** allocWindow settles the reader's own cost first (SELF_CAP 8 pairs -> HEAP_C; never settles -> Infinity), a negative or NaN net term makes the window invalid, and allocBop has no clamp (bN - b1 < 0 -> Infinity, VOID ALLOC).
- **Evidence:** .handoff/evidence/fx5b/smoke/t5terms.log:1-3 and smoke/t5diag.log:3-5 (the 3944 / 2904 / 2568 B figures); .handoff/lite-ab-gate/plan-FX5B-v2-delta.md DELTA-4 item 6 (i); census/TABLE.txt (f315b9fe); .handoff/evidence/fx5b/b1r2/ (699cac7f).
- **Law:** law 4.
- **Gate:** test A1g (stub reader, k swept over every window position) and A77 rows; mutants dropping the settle, HEAP_C or the trailing-pair cost check.
- **Reopens with:** a reader read path that allocates a different amount per tier, or any clamp of a negative net term.

### B28. A later or underscore-spelled V8 flag in execArgv overrides a required flag and still passes FLAGS (fail-open) *(FOUND 2026-12-03, outside report, checked by the orchestrator (TRIAGE R2a-c); RULED Q-RX-FLAGS (a), SPEC C-97 (FX-RX); status: OPEN, scheduled FX-RX)*
- **What happened:** armNatives (ABGate.js:236 at 699cac7f) checks `execArgv.includes(f)` only. A later `--concurrent-recompilation` / `--no-single-threaded-gc` / `--max-semi-space-size=64`, or the `_` spelling of any of them, passes FLAGS (rc 0); new_space grows 8,388,608 -> 8,912,896 B (untimed, re-run by the triage 2026-12-03, node v26.8.2, REPORTED). Accidental path: an npm script that appends flags.
- **Root cause:** presence of the required string was checked, not the flag's final value; the V8 FlagList is last-wins and treats `-` == `_`.
- **Fix (ruled, not built; maintainer, in chat, 2026-12-03):** "Last-wins canonical check (Recommended)": armNatives normalizes each execArgv entry (`_` -> `-` in the flag name), walks it left to right, and STOPs FLAGS when the final value of any required family differs from REQUIRED_FLAGS: --[no-]expose-gc, --[no-]allow-natives-syntax, --[no-]concurrent-recompilation, --[no-]single-threaded-gc, --min-semi-space-size, --max-semi-space-size, plus --semi-space-size and --minor-ms (both refused). Cold; new STOP text -> docs + mutants; a fails-on-old row per form (trailing, underscore, negation).
- **Evidence:** .handoff/audit-merge/extra-2026-12-03/TRIAGE.md (rows R2a-c, Q-RX-FLAGS); rerun-untimed-699cac7f.txt (same folder).
- **Law:** law 4.
- **Gate:** none yet (FX-RX).
- **Status note (burst 48, FX-6, f76f014; B32):** C-78 now STOPs every non-literal spelling of the six required families
  (a later or trailing entry, the `_` spelling, the negation, another `=value`). The last-wins walk in the Fix above is
  superseded (Q-FX6-FLAGSEQ (a), SPEC A93: C-78 stays strict). Open remainder for FX-RX: `--semi-space-size` and
  `--minor-ms` as refused families. Still OPEN.
- **Reopens with:** (it is open) closes when FX-RX lands with its fails-on-old rows. Not probed: `v8.setFlagsFromString` at gate import leaves no execArgv trace (TRIAGE).

### B29. In-process swaps beyond C-90 (3) pass the identity check: performance.now (a false PASS in the report's probe), GCProfiler.prototype.start / .stop, globalThis.gc *(FOUND 2026-12-03, outside report, checked by the orchestrator (TRIAGE R3a-c); RULED Q-RX-IDENT (a), SPEC C-97 (FX-RX); status: OPEN, scheduled FX-RX)*
- **What happened:** R3b: `const PERF = performance` (ABGate.js:958 at 699cac7f) keeps the object, not `.now`; a primed Float64 performance.now installed at gate import passes armNatives and --oracle-only, and the report author's timed probe T1 read `VERDICT PASS gated=1/1` on a 2x-slower B (not re-run by the triage; 1 run; labelled QUIET but its start PROV shows another node at 14.8% CPU = NOISY by the suite rule). Accidental path: a fake-timer library. R3a: swapping GCProfiler.prototype.start / .stop keeps `GCProfiler === GCP0`; it feeds gcWindow / allocWindow / notMinor; not driven to a false PASS end to end. R3c: `globalThis.gc = () => {}` passes armNatives / --oracle-only; no end-to-end PASS shown.
- **Root cause:** C-90 (3) checks the node:v8 bindings, not these members.
- **Fix (ruled, not built; maintainer, in chat, 2026-12-03):** "Extend identCheck (Recommended)": capture at import PERF_NOW0 = performance.now, GCP_START0 / GCP_STOP0 = GCProfiler.prototype.start / .stop, and in armNatives GC0 = globalThis.gc; identCheck (cold: armNatives and after each lane's B/op loop) STOPs CLASSIFIER on any mismatch. timedRounds unchanged (re-check its code with the LEDGER C3 method). README "What this is not" names the limit: a preload that swaps them before ABGate.js loads is not detected.
- **Evidence:** .handoff/audit-merge/extra-2026-12-03/TRIAGE.md (rows R3a-c, Q-RX-IDENT); rerun-untimed-699cac7f.txt (same folder); .handoff/research/outside-2026-12-03/timed-logs/T1.log. R3d (copyView's `.slice`) and R3e (Error.prepareStackTrace) were judged NOT A DEFECT.
- **Law:** law 4.
- **Gate:** none yet (FX-RX).
- **Reopens with:** (it is open) closes when FX-RX lands; a preload swap before ABGate.js loads stays outside the check.

### B30. The CLI exit code was not bound to a settled run: an unsettled top-level await or a process.exit in the gate file exited 0, and a beforeExit hook could turn a STOP into 0 *(FOUND 2026-11-27, D-XAUDIT-1 cross audit (MERGE M6); RULED Q-X-PROCESS (a), SPEC C-76; status: FIXED by FX-6 B1, committed f76f014, ABGate.js cea52e74)*
- **What happened:** on the pre-FX-6 build (46a8dcda) a gate file with a never-settling top-level await, or a
  `process.exit` at import, ended with a status that no verdict had produced (status 0 in the tla rows of the red run).
  Review r1 of the fix then found the same class inside the fix: `Number(code) === 0` missed exit codes the OS reads as
  0 (the status is `code & 255`), so a settled STOP plus a `beforeExit` setting `process.exitCode = 256` (or -256, '256',
  `process.exit(256)`) ended with shell status 0 (4 of 4 spellings, on 31349e63).
- **Root cause:** the code came from whatever set it last; nothing tied 0 to a settled `cli()`. The first fix compared the
  number, not the byte the OS keeps.
- **Fix:** under isMain the code starts as STOP and only the settled `cli()` sets it; an `exit` listener forces STOP and
  prints `STOP HARNESS: the run never settled` before that, and restores a settled nonzero code when
  `(Number(code) & 255) === 0`. Both ab.yml files also require exactly one `VERDICT PASS` line on exit 0 (C-76). Not
  covered: a gate's own later `exit` listener, or removeAllListeners('exit') + process.exit(0).
- **Evidence:** .handoff/audit-merge/MERGE.md (M6); .handoff/evidence/b47/b2/red-frozen.log; .handoff/evidence/b47/b1/
  REVIEW-r1.md (the 256 catch) and REVIEW-r2.md; .handoff/evidence/b48/b4/equiv.log and REVIEW-r1.md (dropping
  `settled !== EXIT.PASS &&` is equivalent on POSIX, shown by a run).
- **Law:** law 4.
- **Gate:** test/process.fx6.test.mjs A1 / A2 / A3 (code256 / exit256 rows, the sink.gate CRASH row);
  test/docs.template.test.mjs (gate-step rows); mutants group `fx6-process`.
- **Reopens with:** a way for a gate file to end the process with status 0 that no row covers.

### B31. harnessControls ran after PROV end and was not synchronous: its STOP left a log that read complete, and an async stop() came after the verdict code *(FOUND 2026-11-27, D-XAUDIT-1 cross audit (MERGE M7); RULED Q-X-PROCESS (a), SPEC C-76; status: FIXED by FX-6 B1, committed f76f014, ABGate.js cea52e74)*
- **What happened:** the pre-FX-6 producer printed PROV end before calling `harnessControls`, so a cut log could read PASS;
  an async `stop()` left `VERDICT PASS` on stdout and `runGate` resolved a verdict code before the STOP surfaced as an
  unhandled rejection (audit findings fable-9 / opus-5, as recorded in MERGE M7; not re-run here).
- **Root cause:** the call sat after the run's closing line, and its return value was never looked at.
- **Fix:** the call moved before `provenance(ctx, 'end')` (timed runs only); any return other than undefined is
  `STOP HARNESS: harnessControls must be synchronous (...)`, a returned Promise first gets a no-op rejection handler; d.ts
  `=> undefined`. A cross-realm Promise misses the `instanceof` test (review nit): the STOP still prints (FX-RX, A99).
- **Evidence:** .handoff/audit-merge/MERGE.md (M7); .handoff/evidence/b47/b2/red-frozen.log (the A4 / A5 rows red on
  46a8dcda); .handoff/evidence/b47/b1/REVIEW-r1.md.
- **Law:** law 4.
- **Gate:** test/process.fx6.test.mjs A4 / A5 (and the --oracle-only pin); mutants group `fx6-process`.
- **Reopens with:** a gate hook that runs after PROV end, or one whose result the tool ignores.

### B32. A conflicting V8 flag passed the presence check, and the HEADER printed the required list instead of the real one *(FOUND 2026-11-27, D-XAUDIT-1 cross audit (MERGE M19); RULED Q-X-FLAGS (a), SPEC C-78; status: FIXED by FX-6 B1, committed f76f014, ABGate.js cea52e74; remainder in B28)*
- **What happened:** armNatives checked only that each required flag was present in execArgv. A later conflicting entry
  wins in V8, so the run could proceed with other settings, and the HEADER printed the constant.
- **Root cause:** presence of the string was checked, not the absence of a competing one; the HEADER echoed the
  requirement, not the measurement.
- **Fix:** `flagConflict` STOPs FLAGS on any entry of a required family that is not one of the six literals; the
  `HEADER columns` line ends with process.execArgv (quoted where needed).
- **Evidence:** .handoff/audit-merge/MERGE.md (M19); .handoff/evidence/b47/b1/REVIEW-r1.md (flag grid: only negated size
  flags are not flagged, and node exits 9 on them).
- **Law:** law 4.
- **Gate:** test/process.fx6.test.mjs A6 / A7; mutants group `fx6-process`.
- **Reopens with:** a new V8 spelling of a required family that node accepts; NODE_OPTIONS and other tier flags are not
  covered (post-1.0 probe, C-78).

### B33. A refusal built its own text with JSON.stringify / String, so the refused value could crash the refusal *(FOUND 2026-12-01, test-hardening review (finding N-1, .handoff/research/test-hardening/REVIEW-tests.md); SPEC C-94 (2); status: FIXED by FX-6J, ABGate.js 45625534, review r2 APPROVED, burst 49; in the tree, not yet committed)*
- **What happened:** a cyclic or BigInt shape entry threw a raw TypeError ("Converting circular structure to JSON") from
  `checkSpec` instead of STOP HARNESS; the same pattern sat in `judgeSpec`, `judgeBelt` and `floorCheck`, and for Symbol
  and null-prototype values (plan-FX6J RISK 2).
- **Root cause:** the message of a refusal was built by a call that itself throws on the values being refused.
- **Fix:** `show()` (JSON) and `txt()` (String) never throw; a value whose printing throws reads `<unprintable <typeof>>`
  (a bare Symbol prints `undefined` through show and `Symbol()` through txt).
- **Evidence:** .handoff/evidence/b49/b1/REPORT.md, b2/REPORT.md; review/REVIEW-r1.md, REVIEW-r2.md.
- **Law:** none new (a refusal is a STOP or a judge refusal, not a crash).
- **Gate:** test/producer.cold.test.mjs, test/judge.input.test.mjs (DETERMINISTIC); mutants group `fx6j`.
- **Not covered (raw throw):** a Symbol frozen `sha256` (RegExp.test throws); a Proxy spec whose `has` trap throws while a
  judge key is not its own key; a revoked Proxy as the `laneIds`, `shape` or `gated` value; a `gated` Proxy whose
  `ownKeys` trap throws.
- **Reopens with:** a refusal site that prints a value outside show() / txt(), or one of the uncovered inputs ruled in scope.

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
- **Addendum 2026-12-03 (TRIAGE R5a / T5; SPEC C-97): timedRounds depends on NoElementsProtector.** A B that poisons the protector in setup() (`Array.prototype[1] = 0`) deoptimized the already-TurboFanned column A and the tool's own timedRounds: VOID NOT-TF tool timedRounds (TF at window start false, end false) + VOID TIER-SETTLE + VOID WINDOW-BYTES (36864 B) -> NO VERDICT (fail-closed). The report reads the dependency as `live[(y + x) % N]` (its reading, not traced here). Evidence: .handoff/audit-merge/extra-2026-12-03/TRIAGE.md (row R5a / T5); the author's timed log .handoff/research/outside-2026-12-03/timed-logs/T5.log (1 run, 2026-12-03, quiet-lock preliminary, load1 3.13 -> 2.80, not re-run by the triage); the untimed R5a probe (rerun-untimed-699cac7f.txt) reproduced the column-A deopt.


### C4. FX-5A measurement traps: %HaveSameMap is blind to in-place generalization, and an untimed trace without the gc() path lied about the timed state *(FOUND 2026-11-30 bursts 26-27, FX-5A retry B3 helper + A7 diagnosis rung; RULED Q-FX5A-MAPROW (a) A53, Q-FX5A-A7 (a) A57, Q-FX5A-A7RULE (a) A58; scope node v26.8.2 arm64 only; status: the fixtures and rows are in the tree with FX-5A retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682)*
- **What happened:** (1) burst 26: the retry helper (B3) measured `%HaveSameMap` true on both 838cb01e and 624cae14 (node 26.8.2): V8 generalizes Double -> Tagged IN PLACE on the shared map, so a map-identity row cannot tell the builds apart. Ruled (a) A53: replace it with a --trace-generalization row (the child requires the timed field's `last` d->d line; a d->t line from the probe realm's own map is tolerated) plus a must-see control (its own two `new Function` copies on {m:1, z:0.5} print z:d->t, else FAIL as blind), NO VERDICT off node 26 (the trace format is node 26's). (2) burst 26: the A7 timed must-fail fixture (test/fx5-realm.timed.mjs) read 0 VOID ALLOC on its must-fail build 624cae14 (.handoff/evidence/fx5a-retry/timed/a7.log, K 3), although an untimed --oracle-only trace showed `last:d->t` on 624cae14 (b2-x516-ddteeth.log). Ruled (a) A57: diagnose first. (3) burst 27 mechanism (INTAKE): on the --run path gcControl's gc() (624cae14: gcControl call site :2172, its gcWindow's gc() at :239) runs after the same-realm probe and before buildEntries, so the probe's state and closure are dead and the weakly held generalized `last` map is collected; each timed setup() builds a fresh Double map and allocBop reads 0 B/op. The --oracle-only path has no gc(), so its trace shows the generalized map: an untimed trace without the gc() path lied about what the timed states get. A7 = variant VK: the fixture keeps one module-level {n, last} object alive across gcControl. Diagnosis (clock-free replay, no gc between probe and timed copies): 624cae14 15 x 16.0000 B/op, 838cb01e and 9f4a02ca 15 x 0.0000; with one gc() (as gcControl): 624cae14 15 x 0.0000 again; VK with gc(): 624cae14 15 x 16.0000.
- **Strict hold (burst 27, quiet-lock --strict, QUIET, load1 2.19 -> 2.08, node v26.8.2, 1 hold):** A7DIAG WINNER VK (624cae14 4 VOID ALLOC at 16 B/op; 838cb01e and 9f4a02ca 0); V0 / V1 / V2 blind, V3 inconclusive (AA-DRIFT on 838cb01e). Log: .handoff/evidence/b27/a7diag/hold.log.
- **Root cause:** two measurements that look at the same field see different objects: a map-identity check sees the shared hidden class (same before and after generalization), a trace sees a per-run transition, and a timed run sees whichever map survives the GC that runs between probe and window. A premise (A51's "same-realm probe -> ALLOC") was written without a timed run that could fail.
- **Evidence:** .handoff/research/fx5a-a7/INTAKE.md (mechanism, ladder V0-VK, replay logs under logs/); .handoff/evidence/fx5a-retry/timed/a7.log; SPEC A53, A57, A58. The numbers are this cycle's logs, preliminary: 1 hold, 1 host.
- **Law:** none new (law 3: a gate must be able to see the box; law 1: a timed claim needs a hold with its controls).
- **Gate:** test/fx5-realm.timed.mjs "A7 all three hold" under `quiet-lock run --strict` (in the tree; not run since burst 27 (last run on 74c91a33): PENDING); the A6 trace row + must-see control in producer.fx5.
- **Reopens with:** a node major whose generalization trace format differs, a change to gcControl's position relative to the probe, or an A7 hold with 624cae14 at 0 VOID ALLOC.

### C5. settle-alloc: a real per-op box also trips VOID TIER-SETTLE, so a kill rule that calls every non-ALLOC VOID inconclusive can never see the box *(FOUND 2026-11-30 burst 27, A7 diagnosis rung smoke; RULED Q-FX5A-A7RULE (a) "settle-alloc", BEFORE the hold, SPEC A58; status: rule in force for the burst-27 hold; FX-5A in the tree with retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682)*
- **What happened:** the A7 diagnosis rung's kill rule said "no non-ALLOC VOID". INTAKE's smoke (NOT EVIDENCE, one child, VK on 624cae14, K 1; .handoff/research/fx5a-a7/a2diag-children.smoke.log: quiet-lock non-strict, QUIET, load1 1.53, 2026-11-30T19:06Z, node v26.8.2, Apple M4 Pro arm64) read `SETTLE ... passes=3 pass-bytes=12582928,12582920,12582920 settled=no`, `WINDOW tool-bytes=12582920`, 4 x `VOID ALLOC lane=fx5:dbl: ALLOC <col> 16.000 B/op` and 1 x `VOID TIER-SETTLE`: the settle passes run the same boxing run() and settle only on a pass of exactly 0 bytes, so a real per-op box fails the settle too. Verbatim, the rule would call VK inconclusive and end the hold PENDING although VK separates the builds. Ruled (a): a TIER-SETTLE whose 3 pass-bytes are all > 0 on a child that also reads >= 1 VOID ALLOC is the same box; every other non-ALLOC VOID stays inconclusive. Not chosen: (b) the rule as written (PENDING), (c) skip the hold and drop A7.
- **Root cause:** the rule was written before anyone had seen both VOIDs one box produces (law 5: every outcome of a pre-registered rule is defined; the rule was ruled before the hold, so it stayed pre-registered).
- **Evidence:** .handoff/research/fx5a-a7/INTAKE.md ("Predicted hold outcome", "Smoke", "KILL RULE", the burst-27 RULING); SPEC A58.
- **Law:** none new (law 5).
- **Gate:** .handoff/research/fx5a-a7/a7diag.mjs (A7DIAG_RULE=settle-alloc) and test/fx5-realm.timed.mjs (in the tree; not run since burst 27 (last run on 74c91a33): PENDING).
- **Reopens with:** a real per-op box whose TIER-SETTLE pass-bytes are not all > 0.

### C6. FX-TF timedRounds re-checks: compiled code identical to frozen 7b741a68 after the 3 C3 normalizations (0d, B1 and B1b) *(MEASURED 2026-12-01 burst 33 (0d, B1) and burst 35 (B1b); code comparison, REPORTED, not a timing claim; scope one host)*
- **What happened:** the FX-TF kill rule (plan-FXTF-v1 RISK 2) STOPs the batch on any timedRounds code difference. Two re-runs of the C3 method (LEDGER C3: 3 runs per build, compared to frozen run 1): 0d, frozen 7b741a68 vs 028d1a58 (frozen + tfBitFor + TF_BIT initializer + IDENT consts), and B1, frozen vs the b1 build 2f961fb7. Both read VERDICT IDENTICAL, 6 of 6 runs vs frozen run 1 after the 3 C3 normalizations: TURBOFAN_JS, 1 compile, 0 deopt lines, Instructions size 2772, Inlined functions 4 (now, wrappedFn), the inlining trace (307 lines) and the disassembly identical. ModuleContext slot of the module binding: 207 -> 207 (0d, the slot did not move), 207 -> 210 (B1).
- **Root cause:** n/a (a check). The compare.log notes the 0d slot did not move where LEDGER C3 had expected a shift; the cause of the B1 move (207 -> 210) was not diagnosed here.
- **Evidence:** 0d: .handoff/evidence/fxtf/c3/prov.log and compare.log (quiet-lock run, not --strict, host QUIET at lock, load1 1.16 at start 02:16:33 UTC, 1.32 at end 02:23:35 UTC, baseline 1.34, 12 cores, no busy node; darwin arm64, node v26.8.2, V8 14.6.202.34-node.28). B1: .handoff/evidence/fxtf/b1/c3/prov.log and compare.log (quiet-lock run, host PRELIMINARY at lock: load1 6.41 at start 02:45:53 UTC, 1.50 at end 02:49:28 UTC, one node pid 1976 at 6.1% at start; same node / V8; the comparison is of code, not time, so the load does not enter it). 2026-12-01.
- **B1b (dd97de33):** VERDICT IDENTICAL, 6 of 6 runs vs frozen run 1, same metrics as B1 (ModuleContext slot 210, as B1). Evidence: .handoff/evidence/fxtf/b1b/c3/prov.log and compare.log (quiet-lock run, not --strict; host QUIET by prov.log (load1 1.42 < baseline + 1, no node >= 10%), lock line not logged; load1 1.42 at start 07:29:29 UTC, 1.44 at end 07:33:03 UTC, baseline 1.34, one node pid 18267 at 2.8% at start; same node / V8). 2026-12-01 burst 35.
- **Law:** none new (law 3).
- **Gate:** none (diagnosis); test/hotbody.parity.test.mjs pins the hot-body slices.
- **Reopens with:** a timedRounds source change, a different V8, or a later build's C3 re-check reading any difference.

### C7. REPORTED: a PEAK reader reads `null:1e5:1e3` (r1 ohlc lane, AA column) Infinity in 1 of 3 census runs; the MIN reads 0 *(MEASURED 2026-12-01 burst 37, FX-5B B0 census; REPORTED, gates nothing; scope one lane, one host)*
- **What happened:** test/fixtures/r1/ohlc-lane.mjs `null:1e5:1e3` AA read PEAK Infinity in run 1 of 3 (min 0). A PEAK reader would have printed a false VOID ALLOC on a clean lane; this is why MIN shipped (A3).
- **Root cause:** not diagnosed here.
- **Evidence:** census/TABLE.txt (the `PEAK >= 1/64 or Infinity on CLEAN lanes: 1` line and that lane's rows), OUTCOME-RULED.txt line "REPORTED PEAK false VOID ALLOC"; CENSUS f315b9fe, QUIET, 3 runs.
- **Law:** none new.
- **Gate:** none (REPORTED).
- **Reopens with:** a reader change that reads PEAK, or the lane reading Infinity under MIN.

### C8. HEAD-DIRTY: `rv:t` (test/fixtures/fx5/rt-ok.gate.mjs) reads Infinity on HEAD in 3 of 3 runs; OPEN, not diagnosed *(FOUND 2026-12-01 burst 37, FX-5B B0 census; OPEN; REPORTED)*
- **What happened:** the S lane `fx5/rt-ok rv:t` read head=Infinity / Infinity / Infinity on the pre-FX-5B build, so the census left it out of the O2 / O3 decision (rule: a HEAD-dirty lane is named, never dropped silently). TABLE.txt lists it as the one HEAD-DIRTY lane (notes 1).
- **Root cause:** not diagnosed.
- **Evidence:** census/TABLE.txt line 391; OUTCOME-RULED.txt (HEAD-DIRTY line); .handoff/lite-ab-gate/plan-FX5B-v2-delta.md DELTA-2 TASK 8.
- **Law:** none new.
- **Gate:** none.
- **Reopens with:** a diagnosis of why HEAD reads this lane Infinity, or its reading under the shipped reader.

### C9. RETAINED lane=<id> bytes=<n>: whole-heap growth from runLane entry to its end, after a full gc(), including the lane's still-live data *(MEASURED 2026-12-01 burst 38, FX-5B B1 r2 stop gate; REPORTED, read by no verdict; not a post-lane retention or leak measure)*
- **What happened:** the lane's last line is `RETAINED lane=<id> bytes=<-?int|NaN>` (C-86 fixes only its position and that it is REPORTED). Values on ABGate.js 699cac7f, 3 runs, 5 lanes, node v26.8.2 (V8 14.6.202.34-node.28), host QUIET (load1 1.18 at start, 1.22 at end), quiet-lock exit 0, run-major (bytes, runs 1 / 2 / 3): toy:clean 636168 / 635712 / 635712; bounds:1e5:1e3 301817064 / 301836496 / 301817128; bounds:1e5:1e5 301836240 / 301816344 / 301836240; null:1e5:1e3 292839648 / 292839616 / 292839632; keep:8 151834280 / 151834280 / 151834264.
- **Reading:** run to run the figure moves by up to 19432 B on bounds:1e5:1e3 (301817064 to 301836496). Interpretation (not measured here): the large lanes hold their own still-live data at lane end, so the figure is not a leak signal. No threshold is set on it.
- **Evidence:** .handoff/evidence/fx5b/b1r2/RETAINED.txt (extracted 2026-12-01T17:55:09Z from census-b1.mjs runs 17:52:24Z - 17:54:58Z, no busy node); .handoff/lite-ab-gate/plan-FX5B-v2-delta.md DELTA-5 item 8.
- **Law:** none new (REPORTED tier).
- **Gate:** none (REPORTED); none for the values; the line's position (last) is C-86.
- **Reopens with:** a consumer that wants a post-lane retention figure (that needs a second reading after the lane's data is released, a new design), or a run reading a lane unlike these 5.

### C10. Measurement trap: the C3 / C6 --trace-turbo-inlining trace is whole-process; a new cold forceOpt'd function reads as a timedRounds DIFF *(FOUND 2026-12-01 burst 38, FX-5B B1 c3 check; RULED SPEC A79; scope node v26.8.2 arm64 only)*
- **What happened:** the C3 / C6 method compares the inlining trace of timedRounds against the frozen build. `--trace-turbo-filter` does not scope that trace: it covers the whole process. So a new function that is cold and force-optimized (heapAllUsed in B1) adds lines and the compare read DIFF (6 of 9 comparisons under the old rule). A79 replaced it with a scoped rule: every extra line must be owned by a function that is new in the build, and the timedRounds bracket, opt / deopt and disassembly must still be IDENTICAL after the 3 C3 normalizations.
- **Result:** VERDICT PASS, 9 of 9 comparisons, and 5 of 5 must-fail controls read STOP for their own reason: i altered reference line, ii deleted reference line, iii extra line inside timedRounds, iv extra line owned by a function that already exists (newSpaceUsed), v extra line before timedRounds is done.
- **Notes for the next C6 use:** (c) the compare decides "new function" by `function X(` text only, so an arrow or method definition is missed (fine for heapAllUsed, a plain function); extend the match before a build adds one. (d) the MEMU detached call (captured at import) was verified on node 26.8.2 only; node 22 and 24 are not installed locally, CI covers them.
- **Evidence:** .handoff/evidence/fx5b/b1/c3/ (compare.log, compare.mjs, controls/, prov.log: 2026-12-01 16:28 UTC, load averages 1.41 1.86 2.20, node v26.8.2, V8 14.6.202.34-node.28; build 5ab46a3c vs frozen dd97de33).
- **Law:** law 3.
- **Gate:** none (a check); the 5 controls are in the c3 folder.
- **Reopens with:** a build that adds an arrow / method function, a different V8, or a trace flag that scopes by function.

### C11. Maglev code size of the `run` copies varies per process on ABGate.js; the timed TurboFan code repeats *(MEASURED 2026-12-26, literature session probe P2a; REPORTED, untimed code sizes, gates nothing; scope node v26.8.2 arm64, one host)*
- **What happened:** in the P1 probe gate, 8 processes of --oracle-only read the Maglev code of 36 `run` copies (one
  lane family, pair S) as 2248 B in 4 processes and 2240 B in 4. All copies of that family moved together
  (process-level). Their TurboFan code was identical (1320 / 1336 B) in 8 of 8. The example gate and the P2 gate read
  identical Maglev sizes in 8 of 8.
- **Also seen:** the SLOW copies' TurboFan code was 8-16 B smaller in some processes: example gate 2 of 8, P2 gate 1 of
  8, P1 gate 1 of 8 (p1-4 only: run 1808 / 1832 -> 1792 / 1816, its kernels -8 B); example gate run 1940 -> 1924,
  kInto 1204 -> 1196. The A / AA / B TurboFan sizes repeated in every
  process.
- **Reading:** this reproduces the "size varies" half of I6 locally. A process-level size change moves A and AA
  together, and the window runs TurboFan code whose sizes repeat (the tool checks the TF bit of `run` every round), so
  by itself it cannot move AA/A within a run. It does not explain C2 (the moves are per process, not per build).
  Not tested: whether a Maglev compile lands inside rounds 1..K (not reachable untimed). The hosted half stays a LEAD.
- **Evidence:** build HEAD 05e7d1c, ABGate.js 699cac7f (.handoff/research/literature-2026-12-26/probes/frozen/); .handoff/research/literature-2026-12-26/probes/P2/run-a.sh, .handoff/research/literature-2026-12-26/probes/P2/out/a/;
  .handoff/research/literature-2026-12-26/probes/RESULTS.md. 24 processes (3 gates x 8), 2026-12-26 02:37Z-02:38Z, Apple M4 Pro, node v26.8.2
  (V8 14.6.202.34-node.28), load1 2.59-2.86, run bare under the small-probe rule (quiet lock held by another package).
- **Law:** none new.
- **Gate:** none (REPORTED).
- **Reopens with:** a hosted leg that shows a Maglev compile or size change inside rounds 1..K of a drifting run (I6's
  probe; needs a dispatch), a size change in the TurboFan code of an A / AA / B copy, or a different V8.

### C12. Measurement trap: the A1f ArrayBuffer row's per-op bytes are V8-version values, not a constant *(FOUND 2026-12-27, ci-fix lane, hosted CI run 52033352218; RULED Q-CIFIX-FX5B (c), SPEC A98; scope node v22.24.0 ubuntu + macOS vs node 26; FIXED test-only, committed d788c02)*
- **What happened:** A1f pinned ab = 8.01171875 (= 8 + 96 / 8192) and ab-swap-ctl = 0.01171875, read on node 26.
  Hosted node 22 read 8.0107421875 / 0.0107421875 (88 / 8192). macOS node 22 also read 0 where the f315b9fe PEAK table
  wants Infinity in one A1d teeth cell (b64 s1=0 k=2).
- **Root cause:** the fractional part is the ArrayBuffer object itself (96 B on node 26 per the c1 reviewer's probe,
  88 B on node 22), not the reader. Its size is V8's. The PEAK table depends on heap layout per OS / V8.
- **Rule:** an exact byte literal is a pin of one V8; elsewhere pin the invariant (ab - ctl === 8: the 8 B/op lane
  payload) and the category.
- **Evidence:** .handoff/ci-red-64a4cef/job-*.log; .handoff/ci-fix/evidence/repro1.txt R3 (old text red on LinuxRepro
  node v22.23.5 arm64: the 3 A1f rows) and gate1-r1/ (new text green on node 22 / 24 / 26.8.2; frozen dd97de33 red on
  ab and ab-swap under both pins; node 22 mutants 41 / 41).
- **Law:** none new.
- **Gate:** test/producer.fx5b.test.mjs A1f / A1d teeth (DETERMINISTIC, every node).
- **Reopens with:** a node 26 minor that changes the ArrayBuffer object size (the node-26 literals then go red).

### C13. Measurement trap: the C3 timedRounds re-check read STOP with identical code; the tool's own stdout line and process-level listeners move the trace *(FOUND 2026-12-27 burst 47, FX-6 B1 stop gate; RULED Q-FX6-C3FREQ (a), SPEC A97 / C-70; scope node v26.8.2 arm64 only)*
- **What happened:** the re-check of build 31349e63 against the pre-FX-6 build 46a8dcda and the FX-TF reference (3 runs
  each) read STOP in 6 of 9 comparisons, while opt / deopt, size 2772, inlined 4 and the normalized disassembly were
  IDENTICAL in 9 of 9.
- **Root cause:** (a) the tool's own `HEADER columns` stdout line holds the word "candidate" and now prints the flags
  (C-78), so the trace filter picked it up; (b) two JSCall lines in node's wrappedFn inside the timedRounds bracket moved
  `with frequency` 9.6551 -> 9.65532 (3 of 3), caused by process.exitCode / process.on('exit') before cli() (C-76 needs
  both). The unchanged frozen build moves the same value (9.65694 / 9.65704) when only the gate file changes.
- **Rule:** the 4th normalization (C-70): a `JSCall ... with frequency <x>` value reads F, and the tool's own stdout lines
  outside every compile bracket are excluded; `- target:` lines are compared too.
- **Result:** VERDICT PASS 9 of 9, and 6 of 6 must-fail controls STOP (7 control files, vi in 2 halves); 2026-12-27T06:15Z,
  load1 10.20 (PRELIMINARY host; a text compare).
- **Evidence:** .handoff/evidence/b47/b1/c3/ (compare.pre-C3FREQ.log, compare.log, c3freq.log, diag/diag.log).
- **Law:** law 3.
- **Gate:** none (a check); compare.mjs in the c3 folder is the reference implementation.
- **Reopens with:** another trace value that moves with identical code, a different V8, or a tool stdout line inside a
  compile bracket.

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

### D6. A brief carried the npm-form capture command where the capture lock row expects the node form *(FOUND 2026-11-30 burst 25, FX-5A capture r1; process)*
- **What happened:** the FX-5A lines.json capture r1 ran `npm run selftest:timed -- --capture`; HISTORY burst 25 records that its lockStatus row was red. test/selftest.untimed.test.mjs:331 requires the captured lockStatus to match `quiet-lock: held by "lite-ab-gate ..." (pid, since, node ...selftest.timed.mjs --capture)`, i.e. the process the lock names must be `node test/selftest.timed.mjs --capture`. Capture r2 (node form) then exited 1 on the L-12 warm-skew marker (a different catch: .handoff/evidence/fx7-L12/), r3 read 76 NOISY -> PENDING (burst 25).
- **Root cause:** the brief used the script's npm alias instead of the command the lock and the row name.
- **Evidence:** .handoff/HISTORY.md burst 25; test/selftest.untimed.test.mjs:331; .handoff/NEXT.md (the node form command).
- **Law:** none new.
- **Gate:** test/selftest.untimed.test.mjs (existing row); briefs name the capture as `node ~/.claude/hooks/quiet-lock.mjs run --strict "lite-ab-gate <what>" -- node test/selftest.timed.mjs --capture`.
- **Reopens with:** another timed command brief that wraps a node script in npm under the lock.

### D7. A producer.fx5 row read the gitignored .handoff/ frozen build; a tracked copy replaced it *(FOUND 2026-11-30 burst 26, FX-5A B2 coder; FIXED in the same burst by a tracked frozen-838cb01e copy (in the tree with FX-5A retry 5 (review r5 APPROVED 74c91a33 burst 29; ABGate.js 7b741a68 after FX-7 G1); committed 962c682); process)*
- **What happened:** a producer.fx5 row (FX-5A B3 / B2 work, burst 26) read the frozen 838cb01e build from .handoff/, which is gitignored: on a fresh clone or CI the row would have read nothing. B2 found it; B3b moved the frozen 838cb01e build to a tracked test fixture (the same shape as the other test/fixtures/ frozen copies).
- **Root cause:** a test path depended on a local-only directory (law 7: nothing the workflow runs depends on a local absolute path).
- **Evidence:** .handoff/HISTORY.md burst 26 ("frozen 838cb01e moved to a tracked fixture: B2 found a test reading gitignored .handoff/").
- **Law:** law 7.
- **Gate:** test/producer.fx5.test.mjs 'frozen 838cb01e fixture copy: sha256 starts 838cb01e (a mismatch FAILS, never skips)'.
- **Reopens with:** a test or mutant row that reads a path under .handoff/.

### D8. The b26 PROV record quoted the wrong log line, and the b25 and b26 records named a marker false positive "the L-12 shape" *(FOUND 2026-12-01 burst 30, plan-FX7-v1 G1 TASK 0d, recorded burst 31; process; corrections APPENDED, the originals kept)*
- **What happened:** two evidence records mislabelled one marker refusal. The b25 PROV (.handoff/evidence/fx7-L12/PROV.txt) cited the clean null child's discarded warm round 0 (AA/A 1.0588), a line the marker regex DOES match (b25's line was right), but called it "the lead L-12 shape"; that label was wrong. The b26 PROV (.handoff/evidence/fx7-L12/b26/PROV.txt:7) quoted capture.log:57 (`AA/A=1.0094`) as "the matching clean-null line" and said "Same shape as observation #1"; only b26 quoted the wrong line. Line :57 is the tool-deopt child (header :52), and the warm-skew marker regex `1\.0[0-4]` excludes 1.0094, so it cannot be the line the gate matched. The matching line is :66, the clean null child's DISCARDED warm round 0, `AA/A=1.0550` (RAW :65 AA=0.9955,1.0027,1.0080). The refusal is a marker false positive on a discarded round, not L-12 (the warm-skew CHILD's counted AA drifting after round 0). Burst 30 caught it by checking the quoted line against the gate's regex (plan-FX7-v1.md "## G1" VERIFIED FACTS, .handoff/lite-ab-gate/plan-FX7-v1.md:49-61). Ruled fix for the marker itself: Q-FX7-WSMARK (a) WS_MIN = 1.50 (SPEC C-91 / A65).
- **Root cause:** the record quoted a line by eye and named its shape by resemblance, without running the gate's own regex over the log.
- **Evidence:** corrections appended at .handoff/evidence/fx7-L12/PROV.txt:21-25 and .handoff/evidence/fx7-L12/b26/PROV.txt:12-18 (read the tails; the wrong text above them is kept on purpose); .handoff/lite-ab-gate/plan-FX7-v1.md:49-61.
- **Law:** none new.
- **Gate:** none yet; rule for evidence records: quote the line the gate matched, checked against the gate's own regex (run it), and never name a shape from resemblance alone.
- **Reopens with:** another PROV / evidence record whose quoted line fails the gate's own regex, or a corrected record that rewrites rather than appends.

### D9. An identity oracle's DATA must be value-diverse, not only its read *(FOUND 2026-11-30 burst 29, FX-5A review r5 nit 1; fixed in the burst-29 nit round; recorded burst 31 2026-12-01; process)*
- **What happened:** the r5 review APPROVED the rq identity oracle (every data key compared by identity against the gate's own constants) but found its data blind to value changes: every number had 0 low mantissa bits, and the strings were '' or one lowercase, unpadded string. So a Math.fround encoder / realm, rounding to 1/1024, toLowerCase, trim and a Latin1 squash all survived (the reviewer's own realm mutants on rq-wrong: 18 caught, 6 survived, REVIEW-r5.md:10). Fix: add `['p','number',0,0.1]` (full mantissa) and `['w','string',0,' Probe-Realm \u00e9\u2603\ud800 ']` (mixed case, padding, non-Latin1, lone surrogate) to both rq gates' entries(), and narrow the mutants.json note to "covered for any change that changes a value in rq's data".
- **Root cause:** the oracle's read was exact, but its input set was too round to expose a lossy copy; an identity check is only as strong as the diversity of the values it compares.
- **Evidence:** .handoff/fx5a-review/r5/REVIEW-r5.md:13-16 (nit 1); .handoff/HISTORY.md burst 29. The tests landed with FX-5A, committed 962c682.
- **Law:** law 4 (a control needs teeth for the class it names).
- **Gate:** test/producer.fx5.test.mjs A60 rq-wrong / rq-ok rows (data test/fixtures/fx5/rq-wrong.gate.mjs:37, rq-ok.gate.mjs:30) + mutants.json group fx5-producer; committed 962c682 (FX-5A, APPROVED r5).
- **Reopens with:** a new realm / copy path whose data keys are not value-diverse (full mantissa, case, padding, non-Latin1), or a lossy-copy mutant that survives rq.

### D10. A control's teeth were assumed from node 24 / 26: on node 22 Maglev is off by default, so the forced-Maglev probe of Q-S4-TFBIT (a) cannot fail there *(FOUND 2026-12-01 burst 30, A63 reviewer; recorded burst 31 2026-12-01; process; status: CLOSED 2026-12-01 burst 33 (FX-TF B0 0c facts; shipped in FX-TF B1 / B1b))*
- **What happened:** the A63 reviewer probed untimed (a standalone function, local binaries node 22.23.5 and 24.22.3 under ~/.cache/lite-ab-gate-node/; no run log was kept, the numbers are the reviewer's hand-back). On node 22.23.5 Maglev is off by default: `%OptimizeMaglevOnNextCall` prints "Maglev is not enabled." and the status probe stays 0x81 (interpreted). On node 24.22.3 the probe reaches Maglev (0x31). So the C-89 check "a forced-Maglev probe must NOT carry TF_BIT" cannot fail on default node 22: it passes whatever bit was chosen. SPEC C-89 records this as the FX-TF planner RISK.
- **Unverified:** whether the "Maglev is not enabled." message goes to stdout (it would then land in the captured child output and could break HEADER parsing on node 22) or to stderr.
- **Root cause:** the probe's teeth were assumed from node 24 / 26 behaviour, where Maglev is on by default.
- **Evidence:** .handoff/NEXT.md b30 "Maintainer attention" (the Maglev bullet); .handoff/lite-ab-gate/SPEC.md C-89 (lines 579-600); .handoff/HISTORY.md burst 30, the "SPEC: helper wrote A63" bullet.
- **Law:** law 4 (a control that cannot fail is not a control).
- **Gate:** none yet (FX-TF is not written; C-89 must-fail rows: forcing 1 << 6 on 26 STOPs, forcing 1 << 5 on 22 / 24 STOPs); the node 22 teeth are owed by the FX-TF planner (e.g. a node 22 --maglev row, or a Q-id).
- **Reopens with:** a node 22 build or flag set under which `%OptimizeMaglevOnNextCall` reaches Maglev by default, or the FX-TF probe landing with a row that fails when the probe is interpreted.

- **Closed (burst 33, FX-TF B0 TASK 0c; the original text above is kept):** node 22.23.5 is built with `v8_enable_maglev=0` (process.config.variables; node 24.22.3 and 26.8.2 read 1), so `--maglev` is accepted but `%IsMaglevEnabled()` stays false and the forced probe stays interpreted (status 0x81) under every flag set tried; the Unverified question is answered: "Maglev is not enabled." goes to STDOUT. So the A63 premise (a "--maglev row on node 22" would give the probe teeth) was untested and false: no flag set makes Maglev exist on that build (Q-TF-MAGLEV22B, SPEC A69; folded into this close, no separate entry). The shipped fix: the tool asks `%IsMaglevEnabled()` first and never calls V8's Maglev hook when Maglev is disabled (C-92 (1) / A69), so the message cannot reach the captured output; the node 22 teeth are the TF_BIT self-check (pTf / pIn) and the A2 rows, and the Maglev-probe rows run only where `%IsMaglevEnabled()` reads true (named skips elsewhere). Evidence: .handoff/evidence/fxtf/v8-status.log. Gate: test/fxtf.test.mjs, test/fxtf.maglev.test.mjs; mutants group fx-tf / fx-tf-maglev. Only node 22.23.5 was measured; other node 22 builds may ship Maglev on (reported: 22.0.0-22.8.x, disabled in 22.9.0 by nodejs #54384; not run here), and there `%IsMaglevEnabled()` true sends them down the 24 / 26 branch. Reopens with: a node 22 build with Maglev compiled in, run here.

### D11. The fxtf throw half was untested: a THROWING `%IsMaglevEnabled` read could be taken as "Maglev off" and the Maglev probe skipped silently *(FOUND 2026-12-01 burst 33, FX-TF B1 + B3 review r1 (REJECTED, 1 LITERAL, test-only); fixed by the row below and mutant throwFalse; process)*
- **What happened:** the C-92 (1) read of `%IsMaglevEnabled()` has two failure halves (a non-boolean value, a throw). The rows reached only the first. The reviewer's mutant `catch { mgOn = false; }` (a missing or renamed intrinsic read as "Maglev off") survived fxtf and fxtf.maglev on node 26 and 22: a fail-open (the probe skipped, no STOP).
- **Root cause:** the plan's mutant list named the value half; the try / catch half had no row.
- **Evidence:** .handoff/evidence/fxtf/REVIEW-b1b3-r1.md.
- **Law:** law 4.
- **Gate:** a toolCopy row (the single `%IsMaglevEnabled()` read renamed to a nonexistent intrinsic) in test/fxtf.test.mjs expecting exactly `STOP CLASSIFIER: IsMaglevEnabled unavailable`, no skip on any leg; mutant `throwFalse` (group fx-tf).
- **Reopens with:** a new read of a V8 intrinsic in armNatives; each read needs a row per failure half.

### D12. The skip predicate frozenTfSkipWhy was only half tested: 5 of its 6 clauses could be dropped with every A8 row still green *(FOUND 2026-12-01 burst 34, FX-TF B2 review r1 (REJECTED, 2 LITERAL, test-only); fixed in r2 (review r2 verified 7 of 7 drop mutants caught, clean 11 / 11); process)*
- **What happened:** producer.fx5's frozen-control rows skip by name where the frozen build cannot arm (frozenTfSkipWhy). Its table (FTS_ROWS, 4 rows) exercised two clauses alone; dropping the `(f.tf & 0x20) !== 0` half, the `(f.tf & 0x40) === 0` half, the frozen-text TF_BIT count, the stop-line count or the integer check left every row green: fail-open drops in a skip rule (a skip that fires too often hides a red row).
- **Root cause:** a skip predicate with 6 conjoined clauses was given rows that each fail 2 clauses at once (row 2: tf 0x29 fails both bit halves).
- **Evidence:** .handoff/evidence/fxtf/REVIEW-b2-r1.md, REVIEW-b2-r2.md.
- **Law:** law 4.
- **Gate:** test/producer.fx5.test.mjs A8: FTS_ROWS gets a frozenText column and 7 rows expecting null (tf 0x69, tf 0x11, an extra STOP ANCHOR line, f = null, tf = '81', a frozen text with 0 TF_BIT matches, one with 2): 11 rows.
- **Reopens with:** a new clause in frozenTfSkipWhy (each clause needs a row that fails it alone).

### D13. A control's premise was assumed: keep:* already read B 5.0001 / 1.2501 / 0.6251 / 0.1563 on HEAD in 3 of 3 runs *(FOUND 2026-12-01 burst 37, FX-5B plan DELTA-4 item 6 / census; process)*
- **What happened:** the plan used the fable `keep:8/32/64/256` lanes as must-fail controls for the new reader. The census read them (B 5.0001 / 1.2501 / 0.6251 / 0.1563) on HEAD already, so the old reader saw them and they cannot fail only on the old code.
- **Root cause:** the control's premise (HEAD misses it) was written, not measured.
- **Rule:** measure a control's premise on the old build first.
- **Evidence:** census/OUTCOME-RULED.txt (HEAD-VISIBLE line); .handoff/lite-ab-gate/plan-FX5B-v2-delta.md DELTA-4 item 6 (ii).
- **Law:** law 4.
- **Gate:** none (process): these lanes are never a must-fail control.
- **Reopens with:** a control added without a run of it on the old build.

### D14. census-b1.mjs matched its last-line check on the VERDICT line and summarized "ALL PASS" over FAIL rows *(FOUND 2026-12-01 burst 38, FX-5B B1 stop gate; FIXED before its numbers counted; process)*
- **What happened:** the harness's last-line check matched the VERDICT line instead of the lane's last line, so its summary read ALL PASS while rows read FAIL. It was fixed before any of its numbers counted, and the outputs were re-read, not re-run.
- **Root cause:** a match on a line class that appears more than once, with no check that the matched line was the last one.
- **Evidence:** .handoff/evidence/fx5b/b1/census-b1.mjs, CENSUS.log, check.log.
- **Law:** law 4.
- **Gate:** none (process): a summary line is cross-checked against the row count.
- **Reopens with:** another harness summary that is not checked against its rows.

### D15. DELTA-5's TABLE row named one killing cell for two mutants, and each is killed by a different cell *(FOUND 2026-12-01 burst 39, B1 r2 review NITS; planner text, measurement-free)*
- **What happened:** DELTA-5 TABLE row 330 reads "F5B-capLe; F5B-loopNoSettled: A1g (b) k 28 Infinity -> 0". Measured by the reviewer: capLe on A1g (b) k 28 reads Infinity / Infinity (it survives) and is killed only by item 2 flip-settle (Infinity -> 0); loopNoSettled survives flip-settle and is killed only by A1g (b) k 28.
- **Root cause:** one row named two mutants with one cell.
- **Rule:** a TABLE row naming two mutants must name each one's cell.
- **Evidence:** .handoff/evidence/b39/REVIEW-B1-r2.md (NITS).
- **Law:** law 4.
- **Gate:** none (process); B2b registers capLe against flip-settle and loopNoSettled against A1g (b) k 28.
- **Reopens with:** a plan row that names two mutants and one cell.

### D16. Measurement trap: `sysctl -n` on a missing perflevel can print nothing and exit 0 -- exit 0 is not "present" *(FOUND 2026-12-26, literature session Q3; DET; scope one host, macOS 27.2.1; process)*
Class choice: D (process lesson). It is not C (no measurement of this package's code on ABGate.js) and not B (no
reader of these keys exists, so no defect was fixed).
- **What happened:** on a 2-perflevel M4 Pro, `sysctl -n hw.perflevel2.name` printed nothing and exited 0, while
  hw.perflevel3.* exited 1 ("unknown oid").
- **Root cause:** not diagnosed; the exit status alone does not tell present from absent.
- **Rule:** a reader bounds N by hw.nperflevels (read first) and treats an empty value as absent. Related: the legacy
  keys hw.l1dcachesize / hw.l2cachesize read the E-core values (65536 / 4194304 here; guide B.2 p.308), so never record
  them as "the cache".
- **Evidence:** .handoff/research/literature-2026-12-26/probes/P3/sysctl-host.txt; .handoff/research/literature-2026-12-26/LOG.md note 7.
- **Law:** law 4.
- **Gate:** none (process); no reader yet.
- **Reopens with:** a provenance reader of hw.perflevelN.* (it then needs a row on the empty / exit 0 case), or a
  3-level or virtual host that behaves differently.

### D17. A CI red that does not reproduce: fix the channel, not the guessed mechanism *(FOUND 2026-12-27, ci-fix lane; FIXED test-only, committed d788c02; process)*
- **What happened:** on hosted ubuntu node 26 / 26.8.2, A6 realm-map's child exited 0, but no stdout+stderr line
  started with its JSON (a different A6 row per run). On LinuxRepro the A6 rows are green. 104 / 104 direct child runs
  (pipe, file, 4-way parallel; arm64 and x64r; v26.8.2 and v26.13.1) had the JSON at a line start. 60 / 60 maxBuffer
  truncations returned status null / SIGTERM / ENOBUFS; status 0 + ENOBUFS needs a child that outlives SIGTERM (c2
  reviewer probe), so truncation is not excluded.
- **Root cause:** not diagnosed. Both named mechanisms (block-buffered interleave with V8's trace, maxBuffer truncation)
  were not reproduced on the VMs (interleave refuted as block buffering; truncation shown only in the SIGTERM-outliving
  case). By elimination the JSON reached fd 1 on CI. The trace rows still read stdout, so a torn trace line is not covered.
- **Rule:** a child's machine-read result goes on its own channel (fd 3), never on a stream a V8 trace flag also
  writes. The parent fails on any spawn error, and its failure messages carry the stream lengths and the error code,
  so the next red names its mechanism.
- **Evidence:** .handoff/ci-fix/FINDING-C2.md; evidence/probe-*.txt, x-probe-*.txt, maxbuf-*.txt; gate2-r1/
  (teeth.mjs: old FAILs an injected partial-line interleave as on CI, new PASSes it, both FAIL truncation / no JSON /
  two JSON lines).
- **Law:** none new.
- **Gate:** test/producer.fx5.test.mjs A6 rows (node 26 only, A53); proven green only by the next hosted ubuntu node
  26 run.
- **Reopens with:** a hosted red on A6 after this fix (its diag line then names the mechanism).

### D18. A spawned-child row must prove the child ran, and must not inherit NODE_OPTIONS *(FOUND 2026-12-27 burst 47, FX-6 B2 + B3 review r1 (REJECTED, 3 LITERAL, test-only); FIXED, review r2 APPROVED, committed f76f014; process)*
- **What happened:** a sliced child() row passed with the child spawning a missing binary: it accepted status null from a
  child that never started (VACUOUS-ROW). process.fx6's cleanEnv kept an inherited NODE_OPTIONS, so with
  `--unhandled-rejections=warn` the async harnessControls row was green on a build with the rejection handler deleted
  (ENV-LEAK). (The third blocker was two docs.template rows with no control.)
- **Root cause:** the rows asserted an outcome a failed spawn also produces, and the child env was not fully stripped.
- **Rule:** a spawned-child row asserts that the child ran (its spawn error or timeout code, its status, a line it printed)
  and deletes NODE_OPTIONS and NODE_TEST_CONTEXT from the child env.
- **Evidence:** .handoff/evidence/b47/b23/REVIEW-r1.md and REVIEW-r2.md.
- **Law:** law 4.
- **Gate:** test/process.fx6.test.mjs (cleanEnv; the A11 sliced child() rows assert ETIMEDOUT).
- **Reopens with:** a new spawned-child row without a proof that the child ran.

### D19. All registered mutants were killed while a new rule's branches had no killing row *(FOUND 2026-12-28 burst 49, FX-6J review r1 (REJECTED, 3 LITERAL, tests and comments); FIXED, review r2 APPROVED; in the tree, not yet committed; process)*
- **What happened:** the 34 `fx6j` mutants were all killed, yet hand mutants of the NaN licence legs and of the 2-slot
  shape check survived the shipped tests: 13 licence and 6 shape mutants, fail-open or fail-stricter. The same class
  had appeared first in B3: F6J-32 (NaN `ab` with no VOID NAN item) survived 540 / 541.
- **Root cause:** the registry holds the mutants someone thought to write; its kill count says nothing about a branch
  with no mutant.
- **Rule:** hand-mutate every branch of a new rule (each leg of a condition separately) and require a killing row, not
  only a full kill of the registered set.
- **Fix:** rows J8g and J2b (and J8e / J8f for F6J-32) in test/judge.input.test.mjs.
- **Evidence:** .handoff/evidence/b49/review/REVIEW-r1.md and REVIEW-r2.md; b3/REPORT.md.
- **Law:** law 4.
- **Gate:** test/judge.input.test.mjs (J8e, J8f, J8g, J2b).
- **Reopens with:** a new rule whose review finds a surviving branch mutant.
