// Tests of the private copy of the app that play.mjs, shot.mjs and play-all.mjs run on (scripts/lib/site.mjs).
// They build the real tree once, so they also show that a build survives whatever is half-written in it right now.
//   node --test scripts/test/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { ROOT, rmrf, run, uniqueTag } from '../lib/util.mjs';
import { openSite, scenarioTexts, serve, siteEntries, siteScreens } from '../lib/site.mjs';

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

test('while the Worker restarts, reads and write batches wait for it; everything else is sent once', async () => {
  const seen = [];
  const failing = new Map(); // path -> how many plain-text 503s are still to come
  const worker = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    seen.push(`${req.method} ${req.url} ${body}`);
    const left = failing.get(req.url) ?? 0;
    if (left > 0) {
      failing.set(req.url, left - 1);
      res.writeHead(503, { 'content-type': 'text/plain' }).end('Your worker restarted mid-request.');
      return;
    }
    const real = req.url === '/api/push/key'; // the Worker's own refusal is an answer, not a restart
    res.writeHead(real ? 503 : 200, { 'content-type': 'application/json' }).end(JSON.stringify({ body }));
  });
  await new Promise((r) => worker.listen(0, '127.0.0.1', r));
  const own = await serve(TMP, {}, `http://127.0.0.1:${worker.address().port}`);
  const url = own.url;
  const ask = async (method, p, body) => {
    const res = await fetch(url + p, { method, body });
    return { status: res.status, text: await res.text(), sent: seen.filter((s) => s.startsWith(`${method} ${p} `)).length };
  };
  try {
    for (const p of ['/api/docs/query', '/api/docs/batch', '/api/me', '/api/spaces/join']) failing.set(p, 2);
    assert.deepEqual(await ask('POST', '/api/docs/query', 'q1'), { status: 200, text: '{"body":"q1"}', sent: 3 });
    assert.deepEqual(await ask('POST', '/api/docs/batch', 'b1'), { status: 200, text: '{"body":"b1"}', sent: 3 });
    assert.deepEqual(await ask('GET', '/api/me'), { status: 200, text: '{"body":""}', sent: 3 });
    const join = await ask('POST', '/api/spaces/join', 'j1');
    assert.deepEqual([join.status, join.sent], [503, 1], 'joining twice would not be the same');
    const key = await ask('GET', '/api/push/key');
    assert.deepEqual([key.status, key.sent], [503, 1]);
  } finally {
    own.close();
    worker.closeAllConnections();
    worker.close();
  }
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
