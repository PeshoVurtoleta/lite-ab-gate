# mocks/oracle/ -- Oracle, Contract & Isolation (`--oracle-only`) Corpus

Untimed corpus running tiny original JS kernels through `ABGate.js <gate.mjs> --oracle-only` under `REQUIRED_FLAGS`: the oracle / fold / TF / workFloor pre-clock checks, per-copy data isolation (C-83), spec-name and own-key rules, and the `frozen` / `live` anchor checks. Every case states ONE claim and the documented line it rests on (README line numbers are of the d9c7543 README); a claim resting on source only says so. Every case carries a `forbid` list naming the plausible wrong outputs.

## Cases (43)

| Case | Kind | Expect | Known (known_got) | Claim |
| --- | --- | --- | --- | --- |
| `clean-anchor-reach-zero-sum` | `same` | `CLEAN` | - | a legal lane whose reference fold sums to 0 over [0, NQ=32) and whose op 32 folds non-zero stays exit 0, no STOP ANCHOR (C-85 A54, Q-FX5A-ZEROSUM (a)); regression pin, passes on HEAD; reads STOP ANCHOR on a P-9 probe without the second window |
| `clean-constant-fold-same-records` | `same` | `CLEAN` | - | a constant foldOf is legal when every ref record is identical across ops (README:98 "A constant fold over records that are identical for every op is legal") |
| `clean-copy-bigint64array` | `same` | `CLEAN` | - | a BigInt64Array in data is copied by its slice() and the oracle passes (README:97 every other typed array by its slice()) |
| `clean-copy-buffer` | `same` | `CLEAN` | - | a pooled Node Buffer in data is copied into a fresh Buffer outside the allocation pool and the oracle passes (README:97 C-83 copy rules) |
| `clean-copy-dataview-offset` | `same` | `CLEAN` | - | a DataView with a non-zero byteOffset in data is copied into a new DataView over a fresh copy of its bytes and the oracle passes (README:97 C-83 copy rules) |
| `clean-copy-uint8clamped` | `same` | `CLEAN` | - | a Uint8ClampedArray in data (values clamped at 255) is copied by its slice() and the oracle passes (README:97) |
| `clean-float64-class` | `same` | `CLEAN` | - | an ES class method anchor over a Float64Array holding -0 and +-Infinity compiles per copy and passes --oracle-only (README:92 setup/run/one compiled in each copy's scope, so class kernels work) |
| `clean-int32-smi` | `same` | `CLEAN` | - | a clean Int32Array kernel whose one() records match the independent BigInt ref passes --oracle-only (README:176 oracle + fold + TF, no clock; README:93 one() vs ref) |
| `clean-scalar-nan` | `same` | `CLEAN` | - | a NaN scalar in data equals NaN under the oracle's Object.is scalar compare, so the lane passes (README:97 "a NaN scalar equals NaN") |
| `guard-anchor-not-found` | `guard` | `STOP` | - | an anchor text that occurs nowhere in the source is STOP ANCHOR (README:92 anchor is unique text; the tool words both cases "not unique", source ABGate.js:173) |
| `guard-anchor-not-unique` | `guard` | `STOP` | - | an anchor text that occurs twice in the source is STOP ANCHOR "not unique" (README:92 anchor is unique text) |
| `guard-anchor-probe-cannot-discriminate` | `guard` | `STOP` | `UNSCHEDULED/C-85:A54-5b` (CLEAN) | a lane folding 0 over [0, 32) AND at op 32 (want1 === want2) is STOP HARNESS "probe cannot discriminate" pre-clock (C-85 A54); HEAD has no P-9 probe and reads CLEAN |
| `guard-buffer-mutation-isolated` | `guard` | `STOP` | - | B writing 0xEE into byte 0 of its Buffer copy leaves lane.data intact and the oracle reports STOP ORACLE on data.buf at byte 0 (README:97 "compares every view byte for byte"; reason text source ABGate.js checkArr) |
| `guard-constant-fold-blind` | `guard` | `STOP` | - | foldOf () => 7 over ref records that differ across ops is STOP HARNESS pre-clock (README:98 blind foldOf is refused) |
| `guard-data-object` | `guard` | `STOP` | - | a plain object inside make().data is STOP HARNESS: data holds typed arrays and scalars only (ABGate.d.ts:33, README:97) |
| `guard-data-own-proto-key` | `guard` | `STOP` | `UNSCHEDULED/Q-MK2-PROTO:#7` (STOP) | a lane data object with an OWN enumerable "__proto__" key is STOP HARNESS pre-clock, never STOP ORACLE (Q-MK2-PROTO (a), M15 precedent); HEAD reads STOP ORACLE (data.__proto__ differs), so known_text tells the two apart |
| `guard-dataview-mutation-isolated` | `guard` | `STOP` | - | B writing 0xEE at relative byte 3 of its DataView copy is caught as STOP ORACLE on data.dv at relative byte 3 (README:97 a DataView is compared byte for byte; reason text source ABGate.js checkArr) |
| `guard-duplicate-frozen-name` | `guard` | `STOP` | - | two frozen entries with the same name are STOP HARNESS before any file is read (README:99 "A frozen name is ... unique") |
| `guard-frozen-sha-drift` | `guard` | `STOP` | - | a frozen file whose sha256 differs from the pinned value is STOP ANCHOR frozen-sha (README:91 "each file is pinned by sha256") |
| `guard-frozen-unreadable` | `guard` | `STOP` | - | a frozen path that does not exist is STOP ANCHOR frozen-unreadable naming the declared path (source ABGate.js:178, C-21) |
| `guard-hosted-abs-path` | `guard` | `STOP` | - | an absolute frozen path under GITHUB_ACTIONS=true is STOP HARNESS pre-clock (README:91, ABGate.d.ts:70, C-25) |
| `guard-lane-id-all` | `guard` | `STOP` | `UNSCHEDULED/Q-MK2-ALL:#11` (CLEAN) | lane id "ALL" is reserved: STOP HARNESS from the producer spec check, refused by judgeSpec too (Q-MK2-ALL (a)); HEAD accepts it |
| `guard-live-drift` | `guard` | `STOP` | - | a live twin that differs from the frozen file by ONE byte (16777619 -> 16777618) is STOP ANCHOR live-drift (README:91, ABGate.d.ts:70 byte-identical) |
| `guard-live-unreadable` | `guard` | `STOP` | - | a declared live path that does not exist is STOP ANCHOR live-unreadable naming the declared path (source ABGate.js:178, C-21) |
| `guard-neg-zero-vs-pos-zero` | `guard` | `STOP` | - | B returning +0 where the ref writes -0 at op 5 is not a reproduced record (README:93 one() must reproduce ref); the compare is on the Float64 bit pattern although +0 === -0 (source ABGate.js record compare) |
| `guard-own-key-C` | `guard` | `CLEAN` | - | a C inherited through Object.prototype (would exceed C_MAX) is ignored: the optional key is read as an OWN key only (README:99); regression pin, passes on old and new code |
| `guard-own-key-K` | `guard` | `CLEAN` | - | a K inherited through Object.prototype (would be below K_ROUNDS) is ignored: the optional key is read as an OWN key only (README:99); regression pin, passes on old and new code |
| `guard-own-key-harnessControls` | `guard` | `CLEAN` | - | a harnessControls inherited through Object.prototype (would be a malformed value) is ignored: the optional key is read as an OWN key only (README:99); regression pin, passes on old and new code |
| `guard-own-key-live` | `guard` | `CLEAN` | - | a frozen live inherited through Object.prototype (would name an unreadable file) is ignored: the optional key is read as an OWN key only (README:99); regression pin, passes on old and new code |
| `guard-own-key-shape` | `guard` | `CLEAN` | - | a shape inherited through Object.prototype (would be a malformed entry) is ignored: the optional key is read as an OWN key only (README:99); regression pin, passes on old and new code |
| `guard-own-key-workfloor` | `guard` | `CLEAN` | - | a lane workFloor inherited through Object.prototype (would VOID every window) is ignored: the optional key is read as an OWN key only (README:99); regression pin, passes on old and new code |
| `guard-typedarray-mutation` | `guard` | `STOP` | - | B setting aux[0] = 1 after its run() (records and folds unchanged) is caught as STOP ORACLE on data.aux (README:97 every view compared byte for byte; reason text source ABGate.js checkArr) |
| `guard-workfloor-bracket` | `guard` | `STOP` | - | a workFloor reason holding "]" is STOP HARNESS pre-clock (README:108 charset) |
| `guard-workfloor-control-char` | `guard` | `STOP` | - | a workFloor reason holding the real control character 0x01 is STOP HARNESS pre-clock (README:108 "0x00-0x1f") |
| `guard-workfloor-double-space` | `guard` | `STOP` | `UNSCHEDULED/Q-MK2-FLOOR:#3` (VOID) | a workFloor reason "FLOOR  x" (double space) is STOP HARNESS pre-clock (Q-MK2-FLOOR (a), judge VOID item shape); HEAD reads VOID FLOOR, exit 2 |
| `guard-workfloor-kind-space-only` | `guard` | `STOP` | `UNSCHEDULED/Q-MK2-FLOOR:#3` (VOID) | a workFloor reason "FLOOR " (kind + one space, no text) is STOP HARNESS pre-clock (Q-MK2-FLOOR (a)); HEAD reads VOID FLOOR, exit 2 |
| `guard-workfloor-malformed` | `guard` | `STOP` | - | a workFloor reason that is not "<KIND> <text>" (no space after the kind) is STOP HARNESS (README:107 malformed reason) |
| `guard-workfloor-nano-prefix` | `guard` | `STOP` | - | a workFloor reason NANO x is refused because it starts with the reserved kind NAN (README:107 "NANO x is refused too") |
| `guard-workfloor-reserved-prefix` | `guard` | `STOP` | - | a workFloor reason starting with the reserved tool VOID kind ALLOC is STOP HARNESS pre-clock (README:107 prefix match, C-59) |
| `guard-workfloor-semicolon` | `guard` | `STOP` | - | a workFloor reason holding "; " is STOP HARNESS pre-clock (README:108 charset) |
| `guard-workfloor-void-gated` | `change` | `VOID` | - | a legal workFloor reason on a gated lane makes --oracle-only exit 2 with a VOID LOW-WORK line (README:107 reason becomes that lane's VOID item; README:125 VOID on a gated lane; exit map source ABGate.js:26) |
| `limit-reps-hoisted-fold` | `limit` | `CLEAN` | - | --oracle-only runs run() only at reps = 1 (source ABGate.js:712,714), so a B that hoists the reps loop and returns imul(acc, reps) equals A and reads CLEAN here; the timed twin timed/change-reps-hoisted-finding reads FINDING |
| `teeth-wrong-expect` | `teeth` | `CLEAN (teeth_got=STOP)` | - | negative control: a broken B (STOP ORACLE) paired with the wrong expect CLEAN must be judged TEETH-OK only because the reason is STOP ORACLE on a B copy |

## Notes

- `guard-own-key-*` and `clean-*` cases pass on the old and the new code: they are regression pins, not fix-proofs.
- `guard-workfloor-control-char` uses a real 0x01 byte at run time; the reason is echoed JSON-escaped.
- Not covered (no citable documented answer): VOID AA-DRIFT / REPS-DRIFT / NAN / lane NOT-TF in `--oracle-only` (timed-only paths), the non-pure workFloor backstop (timed), M4 (docs only, FX-9).
- Ruled but no case yet: M3 (C-77, FX-5: STOP ANCHOR when run() does not reach its anchored entry; C-77 fixes no
  message wording, so a case waits for FX-5).
