// Two real browsers against the local servers:  node src/core/sdk/dev/smoke.mjs
import assert from 'node:assert/strict';
import { acquireBrowserSlot } from '../../../../scripts/lib/harness.mjs';
import { launchBrowser } from '../../../../scripts/lib/pw.mjs';

const APP = 'http://127.0.0.1:5173';
const PAGE = '/src/core/sdk/dev/index.html';

const release = await acquireBrowserSlot('sdk smoke');
const browser = await launchBrowser();
try {
  const pair = await (await fetch('http://127.0.0.1:8787/api/dev/pair', { method: 'POST' })).json();
  const errors = [];
  // colleagues edit this tree while the test runs: swallow Vite's hot-reload socket so nothing reloads a page
  const quiet = (context) => context.routeWebSocket((url) => !url.pathname.startsWith('/api/'), () => {});
  const phone = async (token, name) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await quiet(context);
    const page = await context.newPage();
    page.setDefaultTimeout(90_000);
    page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
    page.on('console', (m) => {
      const offline = /ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/.test(m.text());
      if (['error', 'warning'].includes(m.type()) && !offline) errors.push(`${name}: ${m.text()}`);
    });
    await page.goto(`${APP}${PAGE}#devtoken=${token}`, { timeout: 120_000 });
    await page.getByText('online, 0 pending').waitFor();
    return { context, page };
  };
  const step = async (name, run) => {
    const at = Date.now();
    await run();
    console.log(`ok  ${name}  (${Date.now() - at} ms)`);
  };
  const list = (page) => page.locator('li').allTextContents();
  const until = async (what, test, ms = 20_000) => {
    const end = Date.now() + ms;
    while (!(await test())) {
      if (Date.now() > end) throw new Error(`timed out: ${what}`);
      await new Promise((r) => setTimeout(r, 25));
    }
  };

  const a = await phone(pair.a.token, 'A');
  const b = await phone(pair.b.token, 'B');

  await step('dev token is removed from the URL and kept per tab', async () => {
    assert.ok(!a.page.url().includes('devtoken'));
    assert.equal(await a.page.evaluate(() => localStorage.getItem('oh.token')), null);
  });
  await step('presence', async () => {
    await a.page.getByText(/Blake: online at \/src/).waitFor();
    await b.page.evaluate(() => window.sdk.setPresence({ typing: true }));
    await a.page.getByText('{"typing":true}').waitFor();
    await b.page.evaluate(() => window.sdk.setPresenceArea(['/src/core/'], 'bench'));
    await a.page.getByText('Blake: online at bench').waitFor();
    assert.equal(await a.page.evaluate(() => window.sdk.connection.get().online), true);
  });
  await step('a write reaches the other phone within a second', async () => {
    await a.page.getByRole('button', { name: 'Add' }).click();
    const at = Date.now();
    await until('B sees it', async () => (await list(b.page)).length === 1, 5_000);
    const took = Date.now() - at;
    console.log(`    ${took} ms`);
    assert.ok(took < 1_000, `took ${took} ms`);
  });
  await step('channel', async () => {
    await b.page.getByRole('button', { name: 'Say hello' }).click();
    await a.page.getByText('hello from Blake').waitFor();
  });
  await step('offline: writes show at once; back online both converge', async () => {
    await a.context.setOffline(true);
    await a.page.getByText(/^offline/).waitFor();
    await a.page.getByRole('button', { name: 'Add' }).click();
    for (let i = 0; i < 3; i++) await a.page.getByRole('button', { name: 'Count' }).click();
    for (let i = 0; i < 2; i++) await b.page.getByRole('button', { name: 'Count' }).click();
    await b.page.getByRole('button', { name: 'Add' }).click();
    assert.equal((await list(a.page)).length, 2);
    await a.page.getByText('offline, 4 pending').waitFor();
    const failed = await a.page.evaluate(() => window.sdk.db.update('core.bench', 'cas', () => ({ text: 'x' })).catch((e) => e.name));
    assert.equal(failed, 'OfflineError');
    await a.context.setOffline(false);
    await until('both have everything', async () => {
      const [x, y] = [await list(a.page), await list(b.page)];
      const counts = [await a.page.locator('#counter').textContent(), await b.page.locator('#counter').textContent()];
      return x.length === 3 && x.join() === y.join() && counts.join() === '5,5';
    });
  });
  await step('ten concurrent update() calls from both phones all count', async () => {
    const run = () => Promise.all(Array.from({ length: 5 }, () => window.sdk.db.update('core.bench-cas', 'x', (c) => ({ n: (c?.n ?? 0) + 1 }))));
    await Promise.all([a.page.evaluate(run), b.page.evaluate(run)]);
    await until('10', async () => (await a.page.evaluate(() => window.sdk.db.get('core.bench-cas', 'x')?.data.n)) === 10);
  });
  await step('a hundred collections load with a handful of requests', async () => {
    const reads = [];
    const note = (r) => r.url().includes('/api/docs') && reads.push(r.url());
    a.page.on('request', note);
    await a.page.evaluate(() => Promise.all(Array.from({ length: 100 }, (_, i) => window.sdk.db.load(`core.bench-many-${i}`))));
    a.page.off('request', note);
    assert.ok(reads.length <= 2, `${reads.length} requests`);
  });
  await step('photo: scaled down, shown', async () => {
    const data = await a.page.evaluate(async () => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [3000, 2000];
      const g = c.getContext('2d');
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `hsl(${i * 7} 70% 60%)`;
        g.fillRect((i % 20) * 150, Math.floor(i / 20) * 100, 150, 100);
      }
      return c.toDataURL('image/png').split(',')[1];
    });
    await a.page.getByLabel('Photo').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
    await until('image', () => a.page.evaluate(() => document.querySelector('#photo')?.naturalWidth === 1600));
    const bad = await a.page.evaluate(() => window.sdk.blobs.upload(new Blob(['hello'], { type: 'image/png' })).catch((e) => e.code));
    assert.equal(bad, 'invalid');
  });
  await a.page.screenshot({ path: '.shots/sdk/a.png' });
  await b.page.screenshot({ path: '.shots/sdk/b.png' });
  await step('reload without the API restores everything from the cache, queued writes included', async () => {
    const block = (route) => route.abort();
    await a.page.route('**/api/**', block);
    await a.page.routeWebSocket(/\/api\/ws/, (ws) => ws.close());
    await a.page.reload({ timeout: 120_000 });
    await until('cached list', async () => (await list(a.page)).length === 3);
    await a.page.getByRole('button', { name: 'Add' }).click();
    await a.page.getByText('offline, 1 pending').waitFor();
    await a.page.reload({ timeout: 120_000 });
    await a.page.getByText('offline, 1 pending').waitFor();
    assert.equal((await list(a.page)).length, 4);
  });
  await step('sign-out empties the device', async () => {
    await b.page.evaluate(() => window.sdk.session.signOut());
    await b.page.getByText('signed-out').waitFor();
    const left = await b.page.evaluate(async () => {
      let rows = 0;
      for (const { name } of await indexedDB.databases()) {
        rows += await new Promise((resolve) => {
          const open = indexedDB.open(name);
          open.onsuccess = () => {
            const req = open.result.transaction('kv').objectStore('kv').count();
            req.onsuccess = () => resolve(req.result);
          };
        });
      }
      return { rows, token: sessionStorage.getItem('oh.token'), session: sessionStorage.getItem('oh.session') };
    });
    assert.deepEqual(left, { rows: 0, token: null, session: null });
  });
  await step('create, join and link through the session API, in one page after another', async () => {
    const me = { name: 'Kit', color: '#0f766e', otter: { fur: '#8a5a3c', belly: '#f1dfc4' } };
    const code = await b.page.evaluate(async (m) => (await window.sdk.session.createSpace(m), (await window.sdk.session.invite()).code), me);
    const { inviter } = await b.page.evaluate((x) => window.sdk.session.peek(x), code);
    assert.equal(inviter.name, 'Kit');
    const key = 'ab'.repeat(32).slice(0, 48) + Date.now().toString(16).padStart(16, '0');
    await b.page.evaluate((k) => window.sdk.session.setRecoveryKey(k), key);
    assert.equal(await b.page.evaluate(() => window.sdk.session.get().recoveryKey), true);
    await b.page.getByText('Kit & nobody yet').waitFor();
    const context = await browser.newContext();
    await quiet(context);
    const c = await context.newPage();
    await c.goto(`${APP}${PAGE}`, { timeout: 120_000 });
    await c.getByText('signed-out').waitFor({ timeout: 60_000 });
    await c.evaluate(([x, m]) => window.sdk.session.joinSpace(x, { ...m, name: 'Lou' }), [code, me]);
    await b.page.getByText('Kit & Lou').waitFor();
    // sign out and straight back in as the same member: the local store must not block
    const link = await b.page.evaluate(async () => (await window.sdk.session.linkDevice()).code);
    await b.page.evaluate(async (x) => {
      await window.sdk.session.signOut();
      await window.sdk.session.claimDevice(x);
    }, link);
    await b.page.getByText('Kit & Lou').waitFor();
    // and once more with the Raft key
    await b.page.evaluate(async (k) => {
      await window.sdk.session.signOut();
      await window.sdk.session.redeemRecoveryKey(k);
    }, key);
    await b.page.getByText('Kit & Lou').waitFor();
    await b.page.getByRole('button', { name: 'Add' }).click();
    await until('Lou sees it', async () => (await list(c)).length === 1);
    await c.evaluate(() => window.sdk.session.deleteSpace());
    await b.page.getByText('signed-out').waitFor();
  });
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
  await release();
}
