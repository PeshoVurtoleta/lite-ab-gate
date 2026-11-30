const SHA = '0000000000000000000000000000000000000000000000000000000000000000';
const COL = { source: 'k.js', anchor: 'function k() {', setup: 'function setup(d) { return d; }', run: 'function run() { return 0; }', one: 'function one() { return new Float64Array(1); }' };
export default { name: 'cli-vf-inj', frozen: [{ name: 'k.js', frozen: 'k.js', sha256: SHA }], transform: (_n, t) => t, gated: { a: 'WITHIN' }, lanes: [{ id: 'a', ops: 64, minWindow: 8, spin: 16, recLen: 1, A: COL, B: COL, bend: ['x', 'y'], make: () => ({ data: { v: new Int32Array(64) }, ref() {}, foldOf: () => 0 }) }] };
