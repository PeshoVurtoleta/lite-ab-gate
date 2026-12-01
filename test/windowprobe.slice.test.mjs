// test/windowprobe.slice.test.mjs -- windowProbe's fault paths, on the REAL function text (slice + eval, the
// test/settle.test.mjs pattern). TH-1 landing (SPEC C-94 (1), ruling Q-THR-GREEN (a); REVIEW-tests.md row L3-UNIT-2 REWORK): an earlier
// outside paste tested a reimplementation (simWindowProbe) with an invented GC-stat shape; this file evaluates the tool's
// own `const WIN ...` .. windowProbe text with fakes for its three free references (newSpaceUsed, GCProfiler, notMinor).
// DETERMINISTIC: no clock, no GC, no child. windowProbe is HOT-PINNED (test/hotbody.parity.test.mjs, C-70): this file only
// READS the slice; no row here can ask for a hot change. Expected values come from the contract comment above windowProbe
// ("every GC inside fn freed, minus the same delta across an empty read pair (the probe's own cost)"), the inline
// "unmeasured, never 0" and "a STOP inside the window never leaves this profiler running", never from a run.
// Controls (law 4): CONTROLS mutates the sliced text; each mutant must turn exactly its pinned rows red.
// GREEN on ABGate.js dd97de33. MIT (c) Zahary Shinikchiev <shinikchiev@yahoo.com>. ASCII only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
const SRC = readFileSync(TOOL, 'utf8');
const count = (t, s) => t.split(s).length - 1;
const HEAD = 'const WIN = new Float64Array(4);', FN = 'function windowProbe(fn) {', NM = 'const notMinor = (s) => ';

/** -> the source from `const WIN` through windowProbe's closing brace, and the one-line notMinor; each head exactly once. */
function slices(src) {
    for (const h of [HEAD, FN, NM]) assert.equal(count(src, h), 1, JSON.stringify(h) + ' found ' + count(src, h) + ' times (want 1)');
    const a = src.indexOf(HEAD), f = src.indexOf(FN), z = src.indexOf('\n}\n', f);
    assert.ok(a < f && z > f, 'WIN must precede windowProbe, which must close');
    const n = src.indexOf(NM);
    return { probe: src.slice(a, z + 2), notMinor: src.slice(n, src.indexOf('\n', n)) };
}
/** Evaluate the slice with fakes: reads = the 4 newSpaceUsed values, stats = the profiler's statistics, log = event order. */
function load(text, nmText) {
    return (reads, stats, log) => {
        let i = 0;
        const newSpaceUsed = () => { log.push('read'); return reads[i++]; };
        class GCProfiler { start() { log.push('start'); } stop() { log.push('stop'); return { statistics: stats }; } }
        const mk = new Function('newSpaceUsed', 'GCProfiler', '"use strict";\n' + nmText + '\n' + text + '\nreturn windowProbe;');
        return mk(newSpaceUsed, GCProfiler);
    };
}
const hs = (n) => ({ heapSpaceStatistics: [{ spaceName: 'old_space', spaceUsedSize: 7 }, { spaceName: 'new_space', spaceUsedSize: n }] });
const gc = (gcType, before, after) => ({ gcType, beforeGC: hs(before), afterGC: hs(after) });

// [id, run(probeFactory) -> throws on a wrong value]
const ROWS = [
    ['W1 clean window: (w3 - w2) - (w1 - w0) = 0 B, 0 scavenges, profiler started and stopped once', (P) => {
        const log = [];
        assert.deepEqual(P([1000, 1032, 2000, 2032], [], log)(() => { log.push('fn'); }), { bytes: 0, scavenges: 0 });
        assert.deepEqual(log, ['read', 'read', 'start', 'read', 'fn', 'read', 'stop']);
    }],
    ['W2 a scavenge inside the window: its freed new-space bytes are added back (168 B), counted as 1 scavenge', (P) => {
        assert.deepEqual(P([1000, 1032, 2000, 1200], [gc('Scavenge', 2500, 1500)], [])(() => {}), { bytes: 168, scavenges: 1 });
    }],
    ['W3 MinorMarkSweep is a scavenge; a major GC frees bytes but is no scavenge', (P) => {
        // 2 minors + 1 major: asymmetric on purpose, so an inverted scavenge test (1, not 2) cannot read the same count
        assert.deepEqual(P([0, 0, 100, 100], [gc('MinorMarkSweep', 50, 40), gc('Scavenge', 20, 20), gc('MarkSweepCompact', 30, 0)], [])(() => {}), { bytes: 40, scavenges: 2 });
    }],
    ['W4 a -1 read (no new_space) at any of the 4 positions is NaN, never 0', (P) => {
        for (let pos = 0; pos < 4; pos++) {
            const r = [1000, 1032, 2000, 2032];
            r[pos] = -1;
            const got = P(r, [gc('Scavenge', 10, 0)], [])(() => {});
            assert.ok(Number.isNaN(got.bytes), 'pos ' + pos + ' read ' + got.bytes);
            assert.equal(got.scavenges, 1, 'pos ' + pos + ': the scavenge count is still reported');
        }
    }],
    ['W5 a GC stat with no new_space entry makes the window NaN (unmeasured), never 0', (P) => {
        const st = { gcType: 'Scavenge', beforeGC: { heapSpaceStatistics: [] }, afterGC: { heapSpaceStatistics: [] } };
        assert.ok(Number.isNaN(P([1000, 1032, 2000, 2032], [st], [])(() => {}).bytes));
    }],
    ['W6 a throw inside fn is rethrown unchanged and the profiler is stopped (no leak); no 4th read', (P) => {
        const log = [], boom = new Error('STOP ORACLE: inside the window');
        assert.throws(() => P([1, 1, 1, 1], [], log)(() => { throw boom; }), (e) => e === boom);
        assert.deepEqual(log, ['read', 'read', 'start', 'read', 'stop']);
    }],
];
const runRows = (P) => ROWS.filter(([, fn]) => { try { fn(P); return false; } catch { return true; } }).map(([id]) => id.slice(0, 2));

test('WP slice: const WIN .. windowProbe and notMinor, once each, evaluate alone (free references: newSpaceUsed, GCProfiler)', () => {
    const s = slices(SRC);
    assert.equal(typeof load(s.probe, s.notMinor)([0, 0, 0, 0], [], []), 'function');
});
for (const [id, fn] of ROWS) test(id, () => { const s = slices(SRC); fn(load(s.probe, s.notMinor)); });

// [name, find (exactly once in the probe slice), replace, the rows it must turn red (exactly)]
const CONTROLS = [
    ['no stop on throw', 'try { fn(); } catch (e) { q.stop(); throw e; }', 'fn();', ['W6']],
    ['w0 sentinel dropped', 'WIN[0] < 0 || ', '', ['W4']],
    ['probe cost added, not subtracted', '- (WIN[1] - WIN[0])', '+ (WIN[1] - WIN[0])', ['W1', 'W2']],
    ['freed sign flipped', 'freed += usedNew(g.beforeGC) - usedNew(g.afterGC)', 'freed += usedNew(g.afterGC) - usedNew(g.beforeGC)', ['W2', 'W3']],
    ['scavenge test inverted', 'if (!notMinor(g)) scavenges++;', 'if (notMinor(g)) scavenges++;', ['W2', 'W3', 'W4']],
    ['usedNew missing space reads 0', 'return s.spaceUsedSize; return NaN;', 'return s.spaceUsedSize; return 0;', ['W5']],
];
test('WP controls: each slice mutant turns exactly its pinned rows red; every row is red under >= 1 control', () => {
    const s = slices(SRC);
    const hit = new Set();
    for (const [name, find, repl, want] of CONTROLS) {
        assert.equal(count(s.probe, find), 1, name + ': find text must occur once in the slice');
        const red = runRows(load(s.probe.replace(find, repl), s.notMinor));
        assert.deepEqual(red, want, name);
        for (const r of red) hit.add(r);
    }
    assert.deepEqual(runRows(load(s.probe, s.notMinor)), [], 'the unmutated slice is green');
    assert.deepEqual([...hit].sort(), ROWS.map(([id]) => id.slice(0, 2)).sort(), 'every row has a control');
});
