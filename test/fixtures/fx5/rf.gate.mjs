// rf.gate.mjs -- FX-5A retry 4 (C-85 A59 sweep, refused kinds: realmData B29 / B33). One lane on k.js (common.mjs) whose data holds
// { n, x } with x picked by env FX5_RF: null, undefined, object (a plain object), array, bigint, symbol, function, arraybuffer,
// sab (SharedArrayBuffer), xdv (a DataView from another realm: instanceof DataView is false, TA_TAG gives undefined). Live: the
// encoder refuses x pre-clock -> STOP HARNESS "lane data.x: only typed arrays and scalars are copied per copy". An unknown or
// missing FX5_RF throws in make() (fail closed). ASCII only.
import { runInNewContext } from 'node:vm';
import { makeSpec } from './common.mjs';
const KINDS = {
    null: () => null,
    undefined: () => undefined,
    object: () => ({ a: 1 }),
    array: () => [1, 2, 3],
    bigint: () => 5n,
    symbol: () => Symbol('x'),
    function: () => function x() { return 0; },
    arraybuffer: () => new ArrayBuffer(8),
    sab: () => new SharedArrayBuffer(8),
    xdv: () => runInNewContext('new DataView(new ArrayBuffer(8))'),
};
export default makeSpec({
    setup: 'function setup(d) { return { n: d.n }; }', bEntry: 'kInto',
    data: () => {
        const k = process.env.FX5_RF;
        if (typeof k !== 'string' || !Object.hasOwn(KINDS, k)) throw new Error('rf.gate.mjs: FX5_RF must be one of ' + Object.keys(KINDS).join(', ') + ' (got ' + k + ')');
        return { n: 256, x: KINDS[k]() };
    },
});
