// Two phones in Rather Otter: one dilemma sealed apart and popped together, a bottle, a storm of twenty pairs,
// a reload on both sides, and a live set where each card pops as soon as both have sealed it.
export const timeout = 600;

export default async function ({ a, b, shot, step, expect, reload, open, pair }) {
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const choices = (page, nth) => page.getByRole('radiogroup').nth(nth).getByRole('radio');
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const revealed = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const route = (page) => new URL(page.url()).pathname;
  const wallet = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('core.wallet');
    return JSON.stringify(db.get('core.wallet', 'wallet')?.data ?? null);
  });
  const noSideways = async (page, where) => {
    const over = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  /** pick, guess, optional because, seal */
  const answer = async (page, pick, guess, because) => {
    await choices(page, 0).nth(pick).click();
    await choices(page, 1).nth(guess).click();
    if (because) await page.getByLabel('Because (optional)').fill(because);
    await button(page, 'Seal it').click();
  };
  const lobby = async (page) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { name: 'Dilemmas' })).toBeVisible();
  };

  await step('the lobby offers two ways in and has nothing waiting', async () => {
    await expect(button(a, 'Deal 7')).toBeVisible();
    await expect(a.getByText('Nothing sealed yet. Deal one?')).toBeVisible();
    await noSideways(a, 'the lobby');
  });
  await shot('lobby-first-visit', { only: 'a', fullPage: true });

  let single;
  await step('A gets a dilemma in one tap and seals it in three more', async () => {
    await button(a, 'Just one').click();
    await expect(choices(a, 0)).toHaveCount(2);
    single = route(a);
    await expect(button(a, 'Seal it')).toHaveCount(0);
    await choices(a, 0).nth(0).click();
    await choices(a, 1).nth(1).click();
    await a.getByLabel('Because (optional)').fill('x'.repeat(100));
    expect((await a.getByLabel('Because (optional)').inputValue()).length).toBe(80);
    await a.getByLabel('Because (optional)').fill('I have thought about this for years');
    await noSideways(a, 'the answer view');
    await shot('answer', { only: 'a' });
    await button(a, 'Seal it').click();
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
  });
  await step('B sees that something waits, and nothing about it', async () => {
    await expect(b.getByText('A bubble is waiting for you')).toBeVisible();
    await expect(b.getByText('I have thought about this for years')).toHaveCount(0);
  });
  await shot('sealed-and-waiting');

  await step('B answers later and the reveal comes at once', async () => {
    await b.getByText('A bubble is waiting for you').click();
    await expect(choices(b, 0)).toHaveCount(2);
    expect(route(b)).toBe(single);
    await answer(b, 1, 0, 'Because the other one bites');
    await expect(revealed(b)).toBeVisible();
    await expect(b.getByText('called it').first()).toBeVisible();
    await expect(b.getByText('I have thought about this for years')).toBeVisible();
    await noSideways(b, 'the reveal');
  });
  await step('A finds the same reveal waiting', async () => {
    await lobby(a);
    await a.getByText('A reveal is ready to pop').click();
    await expect(revealed(a)).toBeVisible();
    await expect(a.getByText('Because the other one bites')).toBeVisible();
  });
  await shot('reveal', { settle: 700 });
  await step('both reach the same summary, once paid', async () => {
    for (const p of [a, b]) await button(p, 'See the summary').click();
    await expect(title(a)).toBeVisible();
    const line = await title(a).textContent();
    await expect(title(b)).toHaveText(line);
    for (const p of [a, b]) await expect(p.locator('[data-rewards]')).toBeVisible();
    await noSideways(a, 'the summary');
  });
  await shot('summary', { settle: 1200 });
  await step('a stamp and a "tell me later" can each be given once', async () => {
    await a.locator('[data-stamp="funniest"]').click();
    await expect(a.locator('[data-stamp="funniest"]')).toHaveAttribute('aria-pressed', 'true');
    await button(a, 'Tell me later').click();
    await expect(button(a, 'On the list')).toBeVisible();
    await reload(a);
    await expect(button(a, 'On the list')).toBeVisible();
    await expect(a.getByText('Stamped. One per set.')).toBeVisible();
  });
  await shot('summary-lower', { only: 'a', fullPage: true });

  await step('A writes a bottle; B learns only that one exists', async () => {
    await open(a, '/bottles');
    await a.getByLabel('This…').fill('A raft with a bakery on it');
    await a.getByLabel('…or this').fill('A bakery with a raft in it');
    await button(a, 'Cork it').click();
    await expect(a.getByRole('listitem').filter({ hasText: 'A raft with a bakery on it' })).toBeVisible();
    await lobby(b);
    await expect(b.getByText(`Some from ${pair.a.name} are out there too`, { exact: false })).toBeVisible();
    await expect(b.getByText('A raft with a bakery')).toHaveCount(0);
  });
  await shot('bottle');

  const untimed = async (page) => {
    await button(page, 'More').click();
    await page.getByRole('menuitem', { name: 'Split Second pace' }).click();
    await page.getByRole('radio', { name: 'Untimed' }).click();
    await expect(page.getByText('No clock. A Skip button appears instead.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('No clock. A Skip button appears instead.')).toHaveCount(0);
  };
  /** Plays the storm on screen; `side(i)` says which tile, by position. Returns the words that were on the tiles. */
  const storm = async (page, side) => {
    const seen = [];
    await button(page, 'Start').click();
    for (let i = 0; i < 20; i++) {
      await expect(page.getByRole('img', { name: `Pair ${i + 1} of 20` })).toBeVisible();
      const tiles = page.locator('[data-side]');
      await expect(tiles).toHaveCount(2);
      seen.push((await tiles.allTextContents()).join(' / '));
      if (i === 2) await noSideways(page, 'the storm');
      await page.waitForTimeout(160); // the reducer ignores a tap in the first 120 ms of a pair
      await tiles.nth(side(i)).click();
    }
    return seen;
  };
  let stormAt;
  await step('A rides a storm alone, by swiping and tapping', async () => {
    await lobby(a);
    await untimed(a);
    await untimed(b);
    await open(b, '/bottles'); // not on the ready screen together: this one is played apart
    await button(a, 'Start a storm').click();
    await expect(a.getByText("Swipe or tap the one you'd pick.")).toBeVisible();
    stormAt = route(a);
    await shot('storm-ready', { only: 'a' });
    a.stormPairs = await storm(a, () => 0);
    await expect(a.getByText("Sealed and floating. The meter shows when you've both swiped.")).toBeVisible();
  });
  await step('B gets the same twenty pairs, and both meters agree', async () => {
    await open(b, stormAt.replace('/f/party-rather', ''));
    b.stormPairs = await storm(b, (i) => (i < 14 ? 0 : 1));
    expect(b.stormPairs).toEqual(a.stormPairs);
    expect(new Set(b.stormPairs).size).toBe(20);
    for (const p of [a, b]) await expect(title(p)).toHaveText('In sync on 14 of 20.');
    await expect(b.locator('[data-talk]')).toHaveCount(3);
  });
  await shot('storm-result', { settle: 2000, fullPage: true });

  await step('a reload shows the same thing and pays nothing more', async () => {
    const before = await Promise.all([wallet(a), wallet(b)]);
    for (const p of [a, b]) await reload(p);
    for (const p of [a, b]) await expect(title(p)).toHaveText('In sync on 14 of 20.');
    expect(await Promise.all([wallet(a), wallet(b)])).toEqual(before);
    await lobby(a);
    await expect(a.getByText('1 dilemma · 0 Twin Tides · 2 called · 0 discoveries')).toBeVisible();
    await expect(a.getByText('1 storm · in sync on 14 of 20 swipes · best 14 of 20')).toBeVisible();
  });

  await step('together: each card pops on both phones as soon as both have sealed it', async () => {
    await lobby(b);
    await button(a, 'Deal 7').click();
    await a.getByRole('radio', { name: 'Right now' }).click();
    await shot('deal-sheet', { only: 'a' });
    await button(a, 'Deal').click();
    await expect(choices(a, 0)).toHaveCount(2);
    await b.getByText('Carry on, 1 of 7').click();
    await expect(choices(b, 0)).toHaveCount(2);
    const options = await choices(a, 0).allTextContents();
    expect(await choices(b, 0).allTextContents()).toEqual(options);
    await expect(a.locator('[data-partner-state]')).toHaveAttribute('data-partner-state', 'thinking');
    await answer(a, 0, 0);
    await expect(a.getByText("Sealed. Popping when you're both in.")).toBeVisible();
    await shot('together-waiting');
    await answer(b, 0, 1);
    await Promise.all([a, b].map((p) => expect(revealed(p)).toBeVisible()));
    await expect(a.getByText('Twin Tide. And you called it.', { exact: true })).toBeVisible();
    await expect(b.getByText('new discovery').first()).toBeVisible();
  });
  await shot('together-twin', { settle: 700 });
  await step('one skips, the other reads on; the skipped card is never shown', async () => {
    for (const p of [a, b]) await button(p, 'Next').click();
    await button(a, 'Skip').click();
    await expect(a.getByRole('img', { name: 'Step 3 of 7' })).toBeVisible();
    await answer(b, 0, 0);
    await expect(b.getByRole('img', { name: 'Step 3 of 7' })).toBeVisible();
    await expect(b.locator('[data-stage="RevealStage"]')).toHaveCount(0);
  });
  await step('leaving and coming back carries on at the same card', async () => {
    await reload(a);
    await expect(a.getByRole('img', { name: 'Step 3 of 7' })).toBeVisible();
    await open(a, '/history');
    await expect(a.getByText('In sync on 14 of 20.')).toBeVisible();
  });
  await shot('history', { only: 'a' });
}
