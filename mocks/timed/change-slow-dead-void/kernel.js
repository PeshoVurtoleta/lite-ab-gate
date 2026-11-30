// Original Int32 sum+mix kernels for mocks/timed (single-mechanism cases).
function kOnce(x, op, out) {
  const base = op << 3;
  let s = 0, h = 0;
  for (let r = 0; r < 8; r++) {
    let rs = 0, rh = 0;
    for (let j = 0; j < 8; j++) {
      const v = x[base + j];
      rs = (rs + v) | 0;
      rh = Math.imul(rh ^ v, 16777619);
    }
    s = rs; h = rh;
  }
  out[0] = s;
  out[1] = h;
}
