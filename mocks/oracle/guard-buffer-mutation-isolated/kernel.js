// Pooled Buffer mutation check: A reads cleanly, B mutates byte 0 in place.
function bufClean(buf, op, out) {
  out[0] = buf[op & 15];
}
function bufMutate(buf, op, out) {
  const v = buf[op & 15];
  if (op === 15) buf[0] = 0xEE;
  out[0] = v;
}
