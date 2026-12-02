# 0001 -- The hoisted timed loop (Q-HOTLOOP)

Status: accepted (C-23); the statistical re-proof PASSED, one local run of 5 holds (see the last section).

## Context

The proven prototype (ab-proto 74f1a3d4) timed with a loop inside the lane runner. This package needs a timed loop it
can verify: that it is in TurboFan across the window, and that the tool itself allocates nothing inside the window,
so that any bytes the window reads belong to the kernel under test.

## Decision

- The timed loop is a TF-forced `timedRounds` with a `Float64Array(2)` time slot (t0 / t1), armed once per timed run
  on 5 tool-owned non-allocating dummy entries plus a forced optimization. If it is not TF after a window the lane is
  VOID NOT-TF (tool) (C-23). A window that allocated tool bytes is VOID WINDOW-BYTES tool-bytes=<n> != 0.
- Each timed lane prints `WINDOW lane=<id> tool-bytes=<n> scavenges=<k>`; `npm run torture` gates zero tool bytes in
  the window (C-23).
- Zero tool bytes is scoped to node >= 26 (C-31). On Node 22 `performance.now()` boxes 16 B per read, so the WINDOW
  row cannot hold there. CI runs `npm test` on node 22 / 24 / 26 and `npm run torture` on the node 26 legs only;
  `test/torture.mjs` exits 1 on node < 26 rather than skipping. `engines` stays >= 22.

## Consequence: the first window bytes were kernel bytes (C-43, C-48)

A first torture calibration on the R1 lane printed a non-zero `tool-bytes` on a PASS lane. The KILL rule on a
non-zero tool-bytes stood (C-43), and a diagnosis unit found that those bytes were lane-kernel JIT bytes (synchronous
TurboFan compiles of the kernel callee inside the window), not tool bytes; the tool owned only a Maglev compile of the
`performance` getter. The fix (C-48): after sizing and before the GC window each lane runs up to 3 untimed settle
passes at the timed shape, until one pass reads exactly 0 bytes (NaN, negative, positive or non-number never settles;
-0 counts as 0). `performance` is hoisted to a module `const PERF`, and `armTimed` pre-tiers `newSpaceUsed` and
`windowProbe`. None 0 after 3 passes is VOID TIER-SETTLE, never PASS; the lane's single window still runs and no lane
is re-run (C-7). Torture row T-SETTLE, with a must-fail control (`AB_GATE_INJECT=no-settle`) and a `settle-void` row,
carries it (C-49).

## Alternatives rejected

- Raising the warm-round count instead of settling: every round is inside the GC window.
- Keeping the prototype's loop: its tier state across the window cannot be checked.

## Re-proof

U9 PASS valid=5/5 attempts=5 (C-23; log: research/u9/judge.log). Method: 5 local `quiet-lock run --strict` holds of bench/reproof.mjs, one hold per call, the hoisted timedRounds (G, frozen b418c3a / ABGate.js 1d4d4255) interleaved against frozen ab-proto 74f1a3d4 (P). Statistic (C-36): r(B/A) = (G1+G2)/(P1+P2) per hold per gated lane, then the median over the 5 holds. Pre-registered PASS (C-36): the median inside its band on every gated lane and every per-hold r inside its band; the must-fail mutant M (B scaled up, C-36) must be flagged.

Result, median r(B/A): bounds:1e5:1e3 0.9944, bounds:1e5:1e5 1.0044, null:1e5:1e3 0.9975, all inside the pre-registered bands. Per-hold r ranges over 0.9857 to 1.0167, inside the per-hold band. Twin t = P2/P1 ranges over 0.9903 to 1.0262, inside the C-44 twin band, and the judge reads every hold VALID. The must-fail mutant fires: median r' 1.0444 (bounds:1e5:1e3), 1.0378 (bounds:1e5:1e5), 1.0410 (null:1e5:1e3).

Provenance: one run of 5 holds, 2026-11-27, local host darwin arm64 Apple M4 Pro (12 cores), Node 26, QUIET at every start, one `quiet-lock run --strict` per hold, all exit 0. STATISTICAL tier: gated once per release; the hosted both-OS result is separate and not yet run (C-24, U11).

r(B/AB) (C-69 / A40): REPORTED, never a KILL. Medians 1.0014 (bounds:1e5:1e3) and 1.0795 (bounds:1e5:1e5), printed in research/u9/judge.log. The mechanism of the G-vs-P AB offset is open: U9F R3 CONFIRMED the C-48 performance hoist as its cause, the R3b repeat NOT REPRODUCED that, so the hoist attribution is UNCONFIRMED; the offset itself recurs in R2, R3 and R3b. Every B/A band is unchanged.
