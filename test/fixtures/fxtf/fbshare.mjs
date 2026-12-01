// fbshare.mjs -- FX-TF fixture (plan-FXTF-v1-delta2 TASK 3; A9 (b)). Test-owned: never imports ABGate.js.
// Run with --allow-natives-syntax (+ the tool's REQUIRED flags). Prints one JSON line {v8, maglev, same, uniq}.
// maglev = %IsMaglevEnabled() (non-boolean / throw -> null). When true: 12 new Function probes of IDENTICAL source, each
// Maglev-forced, status read after each ("same"); then 12 whose source gets ' // fact ' + i appended ("uniq"). Each entry is
// %GetOptimizationStatus of the probe. When maglev is not true, same / uniq are null.
let maglev = null;
try {
    const m = new Function('return %IsMaglevEnabled();')();
    maglev = typeof m === 'boolean' ? m : null;
} catch { maglev = null; }
const optStatus = new Function('f', 'return %GetOptimizationStatus(f);');
const force = new Function('f', '%PrepareFunctionForOptimization(f); f(1); f(2); %OptimizeMaglevOnNextCall(f); f(3);');
function series(suffix) {
    const out = [];
    for (let i = 0; i < 12; i++) {
        const p = new Function('x', 'return (x * 5 + 9) | 0;' + (suffix ? ' // fact ' + i : ''));
        force(p);
        out.push(optStatus(p));
    }
    return out;
}
const same = maglev === true ? series(false) : null;
const uniq = maglev === true ? series(true) : null;
console.log(JSON.stringify({ v8: process.versions.v8, maglev, same, uniq }));
