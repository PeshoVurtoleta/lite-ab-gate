// proto-workfloor.mjs -- test fixture for test/producer.contract.test.mjs (FX-2 M15). Loaded with `node --import <this file> ...`.
// An INHERITED workFloor on Object.prototype (non-enumerable): a lane that declares no workFloor must not pick it up.
Object.defineProperty(Object.prototype, 'workFloor', {
    configurable: true,
    writable: true,
    enumerable: false,
    value() { return 'LOW-WORK p'; },
});
