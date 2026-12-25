// Two phones, one lexicon: vouching, a deep-find race, an offline find and a sealed word.
// With --unpaired it checks the kit before the partner has joined instead.
export const timeout = 420;

const PROBE = '/src/kits/word-kit/e2e-probe.tsx';
const NOISE = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /Failed to load resource/];

async function openProbe(page) {
  await page.evaluate((path) => import(/* @vite-ignore */ path), PROBE);
  // A busy dev server can take a while to serve the word lists the first time.
  await page.getByTestId('word-kit-status').filter({ hasText: 'ready' }).waitFor({ timeout: 90_000 });
}

const cell = (page, name) => page.getByTestId(`word-kit-${name}`);
/** Calls a function of the kit on one phone. */
const call = (page, name, ...args) => page.evaluate(([fn, list]) => globalThis.__wordKit.kit[fn](...list), [name, args]);
/** ask, decide or remove, as the hook returns them. */
const lexicon = (page, name, ...args) => page.evaluate(([fn, list]) => globalThis.__wordKit.lexicon[fn](...list), [name, args]);
const check = (page, raw) => page.evaluate((word) => globalThis.__wordKit.kit.checkWord(globalThis.__wordKit.dict, word), raw);

export default async function ({ a, b, shot, step, expect, goto, pair, baseUrl, allowErrors }) {
  /** The Raft's documents in collections that start with `prefix`, straight from the server. */
  const docs = async (prefix) => {
    const response = await fetch(`${baseUrl}/api/export`, { headers: { Authorization: `Bearer ${pair.a.token}` } });
    expect(response.status).toBe(200);
    return (await response.json()).docs.filter((doc) => doc.coll.startsWith(prefix));
  };
  const about = (list, text) => list.filter((doc) => JSON.stringify(doc).includes(text));
  const A = pair.a.member.id;

  if (!b) {
    await step('before the partner joins, asking works and nobody is notified', async () => {
      await openProbe(a);
      expect(await lexicon(a, 'ask', 'yeet', 'word-tidepool')).toBe('asked');
      await expect(cell(a, 'mine')).toHaveText('yeet');
      await expect(cell(a, 'for-me')).toHaveText('none');
      expect(await call(a, 'recordFind', 'sposh', 'word-tidepool')).toEqual({ first: true, confirmed: true });
      await expect(cell(a, 'stats')).toHaveText('1 found, 1 mine, 0 theirs, 0 queued');
      await a.waitForTimeout(1500);
      expect(await docs('core.inbox')).toHaveLength(0);
    });
    await shot('unpaired');
    return;
  }

  const B = pair.b.member.id;

  await step('both phones load the same dictionary', async () => {
    await openProbe(a);
    await openProbe(b);
    const version = await cell(a, 'version').innerText();
    expect(version).toMatch(/^wk1-[0-9a-f]{8}-[0-9a-f]{8}$/);
    await expect(cell(b, 'version')).toHaveText(version);
  });

  await step('A asks about two words, B gets one notification', async () => {
    expect(await check(a, 'yeet')).toMatchObject({ ok: false, reason: 'unknown', canVouch: true });
    expect(await lexicon(a, 'ask', 'yeet', 'word-tidepool')).toBe('asked');
    await expect(cell(b, 'for-me')).toHaveText('yeet');
    await expect.poll(async () => (await docs('core.inbox')).length).toBe(1);
    expect(await lexicon(a, 'ask', 'zorp', 'word-tidepool')).toBe('asked');
    await expect(cell(b, 'for-me')).toHaveText('yeet zorp');
    await b.waitForTimeout(1500);
    const inbox = await docs('core.inbox');
    expect(inbox).toHaveLength(1);
    expect(JSON.stringify(inbox[0])).toContain('yeet');
    expect(await check(a, 'yeet')).toMatchObject({ ok: false, canVouch: false, vouch: 'asked' });
    expect(await lexicon(a, 'decide', 'yeet', 'vouched').catch((error) => String(error))).toContain('LexiconError');
  });
  await shot('asked');

  await step('B vouches, and the word counts on A without a reload', async () => {
    await lexicon(b, 'decide', 'yeet', 'vouched');
    await expect(cell(a, 'vouched')).toHaveText('yeet');
    expect(await a.evaluate(() => globalThis.__wordKit.dict.has('yeet'))).toBe(true);
    expect(await check(a, 'yeet')).toEqual({ ok: true, word: 'yeet', tier: 'lexicon', deepFind: false });
    const heard = await a.evaluate(() => globalThis.__wordKit.events.map((e) => [e.type, e.entry.word, e.byMe]));
    expect(heard).toContainEqual(['vouched', 'yeet', false]);
    await expect.poll(async () => about(await docs('core.activity.'), 'yeet').length).toBe(1);
    await expect.poll(async () => about(await docs('core.ledger.'), 'Vouched for a word').length).toBe(1);
    // zorp still waits, so the notification stays until it is decided as well.
    expect(await docs('core.inbox')).toHaveLength(1);
    await lexicon(b, 'decide', 'zorp', 'declined');
    await expect.poll(async () => (await docs('core.inbox')).length).toBe(0);
    expect(await check(a, 'zorp')).toMatchObject({ ok: false, canVouch: false, vouch: 'declined' });
  });
  await shot('vouched');

  await step('both record one deep find at the same moment: one of them was first', async () => {
    const results = await Promise.all([a, b].map((page) => call(page, 'recordFind', 'sposh', 'word-tidepool')));
    expect(results.every((result) => result.confirmed)).toBe(true);
    expect(results.filter((result) => result.first)).toHaveLength(1);
    const finder = results[0].first ? A : B;
    for (const page of [a, b]) await expect(cell(page, 'finds')).toHaveText(`sposh:${finder}`);
    await expect.poll(async () => about(await docs('core.ledger.'), 'Found a rare word').length).toBe(1);
    await a.waitForTimeout(1500);
    const [grant, ...others] = about(await docs('core.ledger.'), 'Found a rare word');
    expect(others).toEqual([]);
    expect(grant.data).toMatchObject({ by: finder, shells: 2, n: 1 });
  });

  await step('a find made offline reaches B after reconnecting', async () => {
    allowErrors(...NOISE);
    await a.context().setOffline(true);
    const started = Date.now();
    expect(await call(a, 'recordFind', 'zoaea', 'word-tidepool')).toEqual({ first: true, confirmed: false });
    expect(Date.now() - started).toBeLessThan(3000);
    expect(await call(a, 'isKnownFind', 'zoaea')).toBe(true);
    await expect(cell(a, 'stats')).toContainText('1 queued');
    await expect(cell(b, 'finds')).not.toContainText('zoaea');
    await shot('offline-find');
    await a.context().setOffline(false);
    await expect(cell(b, 'finds')).toContainText(`zoaea:${A}`, { timeout: 30_000 });
    await expect(cell(a, 'stats')).toContainText('0 queued');
  });

  await step('a queued find survives closing the app', async () => {
    await a.context().setOffline(true);
    expect(await call(a, 'recordFind', 'sika', 'word-tidepool')).toEqual({ first: true, confirmed: false });
    // The page is gone before the connection returns, so only what the phone stored can deliver the find.
    await a.goto('about:blank');
    await a.context().setOffline(false);
    await b.waitForTimeout(2000);
    await expect(cell(b, 'finds')).not.toContainText('sika');
    await goto(a, '/');
    await openProbe(a);
    await expect(cell(b, 'finds')).toContainText(`sika:${A}`, { timeout: 30_000 });
    await expect(cell(a, 'stats')).toContainText('3 found');
    await expect(cell(a, 'vouched')).toHaveText('yeet');
  });

  await step('a sealed word travels without its letters and still scores', async () => {
    const sealed = await call(a, 'sealWord', 'otter', 'round-1');
    expect(JSON.stringify(sealed)).not.toContain('otter');
    expect(await call(b, 'scoreSealed', sealed, 'total')).toEqual(await call(a, 'scoreGuess', 'otter', 'total'));
    expect(await call(b, 'matchesSealed', sealed, 'otter')).toBe(true);
    expect(await call(b, 'matchesSealed', sealed, 'total')).toBe(false);
  });

  await step('taking a word back removes it on both phones', async () => {
    await lexicon(a, 'remove', 'yeet');
    for (const page of [a, b]) await expect(cell(page, 'vouched')).toHaveText('none');
    expect(await check(b, 'yeet')).toMatchObject({ ok: false, reason: 'unknown', canVouch: true });
  });
  await shot('end');
}
