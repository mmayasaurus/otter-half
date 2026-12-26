// Two phones: the Daily Six apart, a climb with a helping hand, a live Duel without a clock, then reloads.
export const timeout = 600;

const btn = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });

/** Play the open session to its end, always taking the first option. */
async function playSession(page, steps) {
  for (let i = 0; i < steps; i++) {
    const q = page.locator('[data-question]');
    await q.waitFor();
    const id = await q.getAttribute('data-question');
    if (await page.getByRole('group', { name: 'Number keys' }).count()) {
      await btn(page, '4').click();
      await btn(page, '2').click();
    } else {
      await page.getByRole('radio').first().click();
    }
    await btn(page, 'Lock in').click();
    await page.locator('[data-payoff]').waitFor();
    await btn(page, i === steps - 1 ? 'Done' : 'Next').click();
    await page.waitForFunction((old) => document.querySelector('[data-question]')?.getAttribute('data-question') !== old, id);
  }
}
/** What this phone holds, once every payment of the game just finished has arrived. */
const wallet = (page) => page.evaluate(async () => {
  const { rewards } = await import('/src/core/services/index.ts');
  const { shells, pearls, xp } = rewards.wallet();
  return `${shells}/${pearls}/${xp}`;
});
const attr = (page, name) => page.locator(`[${name}]`).first().getAttribute(name);

export default async function ({ a, b, shot, step, expect, reload, goto }) {
  const F = '/f/party-trivia';
  let line = '';

  await step('A plays today\'s six; B sees it waiting', async () => {
    await expect(btn(a, "Play today's six")).toBeVisible();
    await shot('lobby-first');
    await btn(a, "Play today's six").click();
    await a.locator('[data-question]').waitFor();
    await a.getByRole('radio').first().click();
    await shot('daily-question');
    await btn(a, 'Lock in').click();
    await a.locator('[data-payoff]').waitFor();
    await a.waitForTimeout(700);
    await shot('daily-payoff');
    await btn(a, 'Next').click();
    await playSession(a, 5);
    await expect(a.locator('[data-view="waiting"]')).toBeVisible();
    await shot('daily-waiting');
    await expect(b.getByText("Today's six is ready when you are.", { exact: false })).toBeVisible();
  });

  await step('B plays the same six and both read the same line', async () => {
    await btn(b, "Play today's six").click();
    await playSession(b, 6);
    const title = b.getByRole('heading', { name: /Between you, you knew \d of 6\./ });
    await expect(title).toBeVisible();
    line = (await title.textContent()) ?? '';
    await a.waitForTimeout(2200);
    await expect(a.getByRole('heading', { name: line })).toBeVisible();
    await shot('daily-result');
    await goto(a, F);
    await goto(b, F);
    await expect(a.locator('[data-daily="both-done"]')).toBeVisible();
    await expect(a.locator('[data-totals]')).toContainText('Dailies together');
    await expect(b.locator('[data-totals]')).toContainText('1 ·');
    await shot('lobby-after-daily');
  });

  await step('A climb: four questions, one ask, one half and half', async () => {
    await btn(a, 'Start a climb').click();
    await a.locator('[data-climb-step]').waitFor();
    const path = new URL(a.url()).pathname;
    await goto(b, path);
    await b.locator('[data-climb-step]').waitFor();
    for (let i = 0; i < 4; i++) {
      const before = Number(await attr(a, 'data-climb-t'));
      await a.waitForFunction((n) => Number(document.querySelector('[data-climb-t]')?.getAttribute('data-climb-t')) >= n, before);
      const aAnswers = (await attr(a, 'data-climb-view')) === 'answer';
      const [who, helper] = aAnswers ? [a, b] : [b, a];
      await who.locator('[data-climb-view="answer"]').waitFor();
      await helper.locator('[data-climb-view="watch"]').waitFor();
      if (i === 1) {
        await shot('climb-question');
        await btn(who, /^Ask .* for a hand$/).click();
        await helper.locator('[data-climb-view="asked"]').waitFor();
        await helper.getByLabel('A note, if you like').fill('Trust your first idea');
        await shot('climb-helping');
        await btn(helper, 'Half and half').click();
        await who.locator('[data-climb-note]').waitFor();
        await expect(who.locator('[data-option="washed"]')).toHaveCount(2);
        await shot('climb-half');
      }
      await who.getByRole('radio').first().click();
      await btn(who, 'Lock in').click();
      for (const page of [who, helper]) {
        await page.locator('[data-climb-view="outcome"]').waitFor();
      }
      if (i === 1) { await a.waitForTimeout(900); await shot('climb-outcome'); }
      expect(await attr(a, 'data-climb-step')).toBe(await attr(b, 'data-climb-step'));
      expect(await attr(a, 'data-climb-ropes')).toBe(await attr(b, 'data-climb-ropes'));
      const overNow = await a.evaluate(() => document.querySelector('[data-climb-ropes]')?.getAttribute('data-climb-ropes') === '0');
      for (const page of [who, helper]) await btn(page, 'Next').click();
      if (overNow) {
        await expect(a.locator('[data-result="climb"]')).toBeVisible();
        await shot('climb-over');
        break;
      }
    }
    await shot('climb-after');
  });

  await step('A live Duel without a clock, round one', async () => {
    await goto(a, F);
    await goto(b, F);
    await btn(a, 'Play live').click();
    await a.getByText('No clock', { exact: true }).click();
    await shot('duel-sheet');
    await btn(a, 'Set it up').click();
    await a.locator('[data-phase="lobby"]').waitFor();
    await b.locator('[data-row="live"]').click();
    await btn(a, 'Ready').click();
    await btn(b, 'Ready').click();
    await a.locator('[data-phase="countdown"]').waitFor();
    await shot('duel-countdown');
    await a.locator('[data-phase="pick"]').waitFor({ timeout: 15_000 });
    await b.locator('[data-phase="pick"]').waitFor({ timeout: 15_000 });
    await shot('duel-pick');
    const picker = (await attr(a, 'data-picker')) === 'me' ? a : b;
    await picker.locator('[data-category]').first().click();
    for (const page of [a, b]) await page.locator('[data-phase="question"]').waitFor({ timeout: 15_000 });
    await a.getByRole('radio').first().click();
    await btn(a, 'Lock in').click();
    await expect(b.getByText(/ is in$/)).toBeVisible();
    await shot('duel-question');
    await b.getByRole('radio').nth(1).click();
    await btn(b, 'Lock in').click();
    for (const page of [a, b]) await page.locator('[data-phase="reveal"]').waitFor();
    expect(await attr(a, 'data-scores')).toBe(await attr(b, 'data-scores'));
    await a.waitForTimeout(900);
    await shot('duel-reveal');
  });

  await step('Reloading changes nothing', async () => {
    const scores = await attr(a, 'data-scores');
    const purses = [await wallet(a), await wallet(b)];
    expect(purses[0]).not.toBe('0/0/0');
    await reload(a);
    await reload(b);
    for (const page of [a, b]) {
      await page.locator('[data-phase="reveal"]').waitFor();
      expect(await attr(page, 'data-scores')).toBe(scores);
    }
    await goto(a, `${F}/history`);
    await a.locator('[data-history="daily"]').click();
    await expect(a.getByRole('heading', { name: line })).toBeVisible();
    await reload(a);
    await expect(a.getByRole('heading', { name: line })).toBeVisible();
    await shot('daily-again');
    // A result looked at again pays nothing more.
    await expect.poll(() => wallet(a), { timeout: 15_000 }).toBe(purses[0]);
    await expect.poll(() => wallet(b), { timeout: 15_000 }).toBe(purses[1]);
  });
}
