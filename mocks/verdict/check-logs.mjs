// mocks/verdict/check-logs.mjs -- asserts every verdict-suite log against the producer's timed-run grammar (d9c7543,
// ABGate.js e1bfb474) and the judge rules FX-4 will add (SPEC C-73 / C-74 / C-75 / C-84), then asserts that EXACTLY the
// invariants a case's defect table entry (gen-logs.mjs CASES[name].breaks) declares fail, and prints, per case, the lines
// that differ from its twin. Also asserts gen-logs.mjs reproduces every gate.mjs + log.txt byte for byte.
// Pure JS: spawns nothing, never imports ABGate.js. Own parser, own type-7 quantile (never gen-logs' layout code).
//   node mocks/verdict/check-logs.mjs [--quiet]       exit 0 = every case as declared, 1 = a failure
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CASES, HERE, generate, COLUMNS, RULE, CONTROL } from './gen-logs.mjs';

const quiet = process.argv.includes('--quiet');
const TOL = 0.00055 + 1e-9;   // C-74's tolerance
function quant(sorted, p) { const n = sorted.length, h = (n - 1) * p, i = Math.floor(h); return i + 1 < n ? sorted[i] + (h - i) * (sorted[i + 1] - sorted[i]) : sorted[i]; }
const NUM = /^-?\d+\.\d+$/;
const n = (t) => (NUM.test(t) ? Number(t) : NaN);
function trip(t, dp, sfx = '') {
    if (typeof t !== 'string' || !t.endsWith(sfx)) return null;
    const m = /^(-?\d+\.\d+|NaN)\[(-?\d+\.\d+|NaN)\.\.(-?\d+\.\d+|NaN)\]$/.exec(t.slice(0, t.length - sfx.length));
    if (m === null) return null;
    for (const x of m.slice(1, 4)) if (x !== 'NaN' && x.split('.')[1].length !== dp) return null;
    return { med: m[1] === 'NaN' ? NaN : Number(m[1]), q1: m[2] === 'NaN' ? NaN : Number(m[2]), q3: m[3] === 'NaN' ? NaN : Number(m[3]), nan: m[1] === 'NaN' || m[2] === 'NaN' || m[3] === 'NaN' };
}
const fin = (s) => s !== null && !s.nan;
function wordG(s) { if (!fin(s)) return 'NONE'; if (s.med > 1.05 && s.q1 > 1) return 'SLOWER'; if (s.med < 0.95 && s.q3 < 1) return 'FASTER'; return 'WITHIN'; }
const FIELDS = ['A', 'B', 'ns/op', 'B/A', 'word', 'B-A', 'aa', 'slow', 'ab', 'B/AB', 'wordAB', 'bop', 'win', 'reps', 'spin', 'warm'];
const JUDGED = /^(HEADER |PROV start |CONTROL |SETTLE |WINDOW |RESULT |RAW |WARM |VOID )/;
const RE = {
    rung: /^HEADER rung=(\S+) (TIMED|ORACLE-ONLY \(no clock\)) node (\S+) arch (\S+) v8 (\S+) cpu (.+) K=(\S+) C=(\S+) ops=(\S+) minWindow=(\S+) inject=(\S+)$/,
    spec: /^HEADER spec (\S+) lane-file (\S+) lane-sha256=([0-9a-f]{64}) transform=(\S+)( \| tool (\S+) sha256 ([0-9a-f]{8}))?$/,
    frozen: /^HEADER frozen (\S+) (\S+) sha256 ([0-9a-f]{8}) ok; live not bound \(frozen only\)$/,
    lane: /^HEADER lane (\S+) A=(\S+) B=(\S+) ops=(\d+) minWindow=(\d+) spin=(\d+) recLen=(\d+)$/,
    gated: /^HEADER GATED (\S+(?: \S+)*); every other lane REPORTED$/,
    prov: /^PROV (start|end) (\S+) load \d+\.\d\d \d+\.\d\d \d+\.\d\d busy-node \[[^\]]*\] quiet-lock (\S+)$/,
    settle: /^SETTLE lane=(\S+) passes=([1-9]\d*) pass-bytes=((?:0|[1-9]\d*)(?:,(?:0|[1-9]\d*))*) settled=(yes|no)$/,
    window: /^WINDOW lane=(\S+) tool-bytes=(0|[1-9]\d*) scavenges=(0|[1-9]\d*)$/,
    result: /^RESULT lane=(\S+) \((gated|reported)\) (.*)$/,
    raw: /^RAW lane=(\S+) (.*)$/,
    warm: /^WARM lane=(\S+) round 0 \(discarded, not in any median\) (A\/A=\S+ B\/A=\S+ AA\/A=\S+ SLOW\/A=\S+(?: AB\/A=\S+)?)$/,
    void: /^VOID ([A-Z][A-Z0-9-]*) lane=(\S+): (\S.*)$/,
};
const CANON = /^[1-9]\d*$/;

/** -> Set of failing invariant ids (+ a detail per id). */
function check(text, gateText, gate) {
    const bad = new Map();
    const fail = (id, why) => { if (!bad.has(id)) bad.set(id, why); };
    if (/[^\x00-\x7f]/.test(text)) fail('ASCII', 'non-ASCII byte');
    if (text.includes('\r')) fail('LF', 'a CR byte');
    const ls = text.replace(/\r/g, '').split('\n');
    if (ls[ls.length - 1] === '') ls.pop(); else fail('GRAMMAR', 'no final LF');
    const ids = gate.lanes.map((l) => l.id), K = gate.K ?? 11, C = gate.C ?? 3;
    const isG = (id) => Object.hasOwn(gate.gated, id);
    // ---- GRAMMAR: the producer's line sequence
    const seq = [['rung', 1], ['spec', 1], ['frozen', gate.frozen.length], ['columns', 1], ['lane', ids.length], ['rule', 1], ['gated', 1], ['provS', 1], ['control', 1]];
    const want = [];
    for (const [k, c] of seq) for (let i = 0; i < c; i++) want.push(k === 'lane' ? 'lane:' + ids[i] : k);
    const cls = (l) => (l.startsWith('HEADER rung=') ? 'rung' : l.startsWith('HEADER spec ') ? 'spec' : l.startsWith('HEADER frozen ') ? 'frozen'
        : l === COLUMNS ? 'columns' : RE.lane.test(l) ? 'lane:' + RE.lane.exec(l)[1] : l === RULE ? 'rule' : RE.gated.test(l) ? 'gated'
        : l.startsWith('PROV start ') ? 'provS' : l === CONTROL ? 'control' : l.startsWith('PROV end ') ? 'provE'
        : l.startsWith('REPORTED (never read by the verdict) ') ? 'reported' : l.startsWith('VERDICT ') ? 'verdict' : null);
    let gi = 0;
    for (const w of want) { if (cls(ls[gi] ?? '') !== w) { fail('GRAMMAR', 'line ' + (gi + 1) + ' is not ' + w); break; } gi++; }
    for (const id of ids) {
        for (const k of ['settle', 'window', 'result', 'raw', 'warm']) {
            const m = RE[k].exec(ls[gi] ?? '');
            if (m === null || m[1] !== id || (k === 'raw' && m[2].split(' ').some((t) => !/^(B\/A|AA|SLOW|AB)=\S+$/.test(t)))) { fail('GRAMMAR', 'line ' + (gi + 1) + ' is not ' + k + ' lane=' + id); break; }
            gi++;
        }
        while (gi < ls.length && ls[gi].startsWith('VOID ') && RE.void.exec(ls[gi])?.[2] === id) gi++;
    }
    for (const w of ['provE', 'reported', 'verdict']) { if (cls(ls[gi] ?? '') !== w) fail('GRAMMAR', 'line ' + (gi + 1) + ' is not ' + w); gi++; }
    if (gi < ls.length) fail('GRAMMAR', (ls.length - gi) + ' extra line(s)');
    // ---- HEADER
    const rungs = ls.filter((l) => l.startsWith('HEADER rung=')), rm = rungs.length === 1 ? RE.rung.exec(rungs[0]) : null;
    if (rm === null) fail('HEADER', 'HEADER rung= unparsed or not once');
    else {
        const [, rung, mode, , , , cpu, k, c, ops, mw, inj] = rm;
        if (rung !== 'ALL' || mode !== 'TIMED' || k !== String(K) || c !== String(C) || inj !== 'null') fail('HEADER', 'rung/mode/K/C/inject ' + [rung, mode, k, c, inj].join(' '));
        if (ops !== gate.lanes.map((l) => l.ops).join(',') || mw !== gate.lanes.map((l) => l.minWindow).join(',')) fail('HEADER', 'shape fields');
        if ((' ' + cpu).includes(' K=') || (' ' + cpu).includes(' inject=')) fail('HEADER', 'cpu holds a field');
    }
    for (const gl of gate.lanes) {
        const hl = ls.find((l) => RE.lane.exec(l)?.[1] === gl.id), m = hl && RE.lane.exec(hl);
        if (!m || m[2] !== gl.A.source || m[3] !== gl.B.source || +m[4] !== gl.ops || +m[5] !== gl.minWindow || +m[6] !== gl.spin || +m[7] !== gl.recLen) fail('HEADER', 'HEADER lane ' + gl.id);
    }
    const specs = ls.filter((l) => l.startsWith('HEADER spec ')), sm = specs.length === 1 ? RE.spec.exec(specs[0]) : null;
    if (sm === null) fail('HEADER', 'HEADER spec unparsed or not once');
    else {
        if (sm[1] !== gate.name || sm[4] !== gate.frozen.map((f) => f.name + ':identity').join(',')) fail('HEADER', 'spec name / transform=');
        if (sm[3] !== createHash('sha256').update(gateText).digest('hex')) fail('SHA', 'lane-sha256 is not sha256(gate.mjs)');
        if (sm[5] === undefined) fail('TOOLSHA', 'no | tool <path> sha256 <8hex> tail');
    }
    for (const f of gate.frozen) {
        const fl = ls.filter((l) => RE.frozen.exec(l)?.[1] === f.name);
        if (fl.length !== 1 || RE.frozen.exec(fl[0])[2] !== f.frozen || RE.frozen.exec(fl[0])[3] !== f.sha256.slice(0, 8)) fail('HEADER', 'HEADER frozen ' + f.name);
    }
    const gls = ls.filter((l) => l.startsWith('HEADER GATED ')), gm = gls.length === 1 ? RE.gated.exec(gls[0]) : null;
    const wantG = Object.keys(gate.gated).map((id) => id + '=' + gate.gated[id]).sort().join(' ');
    if (gm === null || gm[1].split(' ').sort().join(' ') !== wantG) fail('GATED', 'HEADER GATED is not the gate map ' + wantG);
    if (ls.filter((l) => l === CONTROL).length !== 1) fail('HEADER', 'CONTROL gc-window not once');
    // ---- PROV
    const ps = ls.filter((l) => l.startsWith('PROV start ')), pe = ls.filter((l) => l.startsWith('PROV end '));
    const pms = ps.length === 1 ? RE.prov.exec(ps[0]) : null, pme = pe.length === 1 ? RE.prov.exec(pe[0]) : null;
    const iso = (t) => !Number.isNaN(Date.parse(t)) && new Date(t).toISOString() === t;
    if (pms === null || pme === null || !iso(pms[2]) || !iso(pme[2])) fail('PROV', 'PROV start / end unparsed or not once');
    else if (!(Date.parse(pme[2]) >= Date.parse(pms[2]))) fail('PROV', 'PROV end before PROV start');
    if (pe.length >= 1 && ls.slice(ls.indexOf(pe[0]) + 1).some((l) => JUDGED.test(l))) fail('PROV', 'a judged line after PROV end');
    // ---- VOID lines: grammar, known lane, kind = first word
    const vlines = new Map();
    for (const l of ls) {
        if (!l.startsWith('VOID ')) continue;
        const m = RE.void.exec(l);
        if (m === null || !ids.includes(m[2]) || m[3].split(' ')[0] !== m[1]) { fail('VOIDXCHK', 'VOID line off grammar / unknown lane / kind: ' + l.slice(0, 60)); continue; }
        if (!vlines.has(m[2])) vlines.set(m[2], []);
        vlines.get(m[2]).push(m[3]);
    }
    for (const l of ls) { const r = RE.result.exec(l); if (r !== null && !ids.includes(r[1])) fail('LANES', 'RESULT for unknown lane ' + r[1]); }
    // ---- per lane
    for (const id of ids) {
        const of = (re) => ls.filter((l) => re.exec(l)?.[1] === id);
        const S = of(RE.settle), W = of(RE.window), R = of(RE.result), RW = ls.filter((l) => l.startsWith('RAW lane=' + id + ' ')), WM = of(RE.warm);
        if ([S, W, R, RW, WM].some((a) => a.length !== 1)) { fail('LANES', 'lane ' + id + ' SETTLE/WINDOW/RESULT/RAW/WARM ' + [S, W, R, RW, WM].map((a) => a.length).join('/')); continue; }
        const rr = RE.result.exec(R[0]);
        if ((rr[2] === 'gated') !== isG(id)) fail('GATED', 'lane ' + id + ' tag ' + rr[2]);
        let body = rr[3], tail = null;
        const vt = body.indexOf(' VOID=[');
        if (vt >= 0) { tail = body.slice(vt + 7); body = body.slice(0, vt); if (!tail.endsWith(']')) fail('VOIDXCHK', id + ' tail unterminated'); tail = tail.slice(0, -1); }
        const toks = body.split(' '), F = {}, keys = [];
        for (const t of toks) { const e = t.indexOf('='); const k = e < 0 ? t : t.slice(0, e); keys.push(k); F[k] = e < 0 ? '' : t.slice(e + 1); }
        if (keys.join(' ') !== FIELDS.join(' ')) { fail('FIELDS', id + ' fields ' + keys.join(',')); continue; }
        const items = tail === null ? [] : tail === '' ? [''] : tail.split('; ');
        const kinds = items.map((x) => x.split(' ')[0]);
        if (tail === '' || items.some((x) => !/^[A-Z][A-Z0-9-]* \S/.test(x))) fail('VOIDXCHK', id + ' tail empty or item off <KIND> <text>');
        if (items.filter((x) => x !== '').join('; ') !== (vlines.get(id) ?? []).join('; ')) fail('VOIDXCHK', id + ' tail [' + items.join('; ') + '] != VOID lines [' + (vlines.get(id) ?? []).join('; ') + ']');
        const nanCols = items.filter((x) => x.startsWith('NAN ')).map((x) => x.slice(4));
        const st = { A: trip(F.A, 2), B: trip(F.B, 2), 'B/A': trip(F['B/A'], 3), 'B-A': trip(F['B-A'], 2, 'ns'), aa: trip(F.aa, 3), slow: trip(F.slow, 3) };
        const deps = { A: ['A'], B: ['B'], 'B/A': ['A', 'B'], 'B-A': ['A', 'B'], aa: ['A', 'AA'], slow: ['A', 'SLOW'] };
        for (const k of Object.keys(st)) {
            if (st[k] === null) fail('FIELDS', id + ' ' + k + '=' + F[k] + ' off format');
            else if (st[k].nan && !deps[k].some((c) => nanCols.includes(c))) fail('FIELDS', id + ' ' + k + ' NaN without VOID NAN');
        }
        if (F['ns/op'] !== '') fail('FIELDS', id + ' ns/op token');
        // reps / win / spin / AB artefacts
        const rp = /^A:(\d+),B:(\d+)(?:,AB:(\d+))?$/.exec(F.reps);
        if (!CANON.test(F.win) || !CANON.test(F.spin) || +F.spin !== gate.lanes.find((l) => l.id === id).spin || rp === null || !CANON.test(rp[1]) || !CANON.test(rp[2])) fail('CANON', id + ' win/spin/reps not canonical');
        const differ = rp !== null && rp[1] !== rp[2];
        const rawToks = RW[0].slice(('RAW lane=' + id + ' ').length).split(' ');
        const raw = {};
        for (const t of rawToks) { const e = t.indexOf('='); if (e > 0) raw[t.slice(0, e)] = t.slice(e + 1).split(','); }
        const wcols = WM[0].slice(WM[0].indexOf(') ') + 2).split(' ');
        if (differ) {
            if (rp[3] !== rp[2] || !trip(F.ab, 3) || !trip(F['B/AB'], 3) || raw.AB === undefined || !wcols.some((c) => c.startsWith('AB/A='))) fail('CANON', id + ' reps differ without AB, ab, B/AB, RAW AB, WARM AB/A');
        } else if (rp !== null && (rp[3] !== undefined || F.ab !== 'n/a' || F['B/AB'] !== 'n/a' || F.wordAB !== 'n/a' || raw.AB !== undefined || wcols.some((c) => c.startsWith('AB/A=')))) fail('CANON', id + ' equal reps with an AB artefact');
        // bop
        const bop = F.bop.split(','), bk = bop.map((b) => b.split(':')[0]), want4 = ['A', 'B', 'AA', 'SLOW', ...(differ ? ['AB'] : [])];
        if (bop.some((b) => !/^[A-Z]+:\d\.\d{4}$/.test(b)) || bk.slice().sort().join() !== want4.slice().sort().join()) { if (!(differ && rp[3] === undefined)) fail('BOP', id + ' bop ' + F.bop); else fail('CANON', id + ' bop keys vs reps'); }
        // RAW: K values each, finite (NaN only with VOID NAN of a column it reads), > 0, quant = print
        const rawCols = [['B/A', 'B/A', ['A', 'B']], ['AA', 'aa', ['A', 'AA']], ['SLOW', 'slow', ['A', 'SLOW']], ...(differ ? [['AB', 'ab', ['A', 'AB']]] : [])];
        for (const [c, k, dc] of rawCols) {
            const vs = raw[c];
            if (vs === undefined) { if (c !== 'AB') fail('RAW-K', id + ' RAW ' + c + ' missing'); continue; }   // a missing RAW AB is CANON's
            const nanOk = dc.some((x) => nanCols.includes(x));
            if (vs.length !== K || vs.some((v) => !(NUM.test(v) && v.split('.')[1].length === 4) && !(v === 'NaN' && nanOk))) { fail('RAW-K', id + ' RAW ' + c + ' holds ' + vs.length + ' (want K=' + K + ') or a bad value'); continue; }
            if (vs.some((v) => v === 'NaN')) continue;
            const x = vs.map(Number);
            if (x.some((v) => !(v > 0))) fail('POSITIVE', id + ' RAW ' + c + ' value not > 0');
            const s = x.slice().sort((a, b) => a - b), q = { med: quant(s, 0.5), q1: quant(s, 0.25), q3: quant(s, 0.75) }, p = trip(F[k], 3);
            if (fin(p) && (Math.abs(q.med - p.med) > TOL || Math.abs(q.q1 - p.q1) > TOL || Math.abs(q.q3 - p.q3) > TOL)) fail('RAW-QUANT', id + ' ' + k + '=' + F[k] + ' vs RAW ' + [q.med, q.q1, q.q3].map((v) => v.toFixed(5)).join('/'));
        }
        for (const w of wcols) { const v = w.slice(w.indexOf('=') + 1); if (!(NUM.test(v) && v.split('.')[1].length === 4 && Number(v) > 0)) fail('POSITIVE', id + ' WARM ' + w); }
        // order, sign, ns/op consistency, words
        const ab = differ ? trip(F.ab, 3) : null, bab = differ ? trip(F['B/AB'], 3) : null;
        for (const [k, s] of [...Object.entries(st), ['ab', ab], ['B/AB', bab]]) if (fin(s) && !(s.q1 <= s.med && s.med <= s.q3)) fail('ORDER', id + ' ' + k + ' quartiles out of order');
        for (const [k, s] of [['B/A', st['B/A']], ['aa', st.aa], ['slow', st.slow], ['ab', ab], ['B/AB', bab]]) if (fin(s) && !(s.q1 > 0 && s.med > 0 && s.q3 > 0)) fail('POSITIVE', id + ' ' + k + ' not > 0');
        if (fin(st.A) && fin(st.B)) {
            if (!(st.A.q1 > 0 && st.B.q1 > 0 && st.A.med > 0 && st.B.med > 0 && st.A.q3 > 0 && st.B.q3 > 0)) fail('NSOP', id + ' A / B ns/op not > 0');
            if (fin(st['B/A']) && Math.abs(st.B.med - st.A.med * st['B/A'].med) > 0.02 * Math.abs(st.A.med * st['B/A'].med) + 0.01) fail('NSOP', id + ' B != A x B/A');
            if (fin(st['B-A']) && Math.abs(st['B-A'].med - (st.B.med - st.A.med)) > 0.02 * Math.abs(st.A.med) + 0.01) fail('NSOP', id + ' B-A != B - A');
        }
        if (fin(ab) && fin(bab) && fin(st['B/A']) && Math.abs(bab.med - st['B/A'].med / ab.med) > 0.03 * bab.med) fail('BAB', id + ' B/AB != B/A / ab');
        if (F.word !== wordG(st['B/A'])) fail('WORD', id + ' word=' + F.word + ' but B/A reads ' + wordG(st['B/A']));
        if (differ && fin(bab) && F.wordAB !== wordG(bab)) fail('WORD', id + ' wordAB');
        // SETTLE / WINDOW (C-73)
        const sl = RE.settle.exec(S[0]), wl = RE.window.exec(W[0]), pb = sl[3].split(',');
        if (pb.length !== +sl[2] || (sl[4] === 'yes') !== (pb[pb.length - 1] === '0') || pb.slice(0, -1).includes('0') || (sl[4] === 'no') !== kinds.includes('TIER-SETTLE')) fail('SETTLE', id + ' SETTLE ' + S[0].slice(7));
        if (wl[2] !== '0') fail('SETTLE', id + ' WINDOW tool-bytes=' + wl[2]);
        // VOID causes (the producer's own pushes: AA, SLOW, REPS, ALLOC, NAN)
        const cause = {
            'AA-DRIFT': fin(st.aa) && !(st.aa.med >= 0.95 && st.aa.med <= 1.05),
            'SLOW-DEAD': fin(st.slow) && !(st.slow.med > 1.25 && st.slow.q1 > 1.1),
            'REPS-DRIFT': differ && fin(bab) && wordG(bab) !== wordG(st['B/A']),
            ALLOC: bop.some((b) => !(Number(b.split(':')[1]) < 1 / 64)),
            NAN: Object.values(st).some((s) => s !== null && s.nan),
        };
        for (const [k, v] of Object.entries(cause)) if (v !== kinds.includes(k)) fail('VOIDCAUSE', id + ' ' + k + (v ? ' cause without tail item' : ' tail item without cause'));
    }
    return bad;
}

/** LCS line diff a -> b: [['-'|'+'|' ', line], ..]; removed + added lines is the ONE-DEFECT count. */
function lcsDiff(a, b) {
    const n = a.length, m = b.length, T = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
        if (i < n && j < m && a[i] === b[j]) { out.push([' ', a[i]]); i++; j++; }
        else if (j < m && (i === n || T[i][j + 1] >= T[i + 1][j])) { out.push(['+', b[j]]); j++; }
        else { out.push(['-', a[i]]); i++; }
    }
    return out;
}

const gen = generate();
let failures = 0;
const NAMES = Object.keys(CASES);
for (const name of NAMES) {
    const dir = join(HERE, name), c = CASES[name];
    const out = [];
    const gp = join(dir, 'gate.mjs'), lp = join(dir, 'log.txt');
    if (!existsSync(gp) || !existsSync(lp) || !existsSync(join(dir, 'case.json'))) { console.log('FAIL ' + name + ': gate.mjs / log.txt / case.json missing'); failures++; continue; }
    const gateText = readFileSync(gp, 'utf8'), log = readFileSync(lp, 'utf8');
    if (gateText !== gen[name].gate || log !== gen[name].log) out.push('not reproduced by gen-logs.mjs (run it)');
    const gate = (await import(pathToFileURL(gp).href + '?' + createHash('sha256').update(gateText).digest('hex'))).default;
    const bad = check(log, gateText, gate);
    const got = [...bad.keys()].sort(), want = c.breaks.slice().sort();
    if (got.join(',') !== want.join(',')) out.push('breaks [' + got.join(',') + '] (declared [' + want.join(',') + ']): ' + [...bad.entries()].map(([k, v]) => k + ': ' + v).join(' | '));
    // ONE-DEFECT: the LCS diff vs the twin holds exactly the declared number of removed + added lines (dl)
    let diff = [], dl = 0;
    if (c.twin !== null) {
        const twinGate = readFileSync(join(HERE, c.twin, 'gate.mjs'), 'utf8');
        const d = lcsDiff(readFileSync(join(HERE, c.twin, 'log.txt'), 'utf8').split('\n'), log.split('\n')).filter((x) => x[0] !== ' ');
        dl = d.length;
        diff = d.map((x) => x[0] + ' ' + x[1]);
        if (!Number.isInteger(c.dl)) out.push('no declared dl (defect-line count)');
        else if (dl !== c.dl) out.push('diff vs twin ' + c.twin + ' holds ' + dl + ' line(s) (declared dl=' + c.dl + ')');
        if (c.same && (dl !== 0 || gateText !== twinGate)) out.push('differs from its twin (declared same)');
        if (!c.same && dl === 0 && gateText === twinGate) out.push('identical to its twin (no defect)');
        if (gateText !== twinGate) diff.unshift('~ gate.mjs differs from the twin\'s');
    }
    const ok = out.length === 0;
    if (!ok) failures++;
    console.log((ok ? 'ok   ' : 'FAIL ') + name + ' twin=' + c.twin + ' dl=' + dl + ' breaks=[' + want.join(',') + ']' + (ok ? '' : ' -- ' + out.join('; ')));
    if (!quiet) for (const d of diff) console.log('       ' + (d.length > 170 ? d.slice(0, 170) + '..' : d).replace(/\r/g, '<CR>'));
}

// SELF-CHECK: every invariant fails on a built-in tampered copy of a clean log (each invariant has teeth)
const sub = (a, b) => (s) => { if (!s.includes(a)) throw new Error('self-check anchor missing: ' + a); return s.replace(a, b); };
const onLine = (head, f) => (s) => s.split('\n').map((l) => (l.startsWith(head) ? f(l) : l)).join('\n');
const dropLine = (head) => (s) => s.split('\n').filter((l) => !l.startsWith(head)).join('\n');
const TAMPER = [
    ['GRAMMAR', 'clean-pass', dropLine('CONTROL ')],
    ['FIELDS', 'clean-pass', onLine('RESULT lane=null ', (l) => l.replace(' ns/op ', ' ns/ops '))],
    ['HEADER', 'clean-pass', sub(' inject=null', ' inject=boxed')],
    ['SHA', 'clean-pass', (s) => s.replace(/lane-sha256=(.)/, (_m, h) => 'lane-sha256=' + (h === '0' ? '1' : '0'))],
    ['TOOLSHA', 'clean-pass', sub(' | tool /mock/ABGate.js sha256 e1bfb474', '')],
    ['GATED', 'clean-pass', sub('HEADER GATED null=WITHIN', 'HEADER GATED null=SLOWER')],
    ['PROV', 'clean-pass', sub('PROV end 2026-11-30T00:00:42.000Z', 'PROV end 2026-11-29T00:00:42.000Z')],
    ['LF', 'clean-pass', onLine('CONTROL ', (l) => l + '\r')],
    ['ASCII', 'clean-pass', sub('cpu Mock CPU K=', 'cpu Mock CPU' + String.fromCharCode(233) + ' K=')],
    ['LANES', 'clean-pass', dropLine('WARM lane=rep ')],
    ['CANON', 'clean-pass', onLine('RESULT lane=null ', (l) => l.replace(' win=64 ', ' win=064 '))],
    ['BOP', 'clean-pass', onLine('RESULT lane=null ', (l) => l.replace(',SLOW:0.0000 ', ',SLOW:0.000 '))],
    ['RAW-K', 'clean-pass', onLine('RAW lane=null ', (l) => l.replace(/ AA=[^,]+,/, ' AA='))],
    // the RAW B/A median 1.0010 -> 1.0016: 0.0006 off the printed 1.001, just past C-74's 0.00055 (a wider TOL lets it through)
    ['RAW-QUANT', 'clean-pass', onLine('RAW lane=null ', (l) => l.replace(',0.9908,1.0010,', ',0.9908,1.0016,'))],
    ['ORDER', 'clean-pass', onLine('RESULT lane=null ', (l) => l.replace(' aa=1.002[0.997..1.006] ', ' aa=1.002[1.006..0.997] '))],
    ['POSITIVE', 'clean-pass', onLine('WARM lane=null ', (l) => l.replace(' B/A=0.9987 ', ' B/A=0.0000 '))],
    ['NSOP', 'clean-pass', onLine('RESULT lane=null ', (l) => l.replace(' B=10.01[9.96..10.09] ', ' B=10.51[9.96..10.59] '))],
    ['BAB', 'clean-reps-differ-ab', onLine('RESULT lane=null ', (l) => l.replace(' B/AB=0.981[0.973..0.990] ', ' B/AB=0.951[0.943..0.990] '))],
    ['WORD', 'clean-pass', onLine('RESULT lane=null ', (l) => l.replace(' word=WITHIN ', ' word=SLOWER '))],
    ['SETTLE', 'clean-pass', sub('WINDOW lane=null tool-bytes=0 ', 'WINDOW lane=null tool-bytes=5 ')],
    ['VOIDXCHK', 'clean-pass', onLine('RESULT lane=null ', (l) => l + ' VOID=[NOT-TF A#1]')],
    ['VOIDCAUSE', 'clean-pass', onLine('RESULT lane=rep ', (l) => l.replace(' aa=1.001[0.996..1.005] ', ' aa=1.061[0.996..1.065] '))],
];
const stdGate = (await import(pathToFileURL(join(HERE, 'clean-pass', 'gate.mjs')).href + '?selfcheck')).default;
const INV = ['GRAMMAR', 'FIELDS', 'HEADER', 'SHA', 'TOOLSHA', 'GATED', 'PROV', 'LF', 'ASCII', 'LANES', 'CANON', 'BOP', 'RAW-K', 'RAW-QUANT', 'ORDER', 'POSITIVE', 'NSOP', 'BAB', 'WORD', 'SETTLE', 'VOIDXCHK', 'VOIDCAUSE'];
let teeth = 0;
for (const id of INV) {
    const t = TAMPER.find((x) => x[0] === id);
    let hit = false, why = 'no tamper row';
    if (t !== undefined) {
        const base = gen[t[1]].log, gateText = gen[t[1]].gate;
        if (check(base, gateText, stdGate).size !== 0) why = 'base ' + t[1] + ' not clean';
        else { const tl = t[2](base); const b = check(tl, gateText, stdGate); hit = tl !== base && b.has(id); why = 'tampered copy fails [' + [...b.keys()].join(',') + ']'; }
    }
    if (hit) teeth++; else { failures++; console.log('FAIL self-check ' + id + ': ' + why); }
}
console.log('self-check: ' + teeth + '/' + INV.length + ' invariants fail on their tampered copy');
console.log('check-logs: ' + NAMES.length + ' cases, ' + failures + ' failure(s)');
process.exitCode = failures === 0 ? 0 : 1;
