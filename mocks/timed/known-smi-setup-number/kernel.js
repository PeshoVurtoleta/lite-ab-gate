// Pure Smi-state kernel: setup(d) returns the primitive integer d.n instead of an object.
const __out = new Float64Array(2);
function kSmi(n, op, out) {
  const a = Math.imul((op + 1) | 0, 2654435761) | 0;
  const b = (a ^ n) | 0;
  out[0] = a;
  out[1] = b;
}
