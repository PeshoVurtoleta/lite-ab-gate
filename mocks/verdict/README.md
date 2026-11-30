# mocks/verdict/ -- Judge (`--verdict-file`) Corpus

Untimed corpus exercising `ABGate.js <gate.mjs> --verdict-file <log.txt>` (no V8 flags required). Every case can be
run via `node mocks/run.mjs --suite verdict` or directly with `node ABGate.js`.

## How the logs are made

- `gen-logs.mjs` regenerates every `gate.mjs` + `log.txt` from its `CASES` defect table (src -> generated); it spawns
  nothing and never imports `ABGate.js`. `case.json` files are hand-written claims and are never generated.
- Grammar = the producer's timed-run print sites at d9c7543 (ABGate.js e1bfb474): HEADER rung / spec (lane-file,
  lane-sha256, transform=, `| tool <path> sha256 <8hex>`) / frozen / columns / lane / rule / GATED, PROV start,
  CONTROL gc-window, per lane SETTLE + WINDOW + RESULT + RAW + WARM (+ one VOID line per RESULT tail item), PROV end,
  REPORTED, VERDICT. Every log keeps the clean twin's REPORTED / VERDICT tail: the judge never reads it.
- One gate for every case (lanes `null` gated WITHIN, `double` gated SLOWER, `rep` reported), so `lane-sha256` is the
  sha256 of the case's own `gate.mjs`; only `guard-gate-judgespec-refused-key` has its own gate (`K: 5`).
- RAW columns hold K = 11 values laid out so the judge's type-7 quantiles give the printed med / q1 / q3 exactly
  (SPEC C-74 holds on every clean lane); q1 <= med <= q3, ratios > 0, B = A x B/A, B-A = B - A, B/AB = B/A / ab.
- Exactly ONE defect per case: each case is its twin (default `clean-pass`) with one edit.
- `check-logs.mjs` (pure JS, own parser and own quantile) asserts 22 invariants on every log (GRAMMAR, FIELDS, HEADER,
  SHA, TOOLSHA, GATED, PROV, LF, ASCII, LANES, CANON, BOP, RAW-K, RAW-QUANT, ORDER, POSITIVE, NSOP, BAB, WORD, SETTLE,
  VOIDXCHK, VOIDCAUSE), that exactly the invariants the case's table entry declares (`breaks`) fail, that gen-logs
  reproduces every file byte for byte, and prints each case's diff against its twin. ONE-DEFECT: the LCS diff against
  the twin holds exactly the table's `dl` lines (removed + added; one edited line = 2). Line granularity: a second
  edit on an already-edited line, or a re-bundled value in the table, is not seen (review catches it). SELF-CHECK: each of the 22
  invariants must fail on a built-in tampered copy of a clean log. RAW tolerance: C-74's 0.00055.

```
node mocks/verdict/gen-logs.mjs      # rewrite gate.mjs + log.txt (--dry: list what differs)
node mocks/verdict/check-logs.mjs    # exit 0 = every case as declared (--quiet: no diffs)
```

## Keys

- `known` / `known_got` / `known_text`: a fail-open HEAD (d9c7543) still has. `known_got` is HEAD's verdict,
  `known_text` pins HEAD's current reason; `expect` is the FIXED verdict, `expect.text` the ruled / planned reason
  (SPEC C-73 / C-74 / C-75 / C-83 / C-84, plan-FX4A-v1 / plan-FX4B-v1). Ids name the MERGE.md section 2 row.
- `teeth_got` / `teeth_text`: the negative control's real verdict and reason.

## Cases (52)

| Case | Kind | Expect | Twin | The one defect (doc) |
| --- | --- | --- | --- | --- |
| `clean-pass` | `same` | `PASS` | - | none: the clean twin (README:118) |
| `clean-reps-differ-ab` | `same` | `PASS` | clean-pass | null reps A:32,B:4,AB:4, ab 1.020, B/AB 0.981 WITHIN (README:95) |
| `clean-reported-lane-void` | `same` | `PASS` | clean-pass | REPORTED lane VOID AA-DRIFT (README:118) |
| `boundary-aa-lo-inclusive` | `same` | `PASS` | clean-pass | aa median 0.950 (README:65) |
| `boundary-aa-hi-inclusive` | `same` | `PASS` | clean-pass | aa median 1.050 (README:65) |
| `boundary-word-1050-within` | `same` | `PASS` | clean-pass | B/A median 1.050 reads WITHIN (README:68) |
| `boundary-bop-just-under` | `same` | `PASS` | clean-pass | bop B:0.0156 < 1/64 (README:153) |
| `boundary-raw-tol-within` | `same` | `PASS` | clean-pass | RAW B/A median 1.0014 under a printed 1.001: 0.0004 off, inside C-74's 0.00055 |
| `edge-slower-just-past` | `same` | `PASS` | clean-pass | gated SLOWER lane B/A 1.051, q1 1.043 (README:68) |
| `edge-q1-one-within` | `same` | `PASS` | clean-pass | B/A 1.100 with q1 1.000 reads WITHIN (README:68) |
| `finding-slower` | `change` | `FINDING` | clean-pass | gated WITHIN lane reads SLOWER (README:121) |
| `finding-faster` | `change` | `FINDING` | clean-pass | gated WITHIN lane reads FASTER (README:68) |
| `finding-wins-over-void` | `change` | `FINDING` | finding-slower | gated double VOID GC-WINDOW (README:123) |
| `void-aa-drift` | `change` | `NO-VERDICT` | clean-pass | aa 1.051 -> VOID AA-DRIFT (README:65) |
| `void-slow-dead` | `change` | `NO-VERDICT` | clean-pass | slow 1.250[1.150..1.400]: median edge only -> VOID SLOW-DEAD (README:156) |
| `void-slow-dead-q1-edge` | `change` | `NO-VERDICT` | clean-pass | slow 1.400[1.100..1.600]: q1 edge only -> VOID SLOW-DEAD (README:157) |
| `void-reps-drift` | `change` | `NO-VERDICT` | clean-reps-differ-ab | ab 0.900 -> B/AB SLOWER vs B/A WITHIN, VOID REPS-DRIFT (README:95) |
| `void-bop-exact-threshold` | `change` | `NO-VERDICT` | clean-pass | bop B:0.0157 (just over 1/64) -> VOID ALLOC (README:153) |
| `void-not-tf-gated` | `change` | `NO-VERDICT` | clean-pass | gated VOID NOT-TF A#1 (README:125) |
| `void-tier-settle-gated` | `change` | `NO-VERDICT` | clean-pass | SETTLE settled=no + VOID TIER-SETTLE (README:125) |
| `void-nan-gated` | `change` | `NO-VERDICT` | clean-pass | VOID NAN B as printed (NaN fields, one RAW NaN) (README:125, dialect:18) |
| `guard-reps-2p53-overflow` | `guard` | `NO-VERDICT` | clean-pass | reps A:2^53,B:2^53+1 (README:95) |
| `guard-reps-leading-zero` | `guard` | `NO-VERDICT` | clean-pass | reps A:032,B:032 (dialect:24-25) |
| `guard-win-zero` | `guard` | `NO-VERDICT` | clean-pass | win=0 (dialect:24-25) |
| `guard-void-tail-field-shadow` | `guard` | `FINDING` | finding-slower | REPORTED tail `LOW-WORK word=SLOWER reps=A:1,B:1` (dialect:24) |
| `guard-void-tail-empty` | `guard` | `NO-VERDICT` | clean-pass | ` VOID=[]` on null (dialect:25) |
| `guard-void-tail-item-off-grammar` | `guard` | `NO-VERDICT` | void-aa-drift | tail item `aa-drift ..` (dialect:25) |
| `guard-void-line-unknown-lane` | `guard` | `NO-VERDICT` | clean-pass | `VOID NOT-TF lane=ghost:` line (dialect:25-26) |
| `guard-stray-result-no-lane-head` | `guard` | `NO-VERDICT` | clean-pass | `known=UNSCHEDULED/Q-MK2-STRAY:#5b`, got PASS: a stray `RESULT corrupted` line (no `lane=<id>` head) before PROV end (C-84 Q-FX4-STRAY (a), M11 precedent) |
| `guard-stray-raw-no-lane-head` | `guard` | `NO-VERDICT` | clean-pass | `known=UNSCHEDULED/Q-MK2-STRAY:#5b`, got PASS: a stray `RAW corrupted` line (no `lane=<id>` head) before PROV end (C-84 Q-FX4-STRAY (a), M11 precedent) |
| `guard-stray-warm-no-lane-head` | `guard` | `NO-VERDICT` | clean-pass | `known=UNSCHEDULED/Q-MK2-STRAY:#5b`, got PASS: a stray `WARM corrupted` line (no `lane=<id>` head) before PROV end (C-84 Q-FX4-STRAY (a), M11 precedent) |
| `guard-prov-end-before-start` | `guard` | `NO-VERDICT` | clean-pass | PROV end before PROV start (dialect:26-27) |
| `guard-judged-line-after-prov-end` | `guard` | `NO-VERDICT` | clean-pass | WARM lane=rep moved after PROV end (dialect:27) |
| `guard-cr-line-ending` | `guard` | `NO-VERDICT` | clean-pass | CRLF on every line (dialect:27) |
| `guard-missing-gated-lane` | `guard` | `NO-VERDICT` | clean-pass | gated lane double's lines dropped (README:120) |
| `guard-subset-rung` | `guard` | `NO-VERDICT` | clean-pass | HEADER rung=null (README:120) |
| `guard-k13` | `guard` | `NO-VERDICT` | clean-pass | HEADER K=13, gate K 11 (README:96) |
| `guard-header-cpu-holds-k` | `guard` | `NO-VERDICT` | clean-pass | cpu `Mock CPU K=7` (dialect:26) |
| `guard-raw-k-minus-1` | `guard` | `NO-VERDICT` | clean-pass | RAW B/A of 10 values (dialect:18) |
| `guard-foreign-lane-sha` | `guard` | `NO-VERDICT` | clean-pass | lane-sha256 of another file (d.ts:143) |
| `guard-gate-judgespec-refused-key` | `guard` | `STOP` | clean-pass | gate `K: 5` (README:96, README:119) |
| `known-inverted-quartiles` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M9:neon-4a`, got PASS: B/A q1 > med > q3 (C-74) |
| `known-negative-ratio-faster` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M9:neon-4b`, got FINDING: B/A -1.001 (C-74) |
| `known-negative-ns-op` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/C-84:neon-4c`, got PASS: A / B ns/op < 0 (C-84 NSOP) |
| `known-raw-contradicts-result` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M9:neon-7a`, got PASS: RAW B/A for 1.800 (C-74) |
| `known-raw-bare-token` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M9:bare-token`, got PASS: bare ` AB` RAW token (C-74) |
| `known-header-spec-no-tool-sha` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M14:neon-7b`, got PASS: HEADER spec without its tool sha tail (C-84 TOOLSHA) |
| `known-header-gated-mismatch` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M13:gated`, got PASS: HEADER GATED null=SLOWER (C-75) |
| `known-void-tail-no-void-line` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/C-83:neon-5c`, got PASS: tail without VOID line (C-83 VOIDXCHK) |
| `known-window-tool-bytes-ignored` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M2:neon-7c`, got PASS: WINDOW tool-bytes=999999 (C-84 WINBYTES) |
| `known-settle-no-without-tier-settle` | `guard` | `NO-VERDICT` | clean-pass | `known=FX-4/M2:settle`, got PASS: settled=no, no TIER-SETTLE (C-73) |
| `teeth-wrong-expect` | `teeth` | `PASS` | finding-slower | none in the log: expect is wrong on purpose (`teeth_got=FINDING`) |

Not a case: a bop of `-0.0000` (unproducible: allocBop prints >= 0, C-55).
