#!/usr/bin/env node
// node scripts/play-all.mjs [--only <prefix>] [--jobs <n>] [--hd] [--bail]
//
// Builds one private copy of the app (lib/site.mjs), runs every module's e2e.play.mjs on it through the two-phone
// harness (scripts/play.mjs — same machine-wide browser semaphore) and reports pass / fail per module. Logs: .tmp/play-all/<id>.log, report: .tmp/play-all/report.json
// Exit status: 0 everything passed · 1 at least one scenario failed or could not run · 2 usage.
import fs from 'node:fs';
import path from 'node:path';
import { browserSlots, planRun } from './lib/harness.mjs';
import { openSite, scenarioTexts, siteEntries, usePrivateSite } from './lib/site.mjs';
import { ROOT, c, die, formatMs, intOption, knownModules, parseArgs, plural, readJson, rel, run, stripAnsi, writeFileAtomic } from './lib/util.mjs';

const USAGE = `
usage: node scripts/play-all.mjs [--only <prefix>] [--jobs <n>] [--hd] [--bail]

  --only <prefix>   only modules whose id starts with this (e.g. us-, table-, word-ladder); repeat with commas
  --jobs <n>        how many scenarios this process runs side by side (default 3, never more than OH_PLAY_MAX)
  --hd              pass --hd to every run (sharper screenshots)
  --bail            stop starting new scenarios after the first failure
`;

let args;
let jobs;
try {
  args = parseArgs(process.argv.slice(2), { only: 'string', jobs: 'string', hd: 'boolean', bail: 'boolean', help: 'boolean' });
  if (args._.length) throw new Error(`unexpected argument "${args._[0]}" (did you mean --only ${args._[0]}?)`);
  jobs = Math.min(browserSlots(), args.jobs ? intOption(args.jobs, 'jobs', { min: 1, max: 16 }) : 3);
} catch (err) {
  die(err.message, USAGE);
}
if (args.help) {
  console.log(USAGE.trim());
  process.exit(0);
}

// Every module that ships a scenario: features, kits, and core areas (e.g. src/core/ui).
const known = knownModules();
const candidates = [
  ...known.features.map((id) => ({ id, dir: path.join(ROOT, 'src/features', id), arg: id })),
  ...known.kits.map((id) => ({ id, dir: path.join(ROOT, 'src/kits', id), arg: id })),
  ...known.core.map((id) => ({ id: `core-${id}`, dir: path.join(ROOT, 'src/core', id), arg: `src/core/${id}` })),
].filter((m) => fs.existsSync(path.join(m.dir, 'e2e.play.mjs')));
const prefixes = args.only ? args.only.split(',').map((s) => s.trim()).filter(Boolean) : null;
const modules = prefixes ? candidates.filter((m) => prefixes.some((p) => m.id.startsWith(p))) : candidates;
const missing = known.features.filter((id) => !fs.existsSync(path.join(ROOT, 'src/features', id, 'e2e.play.mjs')) && (!prefixes || prefixes.some((p) => id.startsWith(p))));

if (modules.length === 0) {
  console.log(`no e2e.play.mjs found${prefixes ? ` for --only ${args.only}` : ''} (${plural(candidates.length, 'module')} with a scenario in total)`);
  process.exit(prefixes ? 2 : 0);
}

const OUT = path.join(ROOT, '.tmp', 'play-all');
fs.mkdirSync(OUT, { recursive: true });
const started = Date.now();
console.log(`${c.bold('play-all')}  ${plural(modules.length, 'scenario')}, ${jobs} at a time${prefixes ? `, only ${prefixes.join(', ')}` : ''}`);

// One copy for all runs: they test the same state of the tree, and the build is paid for once. If it fails, every run
// builds its own, which also shows whose fault it was.
let site = null;
if (usePrivateSite()) {
  try {
    const entries = modules.flatMap((m) => siteEntries(rel(m.dir), scenarioTexts(path.join(m.dir, 'e2e.play.mjs'))));
    site = await openSite({ entries: [...new Set(entries)] });
    console.log(c.dim(`  ${site.shared ? 'using a shared copy of the app' : `built the app in ${formatMs(site.ms)}`}${site.problems.length ? `, ${plural(site.problems.length, 'unfinished import')} in it` : ''}`));
  } catch (err) {
    console.log(c.yellow(`  no shared build (${String(err?.message ?? err).split('\n')[0].slice(0, 200)}); every scenario builds its own`));
  }
}

const results = [];
let next = 0;
let stop = false;
const children = new Set();
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    stop = true;
    console.error(`\n${signal} received — waiting for the running scenarios to close their browsers…`);
  });
}

async function worker() {
  while (!stop && next < modules.length) {
    const m = modules[next++];
    const logFile = path.join(OUT, `${m.id}.log`);
    const promise = run(process.execPath, [path.join(ROOT, 'scripts', 'play.mjs'), m.arg, ...(args.hd ? ['--hd'] : [])], {
      cwd: ROOT,
      env: { NO_COLOR: '1', FORCE_COLOR: '0', ...(site ? { OH_SITE: site.url } : {}) },
      timeoutMs: 6 * 60 * 60_000, // only a safety net: the wait in the machine-wide queue counts here
    });
    children.add(promise);
    const res = await promise;
    children.delete(promise);
    const output = stripAnsi(res.output);
    fs.writeFileSync(logFile, output);
    const status = res.code === 0 ? 'pass' : res.code === 1 ? 'fail' : 'error';
    const detail = status === 'error' ? null : readJson(path.join(planRun(m.arg).shotsDir, 'result.json')); // else it may be an older run's
    const ms = detail?.ms ?? res.ms; // the run itself, without the wait in the queue
    const failedStep = output.match(/^\s*FAIL\s+\d+\.\s+(.*?)\s{2}/m)?.[1] ?? null;
    const reason =
      status === 'pass'
        ? null
        : (output.match(/^error: (.*)$/m)?.[1] ?? (failedStep ? `step "${failedStep}"` : output.trim().split('\n').filter((l) => /FAIL/.test(l))[0]?.trim() ?? `exit status ${res.code}`));
    const entry = { id: m.id, status, ms, queuedMs: detail?.queuedMs ?? null, steps: detail?.steps?.length ?? null, reason, log: rel(logFile), shots: detail?.shotsDir ?? null };
    results.push(entry);
    const mark = status === 'pass' ? c.green('PASS ') : status === 'fail' ? c.red('FAIL ') : c.red('ERROR');
    console.log(`  ${mark}  ${m.id.padEnd(28)} ${c.dim(formatMs(ms).padStart(7))}${reason ? `  ${reason.slice(0, 140)}` : ''}`);
    if (status !== 'pass' && args.bail) stop = true;
  }
}
await Promise.all(Array.from({ length: Math.min(jobs, modules.length) }, () => worker()));
site?.close();

results.sort((a, b) => a.id.localeCompare(b.id));
const failed = results.filter((r) => r.status !== 'pass');
const notRun = modules.length - results.length;
const report = {
  ok: failed.length === 0 && notRun === 0,
  finishedAt: new Date().toISOString(),
  ms: Date.now() - started,
  total: modules.length,
  passed: results.length - failed.length,
  failed: failed.length,
  notRun,
  featuresWithoutScenario: missing,
  results,
};
writeFileAtomic(path.join(OUT, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);

console.log('');
if (failed.length) {
  console.log(c.bold('failed'));
  for (const r of failed) console.log(`  ${r.id}  ${c.dim(`${r.reason ?? ''}  → ${r.log}${r.shots ? `, ${r.shots}/` : ''}`)}`);
  console.log(c.dim('  rerun one with: node scripts/play.mjs <id>'));
}
if (missing.length) console.log(c.dim(`${plural(missing.length, 'feature')} without an e2e.play.mjs: ${missing.slice(0, 12).join(', ')}${missing.length > 12 ? ', …' : ''}`));
console.log(`${report.ok ? c.green('PASS') : c.red('FAIL')}  play-all  ${report.passed} passed, ${report.failed} failed${notRun ? `, ${notRun} not run` : ''} of ${modules.length}  ${c.dim(formatMs(report.ms))}`);
console.log(c.dim('  report: .tmp/play-all/report.json   logs: .tmp/play-all/<id>.log'));
process.exit(report.ok ? 0 : 1);
