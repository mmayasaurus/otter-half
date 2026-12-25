// Import-boundary rules from docs/PLATFORM.md section 2, checked with a light source scan (no type information).
//   - a feature or kit imports only from @/core/*, from kits through their public entry (@/kits/<kit-id>),
//     from installed packages and from its own folder;
//   - never another feature, never a kit's internals, never a relative path that leaves the module;
//   - core areas import each other only "downwards": sdk, prefs, nav, registry ← ui, fx ← gamekit, services
//     ← match, live ← shell; and never a feature or a kit (facades re-export their meta kit).
import fs from 'node:fs';
import path from 'node:path';
import { isInside, toPosix, walk } from './util.mjs';

const CORE_TIER = {
  sdk: 0,
  prefs: 0,
  nav: 0,
  registry: 0,
  ui: 1,
  fx: 1,
  gamekit: 2,
  services: 2,
  match: 3,
  live: 3,
  shell: 4,
};

/** Facade folders (PLATFORM.md section 16): their index.ts only re-exports a meta kit, so it may import kits. */
const FACADES = new Set(['copy', 'rewards', 'days', 'notify', 'feed', 'keepsakes', 'almanac', 'consent']);

/** Code that never ships: tests and the helpers only tests use. It may import a kit's `testing` entry. */
const TEST_CODE = /(\.test\.tsx?|\/testing\.tsx?|\/testing\/.+|\/fixtures\.tsx?)$/;

const SOURCE = /\.(ts|tsx|mts|cts)$/;

/** Remove comments so commented-out imports are not reported; keeps line numbers intact. */
function blankComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"`\\])\/\/[^\n]*/g, (m, lead = '') =>
    m.startsWith('/*') ? m.replace(/[^\n]/g, ' ') : lead + ' '.repeat(m.length - lead.length),
  );
}

/** Every module specifier imported or re-exported by a source text: [{ spec, line }]. */
export function findImports(src) {
  const text = blankComments(src);
  const found = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?(?:[\w*${}\s,]+?\s+from\s+)?(['"])([^'"\n]+)\1/g,
    /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
    /\brequire\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text))) {
      found.push({ spec: m[2], line: text.slice(0, m.index).split('\n').length });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

/** Which module a file under src/ belongs to: { kind: 'feature' | 'kit' | 'core', id } or null. */
function moduleOf(relPath) {
  let m = relPath.match(/^src\/(features|kits)\/([^/]+)\//);
  if (m) return { kind: m[1] === 'features' ? 'feature' : 'kit', id: m[2] };
  m = relPath.match(/^src\/core\/([^/.]+)(?:\/|\.tsx?$)/);
  if (m) return { kind: 'core', id: m[1] };
  return null;
}

/**
 * Check one file's imports. `fileAbs` must be inside `root`.
 * Returns violations: [{ file (repo-relative), line, spec, rule, message }].
 */
export function checkFileImports(fileAbs, root, src = fs.readFileSync(fileAbs, 'utf8')) {
  const fileRel = toPosix(path.relative(root, fileAbs));
  const self = moduleOf(fileRel);
  if (!self) return [];
  const out = [];
  const add = (imp, rule, message) => out.push({ file: fileRel, line: imp.line, spec: imp.spec, rule, message });

  for (const imp of findImports(src)) {
    let target = null; // repo-relative posix path the specifier points at, when it is inside src/
    if (imp.spec.startsWith('@/')) target = `src/${imp.spec.slice(2)}`;
    else if (imp.spec.startsWith('.')) {
      const abs = path.resolve(path.dirname(fileAbs), imp.spec);
      if (!isInside(abs, root)) continue;
      target = toPosix(path.relative(root, abs));
    } else continue; // an installed package

    const featureMatch = target.match(/^src\/features\/([^/]+)(\/.*)?$/);
    const kitMatch = target.match(/^src\/kits\/([^/]+)(\/.*)?$/);
    const coreMatch = target.match(/^src\/core\/([^/]+)(\/.*)?$/);

    if (self.kind === 'core') {
      if (featureMatch) add(imp, 'core-imports-feature', `core area "${self.id}" must not import a feature`);
      else if (kitMatch && !FACADES.has(self.id)) add(imp, 'core-imports-kit', `core area "${self.id}" must not import a domain kit`);
      else if (coreMatch) {
        const other = coreMatch[1].replace(/\.tsx?$/, '');
        const mine = CORE_TIER[self.id];
        const theirs = CORE_TIER[other];
        if (other !== self.id && mine !== undefined && theirs !== undefined && theirs > mine) {
          add(imp, 'core-direction', `core area "${self.id}" must not import "${other}" (allowed direction: sdk, prefs, nav, registry ← ui, fx ← gamekit, services ← match, live ← shell)`);
        }
      }
      continue;
    }

    // Features and kits.
    const ownBase = self.kind === 'feature' ? `src/features/${self.id}` : `src/kits/${self.id}`;
    if (target === ownBase || target.startsWith(`${ownBase}/`)) continue;
    if (featureMatch) {
      add(imp, 'imports-feature', `imports feature "${featureMatch[1]}" — a module never imports another feature (share code through a kit)`);
    } else if (kitMatch) {
      const entry = TEST_CODE.test(fileRel) ? /^\/(index|testing)(\.tsx?)?$/ : /^\/index(\.tsx?)?$/;
      const deep = kitMatch[2] && !entry.test(kitMatch[2]);
      if (imp.spec.startsWith('.')) add(imp, 'relative-escape', `reaches kit "${kitMatch[1]}" by relative path — import '@/kits/${kitMatch[1]}'`);
      else if (deep) add(imp, 'deep-kit-import', `deep import into kit "${kitMatch[1]}" — import only what '@/kits/${kitMatch[1]}' exports`);
    } else if (imp.spec.startsWith('.')) {
      add(imp, 'relative-escape', `relative import leaves the module folder — use '@/core/…' or '@/kits/<kit-id>'`);
    } else if (!coreMatch) {
      add(imp, 'outside-platform', `imports '${imp.spec}' — a module imports only from '@/core/*', '@/kits/<kit-id>', installed packages and its own folder`);
    }
  }
  return out;
}

/** Check every source file below `targetAbs` (a folder or one file). */
export function checkBoundaries(targetAbs, root) {
  const files = fs.statSync(targetAbs).isDirectory() ? walk(targetAbs, (f) => SOURCE.test(f)) : SOURCE.test(targetAbs) ? [targetAbs] : [];
  return files.flatMap((f) => checkFileImports(f, root));
}
