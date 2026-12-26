// What the main scenario leaves out: best of three on a Lagoon, a clock that ran out unseen, banking, vouching, a phone
// that drops out of a live round, and the shared pool offline and calm. Partner B holds a 360 px phone in the dark.
//   node scripts/play.mjs word-tidepool --file src/features/word-tidepool/e2e-extras.play.mjs
// Documents are aged by hand where waiting is not an option.
export const timeout = 900;

export default async function ({ a, b, pair, shot, step, expect, open, allowErrors }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const tid = (page, id) => page.getByTestId(id);
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
  const path = (page) => new URL(page.url()).pathname.replace('/f/word-tidepool', '');
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const merge = (page, coll, id, patch) => page.evaluate(async ([c, i, p]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    await db.merge(c, i, p);
  }, [coll, id, patch]);
  const words = async (page, n) => {
    await page.waitForFunction(() => window.__tidepool !== undefined);
    return page.evaluate((k) => window.__tidepool.words(k), n);
  };
  const tap = async (page, cells, size) => {
    for (const i of cells) await page.getByRole('gridcell', { name: new RegExp(`^row ${Math.floor(i / size) + 1}, column ${(i % size) + 1},`) }).click();
    await press(page, 'Net it');
  };
  const playing = (page) => expect(page.getByRole('button', { name: "I'm done" })).toBeEnabled({ timeout: 20000 });
  const finish = async (page) => {
    await press(page, "I'm done");
    await page.getByRole('dialog').getByRole('button', { name: "I'm done" }).click();
  };
  const choose = async (page, ...options) => {
    for (const o of options) await page.getByRole('radio', { name: o, exact: true }).or(page.getByRole('tab', { name: o, exact: true })).click();
  };
  const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const narrow = async (page) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.emulateMedia({ colorScheme: 'dark' });
  };

  // Both phones start on the lobby, with the how-to sheet of a first visit in front of it.
  for (const p of [a, b]) await p.getByRole('button', { name: 'Got it' }).click();
  await narrow(b);
  let setId;
  await step('best of three on a Lagoon: boards unlock in order', async () => {
    await open(a, '/new');
    await choose(a, 'Lagoon', 'Clash', 'Ghost', 'Best of three');
    await press(a, 'Fill the pool');
    await press(a, 'Start');
    setId = path(a).split('/')[2];
    await playing(a);
    for (const w of await words(a, 2)) await tap(a, w.path, 5);
    await shot('lagoon', { only: 'a' });
    await finish(a);
    await expect(tid(a, 'sealed')).toBeVisible();
    // Straight on, while the first pool may still be saving: nothing pulls A back to it.
    await press(a, 'Next pool');
    await expect(tid(a, 'curtain')).toBeVisible();
    await a.waitForTimeout(4000);
    expect(path(a)).toBe(`/set/${setId}/b/2`);
    await press(a, 'Start');
    await playing(a);
    for (const w of await words(a, 1)) await tap(a, w.path, 5);
    await finish(a);
    await expect(tid(a, 'sealed')).toBeVisible();
    await open(b, `/set/${setId}`);
    await expect(tid(b, 'row-1')).toHaveAttribute('data-state', 'ready');
    await expect(tid(b, 'row-2')).toHaveAttribute('data-state', 'locked');
    await shot('hub dark 360', { only: 'b', fullPage: true });
    await open(b, `/set/${setId}/b/2`);
    await expect.poll(() => path(b)).toBe(`/set/${setId}`);
  });
  await step('B loses two and the set is decided; the third is for fun', async () => {
    for (const n of [1, 2]) {
      await open(b, `/set/${setId}/b/${n}`);
      await press(b, 'Start');
      await playing(b);
      // Start was below the fold; the clock is not.
      await expect(b.getByRole('timer')).toBeInViewport({ ratio: 1 });
      await shot(`lagoon dark 360 ${n}`, { only: 'b' });
      expect(await fits(b)).toBe(true);
      await finish(b);
      // Nothing in common makes a very short reel; it ends by itself.
      await expect(tid(b, 'result')).toBeVisible({ timeout: 20000 });
    }
    await shot('result dark 360', { only: 'b', fullPage: true });
    await press(b, 'Set result');
    await expect(tid(b, 'set-verdict')).toBeVisible();
    await expect(tid(b, 'row-3')).toContainText('Just for fun');
    await shot('hub decided', { only: 'b', fullPage: true });
    // The winner's phone tells the feed, once.
    await open(a, `/set/${setId}/b/1/result`);
    await expect(tid(a, 'result').or(tid(a, 'reel'))).toBeVisible();
    await open(a, `/set/${setId}/b/2/result`);
    await expect(tid(a, 'result')).toBeVisible({ timeout: 20000 });
    const feed = `core.activity.${new Date().toISOString().slice(0, 7)}`;
    await expect.poll(async () => (await docs(a, feed)).filter((d) => d.data.text.startsWith('won a Tidepool set 2–0')).length, { timeout: 45000 }).toBe(1);
  });

  await step('time ran out while the app was away: the saved words are sealed', async () => {
    await open(a, '/new');
    await choose(a, 'Pool', 'Clash', 'Ghost', 'Single pool');
    await press(a, 'Fill the pool');
    await press(a, 'Start');
    await playing(a);
    const id = path(a).split('/')[2];
    const [w] = await words(a, 1);
    await tap(a, w.path, 4);
    await open(a, '/');
    await expect(tid(a, 'card-playing')).toBeVisible();
    const run = (await docs(a, 'word-tidepool.runs')).find((d) => d.id.startsWith(id));
    await merge(a, 'word-tidepool.runs', run.id, { startedAt: run.data.startedAt - 200000, endsAt: run.data.endsAt - 200000 });
    await open(a, `/set/${id}/b/1`);
    await expect(tid(a, 'my-words')).toContainText(w.word, { timeout: 15000 });
    // Three days later it can be banked.
    await merge(a, 'word-tidepool.sets', id, { played: { [run.data.member]: { 1: Date.now() - 73 * 3600e3 } } });
    await open(a, `/set/${id}`);
    await press(a, 'Bank it as a solo run');
    await a.getByRole('dialog').getByRole('button', { name: 'Bank it' }).click();
    await expect(tid(a, 'lobby')).toBeVisible();
    await expect.poll(async () => (await docs(b, 'word-tidepool.sets')).find((d) => d.id === id)?.data.status).toBe('banked');
    await open(b, '/');
    await expect(tid(b, 'card-ghost')).toHaveCount(0);
  });

  await step('a seal cut short before the set heard of it is finished on the next visit', async () => {
    await open(a, '/new');
    await choose(a, 'Pool', 'Clash', 'Ghost', 'Single pool');
    await press(a, 'Fill the pool');
    await press(a, 'Start');
    await playing(a);
    const id = path(a).split('/')[2];
    await finish(a);
    await expect(tid(a, 'sealed')).toBeVisible();
    const setDoc = async () => (await docs(a, 'word-tidepool.sets')).find((d) => d.id === id);
    await expect.poll(async () => (await setDoc())?.data.played?.[pair.a.memberId]?.['1'] ?? null).not.toBeNull();
    await open(a, '/');
    // Take both marks away again, as if the app had closed right after the entry was sealed.
    await merge(a, 'word-tidepool.runs', `${id}.1.${pair.a.memberId}`, { submittedAt: null });
    await merge(a, 'word-tidepool.sets', id, { played: { [pair.a.memberId]: { 1: null } } });
    await expect(tid(a, 'card-playing')).toBeVisible();
    await tid(a, 'card-playing').getByRole('button').last().click();
    await expect(tid(a, 'sealed')).toBeVisible({ timeout: 20000 });
    await expect.poll(async () => (await setDoc())?.data.played?.[pair.a.memberId]?.['1'] ?? null).not.toBeNull();
  });

  await step('an unknown word goes to the partner, outside the round', async () => {
    await open(a, '/new');
    await choose(a, 'Pool', 'Clash', 'Live', 'Single pool');
    await press(a, 'Fill the pool');
    const ra = a.getByRole('button', { name: "I'm ready" });
    await expect(ra).toBeVisible({ timeout: 15000 });
    await open(b, path(a));
    await press(b, "I'm ready");
    await ra.click();
    await Promise.all([playing(a), playing(b)]);
    const ask = a.getByRole('button', { name: "That's a word!" });
    for (const line of [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15], [0, 4, 8, 12], [1, 5, 9, 13]]) {
      await tap(a, line, 4);
      // The offer is up for three and a half seconds: take it at once, or try the next line.
      if (await ask.click({ timeout: 1500 }).then(() => true, () => false)) break;
    }
    await shot('unknown', { only: 'a' });
    await a.getByRole('button', { name: `Ask ${B} to vouch` }).click();
    await a.getByRole('button', { name: 'Done', exact: true }).click();
    await b.waitForTimeout(1500);
    await expect(b.getByText(`${A} thinks this is a word`)).toHaveCount(0);
  });
  await step('B drops out of the live round; A goes on, and B comes back to the same clock', async () => {
    const id = path(a).split('/')[2];
    allowErrors(/ERR_|WebSocket/);
    await b.goto('about:blank');
    await expect(a.getByText(`${B} slipped out of sight`)).toBeVisible({ timeout: 60000 });
    await shot('dropped', { only: 'a' });
    await playing(a);
    await finish(a);
    await expect(tid(a, 'sealed')).toBeVisible();
    await expect(a.getByText('Words you asked for')).toBeVisible();
    await open(b, `/set/${id}/b/1`);
    // In time: the round goes on. Too late: this phone's draft is sealed without a word. Either way both see the reveal.
    const done = b.getByRole('button', { name: "I'm done" });
    await expect(done.or(tid(b, 'reel')).or(tid(b, 'result'))).toBeVisible({ timeout: 30000 });
    await shot('back', { only: 'b' });
    if (await done.isVisible()) await finish(b).catch(() => undefined);
    await expect(tid(b, 'result')).toBeVisible({ timeout: 30000 });
    await expect(tid(a, 'result')).toBeVisible({ timeout: 30000 });
  });

  await step('a shared pool: a word netted offline waits its turn, and calm water has no clock', async () => {
    // Out of the water, B gets to see the word A asked for.
    await open(b, '/');
    const round = async () => JSON.stringify((await docs(b, 'word-tidepool.sets')).filter((d) => d.data.result || d.data.boards).map((d) => [d.id, d.data.boards, d.data.result]).sort());
    const before = await round();
    await b.getByRole('button', { name: `${A} thinks this is a word` }).click();
    await b.getByRole('button', { name: /^Vouch for / }).scrollIntoViewIfNeeded();
    await shot('vouch inbox', { only: 'b' });
    await b.getByRole('button', { name: /^Vouch for / }).click();
    await expect(b.getByText(`${A} thinks this is a word`)).toHaveCount(0, { timeout: 20000 });
    // A finished round stays as it was.
    await open(b, '/');
    expect(await round()).toBe(before);
    await b.getByRole('button', { name: 'Tidepool settings' }).click();
    await b.getByRole('switch', { name: 'Calm mode' }).click();
    await b.keyboard.press('Escape');
    await open(a, '/new?style=coop');
    await press(a, 'Fill the pool');
    await press(a, 'Dive in');
    await playing(a);
    const id = path(a).split('/')[2];
    await open(b, `/coop/${id}`);
    await press(b, 'Wade in');
    await playing(b);
    await expect(b.getByText('Calm water, no clock')).toBeVisible();
    const list = await words(a, 3);
    await a.context().setOffline(true);
    await expect.poll(() => a.evaluate(() => navigator.onLine)).toBe(false);
    await tap(a, list[0].path, 4);
    await expect(a.getByText(/to be netted when you are back online/)).toBeVisible();
    await shot('offline claim', { only: 'a' });
    // The same word goes to B, who is online; the other one is A's alone.
    await tap(a, list[1].path, 4);
    await tap(b, list[0].path, 4);
    await expect.poll(async () => (await docs(b, `word-tidepool.found.${id}`)).length).toBe(1);
    await a.context().setOffline(false);
    await expect.poll(async () => (await docs(b, `word-tidepool.found.${id}`)).length, { timeout: 40000 }).toBe(2);
    const net = Object.fromEntries((await docs(b, `word-tidepool.found.${id}`)).map((d) => [d.id, d.data.by]));
    expect(net[list[0].word]).toBe(pair.b.memberId);
    expect(net[list[1].word]).toBe(pair.a.memberId);
    await expect(a.getByText(/to be netted when you are back online/)).toHaveCount(0);
    await shot('coop calm dark 360');
    expect(await fits(b)).toBe(true);
    // A is done and closes it, although B is still in the water.
    await finish(a);
    await press(a, 'Close the pool');
    await a.getByRole('dialog').getByRole('button', { name: 'Close the pool' }).click();
    for (const p of [a, b]) await expect(tid(p, 'coop-result')).toHaveAttribute('data-closed', 'true', { timeout: 20000 });
    await shot('coop closed by A');
  });
}
