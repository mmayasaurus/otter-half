// Two phones, one lexicon: vouching, a deep-find race, an offline find, a sealed word and a withdrawn ask, on the kit's own page.
// With --unpaired it checks the kit before the partner has joined instead.
export const route = '/src/kits/word-kit/dev/demo.html';
export const timeout = 420;

const list = (page, name) => page.getByRole('list', { name });
const finds = (page) => page.getByRole('group', { name: 'Finds' });
const field = (page) => page.getByRole('textbox', { name: 'Try a word' });
/** Calls a function of the kit on one phone. */
const call = (page, name, ...args) => page.evaluate(([fn, rest]) => globalThis.__wordKit.kit[fn](...rest), [name, args]);
const check = (page, raw) => page.evaluate((word) => globalThis.__wordKit.kit.checkWord(globalThis.__wordKit.dict, word), raw);

export default async function ({ a, b, shot, step, expect, goto, pair, baseUrl, allowErrors }) {
  /** The Raft's documents in collections that start with `prefix`, straight from the server. */
  const docs = async (prefix) => {
    const response = await fetch(`${baseUrl}/api/export`, { headers: { Authorization: `Bearer ${pair.a.token}` } });
    expect(response.status).toBe(200);
    return (await response.json()).docs.filter((doc) => doc.coll.startsWith(prefix));
  };
  const about = (all, text) => all.filter((doc) => JSON.stringify(doc).includes(text));
  // A busy machine can take a while to serve the word lists the first time.
  const loaded = (page) => expect(page.getByTestId('version')).toContainText('wk1-', { timeout: 90_000 });
  const askFor = async (page, word) => {
    await field(page).fill(word);
    await expect(page.getByRole('status').first()).toHaveText('Not in our dictionary');
    await page.getByRole('button', { name: 'Ask to vouch for' }).click();
    await expect(list(page, 'You asked')).toContainText(word);
  };

  if (!b) {
    await step('before the partner joins, asking works and nobody is notified', async () => {
      await loaded(a);
      await askFor(a, 'yeet');
      await expect(list(a, 'Waiting for your verdict')).toHaveCount(0);
      expect(await call(a, 'recordFind', 'sposh', 'word-tidepool')).toEqual({ first: true, confirmed: true });
      await expect(a.getByText('1 found, 1 mine, 0 theirs, 0 queued')).toBeVisible();
      await a.waitForTimeout(1500);
      expect(await docs('core.inbox')).toHaveLength(0);
    });
    await shot('unpaired');
    return;
  }

  const nameOf = { a: pair.a.name, b: pair.b.name };

  await step('both phones load the same dictionary', async () => {
    await loaded(a);
    await loaded(b);
    expect(await b.getByTestId('version').innerText()).toBe(await a.getByTestId('version').innerText());
  });

  await step('A asks about two words, B gets one notification', async () => {
    expect(await check(a, 'yeet')).toMatchObject({ ok: false, reason: 'unknown', canVouch: true });
    await askFor(a, 'yeet');
    await expect(list(b, 'Waiting for your verdict')).toContainText('yeet');
    await expect.poll(async () => (await docs('core.inbox')).length).toBe(1);
    await askFor(a, 'zorp');
    await expect(list(b, 'Waiting for your verdict').getByRole('listitem')).toHaveCount(2);
    await b.waitForTimeout(1500);
    const inbox = await docs('core.inbox');
    expect(inbox).toHaveLength(1);
    expect(JSON.stringify(inbox[0])).toContain('yeet');
    expect(await check(a, 'yeet')).toMatchObject({ ok: false, canVouch: false, vouch: 'asked' });
  });
  await shot('asked');

  await step('B vouches, and the word counts on A without a reload', async () => {
    const row = (word) => list(b, 'Waiting for your verdict').getByRole('listitem').filter({ hasText: word });
    await row('yeet').getByRole('button', { name: 'Vouch' }).click();
    await expect(list(a, 'Words of this Raft')).toContainText('yeet');
    expect(await a.evaluate(() => globalThis.__wordKit.dict.has('yeet'))).toBe(true);
    expect(await check(a, 'yeet')).toEqual({ ok: true, word: 'yeet', tier: 'lexicon', deepFind: false });
    const heard = await a.evaluate(() => globalThis.__wordKit.events.map((e) => [e.type, e.entry.word, e.byMe]));
    expect(heard).toContainEqual(['vouched', 'yeet', false]);
    await expect.poll(async () => about(await docs('core.activity.'), 'yeet').length).toBe(1);
    await expect.poll(async () => about(await docs('core.ledger.'), 'Vouched for a word').length).toBe(1);
    // zorp still waits, so the notification stays until it is decided as well.
    expect(await docs('core.inbox')).toHaveLength(1);
    await row('zorp').getByRole('button', { name: 'Not this time' }).click();
    await expect.poll(async () => (await docs('core.inbox')).length).toBe(0);
    await expect(a.getByText('Not this time. You can ask again after a day.')).toBeVisible();
    expect(await check(a, 'zorp')).toMatchObject({ ok: false, canVouch: false, vouch: 'declined' });
  });
  await shot('vouched');

  await step('both record one deep find at the same moment: one of them was first', async () => {
    const results = await Promise.all([a, b].map((page) => call(page, 'recordFind', 'sposh', 'word-tidepool')));
    expect(results.every((result) => result.confirmed)).toBe(true);
    expect(results.filter((result) => result.first)).toHaveLength(1);
    const winner = results[0].first ? 'a' : 'b';
    for (const page of [a, b]) await expect(finds(page)).toContainText(`Found by ${nameOf[winner]}`);
    await expect.poll(async () => about(await docs('core.ledger.'), 'Found a rare word').length).toBe(1);
    await a.waitForTimeout(1500);
    const [grant, ...others] = about(await docs('core.ledger.'), 'Found a rare word');
    expect(others).toEqual([]);
    expect(grant.data).toMatchObject({ by: pair[winner].memberId, shells: 2, n: 1 });
  });

  await step('a find made offline reaches B after reconnecting', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /Failed to load resource/);
    await a.context().setOffline(true);
    const started = Date.now();
    expect(await call(a, 'recordFind', 'zoaea', 'word-tidepool')).toEqual({ first: true, confirmed: false });
    expect(Date.now() - started).toBeLessThan(3000);
    expect(await call(a, 'isKnownFind', 'zoaea')).toBe(true);
    await expect(a.getByText('1 queued')).toBeVisible();
    await expect(finds(b)).not.toContainText('zoaea');
    await shot('offline-find');
    await a.context().setOffline(false);
    await expect(finds(b).getByText('zoaea')).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText('0 queued')).toBeVisible();
    expect((await docs('word-kit.finds')).find((doc) => doc.id === 'zoaea').data.foundBy).toBe(pair.a.memberId);
  });

  await step('a queued find survives closing the app', async () => {
    await a.context().setOffline(true);
    expect(await call(a, 'recordFind', 'sika', 'word-tidepool')).toEqual({ first: true, confirmed: false });
    // The page is gone before the connection returns, so only what the phone stored can deliver the find.
    await a.goto('about:blank');
    await a.context().setOffline(false);
    await b.waitForTimeout(2000);
    await expect(finds(b)).not.toContainText('sika');
    await goto(a, route);
    await loaded(a);
    await expect(finds(b).getByText('sika')).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText(/^3 found/)).toBeVisible();
    await expect(list(a, 'Words of this Raft')).toContainText('yeet');
  });

  await step('a sealed word travels without its letters and still scores', async () => {
    const sealed = await call(a, 'sealWord', 'otter', 'round-1');
    expect(JSON.stringify(sealed)).not.toContain('otter');
    expect(await call(b, 'scoreSealed', sealed, 'total')).toEqual(await call(a, 'scoreGuess', 'otter', 'total'));
    expect(await call(b, 'matchesSealed', sealed, 'otter')).toBe(true);
    expect(await call(b, 'matchesSealed', sealed, 'total')).toBe(false);
  });

  await step('taking a word back removes it on both phones', async () => {
    await list(a, 'Words of this Raft').getByRole('button', { name: 'Take back' }).click();
    for (const page of [a, b]) await expect(list(page, 'Words of this Raft')).toHaveCount(0);
    expect(await check(b, 'yeet')).toMatchObject({ ok: false, reason: 'unknown', canVouch: true });
  });
  await step('B withdraws an ask, and its notice leaves the inbox of A', async () => {
    await askFor(b, 'flumpy');
    await expect(list(a, 'Waiting for your verdict')).toContainText('flumpy');
    await expect.poll(async () => about(await docs('core.inbox'), 'flumpy').length).toBe(1);
    await list(b, 'You asked').getByRole('button', { name: 'Withdraw' }).click();
    await expect(list(a, 'Waiting for your verdict')).toHaveCount(0);
    await expect.poll(async () => (await docs('core.inbox')).length).toBe(0);
  });
  await field(a).fill('lantern');
  await field(b).fill('sposh');
  await shot('end');
}
