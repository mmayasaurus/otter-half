// Tests of the batched unit-test runner behind verify-all.mjs (scripts/lib/unit-tests.mjs).
//   node --test scripts/test/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { runUnitTests } from '../lib/unit-tests.mjs';
import { ROOT, rmrf, uniqueTag } from '../lib/util.mjs';

const TMP = path.join(ROOT, '.tmp', 'tooling', `units-${uniqueTag()}`);
const FILES = path.join(TMP, 'project');
const write = (name, body) => {
  const file = path.join(FILES, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `import { expect, test } from 'vitest';\n${body}\n`);
  return file;
};
let files;
before(() => {
  files = [
    write('a.test.ts', "test('good', () => expect(1).toBe(1));"),
    write('b.test.ts', "test('bad', () => expect(1).toBe(2));"),
    write('c.test.ts', "import './nowhere';\ntest('never runs', () => {});"),
    write('d.test.ts', 'while (true);'),
    write('e.test.ts', "test('after the one that hangs', () => expect(1).toBe(1));"),
  ];
  // Its own project, so nothing of the real configuration matters. A folder without node_modules resolves upwards.
  fs.writeFileSync(path.join(FILES, 'vitest.config.mjs'), 'export default {};\n');
  fs.mkdirSync(path.join(FILES, 'node_modules'), { recursive: true });
  fs.symlinkSync(path.join(ROOT, 'node_modules', '.bin'), path.join(FILES, 'node_modules', '.bin'));
});
after(() => rmrf(TMP));

test('results are added up over batches; a batch that hangs is named and costs only itself', async () => {
  const out = await runUnitTests({ projects: [{ name: 'app', dir: FILES, files }], workDir: TMP, batchSize: 1, batchMs: 25_000 });
  assert.equal(out.ok, false);
  assert.equal(out.runs[0].batches, 5);
  assert.equal(out.files, 4, 'every file but the hanging one has a result');
  assert.equal(out.passed, 2);
  const failures = Object.values(out.byOwner).flatMap((o) => o.failures);
  assert.deepEqual(failures.map((f) => f.test), ['bad', '(the file failed to load)']);
  assert.match(failures[0].message, /expected 1 to be 2/);
  assert.equal(out.failedFiles, 2);
  assert.equal(out.runs[0].notes.length, 1);
  assert.match(out.runs[0].notes[0], /batch 4 of 5\) ran out of time, so these have no result: /);
});

test('a large batch that runs out of time is run again in quarters, so one hanging file does not cost the others', async () => {
  const [good, bad, , hangs, after] = files;
  const seen = [];
  const out = await runUnitTests({
    projects: [{ name: 'app', dir: FILES, files: [good, hangs, bad, after] }], workDir: TMP, batchSize: 4, batchMs: 25_000, retryFrom: 4, onBatch: (b) => seen.push(b.batch),
  });
  assert.equal(out.ok, false);
  assert.deepEqual([out.files, out.passed, out.failed], [3, 2, 1]);
  assert.equal(out.runs[0].notes.length, 1);
  assert.match(out.runs[0].notes[0], /batch 3 of 5\) ran out of time/);
  assert.deepEqual(seen, [2, 3, 4, 5]);
});
