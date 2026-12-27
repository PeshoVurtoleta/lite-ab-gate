// fx6/hc.gate.mjs -- A4 / A5: harnessControls variants. FX6_HC = ok | stop | async | null | zero | false.
import toy from '../toy/toy-lane.mjs';

const frozen = toy.frozen.map((f) => ({ ...f, frozen: '../toy/' + f.frozen, live: '../toy/' + f.live }));

const VARIANTS = {
    ok: () => {},
    stop: (rows, stop) => { stop('fx6 hc stop'); },
    async: async (rows, stop) => { stop('fx6 hc async'); },
    null: () => null,
    zero: () => 0,
    false: () => false,
};
const harnessControls = VARIANTS[process.env.FX6_HC];
if (harnessControls === undefined) throw new Error('fx6/hc.gate.mjs: FX6_HC must be one of ' + Object.keys(VARIANTS).join(' '));

export default { ...toy, frozen, harnessControls };
