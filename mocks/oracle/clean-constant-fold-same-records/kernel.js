// Kernel where every op legitimately computes the same whole-series summary record.
function wholeSum(x, op, out) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s = (s + x[i]) | 0;
  out[0] = s;
}
