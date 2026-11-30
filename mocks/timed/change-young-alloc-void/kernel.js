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

function kYoungAlloc(x, op, out, st) {
  const base = op << 3;
  let s = 0, h = 0;
  for (let j = 0; j < 8; j++) {
    const v = x[base + j];
    s = (s + v) | 0;
    h = Math.imul(h ^ v, 16777619);
  }
  const box = { s, h };
  st.ring[op & 63] = box;
  s = box.s;
  h = box.h;
  out[0] = s;
  out[1] = h;
}
