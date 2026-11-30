// Original Int32 sum+mix kernels for mocks/timed (single-mechanism cases).
function kOnce(x, op, out) {
  const base = op << 3;
  let s = 0, h = 0;
  for (let j = 0; j < 8; j++) {
    const v = x[base + j];
    s = (s + v) | 0;
    h = Math.imul(h ^ v, 16777619);
  }
  out[0] = s;
  out[1] = h;
}

function kTwice(x, op, out) {
  const base = op << 3;
  let s1 = 0, h1 = 0, s2 = 0, h2 = 0;
  for (let j = 0; j < 8; j++) {
    const v = x[base + j];
    s1 = (s1 + v) | 0;
    h1 = Math.imul(h1 ^ v, 16777619);
  }
  for (let k = 0; k < 8; k++) {
    const w = x[base + k];
    s2 = (s2 + w) | 0;
    h2 = Math.imul(h2 ^ w, 16777619);
  }
  out[0] = s2;
  out[1] = s1 === s2 && h1 === h2 ? h2 : 0.5;
}
