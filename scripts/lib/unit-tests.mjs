// Runs many unit-test files with vitest and groups the results by owner folder (used by ../verify-all.mjs).
// The files run in batches, one after the other, each with its own time limit and report. A test that hangs then
// costs its own batch, and the summary names the owners in it, instead of losing every result of the project. A large
// batch that ran out of time is run again in quarters first: on a crowded machine it was often only slow.
import fs from 'node:fs';
import path from 'node:path';
import { ownerOf } from './tsdiag.mjs';
import { ROOT, patience, readJson, run, stripAnsi, toPosix } from './util.mjs';

const head = (text, lines = 4) => stripAnsi(String(text ?? '')).split('\n').slice(0, lines).join('\n');

/**
 * @param {object} o
 * @param {{ name: string, dir: string, files?: string[] }[]} o.projects  a vitest project folder; `files` (absolute
 *        paths) are run in batches, without `files` the project decides itself what to run, in one go
 * @param {string} o.workDir     an existing folder for the raw reports
 * @param {number} [o.batchSize]
 * @param {number} [o.batchMs]   time limit of one batch on a machine that keeps up
 * @param {number} [o.retryFrom]  a batch of at least this many files that runs out of time is run again in quarters
 * @param {(done: { project: string, batch: number, batches: number, failed: number }) => void} [o.onBatch]  after each batch
 * @returns {{ ok, files, passed, failed, skipped, failedFiles, byOwner, runs: { project, ok, ms, batches, notes }[] }}
 */
export async function runUnitTests({ projects, workDir, batchSize = 60, batchMs = 6 * 60_000, retryFrom = 16, onBatch = () => {} }) {
  const out = { ok: true, files: 0, passed: 0, failed: 0, skipped: 0, runs: [], byOwner: {} };
  for (const project of projects) {
    const batches = [];
    if (project.files) for (let i = 0; i < project.files.length; i += batchSize) batches.push(project.files.slice(i, i + batchSize));
    else batches.push(null);
    const entry = { project: project.name, ok: true, ms: 0, batches: batches.length, notes: [] };
    out.runs.push(entry);

    for (const [i, batch] of batches.entries()) {
      const jsonFile = path.join(workDir, `vitest-${project.name}-${i}.json`);
      const res = await run(
        path.join(project.dir, 'node_modules', '.bin', 'vitest'),
        ['run', '--root', project.dir, '--reporter=json', `--outputFile.json=${jsonFile}`, `--maxWorkers=${process.env.OTTER_VERIFY_WORKERS || 3}`, ...(batch ?? []).map((f) => toPosix(path.relative(project.dir, f)))],
        { cwd: project.dir, env: { NO_COLOR: '1', FORCE_COLOR: '0', CI: '1' }, nice: 5, timeoutMs: batchMs * patience() },
      );
      entry.ms += res.ms;
      const report = readJson(jsonFile);
      fs.rmSync(jsonFile, { force: true });
      if (!report && res.timedOut && batch?.length >= retryFrom) {
        const size = Math.ceil(batch.length / 4);
        for (let from = 0; from < batch.length; from += size) batches.push(batch.slice(from, from + size));
        entry.batches = batches.length;
        continue;
      }
      if (res.code !== 0 || !report) entry.ok = false;
      if (report) addReport(out, report);
      else {
        const owners = batch ? [...new Set(batch.map((f) => ownerOf(f, ROOT)))] : [project.name];
        const why = res.timedOut ? 'ran out of time' : `ended with status ${res.code} and no report`;
        const said = stripAnsi(res.output).trim().split('\n').slice(-6).join(' | ');
        entry.notes.push(`vitest (${project.name}${batches.length > 1 ? `, batch ${i + 1} of ${batches.length}` : ''}) ${why}, so these have no result: ${owners.join(', ')}${said ? ` — ${said}` : ''}`);
      }
      onBatch({ project: project.name, batch: i + 1, batches: batches.length, failed: out.failed });
    }
    if (!entry.ok) out.ok = false;
  }
  out.failedFiles = Object.values(out.byOwner).reduce((n, o) => n + new Set(o.failures.map((f) => f.file)).size, 0);
  return out;
}

function addReport(out, report) {
  out.passed += report.numPassedTests ?? 0;
  out.failed += report.numFailedTests ?? 0;
  out.skipped += (report.numPendingTests ?? 0) + (report.numTodoTests ?? 0);
  for (const file of report.testResults ?? []) {
    out.files += 1;
    const rel = toPosix(path.relative(ROOT, file.name));
    const slot = (out.byOwner[ownerOf(file.name, ROOT)] ??= { files: 0, passed: 0, failed: 0, failures: [] });
    slot.files += 1;
    const results = file.assertionResults ?? [];
    slot.passed += results.filter((t) => t.status === 'passed').length;
    const failed = results.filter((t) => t.status === 'failed');
    for (const t of failed) slot.failures.push({ file: rel, test: t.fullName, message: head(t.failureMessages?.[0]) });
    // A file that fails to load (syntax error, missing import) has no assertions but is still a failure.
    if (file.status === 'failed' && failed.length === 0) slot.failures.push({ file: rel, test: '(the file failed to load)', message: head(file.message) });
    slot.failed = slot.failures.length;
  }
}
