// Offset DataView mutation check: B flips relative byte 3.
function dvClean(dv, op, out) { out[0] = dv.getUint8(op & 15); }
function dvMutate(dv, op, out) {
  const v = dv.getUint8(op & 15);
  if (op === 15) dv.setUint8(3, 0xEE);
  out[0] = v;
}
