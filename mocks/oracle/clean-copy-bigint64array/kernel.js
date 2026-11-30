// Original single-view reader for mocks/oracle.
function rd(v, op, out) {
  out[0] = Number(v[op & 15] & 0xffffn);
}
