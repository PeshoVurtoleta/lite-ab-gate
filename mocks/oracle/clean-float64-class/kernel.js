// Original ES class kernel over Float64Array (min/max range scan).
class RangeScanner {
  constructor(vals) { this.vals = vals; }
  scan(op, out) {
    const vals = this.vals, base = op << 2;
    let lo = vals[base], hi = lo;
    for (let j = 1; j < 4; j++) {
      const v = vals[base + j];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    out[0] = lo;
    out[1] = hi;
  }
}
