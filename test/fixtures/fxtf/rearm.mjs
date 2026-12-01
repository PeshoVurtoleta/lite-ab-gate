// rearm.mjs -- FX-TF fixture (plan-FXTF-v1-delta2 TASK 3; A9, A10). Test-owned.
// argv: <tool ABGate.js> <gate file> <N> [--srcs]. Run under the tool's REQUIRED flags.
// N in-process runGate(gate, { oracleOnly: true, out: sink }) calls in ONE process (each re-arms the natives).
// With --srcs, globalThis.Function is wrapped (the fx5/realm-map.mjs pattern) and the source of every 2-arg call whose first
// arg is 'x' and whose body is one of the three retyped probe bodies (or ends with '\n' + that body) is recorded.
// Prints ONE JSON line { codes, stops, srcs }: exit codes per run, STOP lines seen (all runs), recorded sources.
import { pathToFileURL } from 'node:url';
const [tool, gate, nArg, flag] = process.argv.slice(2);
const N = Number(nArg);
const BODIES = ['return (x * 3 + 1) | 0;', 'return (x * 5 + 1) | 0;', 'return (x * 7 + 1) | 0;'];
const RealFunction = globalThis.Function;
const srcs = [];
function HookedFunction(...args) {
    if (args.length === 2 && args[0] === 'x') {
        const s = String(args[1]);
        if (BODIES.some((b) => s === b || s.endsWith('\n' + b))) srcs.push(s);
    }
    return RealFunction(...args);
}
const mod = await import(pathToFileURL(tool).href);
if (flag === '--srcs') globalThis.Function = HookedFunction;
const codes = [];
const stopLines = [];
for (let i = 0; i < N; i++) {
    let text = '';
    codes.push(await mod.runGate(gate, { oracleOnly: true, out: { write(s) { text += s; return true; } } }));
    for (const l of text.split('\n')) if (l.startsWith('STOP ')) stopLines.push(l);
}
globalThis.Function = RealFunction;
console.log(JSON.stringify({ codes, stops: stopLines, srcs }));
