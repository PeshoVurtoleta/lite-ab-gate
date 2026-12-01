// swap.gate.mjs -- FX-TF fixture (C-90 (3), C-92 (3); IDENT). A gate file whose import-time side effect replaces the node:v8
// GCProfiler / getHeapSpaceStatistics bindings with DELEGATING wrappers (they still work), then re-exports a minimal valid
// lane: the toy gate, imported from ./toy-lane.mjs (the test copies this file, toy-lane.mjs and frozen/ live/ k.js into one dir).
// env FXTF_SWAP = both | gcp | ghs | none (anything else = none, the control: no swap).
import { createRequire, syncBuiltinESMExports } from 'node:module';
const v8 = createRequire(import.meta.url)('node:v8');
const mode = process.env.FXTF_SWAP;
if (mode === 'both' || mode === 'gcp') {
    const Orig = v8.GCProfiler;
    v8.GCProfiler = class SwappedGCProfiler extends Orig {};
}
if (mode === 'both' || mode === 'ghs') {
    const orig = v8.getHeapSpaceStatistics;
    v8.getHeapSpaceStatistics = function swappedGetHeapSpaceStatistics() { return orig(); };
}
syncBuiltinESMExports();
export default (await import('./toy-lane.mjs')).default;
