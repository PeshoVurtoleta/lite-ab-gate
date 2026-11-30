// Original Int32 sum+mix kernel for mocks/oracle.
function sumMix(x, op, out) {
  const base = op << 2;
  let s = 0, h = 0;
  for (let j = 0; j < 4; j++) {
    const v = x[base + j];
    s = (s + v) | 0;
    h = Math.imul(h ^ v, 16777619);
  }
  out[0] = s;
  out[1] = h;
}

// Original Int32 sum+mix kernel for mocks/oracle.
function sumMix(x, op, out) {
  const base = op << 2;
  let s = 0, h = 0;
  for (let j = 0; j < 4; j++) {
    const v = x[base + j];
    s = (s + v) | 0;
    h = Math.imul(h ^ v, 16777619);
  }
  out[0] = s;
  out[1] = h;
}
