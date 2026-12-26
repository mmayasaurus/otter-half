// End-to-end tests of scripts/check.mjs against a miniature project built under .tmp/ — the four situations
// every engineer hits: a type error of their own, a broken neighbour, a failing unit test, and no tests at all.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { CHECK_LOCK_DIR, acquireMachineSlot, slotsFromEnv } from '../lib/semaphore.mjs';
import { ROOT, rmrf, run, uniqueTag } from '../lib/util.mjs';

const FX = path.join(ROOT, '.tmp', 'tooling', `check-fixture-${uniqueTag()}`);
const CHECK = path.join(ROOT, 'scripts', 'check.mjs');
const LOCKS = path.join(ROOT, '.tmp', 'tooling', `check-locks-${uniqueTag()}`);
const ENV = { NO_COLOR: '1', OH_CHECK_LOCK_DIR: LOCKS };
let release;

function write(relative, content) {
  const file = path.join(FX, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

async function check(...args) {
  const res = await run(process.execPath, [CHECK, ...args], { cwd: ROOT, env: ENV });
  return { code: res.code, out: res.output, stdout: res.stdout };
}
async function checkJson(target, ...extra) {
  const res = await check(path.join(FX, target), '--json', ...extra);
  return { code: res.code, json: JSON.parse(res.stdout) }; // queue messages go to stderr
}

before(async () => {
  release = await acquireMachineSlot({ dir: CHECK_LOCK_DIR, slots: slotsFromEnv('OH_CHECK_MAX', 4), label: 'tooling self-test', noun: 'check slots' });
  write('tsconfig.json', JSON.stringify({
    compilerOptions: {
      target: 'ES2022', lib: ['ES2023', 'DOM'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true,
      noEmit: true, skipLibCheck: true, isolatedModules: true, types: ['vite/client'], paths: { '@/*': ['./src/*'] },
    },
    include: ['src'],
  }));
  write('vitest.config.ts', `import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'], passWithNoTests: true },
});
`);
  write('src/env.d.ts', `declare type FixtureAmbient = string;\n`);

  // a clean module with passing tests (also uses the alias, import.meta.env and a project-level ambient global)
  write('src/features/meta-clean/sum.ts', `export const sum = (a: number, b: number): number => a + b;\nexport const dev: boolean = import.meta.env.DEV;\nexport const g: FixtureAmbient = 'ambient types of the project stay visible';\n`);
  write('src/features/meta-clean/sum.test.ts', `import { expect, test } from 'vitest';\nimport { sum } from '@/features/meta-clean/sum';\ntest('adds', () => { expect(sum(2, 3)).toBe(5); });\ntest('adds negatives', () => { expect(sum(-2, -3)).toBe(-5); });\n`);
  // its name is a prefix of this one, whose test fails: must not leak into meta-clean
  write('src/features/meta-clean-extra/x.test.ts', `import { expect, test } from 'vitest';\ntest('fails', () => { expect(1).toBe(2); });\n`);
  // a type error of its own (with a multi-line diagnostic)
  write('src/features/meta-type-error/bad.ts', `export const n: number = 'nope';\nexport function f(o: { a: { b: number } }) { const q: { a: { b: string } } = o; return q; }\n`);
  // clean itself, but imports a neighbour that is broken
  write('src/kits/broken-kit/index.ts', `export const broken: number = 'still being written';\nexport const fine = 1;\n`);
  write('src/features/meta-imports-broken/use.ts', `import { fine } from '@/kits/broken-kit';\nexport const twice: number = fine * 2;\n`);
  // a failing unit test
  write('src/features/meta-failing-test/calc.ts', `export const double = (n: number): number => n * 3;\n`);
  write('src/features/meta-failing-test/calc.test.ts', `import { expect, test } from 'vitest';\nimport { double } from './calc';\ntest('doubles', () => { expect(double(2)).toBe(4); });\ntest('zero', () => { expect(double(0)).toBe(0); });\n`);
  // no tests at all
  write('src/features/meta-no-tests/only.ts', `export const only = 1;\n`);
  // nothing to type-check
  write('src/features/meta-empty/README.md', `nothing here yet\n`);
  // a test file that cannot even be loaded
  write('src/features/meta-broken-test/boom.test.ts', `import { test } from 'vitest';\nimport { missing } from './does-not-exist';\ntest('never runs', () => { missing(); });\n`);
  // a scenario file with a syntax error
  write('src/features/meta-bad-play/ok.ts', `export const ok = true;\n`);
  write('src/features/meta-bad-play/e2e.play.mjs', `export default async function ({ a }) {\n  await a.click(;\n}\n`);
});

after(() => {
  release?.();
  rmrf(FX);
  rmrf(LOCKS);
});

test('a clean module passes: types and tests', async () => {
  const { code, json } = await checkJson('src/features/meta-clean');
  assert.equal(code, 0);
  assert.equal(json.ok, true);
  assert.deepEqual([json.types.status, json.types.files, json.types.errors.length, json.types.elsewhere], ['pass', 2, 0, 0]);
  assert.deepEqual([json.tests.status, json.tests.files, json.tests.passed, json.tests.failed], ['pass', 1, 2, 0]);
});

test('a module whose folder name is a prefix of another only runs its own tests', async () => {
  const clean = await checkJson('src/features/meta-clean');
  assert.equal(clean.json.tests.failed, 0);
  const extra = await checkJson('src/features/meta-clean-extra');
  assert.equal(extra.code, 1);
  assert.deepEqual([extra.json.tests.status, extra.json.tests.failed], ['fail', 1]);
});

test('a type error in the module fails and is printed with its location', async () => {
  const { code, json } = await checkJson('src/features/meta-type-error');
  assert.equal(code, 1);
  assert.deepEqual(json.failed, ['types']);
  assert.equal(json.types.errors.length, 2);
  assert.match(json.types.errors[0].file, /src\/features\/meta-type-error\/bad\.ts$/);
  assert.deepEqual([json.types.errors[0].line, json.types.errors[0].col, json.types.errors[0].code], [1, 14, 'TS2322']);
  assert.equal(json.tests.status, 'skip');

  const text = await check(path.join(FX, 'src/features/meta-type-error'));
  assert.equal(text.code, 1);
  assert.match(text.out, /types {2}FAIL {2}2 errors in this module/);
  assert.match(text.out, /bad\.ts:1:14 {2}TS2322 {2}Type 'string' is not assignable to type 'number'\./);
  assert.match(text.out, /The types of 'a\.b' are incompatible/, 'continuation lines of a diagnostic are kept');
  assert.match(text.out, /^FAIL {2}\S+ {2}\(types\)/m);
});

test("a broken neighbour is counted, not reported: the module still passes", async () => {
  const { code, json } = await checkJson('src/features/meta-imports-broken');
  assert.equal(code, 0);
  assert.equal(json.ok, true);
  assert.deepEqual([json.types.status, json.types.errors.length, json.types.elsewhere], ['pass', 0, 1]);

  const text = await check(path.join(FX, 'src/features/meta-imports-broken'));
  assert.match(text.out, /\+ 1 error in 1 file outside this module — not yours, ignored/);
  assert.doesNotMatch(text.out, /still being written|TS2322/, 'the neighbour\'s diagnostics are not printed by default');
  const all = await check(path.join(FX, 'src/features/meta-imports-broken'), '--all');
  assert.equal(all.code, 0);
  assert.match(all.out, /broken-kit\/index\.ts:1:14 {2}TS2322/);

  const neighbour = await checkJson('src/kits/broken-kit');
  assert.equal(neighbour.code, 1, 'the owner of the broken folder does see it');
});

test('a failing unit test fails the check and shows the assertion', async () => {
  const { code, json } = await checkJson('src/features/meta-failing-test');
  assert.equal(code, 1);
  assert.deepEqual(json.failed, ['tests']);
  assert.equal(json.types.status, 'pass');
  assert.deepEqual([json.tests.passed, json.tests.failed], [1, 1]);

  const text = await check(path.join(FX, 'src/features/meta-failing-test'));
  assert.match(text.out, /tests {2}FAIL {2}1 failed, 1 passed in 1 file/);
  assert.match(text.out, /expected 6 to be 4/);
  assert.match(text.out, /calc\.test\.ts/);
});

test('no tests at all: passes with a note', async () => {
  const { code, json } = await checkJson('src/features/meta-no-tests');
  assert.equal(code, 0);
  assert.deepEqual([json.types.status, json.tests.status, json.tests.note], ['pass', 'skip', 'no *.test.ts files']);
  const text = await check(path.join(FX, 'src/features/meta-no-tests'));
  assert.match(text.out, /tests {2}— {2}no \*\.test\.ts files/);
  assert.match(text.out, /^PASS/m);
});

test('a folder without TypeScript does not trip tsc', async () => {
  const { code, json } = await checkJson('src/features/meta-empty');
  assert.equal(code, 0);
  assert.deepEqual([json.types.status, json.tests.status], ['skip', 'skip']);
});

test('a test file that cannot be loaded is a failure, not "0 tests"', async () => {
  const { code, json } = await checkJson('src/features/meta-broken-test');
  assert.equal(code, 1);
  assert.ok(json.failed.includes('tests'));
});

test('a scenario file that does not parse fails the check', async () => {
  const { code, json } = await checkJson('src/features/meta-bad-play');
  assert.equal(code, 1);
  assert.deepEqual(json.failed, ['e2e']);
  assert.match(json.rules.errors[0], /e2e\.play\.mjs does not parse/);
});

test('a single file can be checked, with its sibling test', async () => {
  const { code, json } = await checkJson('src/features/meta-failing-test/calc.ts');
  assert.equal(code, 1);
  assert.deepEqual([json.types.files, json.tests.files, json.tests.failed], [1, 1, 1]);
  const only = await checkJson('src/features/meta-failing-test/calc.ts', '--no-tests');
  assert.equal(only.code, 0);
  assert.equal(only.json.tests, null);
});

test('extra vitest arguments pass through after --', async () => {
  const res = await check(path.join(FX, 'src/features/meta-failing-test'), '--json', '--', '-t', 'zero');
  const json = JSON.parse(res.out);
  assert.equal(res.code, 0);
  assert.deepEqual([json.tests.passed, json.tests.failed, json.tests.skipped], [1, 0, 1]);
});

test('several modules in one call: exit status reflects all of them', async () => {
  const res = await check(path.join(FX, 'src/features/meta-clean'), path.join(FX, 'src/features/meta-type-error'));
  assert.equal(res.code, 1);
  assert.match(res.out, /FAIL {2}1 of 2 modules/);
});

test('twelve checks at once do not disturb each other and leave no temp folders', async () => {
  const targets = ['meta-clean', 'meta-type-error', 'meta-imports-broken', 'meta-failing-test', 'meta-no-tests', 'meta-clean'];
  const results = await Promise.all([...targets, ...targets].map((t) => checkJson(`src/features/${t}`)));
  assert.deepEqual(results.map((r) => r.code), [0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0]);
  const left = fs.existsSync(path.join(ROOT, '.tmp', 'check')) ? fs.readdirSync(path.join(ROOT, '.tmp', 'check')).filter((n) => n.includes('meta-')) : [];
  assert.deepEqual(left.filter((n) => n.includes(`-${process.pid}-`)), []);
});

test('checks queue behind the machine-wide limit, say so, and leave no ticket behind', async () => {
  const target = path.join(FX, 'src/features/meta-clean');
  const go = (...extra) => run(process.execPath, [CHECK, target, ...extra], { cwd: ROOT, env: { ...ENV, OH_CHECK_MAX: '1' } });
  const [first, second, third] = await Promise.all([go(), go(), go('--json')]);
  for (const res of [first, second, third]) assert.equal(res.code, 0, res.output);
  assert.match(first.output + second.output + third.output, /queued: position \d+ of \d+ waiting for one of 1 check slots/);
  assert.equal(JSON.parse(third.stdout).ok, true, 'with --json, stdout is JSON even when the run had to queue');
});

test('the type check does not wait for a test slot, and a module without tests needs none', async () => {
  const held = await acquireMachineSlot({ dir: LOCKS, slots: 1, label: 'somebody else', noun: 'check slots' });
  try {
    const env = { ...ENV, OH_CHECK_MAX: '1' };
    const noTests = await run(process.execPath, [CHECK, path.join(FX, 'src/features/meta-no-tests')], { cwd: ROOT, env, timeoutMs: 120_000 });
    assert.equal(noTests.code, 0, noTests.output);

    // A module with tests prints its types result at once and then goes on waiting.
    const child = spawn(process.execPath, [CHECK, path.join(FX, 'src/features/meta-clean')], { cwd: ROOT, env: { ...process.env, ...env } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    const closed = new Promise((resolve) => child.on('close', resolve));
    for (let i = 0; i < 1200 && !/types {2}ok/.test(out); i++) await new Promise((r) => setTimeout(r, 50));
    assert.match(out, /types {2}ok/, 'the types are printed while the tests still wait');
    assert.doesNotMatch(out, /tests {2}ok/);
    held();
    assert.equal(await closed, 0);
    assert.match(out, /tests {2}ok {2}2 passed/);
  } finally {
    held();
  }
});

test('a terminated check stops its tools and removes its ticket and temp folder', async () => {
  const child = spawn(process.execPath, [CHECK, path.join(FX, 'src/features/meta-clean')], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, ...ENV } });
  const closed = new Promise((resolve) => child.on('close', resolve));
  const mine = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.includes(`-${child.pid}-`)) : []);
  const tmp = path.join(ROOT, '.tmp', 'check');
  for (let i = 0; i < 3000 && mine(tmp).length === 0; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(mine(tmp).length, 1, 'the check is under way');
  child.kill('SIGTERM');
  assert.equal(await closed, 130);
  assert.deepEqual([...mine(tmp), ...mine(LOCKS), ...mine(path.join(LOCKS, 'types'))], []);
});

test('usage errors exit with status 2', async () => {
  assert.equal((await check()).code, 2);
  assert.equal((await check('meta-this-module-does-not-exist')).code, 2);
  assert.equal((await check('registry', '--bogus')).code, 2);
});
