// proto-optional.mjs -- test fixture for test/producer.contract.test.mjs (FX-2 M15). Loaded with `node --import <this file> ...`.
// INHERITED optional spec keys on Object.prototype (non-enumerable): Frozen.live, GateSpec.K and GateSpec.C. A gate that declares
// none of them must read none of them: no live binding (frozen only), the default K = 11 and C = 3.
for (const [k, v] of [['live', 'live.js'], ['K', 13], ['C', 4]]) {
    Object.defineProperty(Object.prototype, k, { configurable: true, writable: true, enumerable: false, value: v });
}
