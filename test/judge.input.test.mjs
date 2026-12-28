// test/judge.input.test.mjs -- FX-6J cold input / grammar rows for the judge (plan-FX6J-v1 TASK 6, ASSERTIONS A1-A6, A7 (J9),
// DELTA r1 D1). Expected values come from the plan text and the rulings only, never from a run of ABGate.js.
// DETERMINISTIC, in-process. Tool under test = env AB_GATE_TOOL (default ABGate.js); against the pre-FX6J build the
// behaviour rows are RED, the rows named "control" are regression pins (green on both builds). Inside a behaviour row
// the parts that must hold on both builds are asserted first (J5, J8, J9: last).
//   J1-J3  read-once (Q-THR-READONCE (a))          J4, J5  embedded LF, hole / non-string (Q-THR-LINES (a))
//   J6     stray RESULT / RAW / WARM (C-84)        J7      B/A rounds to 0.000 (Q-THR-ROUND (a))
//   J8     RAW / WARM NaN beside VOID NAN (Q-THR-NANRAW (a)); J8c-J8f  ab and B/AB NaN (Q-FX6J-NANAB (a))
//   J9     a refusal message never crashes on a cyclic / BigInt input
//   J8g    every NaN licence leg, one column at a time; J2b  each shape refusal on its own (control)
//   E1-E4  the belt, the line grammar, the ROUND boundary, both sides of NANRAW
// The log builder is this file's own (fixed, no rng).
// MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const { judgeSpec, verdictOf } = await import(pathToFileURL(TOOL).href);
const OWN8 = createHash('sha256').update(readFileSync(TOOL)).digest('hex').slice(0, 8);
const SHA = 'cd'.repeat(32);
const K = 11;
const SPEC = () => judgeSpec({ laneIds: ['x:f', 'x:r'], gated: { 'x:f': 'FASTER' }, shape: [['ops', '64,64'], ['minWindow', '8,8']], laneSha: SHA });
const lay = (q1, med, q3) => [q1, q1, q1, q1, med, med, med, q3, q3, q3, q3].map((v) => v.toFixed(4)).join(',');
const BA = { 'x:f': [0.49, 0.5, 0.51], 'x:r': [0.99, 1.0, 1.01] };
/** A fixed valid log (x:f gated FASTER, x:r reported WITHIN). o.ba: { id: [q1, med, q3] }, o.rawBA: { id: tokens }, o.aNs: A ns/op. */
function log(o = {}) {
    const L = [
        'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=11 C=3 ops=64,64 minWindow=8,8 inject=null',
        'HEADER spec fix lane-file /tmp/g.mjs lane-sha256=' + SHA + ' transform=k.js:identity | tool /tmp/ABGate.js sha256 ' + OWN8,
        'HEADER frozen k.js /tmp/frozen/k.js sha256 abababab ok; live not bound (frozen only)',
        'HEADER GATED x:f=FASTER; every other lane REPORTED',
        'PROV start 2026-11-30T10:00:00.000Z load 1.00 1.00 1.00 busy-node [] quiet-lock quiet',
        'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok',
    ];
    for (const id of ['x:f', 'x:r']) {
        const [q1, med, q3] = (o.ba && o.ba[id]) || BA[id];
        const w = id === 'x:f' ? 'FASTER' : 'WITHIN';
        const tri = (a, b, c, d) => a.toFixed(d) + '[' + b.toFixed(d) + '..' + c.toFixed(d) + ']';
        const a = o.aNs ?? 10;
        L.push(
            'SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes',
            'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0',
            'RESULT lane=' + id + (id === 'x:f' ? ' (gated)' : ' (reported)') + ' A=' + tri(a, a * 0.98, a * 1.02, 2) + ' B=' + tri(a * med, a * med * 0.98, a * med * 1.02, 2) +
                ' ns/op B/A=' + tri(med, q1, q3, 3) + ' word=' + w + ' B-A=' + tri(a * med - a, a * med - a - 0.05, a * med - a + 0.05, 2) + 'ns' +
                ' aa=1.000[0.995..1.005] slow=2.000[1.900..2.100] ab=n/a B/AB=n/a wordAB=n/a bop=A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000' +
                ' win=8 reps=A:4,B:4 spin=1 warm=1' + ((o.tail && o.tail[id]) || ''),
            'RAW lane=' + id + ' B/A=' + ((o.rawBA && o.rawBA[id]) || lay(q1, med, q3)) + ' AA=' + ((o.rawAA && o.rawAA[id]) || lay(0.995, 1, 1.005)) + ' SLOW=' + lay(1.9, 2, 2.1),
            'WARM lane=' + id + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=' + med.toFixed(4) + ' AA/A=' + ((o.warmAA && o.warmAA[id]) || '1.0000') + ' SLOW/A=2.0000',
            ...((o.voidLines && o.voidLines[id]) || []),
        );
    }
    L.push('PROV end 2026-11-30T10:00:05.000Z load 1.00 1.00 1.00 busy-node [] quiet-lock quiet');
    return L;
}
const beforeProvEnd = (L, extra) => [...L.slice(0, -1), ...extra, L[L.length - 1]];

test('J0 control (green on HEAD and after): the fixed log reads PASS', () => {
    const v = verdictOf(SPEC(), log());
    assert.equal(v.code, 0, v.text);
});

test('J1 #1: judgeSpec reads a gated[id] getter once and keeps the word it validated', () => {
    let reads = 0;
    const gated = { get 'x:f'() { return ++reads === 1 ? 'FASTER' : 'CORRUPT'; } };
    const sp = judgeSpec({ laneIds: ['x:f', 'x:r'], gated, laneSha: SHA });
    assert.equal(reads, 1, 'gated[id] read ' + reads + ' times');
    assert.equal(sp.gated['x:f'], 'FASTER');
});

test('J2 #1: judgeSpec reads each shape tuple slot once; the frozen shape holds the validated pair', () => {
    const kv = [];
    let k0 = 0, k1 = 0;
    Object.defineProperty(kv, 0, { enumerable: true, get() { return ++k0 === 1 ? 'ops' : null; } });
    Object.defineProperty(kv, 1, { enumerable: true, get() { return ++k1 === 1 ? '64,64' : 'bad val'; } });
    Object.defineProperty(kv, 'length', { value: 2 });
    let sp = null;   // a second read sees 'bad val' and throws: doesNotThrow keeps that red an ERR_ASSERTION
    assert.doesNotThrow(() => { sp = judgeSpec({ laneIds: ['x:f', 'x:r'], gated: { 'x:f': 'FASTER' }, shape: [kv], laneSha: SHA }); });
    assert.deepEqual([k0, k1], [1, 1]);
    assert.deepEqual(sp.shape[0], ['ops', '64,64']);
});

test('J3 #1: verdictOf (belt) reads a raw spec getter once and judges that one value', () => {
    let reads = 0;
    const raw = { laneIds: ['x:f', 'x:r'], laneSha: SHA, shape: [['ops', '64,64'], ['minWindow', '8,8']] };
    Object.defineProperty(raw, 'gated', { enumerable: true, get() { return ++reads === 1 ? { 'x:f': 'FASTER' } : { 'x:f': 'SLOWER' }; } });
    const v = verdictOf(raw, log());
    assert.equal(reads, 1, 'raw.gated read ' + reads + ' times');
    assert.equal(v.code, 0, v.text);
});

test('J4 #5a: an element holding LF is run shape, the same as the CLI split of the same text (API == CLI)', () => {
    const L = log();
    L.splice(1, 0, 'HEADER note\nSTOP ORACLE: forged');
    const api = verdictOf(SPEC(), L), cli = verdictOf(SPEC(), L.join('\n').split('\n'));
    assert.equal(cli.code, 2);
    assert.equal(api.code, 2, api.text);
    assert.match(api.text, /^VERDICT NO VERDICT \(run shape\) .*hold a LF/);
});

test('J5 #5c: a hole or a non-string element is refused up front with the verdictOf TypeError, never a crash mid-judge', () => {
    const holey = log();
    holey.length += 1;
    for (const [name, L] of [['hole', holey], ['number', [...log(), 5]], ['null', [null, ...log()]]]) {
        assert.throws(() => verdictOf(SPEC(), L), { name: 'TypeError', message: /^verdictOf: lines must be an array of strings/ }, name);
    }
    assert.throws(() => verdictOf(SPEC(), 'x'), { name: 'TypeError', message: /^verdictOf: lines/ }, 'control: a non-array (green on HEAD)');
});

test('J6 #5b: a RESULT / RAW / WARM line with no lane= head is run shape (one row per family)', () => {
    for (const stray of ['RESULT corrupted', 'RAW corrupted', 'WARM corrupted']) {
        const v = verdictOf(SPEC(), beforeProvEnd(log(), [stray]));
        assert.equal(v.code, 2, stray + ': ' + v.text);
        assert.match(v.text, /^VERDICT NO VERDICT \(run shape\) /, stray);
        assert.ok(v.text.includes(JSON.stringify(stray)), stray + ' is echoed JSON-quoted: ' + v.text);
    }
});

test('J7 #4: a gated FASTER lane whose B/A rounds to 0.000 (> 2000x) reads its OWN named reason, never a generic "not > 0"', () => {
    // A = 2000 ns so B = 0.80 ns prints fine: only the B/A ratio is below the 3-decimal print precision
    const L = log({ aNs: 2000, ba: { 'x:f': [0.0004, 0.0004, 0.0004] }, rawBA: { 'x:f': new Array(K).fill('0.0004').join(',') } });
    const v = verdictOf(SPEC(), L);
    assert.equal(v.code, 2, 'fail closed is kept under Q-THR-ROUND (a): ' + v.text);
    assert.match(v.text, /below the printed precision/);
});

test('J8 #12: a REPORTED lane NaN RAW column beside its VOID NAN item stays REPORTED; the gated lane still decides (PASS)', () => {
    const nanRaw = new Array(K).fill('NaN').join(',');
    const L = log({ rawAA: { 'x:r': nanRaw }, tail: { 'x:r': ' VOID=[NAN AA]' }, voidLines: { 'x:r': ['VOID NAN lane=x:r: NAN AA'] } });
    L[L.findIndex((l) => l.startsWith('RESULT lane=x:r '))] = L.find((l) => l.startsWith('RESULT lane=x:r ')).replace(/ aa=\S+/, ' aa=NaN[NaN..NaN]');
    const v = verdictOf(SPEC(), L);
    assert.equal(v.code, 0, v.text);
    // review r1 nit 3 / the ruling covers WARM: the same lane with WARM AA/A=NaN beside VOID NAN AA is also legal
    const W = log({ rawAA: { 'x:r': nanRaw }, warmAA: { 'x:r': 'NaN' }, tail: { 'x:r': ' VOID=[NAN AA]' }, voidLines: { 'x:r': ['VOID NAN lane=x:r: NAN AA'] } });
    W[W.findIndex((l) => l.startsWith('RESULT lane=x:r '))] = W.find((l) => l.startsWith('RESULT lane=x:r ')).replace(/ aa=\S+/, ' aa=NaN[NaN..NaN]');
    const w = verdictOf(SPEC(), W);
    assert.equal(w.code, 0, 'WARM AA/A=NaN beside VOID NAN AA on a reported lane: ' + w.text);
    // control (green on HEAD and after): the same NaN with NO VOID NAN item is still run shape
    const bare = log({ rawAA: { 'x:r': nanRaw } });
    assert.equal(verdictOf(SPEC(), bare).code, 2);
});

test('J9 N-1: judgeSpec refuses a cyclic / BigInt input with its own named Error, never a JSON TypeError', () => {
    const cyc = [];
    cyc.push(cyc);
    const rows = [
        ['cyclic shape entry', { laneIds: ['a'], gated: { a: 'FASTER' }, laneSha: SHA, shape: [cyc] }],
        ['BigInt shape key', { laneIds: ['a'], gated: { a: 'FASTER' }, laneSha: SHA, shape: [[1n, 'x']] }],
        ['BigInt lane id', { laneIds: [5n], gated: { a: 'FASTER' }, laneSha: SHA }],
        ['BigInt laneSha', { laneIds: ['a'], gated: { a: 'FASTER' }, laneSha: 5n }],
        ['BigInt dialect', { laneIds: ['a'], gated: { a: 'FASTER' }, dialect: 5n }],
    ];
    for (const [name, o] of rows) assert.throws(() => judgeSpec(o), (e) => e.constructor === Error && /^judgeSpec: /.test(e.message), name);
    assert.throws(() => judgeSpec({ laneIds: ['a'], gated: { a: 'FASTER' }, laneSha: 'x' }), /^Error: judgeSpec: laneSha "x"/, 'control (green on HEAD)');
});

// ---- J8c / J8d: a reported lane with differing reps (A:4,B:2,AB:2), so the AB fields are live (DELTA r1 D1)
const AB_FINITE = '1.000[0.995..1.005]';
/** log() with x:r's reps differing. o: ab / bab (RESULT ab, B/AB), wordAB, rawAB (RAW AB tokens), item (VOID NAN <item>). */
function logAB(o = {}) {
    const L = log(o.item ? { tail: { 'x:r': ' VOID=[NAN ' + o.item + ']' }, voidLines: { 'x:r': ['VOID NAN lane=x:r: NAN ' + o.item] } } : {});
    const edit = (head, f) => { const i = L.findIndex((l) => l.startsWith(head)); L[i] = f(L[i]); };
    edit('RESULT lane=x:r ', (l) => l.replace(' ab=n/a B/AB=n/a wordAB=n/a ', ' ab=' + (o.ab ?? AB_FINITE) + ' B/AB=' + (o.bab ?? AB_FINITE) + ' wordAB=' + (o.wordAB ?? 'WITHIN') + ' ')
        .replace('SLOW:0.0000', 'SLOW:0.0000,AB:0.0000').replace('reps=A:4,B:4', 'reps=A:4,B:2,AB:2'));
    edit('RAW lane=x:r ', (l) => l + ' AB=' + (o.rawAB ?? lay(0.995, 1, 1.005)));
    edit('WARM lane=x:r ', (l) => l + ' AB/A=1.0000');
    return L;
}
const NAN3 = 'NaN[NaN..NaN]';
const NAN_AB = { ab: NAN3, bab: NAN3, wordAB: 'NONE', rawAB: new Array(K).fill('NaN').join(',') };

test('J8c D1: a reported lane with differing reps, VOID NAN AB, ab and B/AB NaN, wordAB NONE stays REPORTED (PASS)', () => {
    const v = verdictOf(SPEC(), logAB({ ...NAN_AB, item: 'AB' }));
    assert.equal(v.code, 0, v.text);
});

test('J8d D1 controls: the finite differing-reps log reads 0; NaN ab / B/AB with no item, or wordAB FASTER beside a NaN B/AB, read 2', () => {
    const ok = verdictOf(SPEC(), logAB());
    assert.equal(ok.code, 0, ok.text);
    const bare = verdictOf(SPEC(), logAB(NAN_AB));
    assert.equal(bare.code, 2, bare.text);
    assert.match(bare.text, /^VERDICT NO VERDICT \(run shape\) /);
    const fast = verdictOf(SPEC(), logAB({ ...NAN_AB, item: 'AB', wordAB: 'FASTER' }));
    assert.equal(fast.code, 2, fast.text);
    assert.match(fast.text, /^VERDICT NO VERDICT \(run shape\) /);
});

// ---- J8e / J8f: a NaN ab or B/AB over a FINITE RAW AB and no VOID NAN item (C-51 as amended): RAW gives no other reason
test('J8e D1 control: RESULT ab NaN with no VOID NAN item, B/AB and RAW AB finite, reads 2 naming C-51', () => {
    const v = verdictOf(SPEC(), logAB({ ab: NAN3 }));
    assert.equal(v.code, 2, v.text);
    assert.match(v.text, /RESULT lane=x:r ab=NaN\[NaN\.\.NaN\] not finite \(C-51\)/);
});

test('J8f D1 control: RESULT B/AB NaN, wordAB NONE, with no VOID NAN item, reads 2 naming C-51', () => {
    const v = verdictOf(SPEC(), logAB({ bab: NAN3, wordAB: 'NONE' }));
    assert.equal(v.code, 2, v.text);
    assert.match(v.text, /RESULT lane=x:r B\/AB=NaN\[NaN\.\.NaN\] not finite \(C-51\)/);
});

// ---- E1: the belt never throws on a hand-built spec (A2)
const RAWSPEC = () => ({ laneIds: ['x:f', 'x:r'], gated: { 'x:f': 'FASTER' }, shape: [['ops', '64,64'], ['minWindow', '8,8']], laneSha: SHA });
test('E1 A2: verdictOf on a hand-built spec with dialect 5n, or a JUDGE_KEYS getter that throws, reads code 2 and never throws', () => {
    const good = verdictOf(RAWSPEC(), log());
    assert.equal(good.code, 0, good.text);   // control: the hand-built spec itself is legal
    let v = null;
    assert.doesNotThrow(() => { v = verdictOf({ ...RAWSPEC(), dialect: 5n }, log()); }, 'dialect 5n');
    assert.equal(v.code, 2, v.text);
    assert.match(v.text, /^VERDICT NO VERDICT \(judge spec\) unknown dialect /);
    for (const key of ['gated', 'laneIds', 'shape', 'dialect', 'laneSha']) {
        const sp = RAWSPEC();
        Object.defineProperty(sp, key, { enumerable: true, get() { throw new Error('boom ' + key); } });
        assert.doesNotThrow(() => { v = verdictOf(sp, log()); }, key + ' getter throws');
        assert.equal(v.code, 2, key + ': ' + v.text);
        assert.match(v.text, /^VERDICT NO VERDICT \(judge spec\) judgeSpec refused it: boom /, key);
    }
});

// ---- E2: the line grammar's edges (A3)
const DIALECT_7E = 'ab-gate@7e0f9262';
const LEGACY = () => judgeSpec({ laneIds: ['x:f', 'x:r'], gated: { 'x:f': 'FASTER' }, shape: [['ops', '64,64'], ['minWindow', '8,8']], dialect: DIALECT_7E });
const withLF = () => { const L = log(); L.splice(1, 0, 'HEADER note\nSTOP ORACLE: forged'); return L; };

test('E2 control: RESULTS x and a TAB-headed RESULT line stay 0; the legacy dialect reads a stray head or a LF element as the log without it', () => {
    for (const line of ['RESULTS x', 'RESULT\tx']) {
        const v = verdictOf(SPEC(), beforeProvEnd(log(), [line]));
        assert.equal(v.code, 0, JSON.stringify(line) + ': ' + v.text);
    }
    // the legacy dialect stays C-9 byte for byte: an element that starts with no judged head changes neither code nor text
    const base = verdictOf(LEGACY(), log());
    for (const [name, L] of [['stray RESULT', beforeProvEnd(log(), ['RESULT corrupted'])], ['stray RAW', beforeProvEnd(log(), ['RAW corrupted'])],
        ['stray WARM', beforeProvEnd(log(), ['WARM corrupted'])], ['LF element', withLF()]]) {
        const v = verdictOf(LEGACY(), L);
        assert.deepEqual([v.code, v.text], [base.code, base.text], name);
    }
});

test('E2 A3: a bare "<HEAD> lane=x:r" (no trailing space) reads 2; a hole in the legacy dialect throws the verdictOf TypeError', () => {
    for (const stray of ['RESULT lane=x:r', 'RAW lane=x:r', 'WARM lane=x:r']) {
        const v = verdictOf(SPEC(), beforeProvEnd(log(), [stray]));
        assert.equal(v.code, 2, stray + ': ' + v.text);
        assert.match(v.text, /^VERDICT NO VERDICT \(run shape\) /, stray);
    }
    const holey = log();
    holey.length += 1;
    assert.throws(() => verdictOf(LEGACY(), holey), { name: 'TypeError', message: /^verdictOf: lines must be an array of strings/ });
});

// ---- E3: the ROUND boundary, law 8 (A4). B = A x B/A prints fine at A = 2000 ns.
const SUFFIX = ': below the printed precision (B/A prints 3 decimals; a ratio under 0.0005, B more than 2000x faster than A, prints 0.000)';
const roundAt = (q1, med, q3) => verdictOf(SPEC(), log({ aNs: 2000, ba: { 'x:f': [q1, med, q3] } }));
test('E3 A4: B/A 0.001 reads 0; -1.000 reads 2 without the suffix; 0.000 and 0.010[0.000..0.020] read 2 with it', () => {
    const one = roundAt(0.001, 0.001, 0.001);
    assert.equal(one.code, 0, one.text);
    const neg = roundAt(-2, -1, -0.5);
    assert.equal(neg.code, 2, neg.text);
    assert.ok(neg.text.includes('B/A=-1.000[-2.000..-0.500] not > 0 (C-74)'), neg.text);
    assert.doesNotMatch(neg.text, /below the printed precision/);
    for (const [q1, med, q3, t] of [[0, 0, 0, '0.000[0.000..0.000]'], [0, 0.01, 0.02, '0.010[0.000..0.020]']]) {
        const v = roundAt(q1, med, q3);
        assert.equal(v.code, 2, v.text);
        assert.ok(v.text.includes('B/A=' + t + ' not > 0 (C-74)' + SUFFIX), t + ': ' + v.text);
    }
});

// ---- E4: NANRAW, both sides (A5)
const NANS = (n) => new Array(n).fill('NaN');
/** log() where `id` carries VOID NAN <item> (null = no item), RAW AA = o.raw, RESULT aa = o.aa (default NaN), WARM AA/A = o.warm. */
function logNan(id, item, o) {
    const L = log({ rawAA: { [id]: o.raw }, warmAA: { [id]: o.warm }, ...(item === null ? {} : { tail: { [id]: ' VOID=[NAN ' + item + ']' }, voidLines: { [id]: ['VOID NAN lane=' + id + ': NAN ' + item] } }) });
    const i = L.findIndex((l) => l.startsWith('RESULT lane=' + id + ' '));
    L[i] = L[i].replace(/ aa=\S+/, ' aa=' + (o.aa ?? NAN3));
    return L;
}
test('E4 A5: beside VOID NAN AA one NaN, eleven NaN and a WARM NaN read 0; no item, another item, Infinity, a finite aa read 2; a gated lane is not clean', () => {
    const all = NANS(K).join(','), some = [...NANS(1), ...new Array(K - 1).fill('1.0000')].join(',');
    const two = (L, name) => { const v = verdictOf(SPEC(), L); assert.equal(v.code, 2, name + ': ' + v.text); return v.text; };
    const zero = (L, name) => { const v = verdictOf(SPEC(), L); assert.equal(v.code, 0, name + ': ' + v.text); };
    // hold on both builds
    two(logNan('x:r', null, { raw: all }), 'no item');
    assert.match(two(logNan('x:r', 'SLOW', { raw: all }), 'item SLOW only'), /RAW lane=x:r AA value "NaN" not a finite number/);
    const inf = [...NANS(5), 'Infinity', ...NANS(K - 6)].join(',');
    assert.match(two(logNan('x:r', 'AA', { raw: inf }), 'an Infinity token after NaNs'), /RAW lane=x:r AA/);
    const finite = logNan('x:r', 'AA', { raw: some, aa: '1.000[0.995..1.005]' });
    two(finite, 'a NaN round with aa printed finite');
    // new behaviour
    zero(logNan('x:r', 'AA', { raw: all }), '11 of 11 NaN');
    zero(logNan('x:r', 'AA', { raw: some }), '1 of 11 NaN');
    zero(logNan('x:r', 'AA', { raw: all, warm: 'NaN' }), 'WARM AA/A=NaN');
    assert.match(two(finite, 'finite aa'), /C-74/, 'the finite RESULT beside a NaN RAW round is its own C-74 reason');
    assert.match(two(logNan('x:f', 'AA', { raw: all }), 'gated lane'), /^VERDICT NO VERDICT \(gated lane not clean\) /);
});


// ---- J8g: every licence leg of C-94 (7) / C-51 as amended, one column at a time: legal beside exactly these items
const LEGS = { 'RAW B/A': ['A', 'B'], 'RAW AA': ['A', 'AA'], 'RAW SLOW': ['A', 'SLOW'], 'RAW AB': ['A', 'AB'],
    'WARM A/A': ['A'], 'WARM B/A': ['A', 'B'], 'WARM AA/A': ['A', 'AA'], 'WARM SLOW/A': ['A', 'SLOW'], 'WARM AB/A': ['A', 'AB'],
    'RESULT ab': ['A', 'AB'], 'RESULT B/AB': ['B', 'AB'] };
test('J8g C-94 (7) / C-51: a VOID NAN item licenses a NaN in exactly the columns computed from it; a WARM Infinity is never legal', () => {
    const reason = (fam, col, item, bad) => {
        const L = logAB({ item, ...(col === 'B/AB' ? { wordAB: 'NONE' } : {}) }), i = L.findIndex((l) => l.startsWith(fam + ' lane=x:r '));
        const was = L[i];
        const at = was.indexOf(' ' + col + '=') + col.length + 2;
        L[i] = was.slice(0, at) + was.slice(at).replace(fam === 'RAW' ? /^[^,]+/ : /^\S+/, bad);
        assert.notEqual(L[i], was, fam + ' ' + col + ': fixture edit');
        return verdictOf(SPEC(), L).text;
    };
    for (const [site, legal] of Object.entries(LEGS)) {
        const [fam, col] = site.split(' ');
        const bad = fam === 'RESULT' ? NAN3 : 'NaN';
        const want = fam === 'RAW' ? 'RAW lane=x:r ' + col + ' value "NaN" not a finite number' : fam === 'WARM' ? 'WARM lane=x:r value ' + col + '=NaN not a finite number' : 'RESULT lane=x:r ' + col + '=' + NAN3 + ' not finite (C-51)';
        for (const item of ['A', 'B', 'AA', 'SLOW', 'AB']) assert.equal(reason(fam, col, item, bad).includes(want), !legal.includes(item), site + ' beside VOID NAN ' + item);
    }
    assert.ok(reason('WARM', 'AA/A', 'AA', 'Infinity').includes('WARM lane=x:r value AA/A=Infinity not a finite number'), 'WARM Infinity beside its item');
});

// ---- J2b: the read-once locals keep every shape refusal of the pre-FX6J line
test('J2b control: judgeSpec refuses each bad shape entry on its own: not an array, 3 slots, key or value not a string, key grammar, a space, a repeated key', () => {
    const J = (shape) => judgeSpec({ laneIds: ['x:f'], gated: { 'x:f': 'FASTER' }, shape, laneSha: SHA });
    assert.deepEqual(J([['ops', '64']]).shape, [['ops', '64']]);
    for (const shape of [['ab'], [['ops', '64', 'x']], [[['ops'], '64']], [['ops', ['64']]], [['o-ps', '64']], [['ops', '6 4']], [['ops', '64'], ['ops', '64']]]) {
        assert.throws(() => J(shape), /^Error: judgeSpec: bad shape entry /, JSON.stringify(shape));
    }
});
