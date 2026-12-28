// fx6/sink.gate.mjs -- A3: a gate whose import breaks process.stdout.write, so cli() rejects (the CRASH branch).
import toy from '../toy/toy-lane.mjs';

const frozen = toy.frozen.map((f) => ({ ...f, frozen: '../toy/' + f.frozen, live: '../toy/' + f.live }));

process.stdout.write = () => { throw new Error('fx6 sink'); };

export default { ...toy, frozen };
