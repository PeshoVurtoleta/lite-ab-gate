# mocks/timed/ -- V8 JIT, GC, Deopt & Timing (`--run ALL`) Corpus

**STATISTICAL tier (`C-3`)**: never run by default. Run only under `quiet-lock run` (`QUIET_LOCK_HOST` set, Q-MR-TIMEDNOISE); a NO-VERDICT whose only VOID kinds are AA-DRIFT / SLOW-DEAD reads INCONCLUSIVE, not a failure. One minimal kernel pair (`A` vs `B`) per case with an independent reference oracle. The statistical cases were authored from documented / source claims and have NOT been run by the author; the orchestrator runs them under the lock.

## Cases (14)

| Case | Kind | Expect | Known (known_got) | Claim |
| --- | --- | --- | --- | --- |
| `aa-heavy-kernel-spin-48` | `aa` | `PASS` | - | twin of change-slow-dead-void: the SAME heavy kernel with an adequate declared spin (48) is not SLOW-DEAD and the identical A = B lane passes (README:245 too small a spin reads VOID SLOW-DEAD) |
| `aa-identical-smi` | `aa` | `PASS` | - | identical zero-GC Int32 kernels A and B read WITHIN with clean controls and the gated lane passes (README:68 word band, README:125 verdicts) |
| `change-alloc-extab-void` | `change` | `NO-VERDICT` | - | a 320 KB Float64Array parked every 2048 ops leaves allocBop without a valid window (external-memory pressure triggers a GC inside the window, so allocBop reads Infinity, source ABGate.js allocWindow/allocBop): VOID ALLOC, NO VERDICT; no host-dependent secondary VOID is pinned |
| `change-alloc-los-array-void` | `change` | `NO-VERDICT` | - | a 40000-element array parked every 1024 ops leaves allocBop without a valid window (a GC fires inside the window, so allocWindow returns null and allocBop reads Infinity, source ABGate.js allocWindow/allocBop): VOID ALLOC, NO VERDICT; no host-dependent secondary VOID is pinned |
| `change-alloc-once-per-call-settle` | `change` | `NO-VERDICT` | - | a fixed allocation once per run() call cancels in allocBop (bN - b1, source ABGate.js allocBop) so B reads 0.0000 B/op, but the end-to-end settle passes still see the bytes: VOID TIER-SETTLE, NO VERDICT (MERGE M1 91, M32) |
| `change-alloc-start-gt-0-settle` | `change` | `NO-VERDICT` | `FX-5/M1` (`NO-VERDICT`) | B allocates an object per op only when start > 0; allocBop measures at start 0 and sees nothing, so the lane is not VOID ALLOC at HEAD (MERGE M1 "start > 0" class); C-72 (FX-5) measures at window starts too, so the fixed tool reads VOID ALLOC |
| `change-bigint-alloc-void` | `change` | `NO-VERDICT` | - | BigInt arithmetic per op allocates heap BigInts above 1/64 B/op: VOID ALLOC, NO VERDICT (README:125; ALLOC_MAX source ABGate.js) |
| `change-closure-alloc-void` | `change` | `NO-VERDICT` | - | an escaping closure per op allocates a JSFunction and Context above 1/64 B/op: VOID ALLOC, NO VERDICT (README:125; ALLOC_MAX source ABGate.js) |
| `change-double-work-finding` | `change` | `FINDING` | - | a candidate doing twice the work, gated WITHIN, reads SLOWER outside the band: VERDICT FINDING (README:68 word band, exit 3) |
| `change-reps-hoisted-finding` | `change` | `FINDING` | - | B hoists the reps loop and returns imul(acc, reps): the fold is right, the work is 1/reps of A, so the gated-WITHIN lane reads FASTER and is a FINDING (README:68 FASTER word); the oracle-only twin oracle/limit-reps-hoisted-fold reads CLEAN |
| `change-slow-dead-void` | `change` | `NO-VERDICT` | - | a lane declaring spin=1 for a heavy entry has too small a spin and reads VOID SLOW-DEAD (README:245 "too small reads VOID SLOW-DEAD", C-6) |
| `change-young-alloc-void` | `change` | `NO-VERDICT` | - | an escaping object literal per op allocates in new space well above 1/64 B/op: VOID ALLOC, NO VERDICT (README:125 VOID on a gated lane; ALLOC_MAX source ABGate.js) |
| `known-smi-setup-number` | `guard` | `STOP` | `FX-5/M17-setup-number` (`NO-VERDICT`) | a lane whose setup(d) returns a number is refused pre-clock as STOP HARNESS (SPEC C-70, RULINGS Q-X-HOT (a), MERGE M17); HEAD instead deopts timedRounds and reads VOID NOT-TF tool |
| `teeth-wrong-expect` | `teeth` | `PASS (teeth_got=FINDING)` | - | negative control: the 2x-work FINDING paired with the wrong expect PASS is TEETH-OK only because the reason is VERDICT FINDING on the double lane |

## Notes

- `change-alloc-start-gt-0-settle` is `known FX-5/M1` with `known_got` equal to `expect.verdict` (NO-VERDICT): the reason differs (`known_text` TIER-SETTLE vs `expect` VOID ALLOC). The runner must allow that combination.
- Node < 26: C-73 (FX-5) adds VOID WINDOW-BYTES when tool bytes are not 0, and Node 22 `performance.now()` boxes (README:235); no `expect_by_major` is set, so PASS cases may read differently there.

Retired: `change-alloc-pregrown-append-m1` (an M1 witness candidate) read VOID ALLOC already at HEAD, so it did not reproduce
M1; it lives in `.handoff/mocks-review/retired/` (repo-local, gitignored). M1's outside-new-space half has no witness case yet.
