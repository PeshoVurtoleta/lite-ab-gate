// test/verdict.metamorphic.test.mjs -- metamorphic laws + a known-violation table over verdictOf (TOOL dialect).
// TH-1 landing (SPEC C-94 (1), ruling Q-THR-GREEN (a)) of the test-hardening research draft (REVIEW-tests.md L2 rows).
// DETERMINISTIC: a FIXED seed (no env override: npm test never reads a seed from the environment), no clock, no child.
// The log builder is this file's OWN (modeled on judge.fx4.test.mjs makeLog: RAW laid out by construction so the
// type-7 quartiles are exact), never the tool's synthLog (LEDGER law 4: the oracle shares no code with the code under test).
// Every row is GREEN on ABGate.js dd97de33. Expected reasons are written from the SPEC rule each mutation
// breaks (C-56 field order, C-73 SETTLE / WINDOW, C-74 RAW vs RESULT, C-83 VOIDXCHK, C-75 HEADER GATED, M14 PROV order,
// C-40 WARM, C-55 bop sign, C-34 / C-41 RAW width); the run only confirmed them.
// Tool under test: env AB_GATE_TOOL (default <repo>/ABGate.js).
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

const SEED = 0x51a7c0de;   // fixed; a different seed is a research run (copy the file), never an env switch in npm test
const K = 11, C = 3;
function makeRng(seed) {
    let s = seed >>> 0 || 1;
    const u32 = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
    return {
        u32,
        int: (lo, hi) => lo + (u32() % (hi - lo + 1)),
        pick: (a) => a[u32() % a.length],
        bool: () => (u32() & 1) === 1,
        shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = u32() % (i + 1); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; },
    };
}
const WORDS = ['FASTER', 'SLOWER', 'WITHIN'];
const f = (x, d) => x.toFixed(d);
const tri = (s, d) => f(s.med, d) + '[' + f(s.q1, d) + '..' + f(s.q3, d) + ']';
// K=11 sorted = 4 x q1, 3 x med, 4 x q3: type-7 at h = 10p reads q1 (p=.25), med (p=.5), q3 (p=.75) exactly
const lay = (s, rng) => rng.shuffle([s.q1, s.q1, s.q1, s.q1, s.med, s.med, s.med, s.q3, s.q3, s.q3, s.q3].map((v) => f(v, 4))).join(',');
// the word band (C-5): SLOWER med > 1.05 and q1 > 1; FASTER med < 0.95 and q3 < 1; else WITHIN
function ratioFor(w, rng) {
    const med = w === 'FASTER' ? rng.int(350, 900) / 1000 : w === 'SLOWER' ? rng.int(1100, 2400) / 1000 : rng.int(960, 1040) / 1000;
    return { med, q1: med - 0.01, q3: med + 0.01 };
}

function genSpec(rng) {
    const n = rng.int(2, 5), laneIds = [];
    for (let i = 0; i < n; i++) laneIds.push('lane:' + i);
    const gated = {};
    for (let i = 0, g = rng.int(1, n - 1); i < g; i++) gated[laneIds[i]] = rng.pick(WORDS);   // >= 1 reported lane
    const ops = laneIds.map(() => String(1 << rng.int(4, 14))).join(','), mw = laneIds.map(() => String(1 << rng.int(1, 3))).join(',');
    const laneSha = createHash('sha256').update('seed:' + rng.u32()).digest('hex');
    return judgeSpec({ laneIds, gated, shape: [['ops', ops], ['minWindow', mw]], K, C, laneSha });
}
/** A log the tool could print for sp -> { lines, at: Map(id -> { settle, window, result, raw, warm } line indexes) }.
 *  o.word: { id: word } overrides a lane's printed word (gated lanes default to their gated word); o.ab: true = every lane
 *  runs AB (reps differ, C-34). */
function genLog(rng, sp, o = {}) {
    const isG = (id) => Object.hasOwn(sp.gated, id);
    const L = [
        'HEADER rung=ALL TIMED node v26.8.2 arch arm64 v8 14.6 cpu Synthetic K=' + K + ' C=' + C + sp.shape.map(([k, v]) => ' ' + k + '=' + v).join('') + ' inject=null',
        'HEADER spec meta lane-file /tmp/g.mjs lane-sha256=' + sp.laneSha + ' transform=k.js:identity | tool /tmp/ABGate.js sha256 ' + OWN8,
        'HEADER frozen k.js /tmp/frozen/k.js sha256 abababab ok; live not bound (frozen only)',
        'HEADER GATED ' + Object.keys(sp.gated).map((id) => id + '=' + sp.gated[id]).join(' ') + '; every other lane REPORTED',
        'PROV start 2026-11-30T10:00:00.000Z load 1.00 1.00 1.00 busy-node [] quiet-lock quiet',
        'CONTROL gc-window: empty clean; forced gc flips major (1) -- ok',
    ];
    const at = new Map();
    for (const id of sp.laneIds) {
        const w = (o.word && o.word[id]) || (isG(id) ? sp.gated[id] : rng.pick(WORDS));
        const ba = ratioFor(w, rng);
        const am = rng.int(960, 1040) / 1000, aa = { med: am, q1: am - 0.005, q3: am + 0.005 };
        const sm = rng.int(1400, 2400) / 1000, slow = { med: sm, q1: sm - 0.1, q3: sm + 0.1 };
        const aNs = rng.int(100, 5000) / 100, bNs = aNs * ba.med, dm = bNs - aNs;
        const A = { med: aNs, q1: aNs * 0.98, q3: aNs * 1.02 }, B = { med: bNs, q1: bNs * 0.98, q3: bNs * 1.02 }, D = { med: dm, q1: dm - 0.05, q3: dm + 0.05 };
        const ab = o.ab === true;
        const abS = { med: 1.2, q1: 1.19, q3: 1.21 }, bab = ratioFor(w, rng);
        const i = L.length;
        at.set(id, { settle: i, window: i + 1, result: i + 2, raw: i + 3, warm: i + 4 });
        L.push(
            'SETTLE lane=' + id + ' passes=1 pass-bytes=0 settled=yes',
            'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0',
            'RESULT lane=' + id + (isG(id) ? ' (gated)' : ' (reported)') + ' A=' + tri(A, 2) + ' B=' + tri(B, 2) + ' ns/op B/A=' + tri(ba, 3) +
                ' word=' + w + ' B-A=' + tri(D, 2) + 'ns aa=' + tri(aa, 3) + ' slow=' + tri(slow, 3) +
                ' ab=' + (ab ? tri(abS, 3) : 'n/a') + ' B/AB=' + (ab ? tri(bab, 3) : 'n/a') + ' wordAB=' + (ab ? w : 'n/a') +
                ' bop=A:0.0000,B:0.0000,AA:0.0000,SLOW:0.0000' + (ab ? ',AB:0.0000' : '') + ' win=8 reps=A:4,B:' + (ab ? '1,AB:1' : '4') + ' spin=1 warm=1',
            'RAW lane=' + id + ' B/A=' + lay(ba, rng) + ' AA=' + lay(aa, rng) + ' SLOW=' + lay(slow, rng) + (ab ? ' AB=' + lay(abS, rng) : ''),
            'WARM lane=' + id + ' round 0 (discarded, not in any median) A/A=1.0000 B/A=' + f(ba.med, 4) + ' AA/A=' + f(aa.med, 4) + ' SLOW/A=' + f(slow.med, 4) + (ab ? ' AB/A=1.2000' : ''),
        );
    }
    L.push('PROV end 2026-11-30T10:00:05.000Z load 1.00 1.00 1.00 busy-node [] quiet-lock quiet');
    return { lines: L, at };
}
const wrongOf = (w) => (w === 'FASTER' ? 'SLOWER' : 'FASTER');

test('VM-1 the generator is valid: 120 seeded logs read PASS; verdictOf is deterministic, stateless, never mutates its input', () => {
    const rng = makeRng(SEED ^ 0x1111);
    const seen = new Set();   // review r1 blocker 3: the generator must reach every gated word x {AB, equal reps}
    for (let t = 0; t < 120; t++) {
        const sp = genSpec(rng);
        for (const id of Object.keys(sp.gated)) seen.add(sp.gated[id] + (t % 3 === 0 ? ':ab' : ':eq'));
        const { lines } = genLog(rng, sp, { ab: t % 3 === 0 });
        const snap = lines.slice();
        const v1 = verdictOf(sp, lines), v2 = verdictOf(sp, lines);
        assert.equal(v1.code, 0, 'trial ' + t + ': ' + v1.text);
        assert.match(v1.text, /^VERDICT PASS /);
        assert.deepEqual(v2, v1);
        assert.deepEqual(lines, snap);
        // metamorphic: the API reads the same as the CLI's LF split of the same text (valid logs hold no LF)
        assert.deepEqual(verdictOf(sp, lines.join('\n').split('\n')), v1);
    }
    assert.equal(seen.size, 6, 'coverage: every gated word x {AB, equal reps}, saw ' + [...seen].join(' '));
});

test('VM-2 metamorphic: permuting the RAW tokens of a column (the judge sorts) never changes the verdict', () => {
    const rng = makeRng(SEED ^ 0x2222);
    for (let t = 0; t < 40; t++) {
        const sp = genSpec(rng);
        const { lines, at } = genLog(rng, sp);
        const v0 = verdictOf(sp, lines);
        const id = rng.pick(sp.laneIds), i = at.get(id).raw;
        const perm = lines.slice();
        perm[i] = perm[i].replace(/ (B\/A|AA|SLOW)=(\S+)/g, (_m, k, v) => ' ' + k + '=' + rng.shuffle(v.split(',')).join(','));
        assert.deepEqual(verdictOf(sp, perm), v0, 'trial ' + t);
    }
});

test('VM-3 isolation: a REPORTED lane word never flips PASS (0) or FINDING (3); a wrong GATED word is FINDING', () => {
    const rng = makeRng(SEED ^ 0x3333);
    for (let t = 0; t < 40; t++) {
        const sp = genSpec(rng);
        const g0 = Object.keys(sp.gated)[0], r0 = sp.laneIds.find((id) => !Object.hasOwn(sp.gated, id));
        for (const rw of WORDS) {
            const pass = verdictOf(sp, genLog(rng, sp, { word: { [r0]: rw } }).lines);
            assert.equal(pass.code, 0, 'trial ' + t + ' reported ' + rw + ': ' + pass.text);
            const find = verdictOf(sp, genLog(rng, sp, { word: { [g0]: wrongOf(sp.gated[g0]), [r0]: rw } }).lines);
            assert.equal(find.code, 3, 'trial ' + t + ' reported ' + rw + ': ' + find.text);
        }
    }
});

test('VM-4 monotonicity: an appended STOP / CRASH line or a gated WINDOW with tool bytes never improves a verdict', () => {
    const rng = makeRng(SEED ^ 0x4444);
    for (let t = 0; t < 40; t++) {
        const sp = genSpec(rng);
        const g0 = Object.keys(sp.gated)[0];
        for (const opt of [{}, { word: { [g0]: wrongOf(sp.gated[g0]) } }]) {
            const { lines, at } = genLog(rng, sp, opt);
            const base = verdictOf(sp, lines).code;
            assert.ok(base === 0 || base === 3);
            const pe = lines.length - 1;
            for (const extra of ['STOP ORACLE: injected', 'CRASH Error: injected']) {
                const L = [...lines.slice(0, pe), extra, lines[pe]];
                assert.equal(verdictOf(sp, L).code, 2, 'trial ' + t + ' ' + extra);
            }
            const dirty = lines.slice();
            dirty[at.get(g0).window] = 'WINDOW lane=' + g0 + ' tool-bytes=16 scavenges=0';
            const vd = verdictOf(sp, dirty);
            // review r1 blocker 2: a not-clean gated lane is never a FINDING, whatever its word (FINDING = a CLEAN gated lane reads another word)
            assert.equal(vd.code, 2, 'trial ' + t + ' base ' + base + ': ' + vd.text);
        }
    }
});

test('VM-5 AB-G1 precedence: a FINDING on one gated lane beats a not-clean (WINDOW tool-bytes) second gated lane', () => {
    const sp = judgeSpec({ laneIds: ['g:a', 'g:b', 'r:c'], gated: { 'g:a': 'FASTER', 'g:b': 'WITHIN' }, shape: [['ops', '64,64,64'], ['minWindow', '8,8,8']], K, C, laneSha: 'c'.repeat(64) });
    const rng = makeRng(SEED ^ 0x5555);
    const f1 = genLog(rng, sp, { word: { 'g:a': 'SLOWER' } });
    f1.lines[f1.at.get('g:b').window] = 'WINDOW lane=g:b tool-bytes=32 scavenges=0';
    const v = verdictOf(sp, f1.lines);
    assert.equal(v.code, 3, v.text);
    // controls: each half alone
    const f2 = genLog(rng, sp, { word: { 'g:a': 'SLOWER' } });
    assert.equal(verdictOf(sp, f2.lines).code, 3);
    const f3 = genLog(rng, sp);
    f3.lines[f3.at.get('g:b').window] = 'WINDOW lane=g:b tool-bytes=32 scavenges=0';
    assert.equal(verdictOf(sp, f3.lines).code, 2);
});

// [name, mutate(lines, at, id) -> lines, the reason the SPEC rule names]; each is applied to a GATED and a REPORTED lane
const swapWin = (r) => { const w = / win=\S+/.exec(r)[0]; return r.replace(w, '').replace(/( reps=\S+)/, '$1' + w); };
const shiftAll = (d) => (r) => r.replace(/ B\/A=(\S+)/, (_m, v) => ' B/A=' + v.split(',').map((x) => f(Number(x) + d, 4)).join(','));
const at1 = (key, fn) => (L, at, id) => { const c = L.slice(); c[at.get(id)[key]] = fn(c[at.get(id)[key]], id); return c; };
const MUTATIONS = [
    ['drop PROV end', (L) => L.slice(0, -1), /0 PROV end lines \(want 1\)/],
    ['PROV end before start', (L) => L.map((l) => (l.startsWith('PROV end ') ? l.replace('10:00:05', '09:59:59') : l)), /PROV end .* before PROV start/],
    ['judged line after PROV end', (L, at, id) => [...L, 'WINDOW lane=' + id + ' tool-bytes=0 scavenges=0'], /line\(s\) after PROV end/],
    ['CR at a line end', (L) => L.map((l, i) => (i === 0 ? l + '\r' : l)), /hold a CR/],
    ['second K= inside cpu', (L) => L.map((l, i) => (i === 0 ? l.replace('cpu Synthetic', 'cpu Syn K=11 thetic') : l)), /holds a K= or inject= field/],
    ['SETTLE passes=2 pass-bytes=0,0', at1('settle', (_l, id) => 'SETTLE lane=' + id + ' passes=2 pass-bytes=0,0 settled=yes'), /settled=yes contradicts pass-bytes 0,0 \(C-73/],
    ['SETTLE settled=yes on 16 bytes', at1('settle', (_l, id) => 'SETTLE lane=' + id + ' passes=1 pass-bytes=16 settled=yes'), /settled=yes contradicts pass-bytes 16 \(C-73/],
    ['WINDOW tool-bytes=NaN', at1('window', (_l, id) => 'WINDOW lane=' + id + ' tool-bytes=NaN scavenges=0'), /WINDOW lane=\S+ line unparsed \(C-73/],
    ['RESULT win= after reps= (true swap)', at1('result', swapWin), /fields .* \(C-56: want exactly/],
    ['RESULT negative bop', at1('result', (r) => r.replace('A:0.0000', 'A:-0.0001')), /bop entry A:-0\.0001 negative \(C-55/],
    ['RESULT A quartiles inverted', at1('result', (r) => r.replace(/ A=\S+/, ' A=1.00[2.00..0.50]')), /quartiles out of order \(C-74/],
    ['RAW B/A every token +0.002 (> RAW_TOL)', at1('raw', shiftAll(0.002)), /but RAW B\/A reads .* \(C-74: each within 0\.00055\)/],
    ['RAW B/A one token short', at1('raw', (r) => r.replace(/ B\/A=([^,]+),/, ' B/A=')), /RAW lane=\S+ B\/A holds 10 values \(want K=11\)/],
    ['WARM A/A=NaN', at1('warm', (w) => w.replace('A/A=1.0000', 'A/A=NaN')), /WARM lane=\S+ value A\/A=NaN not a finite number \(C-40\)/],
    ['VOID tail without its VOID line', at1('result', (r) => r + ' VOID=[FLOOR too small]'), /VOID tail \[FLOOR too small\] != its VOID lines \[\] \(C-83/],
    ['HEADER GATED word swapped', (L) => L.map((l) => (l.startsWith('HEADER GATED ') ? l.replace(/=(FASTER|SLOWER|WITHIN)/, (_m, w) => '=' + wrongOf(w)) : l)), /HEADER GATED .* \(want .*C-75\)/],
];

test('VM-6 known violations: each mutation changes the log and reads NO VERDICT (run shape) with its own rule, on a gated and a reported lane', () => {
    const rng = makeRng(SEED ^ 0x6666);
    for (let t = 0; t < 6; t++) {
        const sp = genSpec(rng);
        const { lines, at } = genLog(rng, sp);
        assert.equal(verdictOf(sp, lines).code, 0, 'base trial ' + t);
        const lanes = [Object.keys(sp.gated)[0], sp.laneIds.find((id) => !Object.hasOwn(sp.gated, id))];
        for (const id of lanes) {
            for (const [name, mut, re] of MUTATIONS) {
                const m = mut(lines, at, id);
                assert.notDeepEqual(m, lines, name + ': the mutation must change the log (an identity mutation proves nothing)');
                const v = verdictOf(sp, m);
                assert.equal(v.code, 2, 'trial ' + t + ' ' + name + ' lane ' + id + ': ' + v.text);
                assert.match(v.text, /^VERDICT NO VERDICT \(run shape\) /, name);
                assert.match(v.text, re, name + ' lane ' + id + ': ' + v.text);
            }
        }
    }
});

test('VM-7 RAW_TOL boundary (law 8): every RAW B/A token +0.0004 (inside 0.00055) still reads PASS; +0.0006 reads run shape', () => {
    const rng = makeRng(SEED ^ 0x7777);
    for (let t = 0; t < 10; t++) {
        const sp = genSpec(rng);
        const { lines, at } = genLog(rng, sp);
        for (const id of sp.laneIds) {
            const ok = at1('raw', shiftAll(0.0004))(lines, at, id), bad = at1('raw', shiftAll(0.0006))(lines, at, id);
            assert.equal(verdictOf(sp, ok).code, 0, 'trial ' + t + ' +0.0004 ' + id);
            const vb = verdictOf(sp, bad);
            assert.equal(vb.code, 2, 'trial ' + t + ' +0.0006 ' + id);
            assert.match(vb.text, /\(C-74: each within 0\.00055\)/);
        }
    }
});
