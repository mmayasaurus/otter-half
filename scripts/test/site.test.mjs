// Tests of the private copy of the app that play.mjs, shot.mjs and play-all.mjs run on (scripts/lib/site.mjs).
// They build the real tree once, so they also show that a build survives whatever is half-written in it right now.
//   node --test scripts/test/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { ROOT, rmrf, run, uniqueTag } from '../lib/util.mjs';
import { openSite, scenarioTexts, siteEntries, siteScreens } from '../lib/site.mjs';

const TMP = path.join(ROOT, '.tmp', 'tooling', `site-${uniqueTag()}`);
const LOGIC = 'src/features/meta-harness-demo/logic.ts';
let site;

before(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  site = await openSite({ entries: [LOGIC] });
});
after(() => {
  site?.close();
  rmrf(TMP);
});

test('siteEntries: finds demo pages and source files a scenario names, and nothing that does not exist', () => {
  const texts = [`goto('/${LOGIC}'); import('/src/features/meta-harness-demo/nope.ts'); open('/f/us-lists')`];
  assert.deepEqual(siteEntries(null, texts), [LOGIC]);
  assert.deepEqual(siteEntries(null, ["import('http://127.0.0.1:5173/src/features/meta-harness-demo/logic.ts')"]), [LOGIC]);
  assert.deepEqual(siteEntries(null, ['/src/features/meta-harness-demo/dev/none.html']), []);
  const pattern = siteEntries(null, ['import(`/src/features/${id}/logic.ts`)']);
  assert.ok(pattern.includes(LOGIC), 'a template stands for every module that has the file');
  assert.ok(siteEntries(null, ['import(`/src/features/meta-harness-demo/${name}.ts`)']).every((f) => !f.includes('.test.')), 'tests are never part of it');
});

test('siteScreens: the module itself and the features its scenario names', () => {
  assert.deepEqual(siteScreens('src/features/meta-harness-demo', ["goto(a, '/f/us-chat')", 'not-a-feature']), ['meta-harness-demo', 'us-chat']);
  assert.deepEqual(siteScreens('src/core/ui', []), []);
});

test('a build is used again while the module is unchanged and built anew when it is not', async () => {
  // Its own folder is what is watched for changes, so nobody else's work can disturb this test.
  const own = path.relative(ROOT, TMP).split(path.sep).join('/');
  const watched = path.join(TMP, 'watched.ts');
  fs.writeFileSync(watched, 'export {};');
  const options = { entries: [LOGIC], screens: ['meta-harness-demo'], own };
  const first = await openSite(options);
  first.close();
  if (first.problems.length) return; // half-written files somewhere: such a build is never kept
  assert.equal(first.reused, undefined);
  const second = await openSite(options);
  assert.equal((await fetch(second.url)).status, 200);
  second.close();
  assert.ok(second.reused >= 0, 'the second run takes the build of the first');

  fs.writeFileSync(watched, 'export const changed = true;');
  fs.utimesSync(watched, new Date(), new Date(Date.now() + 5000));
  const third = await openSite(options);
  third.close();
  assert.equal(third.reused, undefined, 'a changed file means a new build');
});

test('scenarioTexts: follows relative imports once, also in a circle', () => {
  fs.writeFileSync(path.join(TMP, 'one.mjs'), "import './two.mjs';\nexport const first = 1;");
  fs.writeFileSync(path.join(TMP, 'two.mjs'), "import './one.mjs';\nexport const second = 2;");
  const texts = scenarioTexts(path.join(TMP, 'one.mjs'));
  assert.equal(texts.length, 2);
  assert.match(texts.join('\n'), /first[\s\S]*second/);
});

test('every app route answers with the app; a missing file is a 404, not the app', async () => {
  const get = async (p) => {
    const res = await fetch(`${site.url}${p}`);
    return { status: res.status, type: res.headers.get('content-type'), text: await res.text() };
  };
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.match(home.type, /text\/html/);
  assert.equal((await get('/f/us-lists/list/abc')).text, home.text);
  const script = home.text.match(/src="(\/[^"]+\.js)"/)?.[1];
  assert.ok(script, 'the page loads a built script');
  assert.match((await get(script)).type, /javascript/);
  assert.equal((await get('/src/core/nowhere.ts')).status, 404);
  assert.equal((await get('/..%2f..%2f..%2fpackage.json')).status, 404, 'nothing outside the copy is served');
});

test('a source file the scenario imports hands on the exports of the built module', async () => {
  const text = await (await fetch(`${site.url}/${LOGIC}`)).text();
  const file = text.match(/export \* from "(\/[^"]+)"/)?.[1];
  assert.ok(file, text.slice(0, 200));
  assert.equal((await fetch(`${site.url}${file}`)).status, 200);
});

test('OH_SITE=<url> shares a copy: no second build, same list of unfinished files', async () => {
  const code = `
    import { openSite } from ${JSON.stringify(path.join(ROOT, 'scripts/lib/site.mjs'))};
    const s = await openSite({ entries: ['src/whatever.ts'] });
    console.log(JSON.stringify({ url: s.url, shared: s.shared, ms: s.ms, problems: s.problems, args: s.browserArgs }));
    s.close();`;
  const res = await run(process.execPath, ['--input-type=module', '-e', code], { env: { OH_SITE: site.url }, timeoutMs: 60_000 });
  const got = JSON.parse(res.output.trim().split('\n').at(-1));
  assert.deepEqual(got, { url: site.url, shared: true, ms: 0, problems: site.problems, args: site.browserArgs });
  assert.equal((await fetch(site.url)).status, 200, 'closing a shared copy leaves it running');
});
