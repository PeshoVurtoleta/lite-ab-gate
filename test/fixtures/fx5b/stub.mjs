// test/fixtures/fx5b/stub.mjs -- FX-5B batch B3s: stub harness for the allocBop slice (plan-FX5B-v2-delta DELTA-5 "Models").
// Evaluates the cold text newSpaceUsed .. end of allocBop from a tool SOURCE with a stubbed GCProfiler / getHeapSpaceStatistics /
// forceOpt / process.memoryUsage / gc, in-process (nothing is timed, no real heap is read). MIT (c) Zahary Shinikchiev.
// Model S: every getHeapSpaceStatistics() read first counts k (global, 1-based) and q (reads since forceOpt(heapAllUsed) last ran),
// then adds cost(k, q) to new_space (default C0). "Step at k" = read k and every later read costs +16. Window w of allocWindow c is
// run call 3 + 5c + w and GCProfiler instance 1 + 5c + w (calls 1, 2 are allocBop's dry runs).
import { readFileSync } from 'node:fs';
export const C0 = 2568;
export const sliceOf = (src) => {
    const a = src.indexOf('function newSpaceUsed() {');
    const b = src.indexOf('function allocBop(');
    if (a < 0 || b < 0) throw new Error('slice anchors missing');
    return src.slice(a, src.indexOf('\n}\n', b) + 2);
};
export const readSrc = (path) => readFileSync(path, 'utf8');
// sc: { cost(k, q), bump(k) (permanent new_space delta on read k), blip(k) (delta on read k's returned value only),
//       miss(k) (old_space absent), ab(k) (arrayBuffers; default the state's), run(call, start, n, reps, S) (mutates S),
//       gc(inst) (GCs the profiler stub reports), throwRun(call), throwGhs(k) }.
// -> { v, err, reads, calls, starts, stops }
export function cell(src, sc = {}, n = 1024, s1 = 0) {
    const text = sliceOf(src);
    // ALLOC_REPS / ALLOC_WINDOWS are read from the tool source under test (ABGate.js `const ALLOC_REPS = n;`), not hard-coded;
    // the model comments above (calls 1, 2 dry; 5 windows per allocWindow) and the tests' DEN assume 4 / 5 (asserted in the stub test).
    const consts = ['ALLOC_REPS', 'ALLOC_WINDOWS'].map((k) => { const m = new RegExp('^const ' + k + ' = (\\d+);', 'm').exec(src); if (m === null) throw new Error(k + ' missing'); return 'const ' + k + ' = ' + m[1] + ';\n'; }).join('');
    const S = { nw: 1e6, old: 5e6, nlo: 0, lo: 0, ab: 4096 };
    let k = 0, q = 1e9, calls = 0, inst = 0, starts = 0, stops = 0;
    const cost = sc.cost || (() => C0);
    const ghs = () => {
        k++; q++;
        if (sc.throwGhs && sc.throwGhs(k)) throw new Error('ghs-boom-' + k);
        S.nw += cost(k, q) + (sc.bump ? sc.bump(k) : 0);
        const r = [{ space_name: 'new_space', space_used_size: S.nw + (sc.blip ? sc.blip(k) : 0) },
            { space_name: 'new_large_object_space', space_used_size: S.nlo },
            { space_name: 'large_object_space', space_used_size: S.lo }];
        if (!(sc.miss && sc.miss(k))) r.push({ space_name: 'old_space', space_used_size: S.old });
        return r;
    };
    class GCP {
        constructor() { this.i = ++inst; }
        start() { starts++; }
        stop() { stops++; return { statistics: new Array(sc.gc ? sc.gc(this.i) : 0).fill(0) }; }
    }
    const forceOpt = (fn) => { if (fn && fn.name === 'heapAllUsed') q = 0; };
    const savedMemu = process.memoryUsage, savedGc = globalThis.gc;
    let allocBop;
    process.memoryUsage = () => ({ arrayBuffers: sc.ab ? sc.ab(k) : S.ab });
    globalThis.gc = () => {};
    try {
        allocBop = new Function('GCProfiler', 'getHeapSpaceStatistics', 'forceOpt', consts + text + '\nreturn allocBop;')(GCP, ghs, forceOpt);
    } finally { process.memoryUsage = savedMemu; }
    const e = { state: {}, reps: 1, run: function run(s, start, nn, reps) {
        calls++;
        if (sc.throwRun && sc.throwRun(calls)) throw new Error('run-boom-' + calls);
        if (sc.run) sc.run(calls, start, nn, reps, S);
    } };
    let v, err = null;
    try { v = allocBop(e, n, s1); } catch (x) { err = x; } finally { globalThis.gc = savedGc; }
    return { v, err, reads: k, calls, starts, stops };
}
