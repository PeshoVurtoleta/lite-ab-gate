// realm-map.mjs -- FX-5A A6 child. argv: <tool ABGate.js> <gate file>. Run under REQUIRED_FLAGS plus --trace-generalization.
// Writes ONE JSON line { code, same01, timedN, timedSame, probeN } to fd 3 (a pipe the parent opens; nothing else writes there).
// stdout carries only V8's field-generalization lines from the flag (the parent reads those). Never catch the fd 3 write: if fd 3
// is not open it throws EBADF and the child exits non-zero; if fd 3 is some other descriptor, the parent FAILS on 0 JSON lines.
// ref0 = { n: 1, last: 0.5 } is made BEFORE the --oracle-only run, ref1 AFTER it; same01 = %HaveSameMap.
// NOTE: on Node 26 a Double -> Tagged field generalization happens IN PLACE on the shared map, so %HaveSameMap(ref0, ref1) stays
// true even on the same-realm r1 build (observed 624cae14); the generalization is visible only as the trace line
// `last:d{..}->t{..}`. A main-realm hook on the Function constructor records every state a column setup() returns, tagged probe
// (source tag 'reach-probe') or timed; probeN = probe states the MAIN realm compiled (0 once the probe has its own realm).
// Must-see control (law 3): two new Function copies on { m: 1, z: 0.5 }, the second copy's run() stores undefined in z -> the
// trace must show a `z:d{..}->t{..}` line, else the parent FAILS as blind.
import { writeSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const same = new Function('a', 'b', 'return %HaveSameMap(a, b);');
const RealFunction = globalThis.Function;
const states = [];
function HookedFunction(...args) {
    const f = RealFunction(...args);
    const src = String(args[args.length - 1]);
    if (!src.includes('// ab-gate #')) return f;
    const probe = src.includes('reach-probe');
    return function hooked() {
        const r = f.apply(this, arguments);
        const setup = r.setup;
        r.setup = function (d) { const s = setup(d); states.push({ probe, s }); return s; };
        return r;
    };
}
const [tool, gate] = process.argv.slice(2);
const mod = await import(pathToFileURL(tool).href);
const ref0 = { n: 1, last: 0.5 };
globalThis.Function = HookedFunction;
let text = '';
const code = await mod.runGate(gate, { oracleOnly: true, out: { write(s) { text += s; return true; } } });
globalThis.Function = RealFunction;
const ref1 = { n: 1, last: 0.5 };
const timed = states.filter((x) => !x.probe);
const mk = () => new Function('"use strict";\nfunction setup() { return { m: 1, z: 0.5 }; }\nfunction run(st, v) { st.z = v; return st; }\nreturn { setup, run };')();
const c2 = mk();
const p = c2.setup();
c2.run(p, undefined);
writeSync(3, JSON.stringify({ code, same01: same(ref0, ref1), timedN: timed.length, timedSame: timed.every((x) => same(ref0, x.s)), probeN: states.length - timed.length }) + '\n');
