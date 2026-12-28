// fx6j/e8.gate.mjs -- test/producer.cold.test.mjs row E8 (plan-FX6J DELTA r3 D-4). FX6J_E8 = ok | proto | floor | all | shape.
// The toy gate with exactly one refused input per mode; `ok` is the unchanged toy gate (the fixture's own control).
import toy from '../toy/toy-lane.mjs';

const frozen = toy.frozen.map((f) => ({ ...f, frozen: '../toy/' + f.frozen, live: '../toy/' + f.live }));
const [clean, unrolled] = toy.lanes;
/** make() with an OWN enumerable __proto__ data key (only JSON.parse / defineProperty can make one). */
const protoData = (l) => ({
    ...l,
    make() {
        const m = l.make();
        return { ...m, data: Object.assign(JSON.parse('{"__proto__": 1}'), m.data) };
    },
});

const VARIANTS = {
    ok: {},
    proto: { lanes: [protoData(clean), unrolled] },
    floor: { lanes: [{ ...clean, workFloor: () => 'FLOOR  x' }, unrolled] },
    all: { lanes: [clean, { ...unrolled, id: 'ALL' }] },
    shape: { shape: [[1n, 'x']] },
};
const mode = process.env.FX6J_E8;
if (mode === undefined || !Object.hasOwn(VARIANTS, mode)) throw new Error('fx6j/e8.gate.mjs: FX6J_E8 must be one of ' + Object.keys(VARIANTS).join(' '));

export default { ...toy, frozen, ...VARIANTS[mode] };
