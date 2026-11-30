// Original single-view reader for mocks/oracle.
function rd(v, op, out) {
  out[0] = v.getUint8(op & 15) + v.getUint8((op + 1) & 15) * 256;
}
