// Shared helpers for the dev tooling in scripts/. Plain Node (>= 22) ESM, no dependencies.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Absolute path of the repository root (the folder that holds package.json). */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Where the app is served from. Browsers of a run with its own copy of the app find it at this address too (./site.mjs). */
export const VITE_URL = (process.env.OTTER_BASE_URL || 'http://127.0.0.1:5173').replace(/\/+$/, '');
export const API_URL = (process.env.OTTER_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');

// ---------------------------------------------------------------------------------------------------------
// Console output
// ---------------------------------------------------------------------------------------------------------

const useColor =
  process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0'
    ? true
    : !process.env.NO_COLOR && Boolean(process.stdout.isTTY);

const paint = (code) => (text) => (useColor ? `\u001b[${code}m${text}\u001b[0m` : String(text));
export const c = {
  bold: paint('1'),
  dim: paint('2'),
  red: paint('31'),
  green: paint('32'),
  yellow: paint('33'),
  cyan: paint('36'),
};
export const PASS = () => c.green('PASS');
export const FAIL = () => c.red('FAIL');

export function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatMs(ms) {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60_000);
  return `${m}m${String(Math.round((ms % 60_000) / 1000)).padStart(2, '0')}s`;
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

/** Usage problem: print the message (and the usage text) and exit with status 2. */
export function die(message, usage) {
  console.error(`${c.red('error')}: ${message}`);
  if (usage) console.error(`\n${usage.trim()}\n`);
  process.exit(2);
}

// ---------------------------------------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------------------------------------

/**
 * Tiny argv parser. `spec` maps an option name to 'boolean' or 'string':
 *   parseArgs(['us-lists', '--hd', '--w', '360'], { hd: 'boolean', w: 'string' })
 *   → { _: ['us-lists'], hd: true, w: '360' }
 * Accepts `--name value` and `--name=value`. Throws an Error on unknown options or missing values.
 */
export function parseArgs(argv, spec) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      out._.push(...argv.slice(i + 1));
      break;
    }
    if (!arg.startsWith('--') || arg === '--') {
      out._.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const kind = spec[name];
    if (!kind) throw new Error(`unknown option --${name}`);
    if (kind === 'boolean') {
      if (eq !== -1) throw new Error(`option --${name} does not take a value`);
      out[name] = true;
    } else {
      const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
      if (value === undefined || (eq === -1 && value.startsWith('--'))) throw new Error(`option --${name} needs a value`);
      out[name] = value;
    }
  }
  return out;
}

/** Parse a positive integer option; throws a readable Error otherwise. */
export function intOption(value, name, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`--${name} must be a whole number between ${min} and ${max}`);
  return n;
}

// ---------------------------------------------------------------------------------------------------------
// Paths and module resolution
// ---------------------------------------------------------------------------------------------------------

export const toPosix = (p) => p.split(path.sep).join('/');
/** Repository-relative posix path of an absolute path. */
export const rel = (abs) => toPosix(path.relative(ROOT, abs)) || '.';

export function isInside(child, parent) {
  const r = path.relative(parent, child);
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}
function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

export function listDirs(dir) {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

/** Every file below `dir` (absolute paths), skipping node_modules and dot-folders. */
export function walk(dir, filter = () => true) {
  const out = [];
  const visit = (d) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) visit(full);
      else if (e.isFile() && filter(full)) out.push(full);
    }
  };
  visit(dir);
  return out.sort();
}

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

/** All module ids that exist right now: features, kits and core areas. */
export function knownModules(root = ROOT) {
  return {
    features: listDirs(path.join(root, 'src/features')),
    kits: listDirs(path.join(root, 'src/kits')),
    core: listDirs(path.join(root, 'src/core')),
  };
}

/**
 * Resolve what the user typed to a module.
 *   'us-lists'            → src/features/us-lists   (kind 'feature')
 *   'table-cards'         → src/kits/table-cards    (kind 'kit')
 *   'src/core/ui', 'ui'   → src/core/ui             (kind 'core')
 *   'worker/src', a file  → that path               (kind 'path')
 * Returns { kind, id, abs, rel, isFile } or throws an Error with suggestions.
 */
export function resolveTarget(input, { root = ROOT, cwd = process.cwd() } = {}) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('missing module id or path');
  const cleaned = raw.replace(/[\\/]+$/, '') || raw;

  const describe = (abs) => {
    const r = toPosix(path.relative(root, abs));
    const file = isFile(abs);
    let m;
    if (!file && (m = r.match(/^src\/features\/([^/]+)$/))) return { kind: 'feature', id: m[1], abs, rel: r, isFile: false };
    if (!file && (m = r.match(/^src\/kits\/([^/]+)$/))) return { kind: 'kit', id: m[1], abs, rel: r, isFile: false };
    if (!file && (m = r.match(/^src\/core\/([^/]+)$/))) return { kind: 'core', id: m[1], abs, rel: r, isFile: false };
    return { kind: 'path', id: r || '.', abs, rel: r || '.', isFile: file };
  };

  const looksLikePath = /[\\/]/.test(cleaned) || cleaned.startsWith('.') || path.isAbsolute(cleaned);
  if (!looksLikePath) {
    for (const base of ['src/features', 'src/kits', 'src/core']) {
      const abs = path.join(root, base, cleaned);
      if (isDir(abs)) return describe(abs);
    }
  }
  for (const base of [cwd, root]) {
    const abs = path.resolve(base, cleaned);
    if ((isDir(abs) || isFile(abs)) && isInside(abs, root)) return describe(abs);
  }

  const known = knownModules(root);
  const all = [...known.features, ...known.kits, ...known.core];
  const near = all
    .map((id) => ({ id, d: id.includes(cleaned) || cleaned.includes(id) ? 0 : editDistance(id, cleaned) }))
    .filter((x) => x.d <= Math.max(2, Math.floor(cleaned.length / 3)))
    .sort((a, b) => a.d - b.d)
    .slice(0, 5)
    .map((x) => x.id);
  const hint = near.length ? ` Did you mean: ${near.join(', ')}?` : '';
  throw new Error(
    `cannot find "${raw}": no src/features/${cleaned}, src/kits/${cleaned} or src/core/${cleaned}, and no such path.${hint}`,
  );
}

/**
 * How much longer than usual to wait: 1 on a machine that keeps up, rising to 4 as the work piles up (16 or more
 * runnable jobs per core). Passing checks take no longer; it keeps runs that are merely slow from failing.
 */
export function patience(load = os.loadavg()[0], cores = os.cpus().length || 1) {
  const perCore = load / cores;
  if (perCore <= 2) return 1;
  return Math.min(4, Math.max(2, Math.round(perCore / 4)));
}

// ---------------------------------------------------------------------------------------------------------
// Processes and temp files
// ---------------------------------------------------------------------------------------------------------

/** A short unique token: safe to use in file names shared by many concurrent processes. */
export function uniqueTag() {
  return `${process.pid}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
}

const running = new Set();

/** Kill every command started through run() that is still going: call it before exiting on a signal. */
export function killRunning() {
  for (const child of running) child.kill('SIGKILL');
  running.clear();
}

/**
 * Run a command and capture its output. Never throws for a non-zero exit status.
 * `nice` lowers the command's priority, so batch work does not slow the shared dev servers down.
 * Returns { code, signal, stdout, stderr, output (both streams interleaved), ms, timedOut }.
 */
export function run(cmd, args, { cwd = ROOT, env, timeoutMs = 0, onData, nice = 0 } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let output = '';
    let timedOut = false;
    let child;
    try {
      child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ code: 127, signal: null, stdout, stderr: String(err), output: String(err), ms: 0, timedOut });
      return;
    }
    running.add(child);
    if (nice && child.pid) {
      try {
        os.setPriority(child.pid, nice);
      } catch {
        /* it ended already */
      }
    }
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            child.kill('SIGKILL');
          }, timeoutMs)
        : null;
    child.stdout.on('data', (d) => {
      stdout += d;
      output += d;
      onData?.(String(d));
    });
    child.stderr.on('data', (d) => {
      stderr += d;
      output += d;
      onData?.(String(d));
    });
    child.on('error', (err) => {
      running.delete(child);
      if (timer) clearTimeout(timer);
      resolve({ code: 127, signal: null, stdout, stderr: stderr + String(err), output: output + String(err), ms: Date.now() - started, timedOut });
    });
    child.on('close', (code, signal) => {
      running.delete(child);
      if (timer) clearTimeout(timer);
      resolve({ code: code ?? 1, signal, stdout, stderr, output, ms: Date.now() - started, timedOut });
    });
  });
}

export function rmrf(target) {
  try {
    fs.rmSync(target, { recursive: true, force: true });
  } catch {
    /* best effort: another process may be removing the same temp folder */
  }
}

export function readJson(file, fallback = undefined) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeFileAtomic(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${uniqueTag()}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Strip ANSI colour sequences from captured tool output. */
export function stripAnsi(text) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
}

/** A file-name-safe slug: 'A adds an item!' → 'a-adds-an-item'. */
export function slug(text, max = 48) {
  const s = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
  return s || 'shot';
}
