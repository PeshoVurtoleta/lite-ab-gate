# mocks/cli/ -- CLI, Flags, Environment & `--selftest-untimed` Corpus

Untimed corpus for `ABGate.js` argument parsing, `REQUIRED_FLAGS` (one case per flag omitted), host-field env checks, `--run` id lists, `--verdict-file` and `--selftest-untimed`. One claim per case; `known` cases carry `known_got` (HEAD verdict) plus `known_text` (HEAD reason) and an `expect` that is the FIXED verdict.

## Cases (19)

| Case | Kind | Expect | Known (known_got) | Claim |
| --- | --- | --- | --- | --- |
| `guard-bad-quiet-lock-host` | `guard` | `STOP` | - | a QUIET_LOCK_HOST that is set and holds whitespace is STOP CLI before any HEADER (README:182 "one token with no whitespace") |
| `guard-empty-quiet-lock-host` | `guard` | `CLEAN` | - | an EMPTY QUIET_LOCK_HOST is accepted: only a value that is set, non-empty and not one token is STOP CLI (README:182) |
| `guard-missing-allow-natives-syntax` | `guard` | `STOP` | - | omitting ONLY --allow-natives-syntax from REQUIRED_FLAGS (the other five present) stops with STOP FLAGS naming it (README:172 $FLAGS; ABGate.js REQUIRED_FLAGS) |
| `guard-missing-expose-gc` | `guard` | `STOP` | - | omitting ONLY --expose-gc from REQUIRED_FLAGS (the other five present) stops with STOP FLAGS naming it (README:172 $FLAGS; ABGate.js REQUIRED_FLAGS) |
| `guard-missing-max-semi-space` | `guard` | `STOP` | - | omitting ONLY --max-semi-space-size=4 from REQUIRED_FLAGS (the other five present) stops with STOP FLAGS naming it (README:172 $FLAGS; ABGate.js REQUIRED_FLAGS) |
| `guard-missing-min-semi-space` | `guard` | `STOP` | - | omitting ONLY --min-semi-space-size=4 from REQUIRED_FLAGS (the other five present) stops with STOP FLAGS naming it (README:172 $FLAGS; ABGate.js REQUIRED_FLAGS) |
| `guard-missing-no-concurrent-recompilation` | `guard` | `STOP` | - | omitting ONLY --no-concurrent-recompilation from REQUIRED_FLAGS (the other five present) stops with STOP FLAGS naming it (README:172 $FLAGS; ABGate.js REQUIRED_FLAGS) |
| `guard-missing-single-threaded-gc` | `guard` | `STOP` | - | omitting ONLY --single-threaded-gc from REQUIRED_FLAGS (the other five present) stops with STOP FLAGS naming it (README:172 $FLAGS; ABGate.js REQUIRED_FLAGS) |
| `guard-run-all-ids-not-literal-all` | `guard` | `CLEAN` | - | --run a,b naming every lane prints HEADER rung=a,b, not the literal rung=ALL (README:174-175, C-83) |
| `guard-run-ids-dedup-spec-order` | `guard` | `CLEAN` | - | --run b,a,a prints HEADER rung=a,b: spec order, duplicates removed (README:175) |
| `guard-unknown-cli-flag` | `guard` | `STOP` | - | an unknown CLI flag --runs is STOP CLI with a did-you-mean --run hint (source ABGate.js parseCli; README:172-179 lists the flags) |
| `known-dup-k-flag` | `guard` | `STOP` | `FX-6/M20-dup-flag` (`CLEAN`) | a duplicated --K (--K 11 --K 13) should be STOP CLI; HEAD lets the last win (MERGE M20 "duplicate flags last-win") |
| `known-hex-k` | `guard` | `STOP` | `FX-6/M20-hex-k` (`CLEAN`) | a non-decimal --K 0x0b should be STOP CLI; HEAD reads it as 11 (MERGE M20 "--K 0xb") |
| `known-inject-leak-verdict-file` | `guard` | `STOP` | `FX-6/M20-inject-verdict-file` (`PASS`) | an unknown AB_GATE_INJECT value should be STOP CLI even under --verdict-file (README:179 untimed, no flags; MERGE M20 "inject env reaches --verdict-file", source ABGate.js:1755-1757); HEAD ignores it and judges the log |
| `known-override-concurrent-recompilation` | `guard` | `STOP` | `FX-6/M19-flag-conflict` (`CLEAN`) | a trailing --concurrent-recompilation after the six required flags (undoing --no-concurrent-recompilation) should be STOP FLAGS; HEAD accepts it (MERGE M19, SPEC C-78: STOP FLAGS on a conflicting required-family flag; FX-6) |
| `known-override-max-semi-space` | `guard` | `STOP` | `FX-6/M19-flag-conflict` (`CLEAN`) | a trailing --max-semi-space-size=64 after the six required flags (overriding =4) should be STOP FLAGS; HEAD accepts it (MERGE M19, SPEC C-78; FX-6) |
| `selftest-untimed-clean` | `same` | `OK` | - | --selftest-untimed on a frozen-only gate runs the untimed rows and prints SELFTEST all ok (README:177) |
| `selftest-untimed-live-bound` | `same` | `OK` | - | --selftest-untimed on a live-bound gate runs the live-drift child row pre-clock and prints SELFTEST all ok (README:177; row text source ABGate.js selftest) |
| `teeth-wrong-expect` | `teeth` | `CLEAN (teeth_got=STOP)` | - | negative control: a gate run with no V8 flags hits STOP FLAGS; paired with the wrong expect CLEAN it is TEETH-OK only for that reason |

## Notes

- Flag cases run with the five other `REQUIRED_FLAGS` present, so the STOP FLAGS line names exactly the omitted one.
- `known-*` fix-unit tags follow MERGE.md section 3: M19 (conflicting V8 flag, SPEC C-78 STOP FLAGS) and M20 (inject env under --verdict-file, duplicate flags, `--K 0xb`) are both FX-6. M20 has no ruled C-id: its fixed verdict `STOP CLI` is this corpus's expectation, for the FX-6 planner to confirm.
