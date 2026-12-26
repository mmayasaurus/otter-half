// Shared by e2e.play.mjs (the everyday Pocket) and e2e.many.play.mjs (1,500 words).
export const NOISE = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /Failed to load resource/];

/** Goes to a screen of the Pocket the way a link inside the app does, without a reload. */
export const visit = (page, path) =>
  page.evaluate(async (to) => {
    const { go, link } = await import('/src/core/nav.ts');
    go(link('word-pocket', to));
  }, path);

/** Only games create finds: hand the kit the words as Tidepool (or `game`) would. */
export const find = (page, words, game = 'word-tidepool') =>
  page.evaluate(async ([list, from]) => {
    const kit = await import('/src/kits/word-kit/index.ts');
    await kit.loadDictionary('core');
    for (const word of list) await kit.recordFind(word, from);
  }, [words, game]);

/** The first `n` words that count as deep finds, `skip` left out. */
export const deepWords = (page, length, n, skip = []) =>
  page.evaluate(async ([size, many, not]) => {
    const kit = await import('/src/kits/word-kit/index.ts');
    const dict = await kit.loadDictionary('core');
    return dict.words(size).filter((word) => dict.isDeepFind(word) && !not.includes(word)).slice(0, many);
  }, [length, n, skip]);

export const docs = (page, name) =>
  page.evaluate(async (coll) => {
    const { db } = await import('/src/core/sdk/index.ts');
    return (await db.fetch(coll)).map((doc) => ({ id: doc.id, data: doc.data }));
  }, name);

const month = () => new Date().toISOString().slice(0, 7);
/** What the feed says about a module, oldest first. */
export const feed = async (page, has) => (await docs(page, `core.activity.${month()}`)).filter((doc) => JSON.stringify(doc.data).includes(has));
/** The grant paid under a key, if any. */
export const paid = async (page, key) => (await docs(page, 'core.grants')).map((doc) => doc.data).filter((grant) => grant.key === key);
/** Everything both phones were paid for first meanings. */
export const paidForLines = async (page) =>
  (await docs(page, `core.ledger.${month()}`)).map((doc) => doc.data).filter((line) => line.reason === 'Wrote a meaning').reduce((sum, line) => sum + line.shells, 0);

export const card = (page, word) => page.locator(`[data-word="${word}"]`).getByRole('button').first();
export const button = (page, name) => page.getByRole('button', { name, exact: true });
export const tab = (page, name) => page.getByRole('tab', { name });
export const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
export const flush = (page) => page.evaluate(async () => (await import('/src/core/sdk/index.ts')).db.flush());
export const closeHowTo = async (page) => {
  const sheet = page.getByRole('dialog', { name: 'How the Pocket works' });
  await sheet.waitFor({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
};
