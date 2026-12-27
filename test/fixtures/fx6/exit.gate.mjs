// fx6/exit.gate.mjs -- A2: a gate that calls process.exit. FX6_EXIT = import0 | import3 (at import) | make0 (in lane.make()).
import toy from '../toy/toy-lane.mjs';

const frozen = toy.frozen.map((f) => ({ ...f, frozen: '../toy/' + f.frozen, live: '../toy/' + f.live }));

const mode = process.env.FX6_EXIT;
if (mode === 'import0') process.exit(0);
if (mode === 'import3') process.exit(3);
const lanes = toy.lanes.map((l) => ({
    ...l,
    make() {
        if (mode === 'make0') process.exit(0);
        return l.make();
    },
}));

export default { ...toy, frozen, lanes };
