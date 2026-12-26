// The Pocket with 1,500 words in it: node scripts/play.mjs word-pocket --file src/features/word-pocket/e2e.many.play.mjs
import { card, closeHowTo, noSideScroll, visit } from './e2e.helpers.mjs';

export const timeout = 600;
const MANY = 1500;

export default async function ({ a, shot, step, expect, log }) {
  await step('1,500 words are found', async () => {
    const n = await a.evaluate(async (many) => {
      const { db, now, session } = await import('/src/core/sdk/index.ts');
      const kit = await import('/src/kits/word-kit/index.ts');
      const dict = await kit.loadDictionary('core');
      const words = dict.words(7).filter((word) => dict.isDeepFind(word)).slice(0, many);
      await kit.recordFind(words[0], 'word-tidepool');
      const { me } = session.get();
      // The other finds go in as the kit stores them, side by side: one by one they would take minutes.
      const [first] = (await db.fetch('word-kit.finds')).map((doc) => doc.data);
      const day = 86_400_000;
      for (let i = 1; i < words.length; i += 50) {
        await Promise.all(words.slice(i, i + 50).map((word, j) =>
          db.set('word-kit.finds', word, { ...first, word, foundBy: me.id, foundAt: now() - ((i + j) * day) / 10 })));
      }
      await db.flush();
      return words.length;
    }, MANY);
    expect(n).toBe(MANY);
    await expect.poll(() => a.getByRole('heading', { name: '1,500 words in the Pocket' }).count(), { timeout: 90_000 }).toBe(1);
  });

  await step('the list opens fast, grows without gaps and comes back to its place', async () => {
    await closeHowTo(a);
    await a.getByRole('dialog', { name: '1,000 words in the Pocket' }).waitFor({ timeout: 30_000 });
    await a.keyboard.press('Escape');
    await a.getByRole('dialog').waitFor({ state: 'hidden' });
    await visit(a, '/today');
    await a.getByRole('heading', { name: "Today's puzzles" }).waitFor();
    const ms = await a.evaluate(() => new Promise((resolve) => {
      const from = performance.now();
      const look = () => (document.querySelector('.wpo-item') ? requestAnimationFrame(() => resolve(performance.now() - from)) : requestAnimationFrame(look));
      document.querySelector('[role="tab"]').click();
      look();
    }));
    log(`first cards after ${Math.round(ms)} ms`);
    const cards = a.locator('.wpo-item');
    expect(await cards.count()).toBe(40);
    const scroll = (by) => a.evaluate((dy) => {
      let el = document.querySelector('.wpo-item');
      while (el && !(el.scrollHeight > el.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
      el.scrollTop += dy;
      const frame = el.getBoundingClientRect();
      const middle = document.elementFromPoint(frame.left + frame.width / 2, frame.top + frame.height * 0.6);
      return { top: el.scrollTop, end: el.scrollHeight - el.clientHeight, filled: Boolean(middle?.closest('.wpo-item, .wpo-heading, section')) };
    }, by);
    let gaps = 0;
    for (let i = 0; i < 40; i++) {
      const at = await scroll(500);
      await a.waitForTimeout(60);
      if (i > 2 && !at.filled) gaps++;
    }
    expect(gaps).toBe(0);
    expect(await cards.count()).toBeGreaterThan(120);
    expect(await noSideScroll(a)).toBe(true);
    await shot('many-scrolled', { only: 'a' });

    const word = await a.evaluate(() => {
      const mid = window.innerHeight * 0.6;
      return [...document.querySelectorAll('.wpo-item')].find((el) => el.getBoundingClientRect().top > mid - 120 && el.getBoundingClientRect().top < mid + 120)?.dataset.word;
    });
    const place = () => a.locator(`[data-word="${word}"]`).evaluate((el) => el.getBoundingClientRect().top);
    const before = await place();
    await card(a, word).click();
    await a.getByRole('heading', { name: 'Where it came from' }).waitFor();
    await a.getByRole('button', { name: 'Back', exact: true }).click();
    await a.locator(`[data-word="${word}"]`).waitFor();
    await a.waitForTimeout(600);
    const after = await place();
    log(`the card was at ${Math.round(before)} px and is at ${Math.round(after)} px`);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(844);
    await shot('many-back', { only: 'a' });
  });
}
