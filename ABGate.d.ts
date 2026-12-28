// ABGate.d.ts -- @zakkster/lite-ab-gate: types for the STATISTICAL timing A/B gate.
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>
// ASCII only. Matches ABGate.js export for export (names, optionality, readonly, literal types).
// judgeSpec / verdictOf match rung J1 (C-13, C-14, C-27, C-28, C-33).
// Tool dialect only (the legacy dialect skips these): C-34, C-40..C-42, C-47, C-50, C-51, C-54..C-56, C-83 (FX-3 log rules; the M15 judgeSpec hand-off runs in both dialects).

/** A verdict word printed per lane: B/A against the A/A band (C-5). (LaneRow.word and wordAB also admit 'NONE' = a non-finite median.) */
export type Word = 'FASTER' | 'SLOWER' | 'WITHIN';

/** Median and quartiles of a per-round ratio / time vector. Any field can be NaN when the vector holds a non-finite value. */
export interface Stat {
    readonly med: number;
    readonly q1: number;
    readonly q3: number;
}

/** One column of a lane: kernel SOURCE TEXT bound to a frozen file (C-13). All text, compiled fresh per copy. */
export interface Col {
    /** The `frozen[].name` this column's kernel comes from. */
    readonly source: string;
    /** Unique text in the (transformed) source, ending in `{`: the opening of the entry body. */
    readonly anchor: string;
    /** Text starting `function setup(`: builds the copy state; runs inside the copy's own scope. */
    readonly setup: string;
    /** Text starting `function run(`: `run(st, start, n, reps)` returns an int32 fold over ops [start, start + n) x reps. */
    readonly run: string;
    /** Text starting `function one(`: `one(st, op)` returns a Float64Array whose first recLen slots are op's record. */
    readonly one: string;
}

/** What `lane.make()` returns: the lane data, the independent oracle and the per-op int32 fold. */
export interface LaneMade {
    /** Typed arrays (copied per copy) and scalars only; anything else is a HARNESS stop. Copy rules (C-83): a Buffer is copied into a fresh Buffer outside the allocation pool (Buffer#slice is a view), a DataView into a new DataView over a fresh copy of its bytes, every other typed array by its slice(); a DataView from another realm is STOP HARNESS 'lane data.<key>: only typed arrays and scalars are copied per copy'; an own `__proto__` key (JSON.parse makes one) is STOP HARNESS 'lane data.__proto__: a data key named __proto__ is refused (the per-copy copy cannot hold it)'; a copy that still shares the source's ArrayBuffer is STOP HARNESS. The oracle compares every view byte for byte (a DataView counts its bytes in data-elements-compared) and every scalar by Object.is (a NaN scalar equals NaN). */
    readonly data: { readonly [key: string]: ArrayBufferView | number | string | boolean };
    /** The reference: writes op's record into out[off .. off + recLen). */
    readonly ref: (op: number, out: Float64Array, off: number) => void;
    /** The in-clock fold of one op's record, an int32. It must read the record (C-83): the same int32 for every op while the ref records are not all identical across ops is STOP HARNESS '<id>: foldOf is constant (<c>) over <ops> ops but its ref records differ' (pre-clock); a constant fold over records identical for every op is legal. make() runs twice per --oracle-only or timed run: once in the pre-clock fold probe (result discarded), once for the run. */
    readonly foldOf: (rec: Float64Array, off: number) => number;
}

/** One lane: an A column against a B column over `ops` operations. */
export interface Lane {
    /** Letters, digits and `: . _ -` only. Unique. Not `__proto__` and not `ALL` (reserved: --run ALL selects every lane) (STOP HARNESS). */
    readonly id: string;
    /** Power of two, 4 .. 2^24. */
    readonly ops: number;
    /** 1 .. ops / 2. */
    readonly minWindow: number;
    /** Positive integer: the SLOW column's spin per kernel entry (the tool never calibrates it, C-6). */
    readonly spin: number;
    /** Positive integer: record length in Float64 slots. */
    readonly recLen: number;
    readonly A: Col;
    readonly B: Col;
    /** `[from, to]`, two different strings: the bent-oracle selftest edit of B's text. */
    readonly bend: readonly [string, string];
    readonly make: () => LaneMade;
    /** Optional: a reason text when the window [start, start + n) holds too little work, else null. Format "<KIND> <text>" (C-59): one space, then text that starts with a non-space. A reason starting with one of the 9 reserved tool VOID kinds (SLOW-DEAD, AA-DRIFT, REPS-DRIFT, NOT-TF, ALLOC, GC-WINDOW, WINDOW-BYTES (the in-window loop allocated tool bytes), NAN, TIER-SETTLE) is STOP HARNESS 'spec: ...'; the prefix rule reserves them as a prefix ("NANO x" is reserved too). Pre-clock, for every lane and every (start, n) pair a run can ask, only the reason FORMAT and the reserved kinds are checked (a non-null reason there is a STOP only if malformed or reserved; it is not a VOID). The VOID itself is raised by the backstop: floorReason runs once per lane after the window is sized and before it is timed (at the shortest window under --oracle-only). A reason holding a control character (0x00-0x1f, 0x7f), '; ' or ']' is STOP HARNESS 'spec: ...' pre-clock too (C-83: a reason is one VOID line and one VOID=[...] item). Keep it pure in (start, n). */
    readonly workFloor?: (start: number, n: number) => string | null;
}

/** A frozen kernel file, pinned by sha256 (whole-file identity), optionally bound to its live twin. */
export interface Frozen {
    /** Non-empty, unique across `frozen`, not `__proto__`, and no `:`, `,` or whitespace (it is printed in the HEADER transform= field). Checked by defineGate, before any file is read. */
    readonly name: string;
    /** Path to the frozen file. Relative = against the gate file's directory; absolute = local only (STOP HARNESS when GITHUB_ACTIONS=true). */
    readonly frozen: string;
    /** Full 64-hex sha256 of the frozen file. */
    readonly sha256: string;
    /** Optional path to the live file, which must be byte-identical to the frozen one (else STOP ANCHOR). Same path rules. No live = frozen only. */
    readonly live?: string;
}

/**
 * The per-lane row handed (deep-frozen) to `harnessControls` on a timed run, before the verdict (C-20).
 * Rows are plain data: every object and array in them is frozen.
 */
export interface LaneRow {
    readonly lane: string;
    readonly gated: boolean;
    /** B / A per round. */
    readonly ratio: Stat;
    /** B - A in ns per round. */
    readonly delta: Stat;
    /** AA / A (the A/A noise twin). */
    readonly aa: Stat;
    /** SLOW / A (the spin control). */
    readonly slow: Stat;
    /** AB / A (REPORTED only) or null when B's reps equal A's. */
    readonly ab: Stat | null;
    /** B / AB or null when B's reps equal A's. */
    readonly bab: Stat | null;
    readonly wordAB: Word | 'NONE' | 'n/a';
    /** Per column (A, B, AA, SLOW, and AB when present): ns per op. */
    readonly ns: { readonly [col: string]: Stat };
    /** Per column: bytes per op. */
    readonly bop: { readonly [col: string]: number };
    /** The window length in ops. */
    readonly win: number;
    readonly reps: number;
    readonly repsB: number;
    /** VOID reasons, each starting with its kind (SLOW-DEAD, AA-DRIFT, ...). */
    readonly voids: readonly string[];
    readonly word: Word | 'NONE';
}

/** The gate spec: the default export of a gate file, or the argument of `defineGate`. Plain objects only. Unknown keys fail closed. Optional keys (shape, harnessControls, K, C, Lane.workFloor, Frozen.live) are read as OWN keys only: a value inherited through a prototype is never read. */
export interface GateSpec {
    /** Letters, digits and `: . _ -` only. */
    readonly name: string;
    /** Non-empty. */
    readonly frozen: readonly Frozen[];
    /** Turns a frozen file's text into the kernel text the columns anchor in. */
    readonly transform: (name: string, text: string) => string;
    /** Lane id -> expected word. Non-empty (C-14: an empty map throws). Every key must be a lane id. */
    readonly gated: { readonly [laneId: string]: Word };
    /** Extra HEADER shape fields, `[key, value]`, both strings (never coerced): key letters / digits, unique, not a HEADER rung= token (rung, node, arch, v8, cpu, K, C, inject, ops, minWindow); value non-empty with no whitespace. */
    readonly shape?: ReadonlyArray<readonly [string, string]>;
    /** Non-empty. */
    readonly lanes: readonly Lane[];
    /** Optional cross-lane controls on a timed run: `stop(msg)` throws STOP HARNESS -> NO VERDICT. Synchronous (C-76): it runs after the last lane and before the PROV end line, and must return undefined; any other return (a Promise of an async function included) is STOP HARNESS. */
    readonly harnessControls?: (rows: readonly LaneRow[], stop: (msg: string) => never) => undefined;
    /** Rounds per window: an integer in 11 .. 51 (C-4 / C-19: a gate may raise K, never lower it). Default K_ROUNDS. */
    readonly K?: number;
    /** Fresh compilations per column: an integer in 3 .. 9 (C-4 / C-19). Default C_COPIES. */
    readonly C?: number;
}

/** judgeSpec input (C-27): a PLAIN object; an unknown key throws (C-13). Band, SLOW and ALLOC limits are constants (AA_LO ...), not keys. */
export interface JudgeSpecInput {
    /** Every lane id of the gate (non-empty, unique, [A-Za-z0-9:._-]+, not __proto__, not ALL). */
    readonly laneIds: readonly string[];
    /** Lane id -> expected word; at least one entry (C-14), every key in laneIds, every word FASTER / SLOWER / WITHIN. */
    readonly gated: { readonly [laneId: string]: Word };
    /** The extra HEADER shape pairs, as `[key, value]` string pairs in HEADER order (key letters / digits, unique; value no whitespace). Default []. */
    readonly shape?: ReadonlyArray<readonly [string, string]>;
    /** Declared K the log must print: an integer in 11 .. 51 (C-4 / C-19). Default K_ROUNDS. */
    readonly K?: number;
    /** Declared C the log must print: an integer in 3 .. 9 (C-4 / C-19). Default C_COPIES. */
    readonly C?: number;
    /** The rung the log must name (no whitespace). Default 'ALL'. */
    readonly run?: string;
    /** The gate file's sha256 (64 lowercase hex) the HEADER spec line must carry: required in the tool dialect (C-33); judgeSpec throws if omitted. The legacy dialect ignores it. NOTE: it covers the top gate file only. */
    readonly laneSha?: string;
    /** The one judge-only dialect: skips the 4 original tool-only checks (HEADER spec line, reps / AB / n-a, warm (RESULT warm=1, WARM line, RAW of K values), PROV grammar (PROV start / end, HEADER arch)) and every later tool-dialect rule (see the header list). API only, never from a gate file or the CLI. Tool-dialect checks only (C-34, C-40..C-42, C-47, C-50, C-51, C-54..C-56, C-83 FX-3 log rules); the legacy dialect skips them. */
    readonly dialect?: 'ab-gate@7e0f9262';
}

/** The validated judging spec (frozen). Build it with `judgeSpec`. */
export interface JudgeSpec {
    readonly laneIds: readonly string[];
    readonly gated: { readonly [laneId: string]: Word };
    readonly shape: ReadonlyArray<readonly [string, string]>;
    readonly K: number;
    readonly C: number;
    readonly run: string;
    /** 64 lowercase hex in the tool dialect (C-33); null in the legacy dialect. */
    readonly laneSha: string | null;
    readonly dialect?: 'ab-gate@7e0f9262';
}

/** What `verdictOf` returns. */
export interface Judgement {
    /** 0 PASS | 2 NO VERDICT | 3 FINDING (1 is STOP / CRASH, never returned by the judge). */
    readonly code: 0 | 2 | 3;
    /** The `VERDICT ...` line. */
    readonly text: string;
    /** The `REPORTED (never read by the verdict) ...` line. */
    readonly reported: string;
}

/** `runGate(gateFile, opts)` options. A PLAIN object only (own keys; a prototype or Symbol key is STOP CLI). */
export interface RunOptions {
    /** 'ALL' (default for oracleOnly) or comma-separated lane ids. A subset is always NO VERDICT. */
    readonly run?: string;
    /** 1 .. 51. Default = the gate's declared K; any other K is a research run (NO VERDICT, shape mismatch). */
    readonly K?: number;
    /** No clock: oracle + fold + TF + workFloor only. */
    readonly oracleOnly?: boolean;
    /** Where every printed line goes, `write(line + '\n')`. Default process.stdout. */
    readonly out?: { write(s: string): unknown };
}

/** The exit code table: 0 PASS | 1 STOP / CRASH | 2 NO VERDICT | 3 FINDING. */
export declare const EXIT: Readonly<{ PASS: 0; STOP: 1; NO_VERDICT: 2; FINDING: 3 }>;
/** The tool's K (C-4): a gate may declare 11 .. 51. */
export declare const K_ROUNDS: 11;
/** The tool's C (C-4): a gate may declare 3 .. 9. */
export declare const C_COPIES: 3;
/** The A/A band, low edge: aa median must be >= this. */
export declare const AA_LO: 0.95;
/** The A/A band, high edge: aa median must be <= this. */
export declare const AA_HI: 1.05;
/** SLOW control: median must be > this. */
export declare const SLOW_MED: 1.25;
/** SLOW control: q1 must be > this. */
export declare const SLOW_Q1: 1.1;
/** Bytes per op limit (1/64): each column's bop must be in [0, this). */
export declare const ALLOC_MAX: 0.015625;
/**
 * The node flags a gate run needs. The CLI / runGate stop with STOP FLAGS when one is missing from process.execArgv, or
 * (C-78) when execArgv also holds another entry of one of their flag families (a negation, an underscore spelling, another
 * value) that is not one of these six literals. The HEADER prints process.execArgv.
 */
export declare const REQUIRED_FLAGS: readonly [
    '--expose-gc',
    '--allow-natives-syntax',
    '--no-concurrent-recompilation',
    '--min-semi-space-size=4',
    '--max-semi-space-size=4',
    '--single-threaded-gc',
];

/**
 * Validate a gate spec and return a deep-frozen copy (plain objects and arrays copied and frozen; functions kept by
 * reference). Throws an Error whose `.reason === 'HARNESS'` on the first violation: an unknown key, an empty `gated`
 * map ("spec: gated must name at least one lane"), a K below 11 or a C below 3 (cites C-4), a non-plain object, and (C-83) a
 * frozen name that is empty, repeated, `__proto__` or holds `:`, `,` or whitespace; a lane id `__proto__`; a shape entry whose
 * key or value is not a string, whose key repeats or is a HEADER rung= token, or whose value holds whitespace; a lane id
 * `ALL` ("spec: lane id ALL is reserved (--run ALL selects every lane)"). A refusal that echoes a value whose printing
 * throws (cyclic, BigInt) reads '<unprintable <type>>' and keeps its reason (a Symbol prints 'Symbol()', or
 * null inside a shape entry). Not covered: a Symbol `sha256` throws a raw TypeError with no `.reason`.
 */
export declare function defineGate(spec: GateSpec): Readonly<GateSpec>;

/**
 * Build a validated, frozen judging spec. Throws an Error naming the first bad input: a non-plain object or an unknown key
 * (with a did-you-mean hint), an unknown dialect, bad / duplicated lane ids, an empty gated map, a gated id not in laneIds,
 * a bad word, K / C out of range, a bad shape or run, and in the tool dialect a laneSha that is missing or not 64 lowercase
 * hex (C-33). The lane id ALL is refused in both dialects (`judgeSpec: lane id "ALL" is reserved (--run ALL selects every lane)`).
 * Every key, gated word and shape slot is read exactly once, so a getter cannot pass one value to the check and another to
 * the result. A refused value whose printing throws (cyclic, BigInt) reads '<unprintable <type>>' (a bare Symbol prints
 * 'undefined' or 'Symbol()'). Note: lane-sha256 covers the top gate file only (its imports stay module-cached). verdictOf hands a spec's own judgeSpec keys
 * to this function; what it throws there reads code 2 `judgeSpec refused it: <msg>` (FX-3).
 */
export declare function judgeSpec(o: JudgeSpecInput): JudgeSpec;

/**
 * The verdict of a saved log (the live run and `--verdict-file` use the same function). Pure except one lazy, cached read of its own file's sha256 (ownSha8, the C-75 tool-sha note); no other module state. A spec object
 * not built by judgeSpec whose gated map is empty, whose tool-dialect laneSha is not 64 lowercase hex, or whose dialect is
 * unknown reads code 2 (NO VERDICT, never 0), and so does a spec judgeSpec refuses on its own judgeSpec keys (laneIds, gated, shape, K, C, run, laneSha, dialect; any other own key is ignored) (both dialects; text `judgeSpec refused it: <msg>`);
 * the log is judged with the frozen judgeSpec copy only, never the caller's object (an inherited value is never judged: a judge spec key, laneIds / shape / gated included, present only on the prototype chain reads code 2, `judge spec key(s) <k> only on the prototype chain (C-84 Q-FX4B-HASOWN: own keys only)` (an inherited laneSha in the tool dialect keeps the C-33 text `laneSha is not 64 lowercase hex in the tool dialect (C-33)`)). Tool dialect,
 * run shape (code 2, C-83): RESULT fields are read from the text before ` VOID=[`; win / spin and the reps A / B parts are canonical
 * integers >= 1 (reps compared as text, the AB part equal to B); an empty VOID tail, a tail item that is not `<KIND> <text>`, a VOID
 * line that is not `VOID <KIND> lane=<id>: <text>` or names a lane not in the spec; a HEADER cpu holding ` K=` or ` inject=`; PROV end
 * before PROV start; a HEADER rung= / HEADER spec / PROV start / RESULT / WARM / RAW / VOID line after PROV end; a line holding a CR.
 * FX-4, tool dialect (run shape): a SETTLE or WINDOW line per lane that is missing, repeated, unparsed, off its lane=<id> head or before PROV start; a settled= word its pass-bytes contradict; settled=no without VOID TIER-SETTLE; skipped without inject=no-settle; not exactly one CONTROL gc-window ok line; HEADER frozen lines not one per HEADER spec transform= entry; a HEADER frozen / CONTROL / SETTLE / WINDOW line after PROV end; a RESULT VOID tail that is not its lane's VOID line texts in order, or a VOID line whose kind is not its text's first word (C-73, C-83 VOIDXCHK, C-84); a WINDOW tool-bytes other than 0 is a lane label, not a refusal. C-74: RESULT med / q1 / q3 of B/A, aa, slow and ab are re-derived from RAW with the judge's own type-7 quantile and must match the print within 0.00055; q1 <= med <= q3 on A, B, B/A, B-A, aa, slow, ab and B/AB; the ratios, RAW, WARM and A / B ns/op are > 0; a RAW token without `=` is refused. C-75: exactly one HEADER GATED line whose lane -> word map equals the judging spec's gated map, and a HEADER spec `| tool <path> sha256 <8 hex>` tail (else run shape); a foreign tool sha is not refused: the VERDICT text gains ` | tool <log8> (judge <own8>: another build, provenance not checked, C-75)`. C-84, both dialects (`VERDICT NO VERDICT (judge spec)`, not run shape): a judge spec key (laneIds, shape, gated included) present only on the prototype chain reads code 2 (`judge spec key(s) <k> only on the prototype chain (C-84 Q-FX4B-HASOWN: own keys only)` (an inherited laneSha in the tool dialect keeps the C-33 text `laneSha is not 64 lowercase hex in the tool dialect (C-33)`)). A non-object spec, a non-array `lines`, or a hole / non-string element in `lines` (both dialects) throws a TypeError
 * (`verdictOf: lines must be an array of strings` for `lines`). Each own judge key of the spec is read once; a getter that
 * throws reads code 2 `judgeSpec refused it: <msg>`. FX-6J (C-94), tool dialect, run shape (code 2): an element holding a
 * LF (one log line per element, as the CLI splits it); a RESULT / RAW / WARM line with no `lane=<id> ` after its one-space
 * head. A RAW or WARM value may be exactly NaN beside the lane's `NAN <COL>` item of its RESULT VOID tail, for a column the
 * value is computed from (B/A: A or B; AA, SLOW, AB: A or itself); RESULT ab may be NaN[NaN..NaN] beside NAN A or AB, B/AB
 * beside NAN B or AB (wordAB then NONE). A B/A of 0 stays NO VERDICT and the reason names the printed precision: B/A prints
 * 3 decimals, so a ratio under 0.0005 (B more than 2000x faster than A) prints 0.000.
 */
export declare function verdictOf(spec: JudgeSpec, lines: readonly string[]): Judgement;

/**
 * Run a gate file in-process: import it (by content hash: lane-sha256 covers the top gate file only, its imports stay
 * module-cached), validate it, run it, print every line to `opts.out` (default process.stdout). Resolves to the exit
 * code (EXIT) and never sets process.exitCode. A bad option or gate is STOP (1, printed); only an `out` without
 * `write(s)` rejects. `opts` must be a plain object (own keys only). The process needs REQUIRED_FLAGS, with no
 * conflicting entry of their families (STOP FLAGS). A harnessControls that returns anything but undefined is STOP HARNESS.
 * A gate file whose top-level await never settles leaves this promise unresolved (only the CLI turns that into exit 1).
 */
export declare function runGate(gateFile: string, opts?: RunOptions): Promise<0 | 1 | 2 | 3>;
