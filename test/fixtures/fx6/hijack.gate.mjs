// fx6/hijack.gate.mjs -- A3: a gate that hooks beforeExit. FX6_HIJACK = code0 | exit0 | code256 | exit256 | throw.
import toy from '../toy/toy-lane.mjs';

const frozen = toy.frozen.map((f) => ({ ...f, frozen: '../toy/' + f.frozen, live: '../toy/' + f.live }));

const mode = process.env.FX6_HIJACK;
if (mode === 'code0') process.on('beforeExit', () => { process.exitCode = 0; });
if (mode === 'exit0') process.on('beforeExit', () => { process.exit(0); });
// 256: a multiple of 256 reads as 0 in the POSIX low 8 bits of the exit status
if (mode === 'code256') process.on('beforeExit', () => { process.exitCode = 256; });
if (mode === 'exit256') process.on('beforeExit', () => { process.exit(256); });
if (mode === 'throw') process.on('beforeExit', () => { throw new Error('fx6 hijack throw'); });

export default { ...toy, frozen };
