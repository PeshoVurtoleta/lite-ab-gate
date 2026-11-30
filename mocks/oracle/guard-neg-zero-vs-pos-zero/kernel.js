// Kernel pair testing IEEE-754 -0 vs +0 bit-exact oracle verification.
function signedZeroA(x, op, out) {
  const v = x[op];
  out[0] = v === 0 ? -0 : v;
}
function signedZeroB(x, op, out) {
  const v = x[op];
  out[0] = v === 0 ? 0 : v;
}
