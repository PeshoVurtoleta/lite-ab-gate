// test/fx5-realm.timed.mjs -- FX-5A A7 (plan-FX5A-v2-delta; SPEC C-85, A51 / A57 / A58). TIMED, NOT *.test.mjs: it stays out of npm test.
// Run ONLY under the quiet-host lock:
//   node ~/.claude/hooks/quiet-lock.mjs run --strict "lite-ab-gate fx5a realm" -- node test/fx5-realm.timed.mjs
// Each build runs `<build> test/fixtures/fx5/double-keep.gate.mjs --run fx5:dbl --K 3` (the package's REQUIRED_FLAGS); every
// child's RESULT / SETTLE / WINDOW / VOID / STOP / CRASH lines are printed verbatim with its exit code, then one verdict line per
// build (with the build's real sha256, 8 hex):
//   838cb01e (frozen pre-FX5, no probe)  : 0 `VOID ALLOC` lines (it must be clean, else the FIXTURE is invalid -> FAIL)
//   624cae14 (frozen r1, same-realm probe): >= 1 `VOID ALLOC lane=fx5:dbl` line (clean = the fixture is blind -> FAIL)
//   live ABGate.js                        : 0 `VOID ALLOC` lines and every bop column printed as 0.0000
// Fixture (A57 diagnosis, .handoff/research/fx5a-a7/): double-field.gate.mjs reads clean on 624cae14 in the --run path, because
// gcControl's full gc() runs after the probe and before the timed copies and drops the probe's generalized map; double-keep's
// KEEP object holds that map across the gc() (burst-27 strict hold: A7DIAG WINNER VK).
// A58 settle-alloc rule: a `VOID TIER-SETTLE` whose three pass-bytes are all > 0, on a child that also reads >= 1 VOID ALLOC,
// is the same per-op box read by the settle passes (they settle only on a pass reading exactly 0 bytes), not a non-ALLOC VOID.
// Exit: 0 = all three hold | 1 = a rule is violated | 2 = host inconclusive (a build's run printed no / several RESULT lines, a
// VOID that is not ALLOC (NOT-TF / NAN / AA-DRIFT / SLOW-DEAD / REPS-DRIFT / GC-WINDOW, or a TIER-SETTLE the settle-alloc rule
// does not cover), a spawn error / timeout, or exit 75 / 76 was seen: no verdict, never re-run for a 0), or NO VERDICT: the
// 624cae14 build is absent (it lives only in the gitignored .handoff/frozen/fx5a-r1-624cae14/).
// Provenance (load average, other busy node) is printed first.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];
const GATE = join(ROOT, 'test', 'fixtures', 'fx5', 'double-keep.gate.mjs');
const LANE = 'fx5:dbl';
const BUILDS = [
    { name: '838cb01e frozen pre-FX5', path: join(ROOT, 'test', 'fixtures', 'fx5', 'frozen-838cb01e', 'ABGate.js'), want: 'clean' },   // tracked fixture copy
    // 624cae14 exists only in the gitignored .handoff/frozen/ (main checkout): absent -> NO VERDICT (exit 2), never PASS
    { name: '624cae14 frozen r1', path: join(ROOT, '.handoff', 'frozen', 'fx5a-r1-624cae14', 'ABGate.js'), want: 'void', optional: true },
    { name: 'live ABGate.js', path: join(ROOT, 'ABGate.js'), want: 'clean0' },
];
const KEEP = /^(RESULT|SETTLE|WINDOW|VOID|STOP|CRASH)\b/;
const sha8 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 8);
// A58: TIER-SETTLE with all three pass-bytes > 0 (the settle passes read the same box the B/op lane reads)
// (review r3 nit: pinned to this file's one lane, LANE, not any lane=\S+)
const SETTLE_BOX_RE = new RegExp('^VOID TIER-SETTLE lane=' + LANE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ': TIER-SETTLE pass-bytes (-?\\d+),(-?\\d+),(-?\\d+) \\(cap 3, none read exactly 0\\)$');
const settleBox = (l) => {
    const m = SETTLE_BOX_RE.exec(l);
    return m !== null && Number(m[1]) > 0 && Number(m[2]) > 0 && Number(m[3]) > 0;
};
const cleanEnv = () => { const e = { ...process.env }; delete e.AB_GATE_INJECT; delete e.GITHUB_ACTIONS; return e; };
console.log('PROV node ' + process.version + ' load1 ' + loadavg()[0].toFixed(2) + ' (run this under quiet-lock run --strict; a busy other node is recorded by the lock status)');
// NO VERDICT before any timed run: the three-build comparison needs every optional build present
for (const b of BUILDS) {
    if (b.optional === true && !existsSync(b.path)) {
        console.log('NO VERDICT ' + b.name + ': build file absent ' + b.path + ' (it lives only in the gitignored .handoff/frozen/; run in the main checkout) -> exit 2, nothing timed ran');
        process.exit(2);
    }
}
let inconclusive = false, bad = 0;
for (const b of BUILDS) {
    if (!existsSync(b.path)) { console.log('FAIL ' + b.name + ': build file missing ' + b.path); bad++; continue; }
    const s8 = sha8(b.path);
    const r = spawnSync(process.execPath, [...FLAGS, b.path, GATE, '--run', LANE, '--K', '3'], { encoding: 'utf8', env: cleanEnv(), timeout: 600000 });
    const lines = ((r.stdout || '') + (r.stderr || '')).split('\n');
    console.log('CHILD ' + b.name + ' (sha8 ' + s8 + ') exit ' + r.status + (r.signal ? ' signal ' + r.signal : '') + (r.error ? ' error ' + r.error.message : ''));
    for (const l of lines) if (KEEP.test(l)) console.log('  ' + l);
    const alloc = lines.filter((l) => l.startsWith('VOID ALLOC lane=' + LANE + ': '));
    const otherVoid = lines.filter((l) => /^VOID /.test(l) && !l.startsWith('VOID ALLOC ') && !(alloc.length > 0 && settleBox(l)));
    const result = lines.filter((l) => l.startsWith('RESULT lane=' + LANE + ' '));
    if (r.error || r.status === null || r.status === 75 || r.status === 76 || result.length !== 1 || otherVoid.length > 0) {
        console.log('INCONCLUSIVE ' + b.name + ' (sha8 ' + s8 + '): exit ' + r.status + (r.error ? ' (' + r.error.message + ')' : '') + ', RESULT lines ' + result.length + ', other VOID ' + JSON.stringify(otherVoid.slice(0, 3)));
        inconclusive = true;
        continue;
    }
    let ok, why;
    if (b.want === 'void') { ok = alloc.length >= 1; why = alloc.length + ' VOID ALLOC lines (want >= 1; clean = the fixture is blind)'; }
    else if (b.want === 'clean') { ok = alloc.length === 0; why = alloc.length + ' VOID ALLOC lines (want 0; else the fixture is invalid)'; }
    else {
        const m = /\bbop=(\S+)/.exec(result[0]), cols = m === null ? [] : m[1].split(',');
        const zero = cols.length >= 2 && cols.every((c) => /:0\.0000$/.test(c));
        ok = alloc.length === 0 && zero; why = alloc.length + ' VOID ALLOC lines (want 0), bop ' + (m === null ? 'missing' : m[1]) + ' (want every column 0.0000)';
    }
    console.log((ok ? 'PASS ' : 'FAIL ') + b.name + ' (sha8 ' + s8 + ', exit ' + r.status + '): ' + why);
    if (!ok) bad++;
}
if (bad > 0) { console.log('A7 FAIL: ' + bad + ' build(s) violate the rule'); process.exit(1); }
if (inconclusive) { console.log('A7 INCONCLUSIVE: host / run no verdict -> exit 2 (PENDING, never re-run for a 0)'); process.exit(2); }
console.log('A7 all three hold');
