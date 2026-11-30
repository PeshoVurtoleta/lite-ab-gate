// Original anchored-entry kernel for mocks/oracle: put() writes one record, run() folds it.
function put(rec, op) {
  const v = op < 32 ? ((op & 1) ? -1 : 1) : 0;
  rec[0] = v;
}
