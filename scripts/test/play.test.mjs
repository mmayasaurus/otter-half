// End-to-end tests of the two-phone harness (scripts/play.mjs, scripts/shot.mjs) against the fake app in
// helpers/fake-app.mjs, so they do not depend on the real shell, SDK or Worker.   node --test scripts/test/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { acquireBrowserSlot } from '../lib/harness.mjs';
import { ROOT, rmrf, run, uniqueTag } from '../lib/util.mjs';
import { startFakeApp } from './helpers/fake-app.mjs';

const TAG = `tooling-${uniqueTag()}`;
const SCENARIOS = path.join(ROOT, '.tmp', `review-${TAG}`);
const SHOTS = path.join(ROOT, '.shots', `review-${TAG}`);
const LOCKS = path.join(ROOT, '.tmp', 'tooling', `locks-${TAG}`);
let fake;
let release;

function scenario(name, body) {
  fs.mkdirSync(SCENARIOS, { recursive: true });
  const file = path.join(SCENARIOS, `${name}.play.mjs`);
  fs.writeFileSync(file, `export const route = '/f/fake-demo';\n${body}\n`);
  return file;
}

async function play(file, extraArgs = [], env = {}) {
  const res = await run(process.execPath, [path.join(ROOT, 'scripts', 'play.mjs'), 'scripts', '--file', file, ...extraArgs], {
    cwd: ROOT,
    env: { NO_COLOR: '1', OTTER_BASE_URL: fake.url, OTTER_API_URL: fake.url, OH_PLAY_LOCK_DIR: LOCKS, ...env },
    timeoutMs: 300_000,
  });
  return { code: res.code, out: res.output, ms: res.ms };
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG', `${file} is a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const PASSING = `
export default async function ({ a, b, shot, step, expect, open, reload, pair, baseUrl, id, route }) {
  await step('both phones are signed in as the two partners', async () => {
    await expect(a.getByText('Signed in as Alex with Sam')).toBeVisible();
    await expect(b.getByText('Signed in as Sam with Alex')).toBeVisible();
    await expect(a.getByText('touch:true dpr:')).toBeVisible();
    expect(pair.a.token).toBeTruthy();
    expect(pair.b.name).toBe('Sam');
    expect(baseUrl.startsWith('http://127.0.0.1:')).toBe(true);
    expect(route).toBe('/f/fake-demo');
  });
  await shot('signed in');
  await step('A taps twice, B sees the count', async () => {
    await a.getByRole('button', { name: 'Tap' }).tap();
    await a.getByRole('button', { name: 'Tap' }).tap();
    await expect(b.getByLabel('Tap count')).toHaveText('2');
  });
  await step('B adds an item, A sees it; nested steps work', async () => {
    await step('B types and adds', async () => {
      await b.getByLabel('Item', { exact: true }).fill('Oat milk');
      await b.getByRole('button', { name: 'Add item' }).tap();
    });
    await expect(a.getByRole('listitem')).toHaveCount(1);
    await expect(a.getByRole('list', { name: 'Items' })).toContainText('Oat milk');
    await expect(a.getByText('Never there')).toBeHidden();
    await expect(a.getByText('Never there')).not.toBeVisible();
  });
  await step('reload and deep-link resume', async () => {
    await reload(a);
    await expect(a.getByLabel('Tap count')).toHaveText('2');
    await open(b, '/list/abc');
    await expect(b.getByText('Path: /f/fake-demo/list/abc')).toBeVisible();
    await expect(b.getByRole('listitem')).toHaveText('Oat milk');
  });
  await shot('after', { only: 'b' });
}`;

before(async () => {
  release = await acquireBrowserSlot('tooling self-test');
  fake = await startFakeApp();
});
after(async () => {
  release?.();
  await fake?.close();
  rmrf(SCENARIOS);
  rmrf(SHOTS);
  rmrf(LOCKS);
});

test('a passing scenario: steps, shots, result.json, console logs', async () => {
  const res = await play(scenario('pass', PASSING));
  assert.equal(res.code, 0, res.out);
  assert.match(res.out, /ok {4}1\. both phones are signed in as the two partners/);
  assert.match(res.out, /· B types and adds/);
  assert.match(res.out, /ok {4}4\. reload and deep-link resume/);
  assert.match(res.out, /^PASS {2}scripts {2}4 steps/m);
  assert.match(res.out, new RegExp(`\\.shots/review-${TAG}/01-signed-in\\.png`));

  const both = pngSize(path.join(SHOTS, '01-signed-in.png'));
  assert.ok(both.width >= 390 * 2 + 16 * 3 && both.width < 900, `two phones side by side (${both.width}px wide)`);
  assert.ok(both.height > 844, 'room for the labels above the phones');
  const one = pngSize(path.join(SHOTS, '02-after.png'));
  assert.ok(one.width >= 390 + 32 && one.width < 500, 'only: "b" captures a single phone');

  const result = JSON.parse(fs.readFileSync(path.join(SHOTS, 'result.json'), 'utf8'));
  assert.equal(result.ok, true);
  assert.deepEqual(result.steps.map((s) => s.ok), [true, true, true, true]);
  assert.equal(result.shots.length, 2);
  assert.match(fs.readFileSync(path.join(SHOTS, 'console-a.log'), 'utf8'), /\[nav\] \/f\/fake-demo#devtoken=…/, 'the dev token is not written to logs');
  assert.ok(fs.existsSync(path.join(SHOTS, 'console-b.log')));
});

test('the built-in expect (used when Playwright ships none) runs the same scenario', async () => {
  const res = await play(scenario('pass-builtin', PASSING), [], { OH_EXPECT: 'builtin' });
  assert.equal(res.code, 0, res.out);
  assert.match(res.out, /^PASS {2}scripts {2}4 steps/m);
});

test('a failed expectation: exit 1, failure screenshot, console logs, later steps do not run', async () => {
  const file = scenario('fail-expect', `
export default async function ({ a, b, shot, step, expect }) {
  await step('fine', async () => { await expect(a.getByRole('button', { name: 'Tap' })).toBeVisible(); });
  await shot('before');
  await step('B waits for something that never comes', async () => {
    await expect(b.getByText('Kelp smoothie')).toBeVisible({ timeout: 600 });
  });
  await step('never reached', async () => {});
}`);
  for (const env of [{}, { OH_EXPECT: 'builtin' }]) {
    const res = await play(file, [], env);
    assert.equal(res.code, 1, res.out);
    assert.match(res.out, /FAIL {2}2\. B waits for something that never comes/);
    assert.match(res.out, /toBeVisible/);
    assert.match(res.out, /Kelp smoothie/);
    assert.doesNotMatch(res.out, /never reached/);
    assert.match(res.out, /^FAIL {2}scripts {2}1 of 2 steps passed/m);
    assert.match(res.out, /failure screenshot: .*FAIL-02-b-waits-for-something-that-never-comes\.png/);
    assert.match(res.out, /console logs: .*console-a\.log.*console-b\.log/);
    assert.ok(fs.existsSync(path.join(SHOTS, 'FAIL-02-b-waits-for-something-that-never-comes.png')));
    assert.ok(fs.existsSync(path.join(SHOTS, '01-before.png')));
    const result = JSON.parse(fs.readFileSync(path.join(SHOTS, 'result.json'), 'utf8'));
    assert.equal(result.ok, false);
    assert.equal(result.failure.step, 'B waits for something that never comes');
  }
});

test('console.error, an uncaught error and an external request each fail the run', async () => {
  const cases = [
    ['Log an error', /phone A console\.error: fake: something went wrong/],
    ['Throw', /phone A uncaught error: .*fake: uncaught boom/],
    ['Call the internet', /phone A external-request: request to an external URL: https:\/\/example\.com\/tracker\.js/],
  ];
  for (const [button, expected] of cases) {
    const res = await play(scenario(`problem-${button.replace(/\W+/g, '-').toLowerCase()}`, `
export default async function ({ a, step, expect }) {
  await step('A presses the misbehaving button', async () => {
    await a.getByRole('button', { name: ${JSON.stringify(button)} }).tap();
    await a.waitForTimeout(300);
  });
}`));
    assert.equal(res.code, 1, res.out);
    assert.match(res.out, /FAIL {2}1\. A presses the misbehaving button/);
    assert.match(res.out, expected);
  }
});

test('the allow-list hook lets expected errors through (static export and at run time)', async () => {
  const res = await play(scenario('allowed', `
export const allowErrors = [/something went wrong/];
export default async function ({ a, step, allowErrors }) {
  allowErrors('uncaught boom', (text) => text.includes('example.com'));
  await step('A presses every misbehaving button', async () => {
    await a.getByRole('button', { name: 'Log an error' }).tap();
    await a.getByRole('button', { name: 'Throw' }).tap();
    await a.getByRole('button', { name: 'Call the internet' }).tap();
    await a.waitForTimeout(300);
  });
}`));
  assert.equal(res.code, 0, res.out);
  assert.match(res.out, /01-final\.png/, 'a scenario without shot() still gets one screenshot');
  assert.match(fs.readFileSync(path.join(SHOTS, 'console-a.log'), 'utf8'), /\[error\] fake: something went wrong/);
});

test('an error after the last step still fails the run', async () => {
  const res = await play(scenario('late', `
export default async function ({ a, step }) {
  await step('fine', async () => {});
  await a.getByRole('button', { name: 'Log an error' }).tap();
  await a.waitForTimeout(200);
}`));
  assert.equal(res.code, 1, res.out);
  assert.match(res.out, /1 page problem outside any step/);
});

test('the overall budget stops a hanging scenario and the browser is closed', async () => {
  const res = await play(scenario('hang', `
export default async function ({ a, step }) {
  await step('A waits for ever', async () => { await a.waitForTimeout(600000); });
}`), ['--timeout', '5']);
  assert.equal(res.code, 1, res.out);
  assert.match(res.out, /exceeded its 5s budget during step "A waits for ever"/);
  assert.ok(res.ms < 120_000, `stopped promptly (${res.ms}ms)`);
  assert.ok(fs.readdirSync(SHOTS).some((n) => n.startsWith('FAIL-')), 'a failure screenshot was still taken');
});

test('--unpaired gives one phone; --w/--h, --theme and --hd reach the page', async () => {
  const res = await play(scenario('options', `
export default async function ({ a, b, step, expect, shot }) {
  await step('only A exists', async () => {
    expect(b).toBeNull();
    await expect(a.getByText('Signed in as Alex (waiting for a partner)')).toBeVisible();
    await expect(a.getByText('Viewport: 360x700 touch:true dpr:2')).toBeVisible();
    await expect(a.locator('body')).toHaveClass(/dark/);
  });
  await step('the theme is a starting value: what the page chooses later stays', async () => {
    const theme = () => a.evaluate(() => localStorage.getItem('oh.pref.theme'));
    expect(await theme()).toBe('"dark"');
    await a.evaluate(() => localStorage.setItem('oh.pref.theme', '"light"'));
    await a.reload();
    expect(await theme()).toBe('"light"');
  });
  await shot('solo');
}`), ['--unpaired', '--w', '360', '--h', '700', '--theme', 'dark', '--hd']);
  assert.equal(res.code, 0, res.out);
  assert.match(res.out, /1 phone 360x700 @2x, dark/);
  const size = pngSize(path.join(SHOTS, '01-solo.png'));
  assert.ok(size.width >= (360 + 32) * 2 && size.width < 500 * 2, `one phone at 2x (${size.width}px)`);
});

test('scenarios that cannot run exit with status 2', async () => {
  const missing = await play(path.join(SCENARIOS, 'does-not-exist.play.mjs'));
  assert.equal(missing.code, 2);
  assert.match(missing.out, /scenario file not found/);
  const noDefault = await play(scenario('no-default', 'export const nothing = 1;'));
  assert.equal(noDefault.code, 2);
  assert.match(noDefault.out, /must default-export an async function/);
  const syntax = await play(scenario('syntax', 'export default async function ( {'));
  assert.equal(syntax.code, 2);
  assert.match(syntax.out, /cannot load/);
  const usage = await run(process.execPath, [path.join(ROOT, 'scripts', 'play.mjs')], { cwd: ROOT });
  assert.equal(usage.code, 2);
});

test('runs queue behind the machine-wide limit and report their position', async () => {
  const file = scenario('slowish', `
export default async function ({ a, step }) {
  await step('A takes a moment', async () => { await a.waitForTimeout(1500); });
}`);
  const [first, second] = await Promise.all([
    play(file, [], { OH_PLAY_MAX: '1' }),
    new Promise((r) => setTimeout(r, 400)).then(() => play(file, [], { OH_PLAY_MAX: '1' })),
  ]);
  assert.equal(first.code, 0, first.out);
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /queued: position \d+ of \d+ waiting for one of 1 browser slots — running: /);
  assert.match(second.out, /got a browser slot after/);
});

test('shot.mjs: one phone at the exact viewport, --both, --full, and its defaults', async () => {
  const shot = (args) => run(process.execPath, [path.join(ROOT, 'scripts', 'shot.mjs'), ...args], { cwd: ROOT, env: { NO_COLOR: '1', OTTER_BASE_URL: fake.url, OTTER_API_URL: fake.url, OH_PLAY_LOCK_DIR: LOCKS }, timeoutMs: 240_000 });
  const out = path.join(SHOTS, 'single.png');
  const one = await shot(['/f/fake-demo/list/abc', '--as', 'b', '--theme', 'dark', '--w', '360', '--h', '640', '--out', out]);
  assert.equal(one.code, 0, one.output);
  assert.match(one.output, /as partner B \(Sam\), dark, 360x640/);
  assert.deepEqual(pngSize(out), { width: 360, height: 640 });

  const full = await shot(['/f/fake-demo', '--w', '360', '--h', '400', '--full', '--hd', '--out', out]);
  assert.equal(full.code, 0, full.output);
  const size = pngSize(out);
  assert.equal(size.width, 720);
  assert.ok(size.height > 800, `the full page is taller than the viewport (${size.height}px)`);

  const both = await shot(['/f/fake-demo', '--both', '--out', out]);
  assert.equal(both.code, 0, both.output);
  assert.ok(pngSize(out).width >= 390 * 2 + 48);

  const usage = await shot(['/f/fake-demo', '--as', 'c']);
  assert.equal(usage.code, 2);
});
