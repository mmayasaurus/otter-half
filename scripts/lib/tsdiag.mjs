// Parse the plain (`--pretty false`) output of tsc into diagnostics and attribute them to owner folders.
import path from 'node:path';
import { isInside, toPosix } from './util.mjs';

const LOCATED = /^(.+?)\((\d+),(\d+)\): (error|warning) (TS\d+): (.*)$/;
const GLOBAL = /^(error|warning) (TS\d+): (.*)$/;

/**
 * @param {string} output  tsc stdout (+ stderr)
 * @param {string} cwd     the directory tsc ran in (its file names are relative to it)
 * @returns {{ file: string | null, line: number, col: number, code: string, message: string, extra: string[] }[]}
 *          `file` is absolute; null for diagnostics without a location (config problems).
 */
export function parseTsc(output, cwd) {
  const diags = [];
  let last = null;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, '');
    if (!line) continue;
    let m = line.match(LOCATED);
    if (m) {
      last = {
        file: path.resolve(cwd, m[1]),
        line: Number(m[2]),
        col: Number(m[3]),
        severity: m[4],
        code: m[5],
        message: m[6],
        extra: [],
      };
      diags.push(last);
      continue;
    }
    m = line.match(GLOBAL);
    if (m) {
      last = { file: null, line: 0, col: 0, severity: m[1], code: m[2], message: m[3], extra: [] };
      diags.push(last);
      continue;
    }
    // Continuation lines of a multi-line message are indented.
    if (last && /^\s/.test(rawLine)) last.extra.push(line);
    else if (/^Found \d+ errors?/.test(line)) continue;
    else {
      // Anything else tsc prints (a crash, an unknown flag) must not be lost.
      last = { file: null, line: 0, col: 0, severity: 'error', code: 'TSC', message: line, extra: [] };
      diags.push(last);
    }
  }
  return diags.filter((d) => d.severity === 'error');
}

/** Split diagnostics into those inside `targetAbs` (a folder or a single file) and those elsewhere. */
export function splitByTarget(diags, targetAbs) {
  const own = [];
  const elsewhere = [];
  const global = [];
  for (const d of diags) {
    if (!d.file) global.push(d);
    else if (isInside(d.file, targetAbs)) own.push(d);
    else elsewhere.push(d);
  }
  return { own, elsewhere, global };
}

/**
 * The owner folder of a file, as used in reports:
 *   src/features/us-lists/App.tsx → 'src/features/us-lists'      src/core/ui/Button.tsx → 'src/core/ui'
 *   src/kits/table-cards/deck.ts  → 'src/kits/table-cards'       src/core/nav.ts        → 'src/core/nav.ts'
 *   worker/src/index.ts           → 'worker'                     src/main.tsx           → 'src/main.tsx'
 */
export function ownerOf(fileAbs, root) {
  const r = toPosix(path.relative(root, fileAbs));
  let m = r.match(/^src\/(features|kits|core)\/([^/]+)\//);
  if (m) return `src/${m[1]}/${m[2]}`;
  m = r.match(/^(worker|scripts|public|docs)\//);
  if (m) return m[1];
  return r;
}

export function groupByOwner(diags, root) {
  const groups = new Map();
  for (const d of diags) {
    const owner = d.file ? ownerOf(d.file, root) : '(project configuration)';
    if (!groups.has(owner)) groups.set(owner, []);
    groups.get(owner).push(d);
  }
  return new Map([...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

/** 'src/features/x/App.tsx:12:7  TS2322  message' (+ indented continuation lines). */
export function formatDiag(d, root) {
  const where = d.file ? `${toPosix(path.relative(root, d.file))}:${d.line}:${d.col}` : '(no file)';
  const head = `${where}  ${d.code}  ${d.message}`;
  return d.extra.length ? `${head}\n${d.extra.map((l) => `    ${l.trim()}`).join('\n')}` : head;
}
