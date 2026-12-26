// Shared by the two scenarios of this module: e2e.play.mjs (today's ring) and e2e.rings.play.mjs (every other ring).
export const base = '/f/word-anemone';
export const LETTERS = 'button[aria-label$=", petal"], button[aria-label$=", heart letter"]';
export const NOISE = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to load resource/];

/** The petals sway for ever, so the usual wait for a button to hold still would never end: hence `force`. */
export const spell = async (page, word) => {
  // A forced tap would land on a dialog that is still on its way out.
  await page.waitForFunction(() => !document.querySelector('[role="dialog"], .oh-overlay'), null, { timeout: 30_000 });
  for (const ch of word.toUpperCase()) {
    await page.locator(`button[aria-label="${ch}, petal"], button[aria-label="${ch}, heart letter"]`).click({ force: true });
  }
  await page.waitForFunction((w) => document.querySelector('[data-testid="entry"]')?.textContent?.toLowerCase().includes(w), word.toLowerCase(), { timeout: 15_000 });
};
export const add = async (page, word) => {
  await spell(page, word);
  await page.getByTestId('add').click();
};
/** Many words, faster than any player: a hardware keyboard plays too. Done once the server has confirmed the last one. */
export const addAll = async (page, words) => {
  for (const word of words) {
    await page.keyboard.type(word);
    await page.keyboard.press('Enter');
  }
  await page.waitForFunction(() => !document.querySelector('.wan-chip[data-waiting]'), null, { timeout: 120_000 });
};
export const dev = (page, fn, arg) => page.evaluate(([f, x]) => window.__anemone[f](x), [fn, arg]);
/** The ring and its words are there, and no sheet is in the way. */
export const playable = async (page) => {
  await page.waitForFunction(() => (window.__anemone?.words(1).length ?? 0) > 0, null, { timeout: 90_000 });
  await page.waitForTimeout(600);
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 60_000 });
};
export const strip = (page) => page.getByTestId('found-strip');
export const button = (page, name) => page.getByRole('button', { name, exact: true });
export const clearEntry = (page) => button(page, 'Delete').click({ delay: 800 });
/** The visible half of a word toast; a hidden copy speaks to screen readers. */
export const toast = (page, text) => page.locator('.wpk-toast').filter({ hasText: text });
/** The first-visit sheet opens by itself, once. */
export const skipHowTo = async (page) => {
  const sheet = page.getByRole('dialog', { name: 'How to play' });
  await sheet.waitFor({ timeout: 60_000 });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
};
export const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
export const setTheme = (page, theme) => page.evaluate((t) => localStorage.setItem('oh.pref.theme', JSON.stringify(t)), theme);
/** Moves the whole Raft to another time zone: the only honest way to turn a day in a test. */
export const moveRaft = (page, zone, offsetMin) =>
  page.evaluate(async ([z, o]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.set('word-duo-kit.config', 'day', { v: 1, zone: z, offsetMin: o, rolloverHour: 4 });
    await db.flush();
  }, [zone, offsetMin]);
/** What the feed holds about the Anemone, and which results each member has reported for a ring. */
export const ledger = (page, ringKey) =>
  page.evaluate(async (key) => {
    const { db, now } = await import('/src/core/sdk/index.ts');
    const month = new Date(now()).toISOString().slice(0, 7);
    const feed = (await db.fetch(`core.activity.${month}`)).filter((d) => d.data.feature === 'word-anemone').map((d) => d.data.key).sort();
    const reported = (await db.fetch('word-anemone.me')).filter((d) => d.data.ring === key).map((d) => d.data.reported ?? null);
    return { feed, reported };
  }, ringKey);
