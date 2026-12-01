// v8fact.mjs -- FX-TF fixture (C-89, C-92). Test-owned: never imports ABGate.js.
// Run with --allow-natives-syntax (+ the tool's REQUIRED flags). Prints one JSON line
//   {"v8": process.versions.v8, "maglev": %IsMaglevEnabled() | null, "tf": <status word of a forced-TurboFan fresh function>}
// maglev is null when the intrinsic throws or returns a non-boolean (unknown; the tests never skip on unknown).
// It never calls %OptimizeMaglevOnNextCall (on a Maglev-less V8 that prints "Maglev is not enabled." to stdout).
let maglev = null;
try {
    const m = new Function('return %IsMaglevEnabled();')();
    maglev = typeof m === 'boolean' ? m : null;
} catch { maglev = null; }
const force = new Function('f', '%PrepareFunctionForOptimization(f); f(1); f(2); %OptimizeFunctionOnNextCall(f); f(3);');
const status = new Function('f', 'return %GetOptimizationStatus(f);');
const probe = new Function('x', 'return (x * 5 + 3) | 0;');
force(probe);
console.log(JSON.stringify({ v8: process.versions.v8, maglev, tf: status(probe) }));
