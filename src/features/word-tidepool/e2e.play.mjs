// Two phones at the Tidepool: practice (also offline), a ghost race with a reload, a live race, and one shared net.
export const timeout = 900;

export default async function ({ a, b, pair, shot, step, expect, open, reload, ready }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const tid = (page, id) => page.getByTestId(id);
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
  const raw = async (page) => Number(await tid(page, 'my-raw').textContent());
  const path = (page) => new URL(page.url()).pathname.replace('/f/word-tidepool', '');
  /** Documents as this phone's own session reads them through the app's SDK. */
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const inbox = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes(text));

  const words = async (page, n) => {
    await page.waitForFunction(() => window.__tidepool !== undefined);
    return page.evaluate((k) => window.__tidepool.words(k), n);
  };
  const cell = (page, size, i) => page.getByRole('gridcell', { name: new RegExp(`^row ${Math.floor(i / size) + 1}, column ${(i % size) + 1},`) });
  const tap = async (page, cells, size = 4) => {
    for (const i of cells) await cell(page, size, i).click();
    await press(page, 'Net it');
  };
  const swipe = async (page, cells, size = 4) => {
    const at = [];
    for (const i of cells) {
      const r = await cell(page, size, i).boundingBox();
      at.push([r.x + r.width / 2, r.y + r.height / 2]);
    }
    await page.mouse.move(...at[0]);
    await page.mouse.down();
    for (const [x, y] of at.slice(1)) await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.up();
  };
  const inNet = (page, word) => expect(page.getByRole('region', { name: 'Found words' }).getByText(word, { exact: false }).first()).toBeVisible();
  const letters = (page) => page.locator('[data-testid="pool-grid"] [role="gridcell"]').evaluateAll((l) => l.map((c) => c.getAttribute('aria-label')));
  const playing = (page) => expect(page.getByRole('button', { name: "I'm done" })).toBeEnabled({ timeout: 15000 });
  const finish = async (page) => {
    await press(page, "I'm done");
    await page.getByRole('dialog').getByRole('button', { name: "I'm done" }).click();
  };
  const choose = async (page, ...options) => {
    for (const o of options) await page.getByRole('radio', { name: o, exact: true }).or(page.getByRole('tab', { name: o, exact: true })).click();
  };

  await step('the first visit explains the game, then the lobby is calm and empty', async () => {
    for (const page of [a, b]) {
      await expect(page.getByText('How the Tidepool works')).toBeVisible();
      if (page === a) await shot('how-to', { only: 'a' });
      await page.getByRole('dialog').getByRole('button').last().click();
      await expect(page.getByText('The pool is still. Stir it up.')).toBeVisible();
    }
  });
  await shot('lobby-empty');

  await step('A practises with the network off: swipe, tap, repeat, unknown word, result', async () => {
    await press(a, 'Practise');
    await a.context().setOffline(true);
    await press(a, 'Start');
    await playing(a);
    const [w1, w2] = await words(a, 2);
    await swipe(a, w1.path);
    await inNet(a, w1.word);
    await tap(a, w2.path);
    await inNet(a, w2.word);
    const before = await raw(a);
    expect(before).toBeGreaterThan(0);
    await tap(a, w1.path);
    await expect(a.getByText("Already in the net.").first()).toBeVisible();
    expect(await raw(a)).toBe(before);
    await shot('practice', { only: 'a' });
    await finish(a);
    await expect(tid(a, 'practice-result')).toBeVisible();
    await expect(tid(a, 'got-away')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('practice-result', { only: 'a', fullPage: true });
    await a.context().setOffline(false);
    expect(await docs(a, 'word-tidepool.sets')).toHaveLength(0);
  });

  let setId;
  let caught;
  let boardA;
  await step('A fills a pool, starts, and a reload keeps the words and the clock', async () => {
    await open(a, '/new');
    await choose(a, 'Pool', 'Clash', 'Ghost', 'Single pool');
    await shot('setup', { only: 'a' });
    await press(a, 'Fill the pool');
    await expect(tid(a, 'curtain')).toBeVisible();
    await shot('curtain', { only: 'a' });
    await press(a, 'Start');
    await playing(a);
    setId = path(a).split('/')[2];
    boardA = await letters(a);
    caught = await words(a, 5);
    for (const w of caught.slice(0, 2)) await tap(a, w.path);
    const before = await raw(a);
    await reload(a);
    await playing(a);
    expect(await raw(a)).toBe(before);
    await inNet(a, caught[0].word);
    const left = await a.getByRole('timer').first().textContent();
    expect(left).toMatch(/[01]:\d\d/);
    expect(left).not.toContain('2:00');
    await tap(a, caught[2].path);
    await shot('play-pace', { only: 'a' });
    await finish(a);
  });

  await step('A sees only their own list; B has a card and one notice', async () => {
    await expect(tid(a, 'sealed')).toBeVisible();
    await expect(tid(a, 'my-words')).toContainText(caught[2].word);
    await expect(tid(a, 'got-away')).toHaveCount(0);
    await expect(tid(b, 'card-ghost')).toContainText(`${A} left a ghost`, { timeout: 5000 });
    await expect.poll(async () => (await inbox(b, 'left a ghost in the Tidepool')).length).toBe(1);
  });
  await shot('sealed-and-ghost-card');

  await step('B races the ghost on the very same letters', async () => {
    await press(b, 'Race it');
    await expect(b.getByText(`${A}'s ghost is waiting`)).toBeVisible();
    await press(b, 'Start');
    await playing(b);
    expect(await letters(b)).toEqual(boardA);
    await expect(tid(b, 'ghost-row')).toBeVisible();
    for (const w of caught.slice(1, 4)) await tap(b, w.path);
    await b.waitForTimeout(500);
    await shot('play-ghost', { only: 'b' });
    await finish(b);
    await expect(tid(b, 'reel')).toBeVisible();
    await b.waitForTimeout(900);
    await shot('reel');
  });

  await step('both phones agree on the clash', async () => {
    const score = (l) => ({ 3: 1, 4: 2, 5: 4, 6: 6, 7: 9, 8: 13 })[l];
    for (const page of [a, b]) {
      await expect(tid(page, 'result')).toBeVisible({ timeout: 15000 });
      for (const w of caught.slice(1, 3)) await expect(tid(page, 'shared')).toContainText(w.word);
      await expect(tid(page, 'shared').getByRole('button')).toHaveCount(2);
    }
    const mine = score(caught[0].word.length);
    const theirs = score(caught[3].word.length);
    await expect(a.getByText(`2 words clashed. You ${mine}, ${B} ${theirs}.`)).toBeAttached();
    await expect(b.getByText(`2 words clashed. You ${theirs}, ${A} ${mine}.`)).toBeAttached();
    await a.waitForTimeout(1600);
  });
  await shot('result');
  await shot('result-full', { only: 'b', fullPage: true });
  await step('any word on the page can be seen on the board', async () => {
    const chip = tid(b, 'shared').getByRole('button').first();
    await chip.click();
    await expect(tid(b, 'word-peek')).toBeVisible();
    await b.waitForTimeout(1200);
    await shot('word-peek', { only: 'b' });
    await press(b, 'Put the board away');
    await expect(tid(b, 'word-peek')).toHaveCount(0);
  });

  await step('the result is written once, and a reload repeats nothing', async () => {
    const feedOf = async () => (await docs(a, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('Results are in')).length;
    await expect.poll(async () => (await docs(a, 'word-tidepool.sets'))[0]?.data.status).toBe('done');
    await expect.poll(async () => (await docs(a, 'word-tidepool.runs')).filter((d) => d.data.reported).length).toBe(2);
    const stats = JSON.stringify((await docs(a, 'word-tidepool.records')).map((d) => [d.id, d.data.words]).sort());
    await reload(a);
    await expect(tid(a, 'result')).toBeVisible();
    await expect(tid(a, 'reel')).toHaveCount(0);
    await a.waitForTimeout(1500);
    expect(JSON.stringify((await docs(a, 'word-tidepool.records')).map((d) => [d.id, d.data.words]).sort())).toBe(stats);
    expect(await feedOf()).toBeLessThanOrEqual(1);
  });

  await step('a live Echo pool: both ready, one start, scores but no words', async () => {
    await open(a, '/new');
    await choose(a, 'Pool', 'Echo', 'Live', 'Single pool');
    await press(a, 'Fill the pool');
    await expect(a.getByRole('button', { name: "I'm ready" })).toBeVisible({ timeout: 15000 });
    await open(b, '/');
    await expect(b.getByText(`${A} is waiting at the pool`)).toBeVisible({ timeout: 10000 });
    await shot('live-lobby');
    await press(b, 'Join');
    await expect(b.getByRole('button', { name: "I'm ready" })).toBeVisible({ timeout: 15000 });
    await press(a, "I'm ready");
    await press(b, "I'm ready");
    await Promise.all([playing(a), playing(b)]);
    const id = path(a).split('/')[2];
    const runs = (await docs(a, 'word-tidepool.runs')).filter((d) => d.id.startsWith(id));
    expect(runs).toHaveLength(2);
    expect(runs[0].data.startedAt).toBe(runs[1].data.startedAt);
    const three = await words(a, 3);
    for (const w of three.slice(0, 2)) await tap(a, w.path);
    for (const w of three.slice(1, 3)) await tap(b, w.path);
    const [ra, rb] = [await raw(a), await raw(b)];
    await expect(tid(b, 'their-raw')).toHaveText(String(ra));
    await expect(tid(a, 'their-raw')).toHaveText(String(rb));
    await shot('live-play');
  });
  await step('time runs out and both reveals open by themselves', async () => {
    await a.waitForTimeout(90000);
    await expect(a.getByRole('timer').first()).toContainText(/0:0\d|^\D*\d\D*$/, { timeout: 40000 });
    await shot('last-seconds');
    for (const page of [a, b]) await expect(tid(page, 'result')).toBeVisible({ timeout: 30000 });
    await expect(a.getByText(/^1 words echoed/)).toBeAttached();
    await a.waitForTimeout(1500);
  });
  await shot('echo-result');

  let poolId;
  await step('one shared net: B sees what A nets, and a word belongs to one of them', async () => {
    await open(a, '/new');
    await choose(a, 'Pool', 'Clear the Pool');
    await press(a, 'Fill the pool');
    await press(a, 'Dive in');
    poolId = path(a).split('/')[2];
    await open(b, `/coop/${poolId}`);
    await shot('coop-curtain', { only: 'b' });
    await press(b, 'Dive in');
    for (const page of [a, b]) await playing(page);
    const list = await words(a, 4);
    await tap(a, list[0].path);
    await inNet(b, list[0].word);
    // Both hold the same word and let go together.
    for (const i of list[1].path) await Promise.all([cell(a, 4, i).click(), cell(b, 4, i).click()]);
    await Promise.all([press(a, 'Net it'), press(b, 'Net it')]);
    await expect.poll(async () => (await docs(a, `word-tidepool.found.${poolId}`)).length).toBe(2);
    const twice = (await docs(b, `word-tidepool.found.${poolId}`)).filter((d) => d.id === list[1].word);
    expect(twice).toHaveLength(1);
    await tap(b, list[2].path);
    await inNet(a, list[2].word);
    await expect(a.getByText(`${B} is in the pool`)).toBeVisible();
    await shot('coop');
  });
  await step('the dive clock stands still ashore, and both surfacing closes the pool', async () => {
    await press(a, 'Surface');
    await expect(tid(a, 'card-coop')).toBeVisible();
    const spent = async () => (await docs(a, 'word-tidepool.dips')).find((d) => d.id === `${poolId}.${pair.a.memberId ?? ''}`)?.data.spentMs ?? (await docs(a, 'word-tidepool.dips'))[0].data.spentMs;
    await a.waitForTimeout(500);
    await shot('lobby-coop', { only: 'a' });
    const before = await tid(a, 'card-coop').textContent();
    await a.waitForTimeout(3000);
    expect(await tid(a, 'card-coop').textContent()).toBe(before);
    expect(typeof (await spent())).toBe('number');
    await press(a, 'Dip in');
    await press(a, 'Dive in');
    await playing(a);
    await finish(a);
    await expect(tid(a, 'coop-result')).toHaveAttribute('data-closed', 'false');
    await expect(a.getByText(`${B} still has`)).toBeVisible();
    await shot('coop-waiting', { only: 'a' });
    await finish(b);
    for (const page of [a, b]) await expect(tid(page, 'coop-result')).toHaveAttribute('data-closed', 'true', { timeout: 10000 });
    await expect.poll(async () => (await docs(a, `word-tidepool.found.${poolId}`)).length).toBe(0);
  });
  await shot('coop-result', { fullPage: true });

  await step('the lobby remembers it all', async () => {
    for (const page of [a, b]) {
      await open(page, '/');
      await ready(page);
      await expect(page.getByRole('heading', { name: 'Lately' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Records' })).toBeVisible();
    }
  });
  await shot('lobby-full', { fullPage: true });
}
