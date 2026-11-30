// Original anchored-entry kernel for mocks/oracle: put() writes one record, run() folds it.
function put(rec, op) {
  const v = (op & 1) ? -1 : 1;
  rec[0] = v;
}
