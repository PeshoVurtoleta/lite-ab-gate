// rq-wrong.gate.mjs -- FX-5A retry 5 (review r4 BLOCKER 1, SPEC C-85 A60): the realm data IDENTITY oracle. Lane 'rv:q' on kq.js:
// B run() calls kqCopyInto (not the anchored kqInto); setup() folds EVERY data key by identity (kq.js kqCheck: key order, typeof,
// Float64 bytes of a number, char codes of a string, a boolean's own value, a view's toString tag, length, byteLength and every
// byte) into st.ck, which every record reads. Data: every kind realmData accepts -- numbers 256 / 1.375 / 0.1 (full mantissa) / -0 / NaN, strings '',
// a non-empty one and a padded mixed-case one with a Latin1 char, a BMP char and a lone surrogate, booleans true / false, a Buffer at byteOffset 8 (arrives as a Uint8Array: expected tag Uint8Array, A52), a
// DataView at byteOffset 8 ending before its buffer end, and every REALM_VIEWS typed-array tag (Float16Array only where the global
// exists) with sign-sensitive values, each 2 elements into a 0xa5-filled buffer and ending 3 before its end. Any realm rebuild that
// changes a key's order, kind, value, tag, length or one byte moves B's neutralized fold off want1 -> reached -> exit 0.
// Live: STOP ANCHOR rv:q B; frozen 838cb01e (no probe): exit 0. ref() computes the expected checksum in the MAIN realm from the
// ENTRIES table below by its own code (BigInt word hash, DataView byte reads, the DECLARED tag and element size), never from
// kq.js. ASCII only.
const OPS = 256;
const HAS_F16 = typeof globalThis.Float16Array === 'function';
const P = 0x01000193n, M32 = 0xffffffffn;
const wd = (h, x) => ((h ^ BigInt.asUintN(32, BigInt(x))) * P) & M32;
function st(h, s) {
    h = wd(h, s.length);
    for (let i = 0; i < s.length; i++) h = wd(h, s.charCodeAt(i));
    return h;
}
// a view of L elements, 2 elements into a buffer of L + 5 elements whose every byte is first 0xa5
function view(T, L, val) {
    const ab = new ArrayBuffer((L + 5) * T.BYTES_PER_ELEMENT);
    new Uint8Array(ab).fill(0xa5);
    const v = new T(ab, 2 * T.BYTES_PER_ELEMENT, L);
    for (let i = 0; i < L; i++) v[i] = val(i);
    return v;
}
// [key, kind, element size (views), value factory]; kind is the typeof of a scalar, else the tag the probe realm must rebuild
function entries() {
    const buf = Buffer.alloc(40, 0xa5).subarray(8, 32);
    for (let i = 0; i < buf.length; i++) buf[i] = (i * 37 + 131) & 255;
    const db = new Uint8Array(48).fill(0xa5), dv = new DataView(db.buffer, 8, 28);
    for (let j = 0; j < 7; j++) dv.setInt32(j * 4, -(j * 0x1234567 + 0x10000001), true);
    const e = [
        ['n', 'number', 0, OPS], ['m', 'number', 0, 1.375], ['z', 'number', 0, -0], ['q', 'number', 0, NaN],
        ['e', 'string', 0, ''], ['s', 'string', 0, 'probe-realm identity 0123456789'], ['p', 'number', 0, 0.1], ['w', 'string', 0, ' Probe-Realm \u00e9\u2603\ud800 '], ['t', 'boolean', 0, true], ['f', 'boolean', 0, false],
        ['buf', 'Uint8Array', 1, buf], ['dv', 'DataView', 1, dv],
        ['i8', 'Int8Array', 1, view(Int8Array, 11, (i) => ((i * 29 + 100) & 255) - 128)],
        ['u8', 'Uint8Array', 1, view(Uint8Array, 12, (i) => (i * 53 + 200) & 255)],
        ['c8', 'Uint8ClampedArray', 1, view(Uint8ClampedArray, 13, (i) => (i * 41 + 150) & 255)],
        ['i16', 'Int16Array', 2, view(Int16Array, 9, (i) => -(i * 3001 + 7))],
        ['u16', 'Uint16Array', 2, view(Uint16Array, 10, (i) => 0x8000 + ((i * 7919) & 0x7fff))],
        ['i32', 'Int32Array', 4, view(Int32Array, 5, (i) => -(i * 7919 + 1) - (i & 1) * 0x7fff0000)],
        ['u32', 'Uint32Array', 4, view(Uint32Array, 7, (i) => 2147483648 + i * 12345)],
        ['f32', 'Float32Array', 4, view(Float32Array, 6, (i) => -20.25 + i * 0.625)],
        ['f64', 'Float64Array', 8, view(Float64Array, 5, (i) => -9.875 + i * 1.5)],
        ['b64', 'BigInt64Array', 8, view(BigInt64Array, 6, (i) => -(BigInt(i + 1) * 0x123456789abn) - 5n)],
        ['bu64', 'BigUint64Array', 8, view(BigUint64Array, 3, (i) => (1n << 63n) + BigInt(i) * 0x9e3779b97f4a7c1n)],
    ];
    if (HAS_F16) e.push(['f16', 'Float16Array', 2, view(globalThis.Float16Array, 8, (i) => -1.5 + i * 0.375)]);
    return e;
}
// the expected identity checksum of an ENTRIES table, in the main realm
function expectCk(E) {
    const f = new DataView(new ArrayBuffer(8));
    let h = wd(0x811c9dc5n, E.length);
    for (const [k, kind, size, v] of E) {
        h = st(h, k);
        if (kind === 'number') { h = st(h, 'number'); f.setFloat64(0, v, true); for (let j = 0; j < 8; j++) h = wd(h, f.getUint8(j)); }
        else if (kind === 'string') h = st(st(h, 'string'), v);
        else if (kind === 'boolean') h = wd(st(h, 'boolean'), v === true ? 1 : 0);
        else {
            const b = new DataView(v.buffer, v.byteOffset, v.byteLength);
            h = wd(wd(st(st(h, 'object'), '[object ' + kind + ']'), kind === 'DataView' ? -1 : b.byteLength / size), b.byteLength);
            for (let j = 0; j < b.byteLength; j++) h = wd(h, b.getUint8(j));
        }
    }
    return BigInt.asIntN(32, h);
}
const foldOf = (rec, off) => (rec[off] + rec[off + 1]) | 0;
const col = (entry) => Object.freeze({
    source: 'kq.js', anchor: 'function kqInto(st, op, out) {',
    setup: 'function setup(d) { return { ck: kqCheck(d) }; }',
    run: 'function run(st, start, n, reps) { let acc = 0; const end = start + n; for (let p = 0; p < reps; p++) for (let i = start; i < end; i++) { ' + entry + '(st, i, __out); acc = (acc + __out[0] + __out[1]) | 0; } return acc; }',
    one: 'function one(st, op) { kqInto(st, op, __out); return __out; }',
});
export default Object.freeze({
    name: 'rv5-rq', frozen: [{ name: 'kq.js', frozen: 'kq.js', sha256: 'db06b101bc12d9c2e22dea5f81549abbf3b287980ad78451fcfb6878758588f6' }],
    transform: (name, text) => text.replace(/^export /gm, ''),
    gated: Object.freeze({ 'rv:q': 'WITHIN' }),
    lanes: [Object.freeze({ id: 'rv:q', ops: OPS, minWindow: 64, spin: 16, recLen: 2, A: col('kqInto'), B: col('kqCopyInto'),
        bend: ['out[1] = Math.imul(a ^ st.ck', 'out[1] = Math.imul(a + st.ck'],
        make() {
            const E = entries(), data = {};
            for (const [k, , , v] of E) data[k] = v;
            const ck = expectCk(E);
            function ref(op, out, off) {
                const a = BigInt.asIntN(32, BigInt(op + 1) * 2654435761n);
                out[off] = Number(a);
                out[off + 1] = Number(BigInt.asIntN(32, BigInt.asIntN(32, (a ^ ck) * 0x27d4eb2dn) ^ ck));
            }
            return { data, ref, foldOf };
        } })],
});
