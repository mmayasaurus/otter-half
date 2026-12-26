#!/usr/bin/env node
// node scripts/check.mjs <id-or-path> [more…] [--all] [--strict] [--no-types] [--no-tests] [--json] [-- vitest args]
//
// The scoped check every engineer runs all day: type-checks ONE module and runs ITS unit tests, and reports
// only what is located in that module's own files — other people's half-written code cannot derail you.
// Safe to run from many processes at once: every run uses its own temp folder under .tmp/check/. On the whole machine
// at most OH_TYPES_MAX (default 2) type checks and OH_CHECK_MAX (default 4) test runs work at the same time; the rest
// queue. The type check has its own short queue, so its result is printed while the unit tests are still waiting.
// Details and sample output: docs/api/tooling.md
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { checkBoundaries } from './lib/boundaries.mjs';
import { CHECK_LOCK_DIR, TYPES_LOCK_DIR, acquireMachineSlot, slotsFromEnv } from './lib/semaphore.mjs';
import { formatDiag, groupByOwner, parseTsc, splitByTarget } from './lib/tsdiag.mjs';
import {
  FAIL, PASS, ROOT, c, die, formatMs, isInside, killRunning, listDirs, parseArgs, patience, plural, readJson, resolveTarget, rmrf, run, stripAnsi,
  toPosix, uniqueTag, walk,
} from './lib/util.mjs';

const USAGE = `
usage: node scripts/check.mjs <id-or-path> [more ids or paths…] [options] [-- extra vitest arguments]

  <id-or-path>   a feature id (src/features/<id>), a kit id (src/kits/<id>), a core area (ui, sdk, …)
                 or any folder or file, e.g. src/core/ui or src/features/us-lists/logic.ts

  --all          also list the type errors found OUTSIDE the module (by default they are only counted)
  --strict       treat import-boundary warnings (PLATFORM.md section 2) as failures
  --no-types     skip the type check        --no-tests   skip the unit tests
  --json         print one JSON object instead of text

examples:
  node scripts/check.mjs us-lists
  node scripts/check.mjs src/core/ui --all
  node scripts/check.mjs word-kit -- -t "scores a bingo"

At most OH_CHECK_MAX (default 4) checks run at once on this machine; the rest queue and say so.
`;

const TEST_FILE = /\.(test|spec)\.(ts|tsx|mts|js|mjs|jsx)$/;
const TS_FILE = /\.(ts|tsx|mts|cts)$/;

function findUp(startDir, relative) {
  let dir = startDir;
  for (;;) {
    const candidate = path.join(dir, relative);
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** The TypeScript project a target belongs to: the nearest tsconfig.json above it, and the nearest tools. */
function projectOf(target) {
  const startDir = target.isFile ? path.dirname(target.abs) : target.abs;
  const tsconfig = findUp(startDir, 'tsconfig.json');
  if (!tsconfig) throw new Error(`no tsconfig.json found above ${target.rel}`);
  const dir = path.dirname(tsconfig);
  const tsc = findUp(dir, path.join('node_modules', '.bin', 'tsc'));
  const vitest = findUp(dir, path.join('node_modules', '.bin', 'vitest'));
  return { dir, tsconfig, tsc, vitest };
}

async function checkTypes(target, project, tmpDir) {
  const sources = target.isFile ? (TS_FILE.test(target.abs) ? [target.abs] : []) : walk(target.abs, (f) => TS_FILE.test(f));
  if (sources.length === 0) return { status: 'skip', note: 'no TypeScript files', files: 0, own: [], elsewhere: [], global: [], ms: 0 };
  if (!project.tsc) return { status: 'fail', note: 'node_modules/.bin/tsc not found', files: sources.length, own: [], elsewhere: [], global: [], ms: 0 };

  // Ambient declarations the project relies on (e.g. a src/env.d.ts) must stay visible to a scoped check.
  const ambient = [path.join(project.dir, '*.d.ts'), path.join(project.dir, 'src', '*.d.ts')].map(toPosix);
  const config = {
    extends: toPosix(project.tsconfig),
    compilerOptions: { noEmit: true, incremental: false, composite: false },
    include: target.isFile ? ambient : [toPosix(path.join(target.abs, '**', '*')), ...ambient],
    ...(target.isFile ? { files: [toPosix(target.abs)] } : {}),
  };
  // Never call this file tsconfig.json: the shared Vite server watches the tree, and any new file of that name makes
  // it drop its whole transform cache and force a reload — for everybody, at every check.
  const configFile = path.join(tmpDir, 'scoped-types.json');
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));

  const res = await run(project.tsc, ['-p', configFile, '--pretty', 'false'], {
    cwd: project.dir,
    env: { GOMAXPROCS: process.env.GOMAXPROCS || '2' }, // the native tsc would otherwise take every core
    timeoutMs: 5 * 60_000 * patience(),
  });
  const diags = parseTsc(stripAnsi(res.output), project.dir);
  const split = splitByTarget(diags, target.abs);
  if (res.timedOut) split.global.push({ file: null, line: 0, col: 0, code: 'TSC', message: 'tsc timed out', extra: [] });
  else if (res.code !== 0 && diags.length === 0) {
    split.global.push({ file: null, line: 0, col: 0, code: 'TSC', message: `tsc exited with status ${res.code} and no diagnostics`, extra: [] });
  }
  const failed = split.own.length > 0 || split.global.length > 0;
  return { status: failed ? 'fail' : 'pass', files: sources.length, ...split, ms: res.ms };
}

function testFilesOf(target) {
  if (!target.isFile) return walk(target.abs, (f) => TEST_FILE.test(f));
  if (TEST_FILE.test(target.abs)) return [target.abs];
  const base = target.abs.replace(/\.[^.]+$/, '');
  return ['.test.ts', '.test.tsx', '.spec.ts', '.spec.tsx'].map((ext) => base + ext).filter((f) => fs.existsSync(f));
}

async function checkTests(target, project, tmpDir, extraArgs) {
  const files = testFilesOf(target);
  if (files.length === 0) return { status: 'skip', note: 'no *.test.ts files', files: 0, passed: 0, failed: 0, skipped: 0, output: '', ms: 0 };
  if (!project.vitest) return { status: 'fail', note: 'node_modules/.bin/vitest not found', files: files.length, passed: 0, failed: 0, skipped: 0, output: '', ms: 0 };

  // Vitest filters are substring matches on the file path: a trailing slash keeps 'us-lists' from matching 'us-lists-extra'.
  const filters = target.isFile
    ? files.map((f) => toPosix(path.relative(project.dir, f)))
    : [`${toPosix(path.relative(project.dir, target.abs))}/`];
  const jsonFile = path.join(tmpDir, 'vitest.json');
  const args = [
    'run',
    '--root', project.dir,
    '--reporter=default',
    '--reporter=json',
    `--outputFile.json=${jsonFile}`,
    `--maxWorkers=${process.env.OTTER_CHECK_WORKERS || 2}`,
    ...filters,
    ...extraArgs,
  ];
  const res = await run(project.vitest, args, {
    cwd: project.dir,
    env: { NO_COLOR: '1', FORCE_COLOR: '0', CI: '1' },
    nice: 3, // a little behind the dev servers and browsers; much more, and on a full machine it hardly runs at all
    timeoutMs: 10 * 60_000 * patience(),
  });
  const report = readJson(jsonFile);
  const output = stripAnsi(res.output)
    .split('\n')
    .filter((line) => !/^\s*JSON report written to /.test(line))
    .join('\n')
    .trim();
  const counts = {
    files: report?.numTotalTestSuites !== undefined ? (report.testResults?.length ?? files.length) : files.length,
    passed: report?.numPassedTests ?? 0,
    failed: report?.numFailedTests ?? 0,
    skipped: (report?.numPendingTests ?? 0) + (report?.numTodoTests ?? 0),
    failedFiles: (report?.testResults ?? []).filter((t) => t.status === 'failed').map((t) => toPosix(path.relative(ROOT, t.name))),
  };
  let status = res.code === 0 ? 'pass' : 'fail';
  let note;
  if (res.timedOut) {
    status = 'fail';
    note = 'vitest timed out';
  } else if (res.code === 0 && report && (report.testResults?.length ?? 0) === 0) {
    status = 'fail';
    note = `found ${plural(files.length, 'test file')} but vitest ran none — check the "include" pattern of the vitest config`;
  } else if (res.code !== 0 && !report) {
    note = `vitest exited with status ${res.code} before running any test`;
  }
  return { status, note, ...counts, output, ms: res.ms };
}

/** Import-boundary warnings, plus a syntax check of the module's e2e.play.mjs when it has one. */
function checkRules(target) {
  const warnings = isInside(target.abs, path.join(ROOT, 'src')) ? checkBoundaries(target.abs, ROOT) : [];
  const errors = [];
  const play = target.isFile ? null : path.join(target.abs, 'e2e.play.mjs');
  if (play && fs.existsSync(play)) {
    const res = spawnSync(process.execPath, ['--check', play], { encoding: 'utf8' });
    if (res.status !== 0) errors.push(`${toPosix(path.relative(ROOT, play))} does not parse:\n${(res.stderr || '').trim().split('\n').slice(0, 6).join('\n')}`);
  }
  return { warnings, errors, hasPlay: Boolean(play && fs.existsSync(play)) };
}

function indent(text, pad = '    ') {
  return text
    .split('\n')
    .map((l) => (l ? pad + l : l))
    .join('\n');
}

function printHead(target) {
  const label = target.kind === 'path' ? target.rel : `${target.id}  ${c.dim(`(${target.rel})`)}`;
  console.log(`${c.bold('check')} ${label}`);
}

function printTypes(t, opts) {
  if (t) {
    if (t.status === 'skip') console.log(`  types  ${c.dim(`—  ${t.note}`)}`);
    else {
      const mark = t.status === 'pass' ? c.green('ok') : c.red('FAIL');
      const head = t.status === 'pass'
        ? `no errors in ${plural(t.files, 'file')}`
        : t.note ?? `${plural(t.own.length + t.global.length, 'error')} in this module`;
      console.log(`  types  ${mark}  ${head}  ${c.dim(formatMs(t.ms))}`);
      for (const d of [...t.global, ...t.own]) console.log(indent(formatDiag(d, ROOT)));
      if (t.elsewhere.length) {
        const groups = groupByOwner(t.elsewhere, ROOT);
        const files = new Set(t.elsewhere.map((d) => d.file)).size;
        const top = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
        const brief = top.slice(0, 4).map(([owner, list]) => `${owner} ×${list.length}`).join(', ') + (top.length > 4 ? ', …' : '');
        console.log(c.dim(`         + ${plural(t.elsewhere.length, 'error')} in ${plural(files, 'file')} outside this module — not yours, ignored (${brief})${opts.all ? '' : '; --all lists them'}`));
        if (opts.all) {
          for (const [owner, list] of groups) {
            console.log(c.dim(`         ${owner}`));
            for (const d of list) console.log(c.dim(indent(formatDiag(d, ROOT), '           ')));
          }
        }
      }
    }
  }
}

function printTests(u) {
  if (u) {
    if (u.status === 'skip') console.log(`  tests  ${c.dim(`—  ${u.note}`)}`);
    else if (u.status === 'pass') {
      const skipped = u.skipped ? `, ${u.skipped} skipped` : '';
      console.log(`  tests  ${c.green('ok')}  ${u.passed} passed${skipped} in ${plural(u.files, 'file')}  ${c.dim(formatMs(u.ms))}`);
    } else {
      const broken = u.failed === 0 && u.failedFiles?.length ? `${plural(u.failedFiles.length, 'test file')} failed to load` : null;
      const head = u.note ?? broken ?? `${u.failed} failed, ${u.passed} passed in ${plural(u.files, 'file')}`;
      console.log(`  tests  ${c.red('FAIL')}  ${head}  ${c.dim(formatMs(u.ms))}`);
      if (u.output) console.log(indent(u.output));
    }
  }
}

function printVerdict(r, opts) {
  const { target, rules } = r;
  for (const e of rules.errors) console.log(`  e2e    ${c.red('FAIL')}  ${e.split('\n')[0]}\n${indent(e.split('\n').slice(1).join('\n'))}`);
  if (rules.warnings.length) {
    const mark = opts.strict ? c.red('FAIL') : c.yellow('warn');
    console.log(`  rules  ${mark}  ${plural(rules.warnings.length, 'import-boundary problem')} (PLATFORM.md section 2)${opts.strict ? '' : ' — not failing this check; fix before you finish'}`);
    for (const w of rules.warnings) console.log(`    ${w.file}:${w.line}  ${w.message}`);
  }
  if ((target.kind === 'feature') && !rules.hasPlay) {
    console.log(c.dim(`  note   no e2e.play.mjs yet — a feature is not done without one (PLATFORM.md section 15)`));
  }

  const failedParts = r.failed;
  const verdict = failedParts.length ? `${FAIL()}  ${target.id}  ${c.dim(`(${failedParts.join(', ')})`)}` : `${PASS()}  ${target.id}`;
  console.log(`${verdict}  ${c.dim(formatMs(r.ms))}`);
}

async function checkOne(input, opts, extraArgs) {
  const target = resolveTarget(input);
  const project = projectOf(target);
  // With --json, progress goes to stderr and the results are printed at the end, so stdout stays one JSON document.
  const live = !opts.json;
  const log = live ? console.log : console.error;
  if (live) printHead(target);
  const tmpDir = path.join(ROOT, '.tmp', 'check', `${target.id.replace(/[^A-Za-z0-9._-]+/g, '_')}-${uniqueTag()}`);
  activeTmpDirs.add(tmpDir);

  /** Wait for a slot of the machine-wide queue `dir`, then work; `ms` counts the work, not the wait. */
  let ms = 0;
  const queued = async (dir, slots, noun, work) => {
    const release = await acquireMachineSlot({ dir, slots, label: target.id, noun, log });
    const started = Date.now();
    try {
      fs.mkdirSync(tmpDir, { recursive: true });
      return await work();
    } finally {
      ms = Math.max(ms, Date.now() - started);
      release();
    }
  };
  try {
    // Both halves queue at once, so neither waits for the other's turn. Nothing to test means no wait for a test slot.
    const typesJob = opts.types ? queued(TYPES_LOCK_DIR, slotsFromEnv('OH_TYPES_MAX', 2), 'type-check slots', () => checkTypes(target, project, tmpDir)) : null;
    const runTests = () => checkTests(target, project, tmpDir, extraArgs);
    const testsJob = opts.tests ? (testFilesOf(target).length ? queued(CHECK_LOCK_DIR, slotsFromEnv('OH_CHECK_MAX', 4), 'check slots', runTests) : runTests()) : null;
    testsJob?.catch(() => {}); // awaited below: a failure must not count as unhandled while the types are printed
    const types = await typesJob;
    if (live) printTypes(types, opts);
    const tests = await testsJob;
    if (live) printTests(tests);
    const rules = checkRules(target);
    const failed = [];
    if (types?.status === 'fail') failed.push('types');
    if (tests?.status === 'fail') failed.push('tests');
    if (rules.errors.length) failed.push('e2e');
    if (opts.strict && rules.warnings.length) failed.push('rules');
    const result = { target, types, tests, rules, failed, ok: failed.length === 0, ms };
    if (live) printVerdict(result, opts);
    return result;
  } finally {
    rmrf(tmpDir);
    activeTmpDirs.delete(tmpDir);
  }
}

const activeTmpDirs = new Set();

/** Temp folders of checks that were killed outright cannot clean up after themselves: drop those older than an hour. */
function sweepAbandoned() {
  const base = path.join(ROOT, '.tmp', 'check');
  for (const name of listDirs(base)) {
    const dir = path.join(base, name);
    try {
      if (Date.now() - fs.statSync(dir).mtimeMs > 60 * 60_000) rmrf(dir);
    } catch {
      /* another process swept it first */
    }
  }
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    killRunning();
    for (const dir of activeTmpDirs) rmrf(dir);
    process.exit(130);
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const dashDash = argv.indexOf('--');
  const own = dashDash === -1 ? argv : argv.slice(0, dashDash);
  const extraArgs = dashDash === -1 ? [] : argv.slice(dashDash + 1);
  let args;
  try {
    args = parseArgs(own, { all: 'boolean', strict: 'boolean', 'no-types': 'boolean', 'no-tests': 'boolean', json: 'boolean', help: 'boolean' });
  } catch (err) {
    die(err.message, USAGE);
  }
  if (args.help) {
    console.log(USAGE.trim());
    return 0;
  }
  if (args._.length === 0) die('which module? pass a feature id, a kit id or a path', USAGE);
  const opts = { all: Boolean(args.all), strict: Boolean(args.strict), types: !args['no-types'], tests: !args['no-tests'], json: Boolean(args.json) };
  sweepAbandoned();

  const results = [];
  for (const input of args._) {
    let result;
    try {
      result = await checkOne(input, opts, extraArgs);
    } catch (err) {
      if (args.json) result = { target: { id: input, rel: input, kind: 'unknown' }, error: err.message, ok: false, failed: ['resolve'], ms: 0 };
      else die(err.message);
    }
    results.push(result);
    if (!args.json && args._.length > 1) console.log('');
  }

  if (args.json) {
    const lean = results.map((r) => ({
      id: r.target.id,
      path: r.target.rel,
      ok: r.ok,
      failed: r.failed,
      error: r.error,
      ms: r.ms,
      types: r.types && {
        status: r.types.status,
        files: r.types.files,
        errors: [...r.types.global, ...r.types.own].map((d) => ({ file: d.file && toPosix(path.relative(ROOT, d.file)), line: d.line, col: d.col, code: d.code, message: d.message })),
        elsewhere: r.types.elsewhere.length,
      },
      tests: r.tests && { status: r.tests.status, files: r.tests.files, passed: r.tests.passed, failed: r.tests.failed, skipped: r.tests.skipped, note: r.tests.note },
      rules: r.rules && { warnings: r.rules.warnings, errors: r.rules.errors },
    }));
    console.log(JSON.stringify(lean.length === 1 ? lean[0] : lean, null, 2));
  } else if (results.length > 1) {
    const bad = results.filter((r) => !r.ok);
    console.log(bad.length ? `${FAIL()}  ${bad.length} of ${results.length} modules: ${bad.map((r) => r.target.id).join(', ')}` : `${PASS()}  all ${results.length} modules`);
  }
  return results.every((r) => r.ok) ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err?.stack || String(err));
    process.exit(2);
  },
);
