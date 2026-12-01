// swap-lane.gate.mjs -- FX-TF B2 fixture (C-90 (3) IDENT; torture T-IDENT, plan-FXTF-v1-delta1 TASK 8). MIT (c) Zahary Shinikchiev.
// The toy gate (imported from ./toy-lane.mjs: torture copies this file, toy-lane.mjs and frozen/ live/ k.js into one temp dir) whose
// lanes' make() -- a lane callback the tool first calls AFTER armNatives (main's pre-clock buildLane) -- arms ONE zero-delay timer.
// The timer fires at the run's first macrotask turn, i.e. inside gcWindow's settle (gcControl, before any lane is timed), and swaps
// the node:v8 GCProfiler / getHeapSpaceStatistics bindings for DELEGATING replacements (they still work) through require('node:v8') +
// syncBuiltinESMExports(), as swap.gate.mjs does at import. So armNatives' identCheck passes and the swap lands before the
// post-B/op identCheck: a timed --run of a lane must STOP CLASSIFIER `swapped (lane <id> after B/op)`. Test-owned; ASCII only.
import { createRequire, syncBuiltinESMExports } from 'node:module';
import toy from './toy-lane.mjs';

const v8 = createRequire(import.meta.url)('node:v8');
let armed = false;
function swap() {
    const Orig = v8.GCProfiler, orig = v8.getHeapSpaceStatistics;
    v8.GCProfiler = class SwappedGCProfiler extends Orig {};
    v8.getHeapSpaceStatistics = function swappedGetHeapSpaceStatistics() { return orig(); };
    syncBuiltinESMExports();
}
function arm() {
    if (armed) return;
    armed = true;
    setTimeout(swap, 0);
}
const wrap = (l) => Object.freeze({ ...l, make() { arm(); return l.make(); } });

export default Object.freeze({ ...toy, lanes: toy.lanes.map(wrap) });
