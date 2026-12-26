// Two phones: a sit-out and two comfort levels, a live best of five to the series card, a gauntlet with a wash-out, a
// reload and a last splash offline, sent sealed and answered by the other phone. The taps come from dev.autoplay.mjs,
// which plays what it sees on the screen.
import { autoplay, seen } from './dev.autoplay.mjs';

export const timeout = 900;
/** One step pulls the plug on purpose. */
export const allowErrors = [/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/];

const LONG = 90_000;

export default async function ({ a, b, pair, shot, step, expect, open, reload, log }) {
  const id = (page, name) => page.getByTestId(name);
  const see = (page, name, ms = LONG) => id(page, name).first().waitFor({ state: 'visible', timeout: ms });
  const text = (page, name) => id(page, name).first().innerText();
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const playing = (page, index) => page.waitForFunction((n) => window.__splash.seen.length > n, index, { timeout: LONG });
  /** The app goes to the background and comes back, as far as the page can tell. */
  const visibility = (page, state) => page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

  await step('A sits out Thumb Type and goes calm, B goes choppy; both see it', async () => {
    await autoplay(a, { pace: 260 });
    await autoplay(b, { pace: 620 });
    await see(a, 'sd-sitout');
    await id(a, 'sd-sitout').getByRole('button').click();
    await id(a, 'sd-sit-thumb-type').getByRole('switch').click();
    await shot('sit-outs', { only: 'a', settle: 700 });
    await a.keyboard.press('Escape');
    await expect(id(b, 'sd-sitout')).toContainText('Thumb Type');
    for (const [page, level] of [[a, 'calm'], [b, 'choppy']]) {
      await id(page, 'ak-comfort-row').getByRole('button').first().click();
      await id(page, `ak-comfort-${level}`).click();
      await page.keyboard.press('Escape');
      await expect(id(page, `ak-comfort-${level}`)).toHaveCount(0);
    }
    await shot('lobby', { settle: 900 });
  });

  await step('both ready up: the same splash under the same count, and each other\'s comfort', async () => {
    for (const page of [a, b]) {
      await expect(id(page, 'ak-mode-live')).toContainText(/around|in here/, { timeout: 40_000 });
      await id(page, 'ak-mode-live').click();
      await see(page, 'ak-ready');
    }
    await id(a, 'ak-ready').click();
    await id(b, 'ak-ready').click();
    await Promise.all([see(a, 'sd-intro'), see(b, 'sd-intro')]);
    const intro = async (page) => id(page, 'sd-intro').first().getAttribute('data-splash');
    expect(await intro(a)).toBe(await intro(b));
    for (const page of [a, b]) {
      await expect(id(page, 'sd-intro')).toContainText('Calm');
      await expect(id(page, 'sd-intro')).toContainText('Choppy');
    }
    await shot('live-intro', { settle: 0 });
  });

  let rounds = 0;
  await step('the series plays itself to the end, five seconds between splashes', async () => {
    await Promise.all([playing(a, 0), playing(b, 0)]);
    await a.waitForTimeout(3500);
    await shot('live-play', { settle: 0 });
    // Whoever is in first waits without a hint of the other's points.
    await Promise.race([see(a, 'sd-waiting'), see(b, 'sd-waiting'), see(a, 'sd-split')]);
    await shot('live-waiting', { settle: 0 });
    await Promise.all([see(a, 'sd-split'), see(b, 'sd-split')]);
    await a.waitForTimeout(1200);
    await shot('live-split', { settle: 0 });
    await Promise.all([see(a, 'sd-series', 400_000), see(b, 'sd-series', 400_000)]);
    const [one, two] = [await seen(a), await seen(b)];
    rounds = one.length;
    log(`splashes: ${one.join(', ')}`);
    expect(two).toEqual(one);
    expect(one).not.toContain('thumb-type');
    expect(one.length).toBeGreaterThanOrEqual(3);
    expect(one.length).toBeLessThanOrEqual(5);
    expect(await text(a, 'sd-series-line')).toBe(await text(b, 'sd-series-line'));
    await shot('live-series', { settle: 1200 });
  });

  await step('one series on both phones, one line in the feed', async () => {
    await expect.poll(async () => (await docs(a, 'arcade-splash-duels.series')).filter((d) => d.data.closed === 'finished').length, { timeout: 40_000 }).toBe(2);
    const halves = await docs(b, 'arcade-splash-duels.series');
    expect(new Set(halves.map((d) => d.data.sid)).size).toBe(1);
    expect(halves.map((d) => Object.keys(d.data.rounds).length)).toEqual([rounds, rounds]);
    for (const page of [a, b]) {
      const posts = (await docs(page, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes('best of five in Splash Duels'));
      expect(posts.length).toBe(1);
      await id(page, 'sd-done').click();
      await see(page, 'sd-recent');
    }
    expect(await text(a, 'sd-recent')).toContain(pair.b.name);
    await id(a, 'sd-recent-list').scrollIntoViewIfNeeded();
    await shot('recent');
  });

  await step('A\'s gauntlet: leaving mid-splash washes it out, a reload picks up at splash 2', async () => {
    await id(a, 'ak-mode-gauntlet').click();
    await see(a, 'sd-lineup');
    const before = (await seen(a)).length;
    await playing(a, before);
    await a.waitForTimeout(1200);
    await visibility(a, 'hidden');
    await visibility(a, 'visible');
    await see(a, 'ak-resume');
    await id(a, 'ak-resume').click();
    await expect(id(a, 'sd-intro')).toContainText('Washed out');
    await shot('washed-out', { only: 'a', settle: 100 });
    await see(a, 'sd-between');
    await shot('between', { only: 'a', settle: 700 });
    const [save] = await docs(a, 'arcade-splash-duels.saves');
    expect(save.data.done.length).toBe(1);
    expect((await docs(b, 'arcade-splash-duels.saves')).length).toBe(0);
    await reload(a);
    await see(a, 'sd-resume');
    await expect(id(a, 'sd-resume')).toContainText(save.data.done[0].points.toLocaleString());
    await shot('resume', { only: 'a' });
    await id(a, 'sd-carry-on').click();
  });

  await step('the last splash is played offline, and the result counts once', async () => {
    await playing(a, 1); // counted from the reload: this is splash 3
    await a.context().setOffline(true);
    await see(a, 'ak-results');
    await expect(id(a, 'sd-gauntlet-table').getByRole('row')).toHaveCount(3);
    await a.context().setOffline(false);
    await shot('results', { only: 'a', settle: 1500 });
    const rows = await id(a, 'sd-gauntlet-table').locator('td').allInnerTexts();
    const total = rows.reduce((n, t) => n + parseInt(t, 10), 0);
    await expect(id(a, 'ak-results')).toContainText(total.toLocaleString('en-US'));
  });

  await step('A sends it sealed; B sees no score and plays the same three', async () => {
    await expect(id(a, 'ak-challenge')).toBeEnabled({ timeout: 40_000 });
    await id(a, 'ak-challenge').click();
    await see(a, 'ak-style-blind');
    await id(a, 'ak-style-blind').click();
    await id(a, 'ak-send').click();
    await see(b, 'ak-challenges');
    const [challenge] = await docs(b, 'arcade-kit.challenges');
    await id(b, 'ak-challenges').getByRole('button').first().click();
    await see(b, 'sd-lineup');
    await shot('challenge', { settle: 100 });
    const before = (await seen(b)).length;
    await see(b, 'ak-results', 240_000);
    const [mine] = (await docs(a, 'arcade-kit.runs').catch(() => [])).filter((d) => d.data.seed === challenge.data.seed);
    log(`challenge seed ${challenge.data.seed}${mine ? ' matches my run' : ''}`);
    expect((await seen(b)).length - before).toBe(3);
    await see(b, 'ak-reveal');
    await id(b, 'ak-reveal').click();
    await see(b, 'ak-reveal-line');
    await shot('reveal', { settle: 2500 });
  });

  await step('practice: the other phone\'s bests, and one splash with Pebble', async () => {
    await open(b, '/practice');
    await see(b, 'sd-picker');
    await expect(id(b, 'sd-picker')).toContainText(`${pair.a.name} `);
    await shot('picker', { only: 'b' });
    await id(b, 'sd-tile-quick-paws').click();
    await see(b, 'sd-split');
    await shot('pebble', { only: 'b', settle: 1500 });
  });
}
