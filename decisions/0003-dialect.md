# 0003 -- One named legacy dialect (Q-DIALECT)

Status: accepted (C-27); amended by C-33 (laneSha).

## Context

LiteBisect's `bench/ab-gate.mjs` (7e0f9262) logs have no AB column, no warm-round field, no HEADER spec line and no
PROV grammar. The later migration of LiteBisect onto this package starts by re-judging its existing logs, so the
judge must reproduce that gate's VERDICT / REPORTED / exit bytes for an ab-gate-shaped log given LiteBisect's lanes,
gated words and shape as declared data (C-9). Nothing in this package edits LiteBisect (C-9).

## Decision

- One judge-only dialect, `'ab-gate@7e0f9262'`, skips exactly the 4 tool-only checks: the HEADER spec line, reps /
  AB / n-a, warm (RESULT warm=1, WARM line, RAW of K values), and the PROV grammar (PROV start / end, HEADER arch)
  (C-27).
- It is reachable only through the API (`judgeSpec({ dialect })`), never from a gate file or the CLI (C-27).
- The tool dialect (dialect omitted) is strict: it requires warm=1, one WARM line per lane and RAW columns of exactly
  K values (C-28), and `laneSha` (64 lowercase hex) so the HEADER spec line names the gate file that ran. `judgeSpec`
  throws on a missing laneSha; `verdictOf` returns code 2 for a spec built without `judgeSpec` whose laneSha is not
  64 lowercase hex. The legacy dialect ignores laneSha; `ABGate.d.ts` keeps `laneSha?` optional for that reason (C-33).
- The later tool-dialect rules (C-34, C-40..C-42, C-47, C-50, C-51, C-54..C-56) apply to the tool dialect only; the
  legacy dialect skips them.
- FX-3 (C-83) log rules are tool dialect only too: RESULT fields are read before ` VOID=[`; win / spin and reps A / B are
  canonical integers >= 1 (reps compared as text); an empty VOID tail, a tail item off `<KIND> <text>`, a VOID line off
  `VOID <KIND> lane=<id>: <text>` or on an unknown lane; a HEADER cpu holding ` K=` or ` inject=`; PROV end before
  PROV start; a judged line after PROV end; a CR: all run shape (code 2). `verdictOf` also refuses (code 2, both dialects) a spec
  `judgeSpec` refuses on its own judgeSpec keys (laneIds, gated, shape, K, C, run, laneSha, dialect; any other own key is ignored) and judges the frozen copy, never the caller's object. The tail vs VOID-line
  cross-check landed in FX-4A (Q-FX3-VOIDXCHK, C-73 / C-83 VOIDXCHK).

## Consequences

- Legacy parity is a DETERMINISTIC test (`test/parity.abgate.test.mjs`) over a golden ab-gate log fixture.
- A log that merely resembles the legacy shape cannot be judged leniently by accident: leniency needs an explicit
  API option.

## Alternatives rejected

- A tool-wide lenient mode: it would turn every malformed line into a possible PASS (C-14).
- A dialect flag in the gate file or on the CLI: a gate must not choose how strictly it is judged.

## Amendment (FX-6J, C-94; 2026-12-28)

Tool dialect only unless said otherwise. The legacy dialect reads its logs as before, except that `judgeSpec`
refuses the lane id `ALL` and `verdictOf` throws on a hole or a non-string element (both dialects).

- C-34 (RAW) and C-40 (WARM), beside the lane's VOID NAN item: a value may be exactly `NaN` when the RESULT VOID
  tail names `NAN <COL>` for a column the value is computed from (B/A: A or B; AA, SLOW, AB: A or itself). `NaN`
  with no such item, and any other non-finite token, stay run shape (Q-THR-NANRAW (a)).
- C-51 as amended (Q-FX6J-NANAB (a)): RESULT `ab` may read `NaN[NaN..NaN]` beside NAN A or AB, `B/AB` beside NAN B
  or AB, and wordAB must then read NONE. A finite RESULT triple over a licensed NaN RAW column is refused (C-74).
- Stray heads (C-84 Q-FX4-STRAY): a `RESULT` / `RAW` / `WARM` line (one-space head) with no `lane=<id> ` after it is
  run shape; no other check reads it.
- LF: an element of `lines` holding a LF is run shape (the CLI splits a log at every LF, so API == CLI). A hole or a
  non-string element is a `TypeError` in both dialects.
