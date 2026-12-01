// ze.gate.mjs -- FX-5A DELTA-2 (A12). kZe: op 128 folds 0, so ops [0, 128) and [0, 129) read the same (0): the probe cannot
// discriminate. P = 0 both columns. B1b: STOP HARNESS (A54); d9e48ff7 / 624cae14: STOP ANCHOR fx5:ze A.
import { makeZs } from './zs-common.mjs';
export default makeZs({ id: 'fx5:ze', pA: 0, anchor: 'function kZe(n, op, out) {', aEntry: 'kZe', bEntry: 'kZe', ze: true,
    bend: ['out[0] = op === 128 ? 0 : (op & 1) ? 1 : -1;', 'out[0] = op === 128 ? 0 : (op & 1) ? 2 : -1;'] });
