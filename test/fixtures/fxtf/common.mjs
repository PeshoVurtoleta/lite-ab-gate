// common.mjs -- FX-TF test helpers (shared by fxtf.test.mjs, fxtf.maglev.test.mjs and fxtf.nonce.test.mjs). Test-owned; never imports ABGate.js.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const TOOL = process.env.AB_GATE_TOOL !== undefined && process.env.AB_GATE_TOOL !== '' ? process.env.AB_GATE_TOOL : join(ROOT, 'ABGate.js');
export const SRC = readFileSync(TOOL, 'utf8');
export const TOY = join(ROOT, 'test', 'fixtures', 'toy');
export const TOY_GATE = join(TOY, 'toy-lane.mjs');
export const FXTF = join(ROOT, 'test', 'fixtures', 'fxtf');
export const FLAGS = ['--expose-gc', '--allow-natives-syntax', '--no-concurrent-recompilation', '--min-semi-space-size=4', '--max-semi-space-size=4', '--single-threaded-gc'];

export const cleanEnv = () => { const e = { ...process.env }; delete e.AB_GATE_INJECT; delete e.GITHUB_ACTIONS; delete e.QUIET_LOCK_HOST; return e; };

/** Child run of `node FLAGS extra... script args...`: stdout and stderr kept apart (and joined as .out). */
export function run(script, args, extra = [], env = {}) {
    const r = spawnSync(process.execPath, [...FLAGS, ...extra, script, ...args], { encoding: 'utf8', env: { ...cleanEnv(), ...env }, timeout: 300000 });
    return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', out: (r.stdout || '') + (r.stderr || '') };
}
/** The V8 facts of this process' V8 under `extra` flags (fixtures/fxtf/v8fact.mjs). */
export function facts(extra = []) {
    const r = run(join(FXTF, 'v8fact.mjs'), [], extra);
    const line = r.stdout.split('\n').filter((l) => l.startsWith('{')).pop();
    if (r.status !== 0 || line === undefined) throw new Error('v8fact failed (' + r.status + '): ' + r.out.slice(0, 400));
    return JSON.parse(line);
}
export const stops = (out) => out.split('\n').filter((l) => l.startsWith('STOP '));
export const count = (t, s) => t.split(s).length - 1;

const tmps = [];
export const cleanup = () => { for (const d of tmps) rmSync(d, { recursive: true, force: true }); };
export function tmpdirFor(tag) { const d = mkdtempSync(join(tmpdir(), 'lite-ab-gate-fxtf-' + tag + '-')); tmps.push(d); return d; }

/** An exact-once replacement of `from` in `text`. */
export function once(text, from, to) {
    const i = text.indexOf(from);
    if (i < 0 || text.indexOf(from, i + 1) >= 0) throw new Error('control site must match exactly once: ' + from);
    return text.slice(0, i) + to + text.slice(i + from.length);
}
/** A temp copy of the tool with edit(text) applied; returns its path. */
export function toolCopy(tag, edit) {
    const d = tmpdirFor(tag);
    const p = join(d, 'ABGate.js');
    writeFileSync(p, edit(SRC));
    return p;
}
/** The TF_BIT initializer site of the tool under test: the new call (C-89), else the old literal (the frozen build, for the red check). */
export function withTfBit(text, expr) {
    const NEW = 'const TF_BIT = tfBitFor(process.versions.v8);';
    return count(text, NEW) === 1 ? once(text, NEW, 'const TF_BIT = ' + expr + ';') : once(text, 'const TF_BIT = 32;', 'const TF_BIT = ' + expr + ';');
}
/** A temp dir holding the toy gate (toy-lane.mjs + frozen/ + live/) and the swap gate; returns the swap gate path. */
export function swapGate() {
    const d = tmpdirFor('swap');
    mkdirSync(join(d, 'frozen')); mkdirSync(join(d, 'live'));
    copyFileSync(join(TOY, 'frozen', 'k.js'), join(d, 'frozen', 'k.js'));
    copyFileSync(join(TOY, 'live', 'k.js'), join(d, 'live', 'k.js'));
    copyFileSync(TOY_GATE, join(d, 'toy-lane.mjs'));
    copyFileSync(join(FXTF, 'swap.gate.mjs'), join(d, 'swap.gate.mjs'));
    return join(d, 'swap.gate.mjs');
}
