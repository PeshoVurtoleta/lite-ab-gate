// fx6/tla.gate.mjs -- A1: a gate whose top-level await never settles. FX6_RMALL=1 first removes every 'exit' listener.
import toy from '../toy/toy-lane.mjs';

const frozen = toy.frozen.map((f) => ({ ...f, frozen: '../toy/' + f.frozen, live: '../toy/' + f.live }));

if (process.env.FX6_RMALL === '1') process.removeAllListeners('exit');
await new Promise(() => {});

export default { ...toy, frozen };
