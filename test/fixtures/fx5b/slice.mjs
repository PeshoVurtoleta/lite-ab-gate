// test/fixtures/fx5b/slice.mjs -- FX-5B B3a slice child (REAL heap). MIT (c) Zahary Shinikchiev.
// usage: node <the tool's REQUIRED_FLAGS> slice.mjs <ABGate.js build>
// Slices the build's `function newSpaceUsed() {` .. end of `function allocBop(` (as test/teeth.test.mjs T5 does), evaluates it with the
// build's own ALLOC_REPS / ALLOC_WINDOWS against the real getHeapSpaceStatistics / GCProfiler, and prints one `@@MS <json>` line per
// row: { row, bop } (bop 'Infinity' / 'NaN' as text). It computes no expected value; test/producer.fx5b.test.mjs owns every one.
// The frozen dd97de33 allocBop(e, n) ignores a 3rd argument and reads new_space only.
import { readFileSync } from 'node:fs';
import { GCProfiler, getHeapSpaceStatistics } from 'node:v8';

const tool = process.argv[2];
if (!tool) { console.error('usage: slice.mjs <build>'); process.exit(1); }
const SRC = readFileSync(tool, 'utf8');
const forceOpt = new Function('f', '%PrepareFunctionForOptimization(f); %OptimizeFunctionOnNextCall(f);');
const consts = ['ALLOC_REPS', 'ALLOC_WINDOWS'].map((k) => 'const ' + k + ' = ' + new RegExp('^const ' + k + ' = (\\d+);', 'm').exec(SRC)[1] + ';').join('\n');
const a = SRC.indexOf('function newSpaceUsed() {'), b = SRC.indexOf('function allocBop(');
if (a < 0 || b < 0) { console.error('slice: anchors missing'); process.exit(1); }
const TEXT = SRC.slice(a, SRC.indexOf('\n}\n', b) + 2);
const evalSlice = () => new Function('GCProfiler', 'getHeapSpaceStatistics', 'forceOpt', consts + '\n' + TEXT + '\nreturn allocBop;')(GCProfiler, getHeapSpaceStatistics, forceOpt);

const mk = (src) => new Function('return ' + src)();
// quiet: an Int32Array write loop, no allocation
const RUN_QUIET = mk('function run(s, start, n, reps) { let acc = 0; for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { s.a[i & 7] = i; acc = (acc + s.a[i & 7]) | 0; } return acc; }');
// one Array(20000) per 16384 ops (n = 16384: exactly one per window, every window); gated on start > 0 when s.gate is 1
const RUN_ARR = mk('function run(s, start, n, reps) { let acc = 0; for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { if ((s.gate === 0 || start > 0) && ++s.c >= 16384) { s.c = 0; s.keep = new Array(20000); } acc = (acc + i) | 0; } return acc; }');
// one ArrayBuffer(65536) per 8192 ops (n = 8192)
const RUN_AB = mk('function run(s, start, n, reps) { let acc = 0; for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { if (++s.c >= 8192) { s.c = 0; s.keep = new ArrayBuffer(65536); } acc = (acc + i) | 0; } return acc; }');
// a Symbol() per op
const RUN_SYM = mk('function run(s, start, n, reps) { let acc = 0; for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { s.keep = Symbol(); acc = (acc + i) | 0; } return acc; }');
// burst on the c-th run() call (1-based, allocBop's 2 warm calls included) when (c - k) % 8 === 0: big 0 = new Array(8192) (regular new
// space), big 1 = new Array(20000) (new large-object space)
const RUN_BURST = mk('function run(s, start, n, reps) { let acc = 0; for (let p = 0; p < reps; p++) for (let i = start; i < start + n; i++) { s.a[i & 7] = i; acc = (acc + s.a[i & 7]) | 0; } const c = ++s.c; if (((c - s.k) & 7) === 0) s.keep = s.big === 1 ? new Array(20000) : new Array(8192); return acc; }');
const quiet = () => ({ run: RUN_QUIET, state: { a: new Int32Array(8) }, reps: 1 });
const arr = (gate) => ({ run: RUN_ARR, state: { c: 0, keep: null, gate }, reps: 1 });
const abLane = () => ({ run: RUN_AB, state: { c: 0, keep: null }, reps: 1 });
const sym = () => ({ run: RUN_SYM, state: { keep: null }, reps: 1 });
const burst = (big, k) => ({ run: RUN_BURST, state: { a: new Int32Array(8), c: 0, k, big, keep: null }, reps: 1 });
const txt = (v) => (v === Infinity ? 'Infinity' : (v !== v ? 'NaN' : v));
const out = (row, v) => process.stdout.write('@@MS ' + JSON.stringify({ row, bop: txt(v) }) + '\n');

let allocBop = evalSlice();
// warm-up, unrecorded (T5's rule: the first call of a run() shape runs at a lower tier)
allocBop(quiet(), 1024, 0); allocBop(arr(0), 16384, 0); allocBop(arr(1), 16384, 64); allocBop(abLane(), 8192, 0); allocBop(sym(), 1024, 0);
allocBop(burst(0, 3), 1024, 1); allocBop(burst(1, 3), 1024, 1);
out('zero', allocBop(quiet(), 1024, 0));
out('n0', allocBop(quiet(), 0, 0));
out('arr20000', allocBop(arr(0), 16384, 0));
out('abuf', allocBop(abLane(), 8192, 0));
out('start-s0', allocBop(arr(1), 16384, 0));
out('start-s64', allocBop(arr(1), 16384, 64));
out('sym', allocBop(sym(), 1024, 0));
for (const big of [0, 1]) for (const s1 of [0, 1]) for (let k = 0; k < 8; k++) out('cell b' + (big === 1 ? '160' : '64') + ' s1=' + s1 + ' k=' + k, allocBop(burst(big, k), 1024, s1));
out('ab', allocBop(abLane(), 8192, 0));
const MU = process.memoryUsage;
process.memoryUsage = () => ({ arrayBuffers: 0 });   // AFTER the slice is evaluated (Q-FX5B-MEMU (a))
out('ab-swap', allocBop(abLane(), 8192, 0));
const allocBop2 = evalSlice();   // evaluated AGAIN after the swap: it captures the stub -> the control that gives ab-swap its teeth
allocBop2(abLane(), 8192, 0);    // warm-up of the re-evaluated slice, unrecorded
out('ab-swap-ctl', allocBop2(abLane(), 8192, 0));
process.memoryUsage = MU;
process.stdout.write('@@MS-END\n');
