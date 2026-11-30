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

function kBigIntAlloc(x, op, out, st) {
  const base = op << 3;
  let s = 0n, h = 0n;
  for (let j = 0; j < 8; j++) {
    const v = BigInt(x[base + j]);
    s += v;
    h = BigInt.asIntN(32, BigInt.asIntN(32, h ^ v) * 16777619n);
  }
  st.ring[op & 63] = s;
  out[0] = Number(BigInt.asIntN(32, s));
  out[1] = Number(h);
}
