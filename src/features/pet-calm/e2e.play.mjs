// Two phones in Still Water. Everything here is private, so half of this script checks what the other phone
// does NOT show. The sessions run in real time: the app keeps time with the server, not with the page.
export const timeout = 900; // real sessions of 35 to 65 seconds, on a machine that is often busy

const VENT = 'zanzibar-lighthouse-pickle-4417';

export default async function play({ a, b, open, goto, reload, shot, step, expect, log, allowErrors }) {
  const slow = { timeout: 45_000 };
  const press = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click();
  const heading = (page, name) => page.getByRole('heading', { name, exact: true }).first();
  const careToast = (page) => page.getByRole('status', { name: 'Care logged' });
  const entries = (page) => page.locator('[data-entry]').evaluateAll((els) => els.map((el) => el.getAttribute('data-entry')));
  const at = (page) => page.evaluate(() => window.location.pathname + window.location.search);
  const seconds = (page, n) => page.waitForTimeout(n * 1000);

  // Everything the two pages send, for the privacy checks at the end.
  const sent = { a: [], b: [] };
  const listen = (page, box) => {
    page.on('request', (r) => box.push(`${r.url()} ${r.postData() ?? ''}`));
    page.on('websocket', (ws) => ws.on('framesent', (f) => box.push(String(f.payload))));
  };
  listen(a, sent.a);
  listen(b, sent.b);
  /** The care entries a phone wrote, once each, as they went over the wire. */
  const logged = (box) => {
    const found = new Map();
    const walk = (v) => {
      if (!v || typeof v !== 'object') return;
      if (typeof v.coll === 'string' && v.coll.startsWith('pet-cove-kit.care.') && v.data?.kind) found.set(v.id, { ...v.data, private: v.private === true });
      for (const child of Object.values(v)) walk(child);
    };
    for (const text of box) {
      if (!text.includes('pet-cove-kit.care.')) continue;
      const start = text.indexOf('{');
      if (start >= 0) walk(JSON.parse(text.slice(start)));
    }
    return [...found.values()];
  };
  // Toasts are gone after a few seconds, and a busy machine can look away for longer: each page keeps its own count.
  const watchToasts = () => {
    const seen = { float: 0, care: 0 };
    window.__seen = seen;
    const up = { float: false, care: false };
    const look = () => {
      const now = {
        float: Boolean(document.body?.textContent?.includes('Kept your earlier float.')),
        care: document.querySelector('[role="status"][aria-label="Care logged"]') !== null,
      };
      for (const key of ['float', 'care']) {
        if (now[key] && !up[key]) seen[key] += 1;
        up[key] = now[key];
      }
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true });
  };
  await a.addInitScript(watchToasts);
  await b.addInitScript(watchToasts);
  const seen = (page, key) => page.evaluate((k) => window.__seen?.[k] ?? -1, key);
  /** A care toast came up after `action`. */
  const celebrates = async (page, action) => {
    const before = await seen(page, 'care');
    await action();
    await expect.poll(() => seen(page, 'care'), slow).toBeGreaterThan(before);
  };

  const usual = ['even-tide', 'sense-sweep', 'unknot', 'long-ebb', 'double-sip', 'four-corners', 'lullaby-count', 'listen'];

  await step('the menu: eight tools, filters, the Lee, settings', async () => {
    for (const page of [a, b]) await open(page, '/'); // loads once more, now with the toast counter
    for (const page of [a, b]) {
      await expect(heading(page, 'Still Water')).toBeVisible(slow);
      expect(await entries(page)).toEqual(usual);
      await expect(page.getByText('For rough moments. Three quick things.')).toBeVisible();
    }
    await shot('menu', { fullPage: true });
    await press(a, 'Sleep');
    expect(await entries(a)).toEqual(['long-ebb', 'unknot', 'lullaby-count', 'listen']);
    await a.getByRole('radio', { name: 'Up to a minute' }).click();
    expect(await entries(a)).toEqual(['long-ebb', 'listen']);
    await press(a, 'All');
    await a.getByRole('radio', { name: 'Any', exact: true }).click();
    await press(a, 'Settings');
    await expect(a.getByText('In the Lee is always just you.')).toBeVisible(slow);
    await shot('settings', { only: 'a' });
    await press(a, 'Close');
    await press(b, 'In the Lee');
    await expect(b.locator('[data-lee-shelf] li')).toHaveCount(3);
    await expect(b.locator('[data-safety-line]')).toBeVisible();
    await shot('lee-expanded', { only: 'b' });
  });

  await step('deep links land where they say', async () => {
    const lands = [
      ['/?tool=breath', '/f/pet-calm/breath'],
      ['/?tool=breath&pattern=even-tide&seconds=170', '/f/pet-calm/breath/go?pattern=even-tide&seconds=180'],
      ['/?tool=release&stops=7', '/f/pet-calm/unknot?stops=7'],
      ['/?tool=sound&scape=drizzle', '/f/pet-calm/sound?scape=drizzle'],
    ];
    const visit = async (page, list) => {
      for (const [sub, want] of list) {
        await open(page, sub);
        await expect.poll(() => at(page), slow).toBe(want);
      }
    };
    await Promise.all([visit(a, lands.slice(1, 3).concat(lands.slice(0, 1))), visit(b, lands.slice(3))]);
    await expect(a.locator('[data-pattern]')).toHaveCount(5);
    await shot('patterns', { only: 'a', fullPage: true });
    await Promise.all([open(a, '/?tool=nonsense'), open(b, '/')]);
    await expect(heading(a, 'Still Water')).toBeVisible(slow);
  });

  await step('A sweeps the room while B unknots', async () => {
    await a.locator('[data-entry="sense-sweep"] button').click();
    await b.locator('[data-entry="unknot"] button').click();
    await expect(b.getByText('Skip any stop.', { exact: false })).toBeVisible(slow);
    await expect(a.getByRole('heading', { name: 'Five things you can see' })).toBeVisible(slow);
    await shot('sweep-and-unknot-setup');
    await press(b, 'Begin');
    const begun = Date.now();
    await expect(heading(b, 'Before the knots')).toBeVisible(slow);

    for (let i = 0; i < 3; i++) await press(a, 'Found one');
    await expect(a.locator('[data-pebble]')).toHaveCount(3);
    await shot('sweep-pebbles');
    for (let i = 0; i < 2; i++) await press(a, 'Found one');
    await expect(a.getByRole('heading', { name: 'Four things you can feel against you' })).toBeVisible(slow); // moved on by itself
    await press(a, 'Found one');
    await press(a, 'Swap');
    await expect(a.getByRole('heading', { name: 'Four things you can feel inside your body' })).toBeVisible();
    await expect(a.locator('[data-pebble]')).toHaveCount(1); // the pebble stays
    await press(a, 'Skip');
    await press(a, 'Back one tray');
    await expect(a.getByRole('heading', { name: 'Four things you can feel inside your body' })).toBeVisible();
    await press(a, 'Skip');
    for (let i = 0; i < 3; i++) await press(a, 'Found one');
    await expect(a.getByRole('heading', { name: 'Two things you can smell' })).toBeVisible(slow);
    await press(a, 'Skip');
    await press(a, 'Found one');
    await expect(heading(a, 'Five trays, one room')).toBeVisible(slow);

    await seconds(a, Math.max(0, 14 - (Date.now() - begun) / 1000));
    await shot('sweep-outro-and-unknot-stop');
    await seconds(a, Math.max(0, 38 - (Date.now() - begun) / 1000));
    await Promise.all([celebrates(a, () => press(a, 'Done')), celebrates(b, () => press(b, 'Finish here'))]);
    await shot('done', { settle: 0 });
    for (const page of [a, b]) await expect(page.locator('[data-done="counted"]')).toBeVisible(slow);
    await expect(a.getByText('Just you can see this.')).toBeVisible();
    await expect.poll(() => at(a), slow).toContain('&e=');
    expect(await at(b)).toContain('ref=unknot-4');
  });

  await step('each menu remembers its own session, and neither phone tells of the other', async () => {
    await press(a, 'Done');
    await press(b, 'Done');
    await expect(heading(a, 'Still Water')).toBeVisible(slow);
    await expect(heading(b, 'Still Water')).toBeVisible(slow);
    expect((await entries(a))[0]).toBe('sense-sweep');
    expect((await entries(b))[0]).toBe('unknot');
    await expect(b.locator('[data-entry="unknot"]')).toContainText('Last time: four stops');
    await expect(a.getByText('Last time: four stops')).toHaveCount(0);
    await shot('menus-after');
    const recents = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oh.pref.pet-calm.recents') ?? '[]').map((r) => r.entry));
    expect(await recents(a)).toEqual(['sense-sweep']);
    expect(await recents(b)).toEqual(['unknot']);
    await goto(b, '/');
    await seconds(b, 2);
    const home = await b.evaluate(() => document.body.innerText);
    for (const word of ['Sense Sweep', 'grounding', 'Five trays']) expect(home.toLowerCase()).not.toContain(word.toLowerCase());
    // Only a picture to look at: the check is the text above. The app's Home is drawn by another module and can be
    // too slow to capture on a crowded machine, so a missed picture is written down and does not stop the run.
    await shot('partner-home', { only: 'b' }).catch((err) => log(`no picture of Home: ${String(err.message).split('\n')[0]}`));
  });

  await step('A lets the tide take it; the words are nowhere afterwards', async () => {
    await open(a, '/?shelf=lee&from=pet-checkin');
    await expect(a.locator('[data-lee-shelf]')).toBeVisible(slow);
    await shot('lee-pinned', { only: 'a' });
    await a.locator('[data-lee-shelf]').getByRole('button', { name: /Let the tide take it/ }).click();
    const field = a.getByLabel('Write it here');
    await field.fill(`${VENT}\nand another line about nothing much`);
    await shot('tide-written', { only: 'a' });
    await press(a, 'Let it go');
    await expect(field).toHaveValue('');
    await shot('tide-going', { only: 'a', settle: 0 });
    await field.fill(`${VENT} again`);
    await celebrates(a, () => press(a, 'Back to the Lee'));
    await expect(a.locator('[data-lee-shelf]')).toBeVisible(slow);
    expect(await at(a)).toBe('/f/pet-calm/?shelf=lee&from=pet-checkin');
    await shot('tide-done', { only: 'a' });

    const kept = await a.evaluate(async () => {
      const found = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), location.href, JSON.stringify(history.state)];
      for (const { name } of await indexedDB.databases()) {
        const db = await new Promise((resolve, reject) => {
          const req = indexedDB.open(name);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        for (const store of db.objectStoreNames) {
          const all = await new Promise((resolve, reject) => {
            const req = db.transaction(store).objectStore(store).getAll();
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
          });
          found.push(JSON.stringify(all));
        }
        db.close();
      }
      return found.join('\n');
    });
    expect(kept.length).toBeGreaterThan(100);
    expect(kept).not.toContain(VENT);
    expect(sent.a.join('\n')).not.toContain(VENT);
    await expect.poll(() => logged(sent.a).at(-1)?.kind, slow).toBe('reflection');
    expect(logged(sent.a).at(-1)).toMatchObject({ share: 'me', refId: 'tide', private: true });
    await reload(a);
    await a.locator('[data-lee-shelf]').getByRole('button', { name: /Let the tide take it/ }).click();
    await expect(a.getByLabel('Write it here')).toHaveValue('');
  });

  await step('B breathes a whole minute; A is cut off in the middle and loses nothing', async () => {
    await open(b, '/?tool=breath&pattern=even-tide&seconds=170');
    await expect(b.getByRole('radio', { name: '3 min' })).toBeChecked(slow);
    await b.getByRole('radio', { name: '1 min' }).click();
    await expect.poll(() => at(b), slow).toContain('seconds=60');
    await open(a, '/?tool=breath&pattern=double-sip&seconds=60');
    await expect(a.getByRole('button', { name: 'Begin', exact: true })).toBeVisible(slow);
    await shot('breath-ready');
    const before = logged(sent.b).length;
    await press(a, 'Begin');
    const toasts = await seen(b, 'care');
    await press(b, 'Begin');
    for (const page of [a, b]) await page.locator('[data-pacer="breathing"]').waitFor(slow);
    await expect(b.getByRole('radio', { name: '3 min' })).toHaveCount(0, slow);
    await seconds(a, 6);
    await shot('breathing', { settle: 0 });
    await seconds(a, 36);
    await open(a, '/'); // a cold load: the page that was breathing is gone
    await expect.poll(() => seen(a, 'float'), slow).toBe(1);
    await expect.poll(() => seen(a, 'care'), slow).toBe(1);
    expect((await entries(a))[0]).toBe('double-sip');
    await shot('recovered', { only: 'a' });
    await reload(a);
    await seconds(a, 3);
    expect(await seen(a, 'float')).toBe(0); // once only
    expect(await seen(a, 'care')).toBe(0);

    await expect(b.locator('[data-done="counted"]')).toBeVisible({ timeout: 90_000 });
    await expect.poll(() => seen(b, 'care'), slow).toBe(toasts + 1);
    await shot('breath-done', { only: 'b', settle: 0 });
    const mine = logged(sent.b).slice(before);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ kind: 'breath', refId: 'even-tide', minutes: 1, share: 'me' });
    await expect(b.getByText(/^Breathe this with /)).toBeVisible();
    await b.getByRole('button', { name: 'More', exact: true }).click();
    await b.getByRole('menuitem', { name: 'Take it back' }).click();
    await expect(b.getByText('Taken back.', { exact: true })).toBeVisible(slow);
    await expect(careToast(b)).toHaveCount(0);
  });

  await step('a short float ends kindly and logs nothing', async () => {
    const before = logged(sent.b).length;
    await open(b, '/breath/go?pattern=even-tide&seconds=60&from=%2Ff%2Fpet-goals%2F%3Freturned%3Dabc');
    await press(b, 'Begin');
    await b.locator('[data-pacer="breathing"]').waitFor(slow);
    await seconds(b, 5);
    await press(b, 'Finish here');
    await expect(b.locator('[data-done="early"]')).toBeVisible(slow);
    await seconds(b, 2);
    expect(await seen(b, 'care')).toBe(0);
    await shot('early', { only: 'b' });
    expect(logged(sent.b)).toHaveLength(before);
    await press(b, 'Done'); // back to whoever sent me
    await expect.poll(() => at(b), slow).toContain('/f/pet-goals');
    await b.waitForLoadState('networkidle');
  });

  await step('pinning opens a prefilled goal and saves nothing', async () => {
    await open(b, '/done?tool=unknot&ref=unknot-7&stops=7');
    await press(b, /Pin as a goal/);
    await expect.poll(() => at(b), slow).toContain('/f/pet-goals/new?title=Unknot');
    await expect.poll(() => b.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Unknot')), slow).toBe(true);
    await shot('pin-as-a-goal', { only: 'b' });
  });

  await step('no signal: A takes one slow minute in the Lee while B listens to the swell', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await open(a, '/?shelf=lee');
    await a.context().setOffline(true);
    await a.locator('[data-lee-shelf]').getByRole('button', { name: /One slow minute/ }).click();
    await a.locator('[data-pacer="breathing"]').waitFor(slow); // nobody pressed Begin
    await expect(a.getByRole('radio')).toHaveCount(0);
    await expect(a.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);

    await open(b, '/?tool=sound');
    await press(b, 'Listen to Swell');
    await b.locator('[data-listening="true"]').waitFor(slow);
    const from = Date.now();
    await shot('lee-breath-and-listen', { settle: 0 });
    await seconds(a, 34);
    await celebrates(a, () => press(a, 'Finish here'));
    await expect(a.locator('[data-done="counted"]')).toBeVisible(slow);
    await expect(a.getByText('Just you can see this.')).toHaveCount(0);
    await expect(a.getByText('One more small thing?')).toHaveCount(0);
    // The strip that says "offline" lifts the footer; the toast must not end up on top of the buttons.
    await a.getByText(/^Offline\./).waitFor(slow);
    await expect
      .poll(async () => {
        const toast = await a.getByRole('status', { name: 'Care logged' }).boundingBox();
        const button = await a.getByRole('button', { name: 'Back to the Lee', exact: true }).boundingBox();
        return toast && button ? toast.y + toast.height <= button.y + 1 : 'toast or button missing';
      }, { timeout: 4000 })
      .toBe(true);
    await shot('lee-done-offline', { only: 'a' });
    const before = logged(sent.a).length;
    await a.context().setOffline(false);
    await expect.poll(() => logged(sent.a).length, { timeout: 60_000 }).toBe(before + 1);
    expect(logged(sent.a).at(-1)).toMatchObject({ kind: 'breath', refId: 'long-ebb', share: 'me' });
    await press(a, 'Back to the Lee');
    await expect(a.locator('[data-lee-shelf]')).toBeVisible(slow);

    await seconds(b, Math.max(0, 64 - (Date.now() - from) / 1000));
    await celebrates(b, () => press(b, 'Stop listening to Swell'));
    await shot('listened', { only: 'b', settle: 0 });
    await expect.poll(() => logged(sent.b).at(-1)?.kind, slow).toBe('sound');
  });

  await step('nothing of this module is ever written to the shared space', async () => {
    const all = [...sent.a, ...sent.b].join('\n');
    expect(all).not.toMatch(/"coll":"pet-calm\./);
    log(`${logged(sent.a).length} care entries from A, ${logged(sent.b).length} from B`);
  });
}
