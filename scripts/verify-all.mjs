#!/usr/bin/env node
// node scripts/verify-all.mjs [--quick] [--strict]
//
// For the lead and integrators: the whole project in one pass.
//   1. type-check of the app (and the Worker), diagnostics grouped by owner folder
//   2. every unit test, failures grouped by owner folder
//   3. import-boundary scan and a module-contract audit (manifest, scenario, README, tests)
//   4. production build + bundle report (entry size, largest chunks, per-feature chunks)   — skipped by --quick
// Writes .tmp/verify/report.json and .tmp/verify/summary.md, prints the summary.
// Exit status: 0 clean · 1 type errors, failing tests or a failing build (with --strict also rule problems).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { checkBoundaries } from './lib/boundaries.mjs';
import { formatDiag, groupByOwner, ownerOf, parseTsc } from './lib/tsdiag.mjs';
import {
  ROOT, c, die, formatBytes, formatMs, killRunning, knownModules, parseArgs, plural, readJson, rmrf, run, stripAnsi, toPosix,
  uniqueTag, walk, writeFileAtomic,
} from './lib/util.mjs';

const USAGE = `
usage: node scripts/verify-all.mjs [--quick] [--strict]

  --quick    skip the production build and the bundle report
  --strict   also fail on import-boundary problems and module-contract gaps
`;

let args;
try {
  args = parseArgs(process.argv.slice(2), { quick: 'boolean', strict: 'boolean', help: 'boolean' });
  if (args._.length) throw new Error(`unexpected argument "${args._[0]}"`);
} catch (err) {
  die(err.message, USAGE);
}
if (args.help) {
  console.log(USAGE.trim());
  process.exit(0);
}

const OUT_DIR = path.join(ROOT, '.tmp', 'verify');
const WORK_DIR = path.join(OUT_DIR, `run-${uniqueTag()}`);
fs.mkdirSync(WORK_DIR, { recursive: true });
const cleanup = () => rmrf(WORK_DIR);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    killRunning();
    cleanup();
    process.exit(130);
  });
}

const bin = (dir, name) => path.join(dir, 'node_modules', '.bin', name);
const say = (line) => console.log(line);

// ---------------------------------------------------------------------------------------------------------
// 1. types
// ---------------------------------------------------------------------------------------------------------

async function typeCheck() {
  const projects = [{ name: 'app', dir: ROOT }];
  if (fs.existsSync(path.join(ROOT, 'worker', 'tsconfig.json'))) projects.push({ name: 'worker', dir: path.join(ROOT, 'worker') });
  const all = [];
  const runs = [];
  for (const project of projects) {
    const tsc = fs.existsSync(bin(project.dir, 'tsc')) ? bin(project.dir, 'tsc') : bin(ROOT, 'tsc');
    const res = await run(tsc, ['--noEmit', '-p', path.join(project.dir, 'tsconfig.json'), '--pretty', 'false'], { cwd: project.dir, nice: 5, timeoutMs: 10 * 60_000 });
    const diags = parseTsc(stripAnsi(res.output), project.dir);
    if (res.code !== 0 && diags.length === 0) {
      diags.push({ file: null, line: 0, col: 0, code: 'TSC', message: `tsc (${project.name}) exited with status ${res.code}${res.timedOut ? ' (timed out)' : ''}`, extra: [] });
    }
    all.push(...diags);
    runs.push({ project: project.name, errors: diags.length, ms: res.ms });
  }
  const byOwner = {};
  for (const [owner, list] of groupByOwner(all, ROOT)) {
    byOwner[owner] = list.map((d) => ({
      file: d.file ? toPosix(path.relative(ROOT, d.file)) : null,
      line: d.line,
      col: d.col,
      code: d.code,
      message: d.message,
      text: formatDiag(d, ROOT),
    }));
  }
  return { ok: all.length === 0, errors: all.length, runs, byOwner };
}

// ---------------------------------------------------------------------------------------------------------
// 2. unit tests
// ---------------------------------------------------------------------------------------------------------

async function unitTests() {
  const projects = [{ name: 'app', dir: ROOT }];
  const workerDir = path.join(ROOT, 'worker');
  const workerHasTests =
    fs.existsSync(bin(workerDir, 'vitest')) &&
    (fs.readdirSync(workerDir).some((n) => /^vitest\.config\./.test(n)) || walk(workerDir, (f) => /\.(test|spec)\.ts$/.test(f)).length > 0);
  if (workerHasTests) projects.push({ name: 'worker', dir: workerDir });

  const out = { ok: true, files: 0, passed: 0, failed: 0, skipped: 0, runs: [], byOwner: {} };
  for (const project of projects) {
    const jsonFile = path.join(WORK_DIR, `vitest-${project.name}.json`);
    const res = await run(bin(project.dir, 'vitest'), ['run', '--root', project.dir, '--reporter=json', `--outputFile.json=${jsonFile}`, `--maxWorkers=${process.env.OTTER_VERIFY_WORKERS || 3}`], {
      cwd: project.dir,
      env: { NO_COLOR: '1', FORCE_COLOR: '0', CI: '1' },
      nice: 5,
      timeoutMs: 20 * 60_000,
    });
    const report = readJson(jsonFile);
    const entry = { project: project.name, ok: res.code === 0, ms: res.ms, note: null };
    if (!report) {
      entry.ok = false;
      entry.note = `vitest (${project.name}) produced no report (exit status ${res.code}${res.timedOut ? ', timed out' : ''}): ${stripAnsi(res.output).trim().split('\n').slice(-6).join(' | ')}`;
      out.ok = false;
      out.runs.push(entry);
      continue;
    }
    out.passed += report.numPassedTests ?? 0;
    out.failed += report.numFailedTests ?? 0;
    out.skipped += (report.numPendingTests ?? 0) + (report.numTodoTests ?? 0);
    for (const file of report.testResults ?? []) {
      out.files += 1;
      const owner = ownerOf(file.name, ROOT);
      const slot = (out.byOwner[owner] ??= { files: 0, passed: 0, failed: 0, failures: [] });
      slot.files += 1;
      for (const t of file.assertionResults ?? []) {
        if (t.status === 'passed') slot.passed += 1;
        else if (t.status === 'failed') {
          slot.failed += 1;
          slot.failures.push({ file: toPosix(path.relative(ROOT, file.name)), test: t.fullName, message: stripAnsi(String(t.failureMessages?.[0] ?? '')).split('\n').slice(0, 4).join('\n') });
        }
      }
      // A file that fails to load (syntax error, missing import) has no assertions but is still a failure.
      if (file.status === 'failed' && !(file.assertionResults ?? []).some((t) => t.status === 'failed')) {
        slot.failed += 1;
        slot.failures.push({ file: toPosix(path.relative(ROOT, file.name)), test: '(the file failed to load)', message: stripAnsi(String(file.message ?? '')).split('\n').slice(0, 4).join('\n') });
      }
    }
    if (res.code !== 0) out.ok = false;
    out.runs.push(entry);
  }
  out.failedFiles = Object.values(out.byOwner).reduce((n, o) => n + new Set(o.failures.map((f) => f.file)).size, 0);
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// 3. rules and module contract
// ---------------------------------------------------------------------------------------------------------

function rulesAndAudit() {
  const known = knownModules();
  const boundaries = {};
  const scan = (dir, owner) => {
    const list = checkBoundaries(dir, ROOT);
    if (list.length) boundaries[owner] = list;
  };
  for (const id of known.features) scan(path.join(ROOT, 'src/features', id), `src/features/${id}`);
  for (const id of known.kits) scan(path.join(ROOT, 'src/kits', id), `src/kits/${id}`);
  for (const id of known.core) scan(path.join(ROOT, 'src/core', id), `src/core/${id}`);

  const modules = [];
  const idPattern = /^(pet|us|word|arcade|table|party|rpg|meta)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
  for (const id of known.features) {
    const dir = path.join(ROOT, 'src/features', id);
    const has = (name) => fs.existsSync(path.join(dir, name));
    const gaps = [];
    if (!idPattern.test(id)) gaps.push('folder name is not a kebab-case id with a domain prefix');
    if (!has('feature.ts')) gaps.push('no feature.ts manifest');
    else {
      const manifest = fs.readFileSync(path.join(dir, 'feature.ts'), 'utf8');
      const declared = manifest.match(/\bid:\s*['"]([^'"]+)['"]/)?.[1];
      if (declared && declared !== id) gaps.push(`manifest id "${declared}" differs from the folder name`);
      if (/from\s+['"]react['"]/.test(manifest)) gaps.push('feature.ts imports react (manifests must stay tiny)');
    }
    if (!has('e2e.play.mjs')) gaps.push('no e2e.play.mjs');
    if (!has('README.md')) gaps.push('no README.md');
    const tests = walk(dir, (f) => /\.test\.tsx?$/.test(f)).length;
    if (tests === 0) gaps.push('no unit tests');
    modules.push({ kind: 'feature', id, path: `src/features/${id}`, tests, hasPlay: has('e2e.play.mjs'), gaps });
  }
  for (const id of known.kits) {
    const dir = path.join(ROOT, 'src/kits', id);
    const has = (name) => fs.existsSync(path.join(dir, name));
    const gaps = [];
    if (!has('index.ts') && !has('index.tsx')) gaps.push('no index.ts(x) public entry');
    if (!has('README.md')) gaps.push('no README.md');
    const tests = walk(dir, (f) => /\.test\.tsx?$/.test(f)).length;
    if (tests === 0) gaps.push('no unit tests');
    modules.push({ kind: 'kit', id, path: `src/kits/${id}`, tests, hasPlay: has('e2e.play.mjs'), gaps });
  }

  // Leftover placeholders anywhere in src/ (PLATFORM.md working rule 7).
  const placeholders = {};
  for (const file of walk(path.join(ROOT, 'src'), (f) => /\.(ts|tsx|css|mjs)$/.test(f))) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      // Only real markers: upper-case TODO / FIXME / XXX inside a comment, lorem ipsum, and TypeScript escape hatches.
      if (/(\/\/|\/\*|^\s*\*).*\b(TODO|FIXME|XXX)\b/.test(line) || /lorem ipsum/i.test(line) || /@ts-(ignore|nocheck)\b/.test(line)) {
        (placeholders[ownerOf(file, ROOT)] ??= []).push(`${toPosix(path.relative(ROOT, file))}:${i + 1}  ${line.trim().slice(0, 120)}`);
      }
    });
  }
  return {
    boundaries,
    boundaryCount: Object.values(boundaries).reduce((n, l) => n + l.length, 0),
    modules,
    gapCount: modules.reduce((n, m) => n + m.gaps.length, 0),
    placeholders,
    placeholderCount: Object.values(placeholders).reduce((n, l) => n + l.length, 0),
  };
}

// ---------------------------------------------------------------------------------------------------------
// 4. build and bundle report
// ---------------------------------------------------------------------------------------------------------

async function buildAndMeasure() {
  const outDir = path.join(WORK_DIR, 'dist');
  const res = await run(bin(ROOT, 'vite'), ['build', '--outDir', outDir, '--emptyOutDir', '--manifest', '--logLevel', 'warn'], {
    cwd: ROOT,
    env: { NO_COLOR: '1', FORCE_COLOR: '0' },
    nice: 5,
    timeoutMs: 15 * 60_000,
  });
  const output = stripAnsi(res.output).trim();
  if (res.code !== 0) return { ok: false, ms: res.ms, error: output.split('\n').slice(-40).join('\n') };

  const sizeOf = (file) => {
    const buf = fs.readFileSync(path.join(outDir, file));
    return { file, bytes: buf.length, gzip: zlib.gzipSync(buf, { level: 9 }).length };
  };
  const files = walk(outDir).map((f) => toPosix(path.relative(outDir, f)));
  const assets = files.filter((f) => /\.(js|css)$/.test(f)).map(sizeOf);
  const sizes = new Map(assets.map((a) => [a.file, a]));
  const manifest = readJson(path.join(outDir, '.vite', 'manifest.json')) ?? readJson(path.join(outDir, 'manifest.json')) ?? {};

  /** All files a manifest entry needs right away: its chunk, its css and its static imports, transitively. */
  const closure = (key, seen = new Set()) => {
    const node = manifest[key];
    if (!node || seen.has(key)) return seen;
    seen.add(key);
    for (const dep of node.imports ?? []) closure(dep, seen);
    return seen;
  };
  const filesOf = (keys) => {
    const set = new Set();
    for (const key of keys) {
      const node = manifest[key];
      if (!node) continue;
      set.add(node.file);
      for (const css of node.css ?? []) set.add(css);
    }
    return [...set];
  };
  const total = (list) => list.reduce((acc, f) => ({ bytes: acc.bytes + (sizes.get(f)?.bytes ?? 0), gzip: acc.gzip + (sizes.get(f)?.gzip ?? 0) }), { bytes: 0, gzip: 0 });

  const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry);
  const entryKeys = entryKey ? closure(entryKey) : new Set();
  const entryFiles = filesOf(entryKeys);
  const entry = { ...total(entryFiles), files: entryFiles };

  // Per feature: the chunks built from its own folder, and what a phone downloads the first time it opens the
  // feature (its root chunk plus shared chunks that are not already part of the app entry).
  const features = [];
  for (const id of knownModules().features) {
    const prefix = `src/features/${id}/`;
    const ownKeys = Object.keys(manifest).filter((k) => (manifest[k].src ?? k).startsWith(prefix));
    if (ownKeys.length === 0) continue;
    const ownFiles = filesOf(ownKeys);
    const appKey = ownKeys.find((k) => /\/App\.tsx?$/.test(manifest[k].src ?? k));
    const firstOpenKeys = appKey ? [...closure(appKey)].filter((k) => !entryKeys.has(k)) : [];
    const firstOpen = total(filesOf(firstOpenKeys));
    features.push({ id, chunks: ownFiles.length, own: total(ownFiles), firstOpen, files: ownFiles });
  }
  features.sort((a, b) => b.firstOpen.gzip - a.firstOpen.gzip || b.own.gzip - a.own.gzip);

  const largest = [...assets].sort((a, b) => b.bytes - a.bytes).slice(0, 12);
  const all = total(assets.map((a) => a.file));
  return {
    ok: true,
    ms: res.ms,
    warnings: output ? output.split('\n').slice(0, 20) : [],
    hasManifest: Object.keys(manifest).length > 0,
    totals: { files: files.length, jsCss: assets.length, ...all },
    entry,
    largest,
    features,
  };
}

// ---------------------------------------------------------------------------------------------------------
// run and report
// ---------------------------------------------------------------------------------------------------------

const started = Date.now();
say(`${c.bold('verify-all')}${args.quick ? ' --quick' : ''}  ${c.dim('types → tests → rules' + (args.quick ? '' : ' → build'))}`);

const types = await typeCheck();
say(`  types  ${types.ok ? c.green('ok') : c.red('FAIL')}  ${types.ok ? 'no errors' : `${plural(types.errors, 'error')} in ${plural(Object.keys(types.byOwner).length, 'owner folder')}`}  ${c.dim(types.runs.map((r) => `${r.project} ${formatMs(r.ms)}`).join(', '))}`);

const tests = await unitTests();
say(`  tests  ${tests.ok ? c.green('ok') : c.red('FAIL')}  ${tests.passed} passed, ${tests.failed} failed${tests.skipped ? `, ${tests.skipped} skipped` : ''} in ${plural(tests.files, 'file')}  ${c.dim(tests.runs.map((r) => `${r.project} ${formatMs(r.ms)}`).join(', '))}`);

const rules = rulesAndAudit();
const rulesClean = rules.boundaryCount === 0 && rules.gapCount === 0 && rules.placeholderCount === 0;
say(`  rules  ${rulesClean ? c.green('ok') : c.yellow('warn')}  ${plural(rules.boundaryCount, 'import-boundary problem')}, ${plural(rules.gapCount, 'module-contract gap')}, ${plural(rules.placeholderCount, 'placeholder marker')}`);

let build = null;
if (!args.quick) {
  build = await buildAndMeasure();
  say(`  build  ${build.ok ? c.green('ok') : c.red('FAIL')}  ${build.ok ? `entry ${formatBytes(build.entry.gzip)} gzip (${formatBytes(build.entry.bytes)}), ${build.totals.jsCss} js/css files, ${formatBytes(build.totals.gzip)} gzip in total` : 'vite build failed'}  ${c.dim(formatMs(build.ms))}`);
}

const ok = types.ok && tests.ok && (build ? build.ok : true) && (!args.strict || rulesClean);
const report = {
  ok,
  quick: Boolean(args.quick),
  strict: Boolean(args.strict),
  finishedAt: new Date().toISOString(),
  ms: Date.now() - started,
  types,
  tests,
  rules,
  build,
};

// ---- readable summary ---------------------------------------------------------------------------------------
const md = [];
md.push(`# verify-all — ${ok ? 'PASS' : 'FAIL'}`, '', `Finished ${report.finishedAt} in ${formatMs(report.ms)}${args.quick ? ' (quick: no build)' : ''}.`, '');
md.push('| Check | Result |', '| --- | --- |');
md.push(`| Types | ${types.ok ? 'ok' : `**${plural(types.errors, 'error')}**`} |`);
md.push(`| Unit tests | ${tests.ok ? 'ok' : '**failing**'} — ${tests.passed} passed, ${tests.failed} failed, ${plural(tests.files, 'file')} |`);
md.push(`| Rules | ${plural(rules.boundaryCount, 'boundary problem')}, ${plural(rules.gapCount, 'contract gap')}, ${plural(rules.placeholderCount, 'placeholder marker')} |`);
if (build) md.push(`| Build | ${build.ok ? `ok — entry ${formatBytes(build.entry.gzip)} gzip` : '**failed**'} |`);
md.push('');

if (!types.ok) {
  md.push('## Type errors by owner', '');
  for (const [owner, list] of Object.entries(types.byOwner).sort((a, b) => b[1].length - a[1].length)) {
    md.push(`### ${owner} — ${plural(list.length, 'error')}`, '', '```', ...list.slice(0, 40).map((d) => d.text), ...(list.length > 40 ? [`… ${list.length - 40} more`] : []), '```', '');
  }
}
const failingOwners = Object.entries(tests.byOwner).filter(([, o]) => o.failed > 0);
if (failingOwners.length || tests.runs.some((r) => r.note)) {
  md.push('## Failing unit tests by owner', '');
  for (const r of tests.runs.filter((x) => x.note)) md.push(`- ${r.note}`, '');
  for (const [owner, o] of failingOwners.sort((a, b) => b[1].failed - a[1].failed)) {
    md.push(`### ${owner} — ${o.failed} failed, ${o.passed} passed`, '');
    for (const f of o.failures.slice(0, 25)) md.push(`- \`${f.file}\` — ${f.test}${f.message ? `\n  \`${f.message.split('\n')[0].slice(0, 200)}\`` : ''}`);
    if (o.failures.length > 25) md.push(`- … ${o.failures.length - 25} more`);
    md.push('');
  }
}
if (rules.boundaryCount) {
  md.push('## Import-boundary problems (PLATFORM.md section 2)', '');
  for (const [owner, list] of Object.entries(rules.boundaries)) {
    md.push(`### ${owner}`, '');
    for (const w of list) md.push(`- \`${w.file}:${w.line}\` — ${w.message}`);
    md.push('');
  }
}
const gappy = rules.modules.filter((m) => m.gaps.length);
if (gappy.length) {
  md.push('## Module-contract gaps', '');
  for (const m of gappy) md.push(`- \`${m.path}\` — ${m.gaps.join('; ')}`);
  md.push('');
}
if (rules.placeholderCount) {
  md.push('## Placeholder markers (TODO, @ts-ignore, …)', '');
  for (const [owner, list] of Object.entries(rules.placeholders)) {
    md.push(`### ${owner}`, '', '```', ...list.slice(0, 20), ...(list.length > 20 ? [`… ${list.length - 20} more`] : []), '```', '');
  }
}
if (build && !build.ok) md.push('## Build failure', '', '```', build.error, '```', '');
if (build?.ok) {
  md.push('## Bundle', '');
  md.push(`- **App entry** (what every cold start downloads): ${formatBytes(build.entry.gzip)} gzip, ${formatBytes(build.entry.bytes)} raw, ${plural(build.entry.files.length, 'file')}`);
  md.push(`- **Everything**: ${formatBytes(build.totals.gzip)} gzip, ${formatBytes(build.totals.bytes)} raw in ${build.totals.jsCss} js/css files`, '');
  md.push('### Largest chunks', '', '| File | Raw | Gzip |', '| --- | ---: | ---: |');
  for (const a of build.largest) md.push(`| \`${a.file}\` | ${formatBytes(a.bytes)} | ${formatBytes(a.gzip)} |`);
  md.push('');
  if (build.features.length) {
    md.push('### Per feature', '', 'First open = the feature root chunk plus shared chunks not already in the app entry.', '', '| Feature | Chunks | Own (gzip) | First open (gzip) |', '| --- | ---: | ---: | ---: |');
    for (const f of build.features) md.push(`| ${f.id} | ${f.chunks} | ${formatBytes(f.own.gzip)} | ${formatBytes(f.firstOpen.gzip)} |`);
    md.push('');
  } else if (!build.hasManifest) md.push('_No build manifest was produced, so chunks could not be attributed to features._', '');
  if (build.warnings.length) md.push('### Build warnings', '', '```', ...build.warnings, '```', '');
}
md.push('## Modules', '', `${plural(rules.modules.filter((m) => m.kind === 'feature').length, 'feature')}, ${plural(rules.modules.filter((m) => m.kind === 'kit').length, 'kit')}; ${rules.modules.filter((m) => m.hasPlay).length} with an e2e.play.mjs (run them with \`node scripts/play-all.mjs\`).`, '');

writeFileAtomic(path.join(OUT_DIR, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
writeFileAtomic(path.join(OUT_DIR, 'summary.md'), `${md.join('\n')}\n`);
cleanup();

// ---- console details (short) ---------------------------------------------------------------------------------
const top = (entries, n) => entries.slice(0, n);
if (!types.ok) {
  say('');
  say(c.bold('type errors by owner'));
  for (const [owner, list] of top(Object.entries(types.byOwner).sort((a, b) => b[1].length - a[1].length), 40)) {
    say(`  ${String(list.length).padStart(4)}  ${owner}`);
    for (const d of list.slice(0, 3)) say(c.dim(`          ${d.text.split('\n')[0].slice(0, 180)}`));
    if (list.length > 3) say(c.dim(`          … ${list.length - 3} more`));
  }
}
if (failingOwners.length || tests.runs.some((r) => r.note)) {
  say('');
  say(c.bold('failing unit tests by owner'));
  for (const r of tests.runs.filter((x) => x.note)) say(`  ${r.note}`);
  for (const [owner, o] of failingOwners.sort((a, b) => b[1].failed - a[1].failed)) {
    say(`  ${String(o.failed).padStart(4)}  ${owner}`);
    for (const f of o.failures.slice(0, 3)) say(c.dim(`          ${f.file} — ${f.test}`));
    if (o.failures.length > 3) say(c.dim(`          … ${o.failures.length - 3} more`));
  }
}
if (!rulesClean) {
  say('');
  say(c.bold('rules'));
  for (const [owner, list] of Object.entries(rules.boundaries)) say(`  ${String(list.length).padStart(4)}  ${owner}  ${c.dim('import boundary')}`);
  for (const m of gappy.slice(0, 30)) say(`        ${m.path}  ${c.dim(m.gaps.join('; '))}`);
  if (gappy.length > 30) say(c.dim(`        … ${gappy.length - 30} more modules with gaps`));
  for (const [owner, list] of Object.entries(rules.placeholders)) say(`  ${String(list.length).padStart(4)}  ${owner}  ${c.dim('placeholder markers')}`);
}
if (build && !build.ok) {
  say('');
  say(c.bold('build failure'));
  say(build.error.split('\n').map((l) => `  ${l}`).join('\n'));
}
if (build?.ok) {
  say('');
  say(c.bold('bundle'));
  say(`  entry      ${formatBytes(build.entry.gzip).padStart(10)} gzip  ${c.dim(`${formatBytes(build.entry.bytes)} raw, ${plural(build.entry.files.length, 'file')}`)}`);
  say(`  everything ${formatBytes(build.totals.gzip).padStart(10)} gzip  ${c.dim(`${formatBytes(build.totals.bytes)} raw, ${build.totals.jsCss} js/css files`)}`);
  say(c.dim('  largest chunks'));
  for (const a of build.largest.slice(0, 6)) say(`    ${formatBytes(a.gzip).padStart(10)} gzip  ${a.file}`);
  if (build.features.length) {
    say(c.dim('  features by first-open size'));
    for (const f of build.features.slice(0, 10)) say(`    ${formatBytes(f.firstOpen.gzip).padStart(10)} gzip  ${f.id}  ${c.dim(`${plural(f.chunks, 'chunk')}, own ${formatBytes(f.own.gzip)}`)}`);
    if (build.features.length > 10) say(c.dim(`    … ${build.features.length - 10} more in the report`));
  }
}
say('');
say(`${ok ? c.green('PASS') : c.red('FAIL')}  verify-all  ${c.dim(formatMs(report.ms))}`);
say(c.dim(`  report: .tmp/verify/report.json   summary: .tmp/verify/summary.md`));
process.exit(ok ? 0 : 1);
