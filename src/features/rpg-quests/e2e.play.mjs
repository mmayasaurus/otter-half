// The Slate on two phones: jobs that were done before they were asked for, one form for two, an errand in halves and a flag.
// Opens scenes in rpg-story; the untangling is finished from the bench, since rpg-battle has a scenario of its own.
export const timeout = 900;
const SLATE = '/f/rpg-quests';
const SAVE = '/src/kits/rpg-save/index.ts';
const SDK = '/src/core/sdk/index.ts';

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const long = { timeout: 45_000 };
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name });
  const jobs = (page) => page.getByTestId('job');
  const form = (page) => page.getByTestId('pair-form');
  const speech = (page) => page.getByTestId('speech');
  const fits = async (...pages) => {
    for (const page of pages) {
      const wide = await page.evaluate(() => [...document.querySelectorAll('button, a, input')].filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.right > innerWidth + 1 || box.left < -1);
      }).map((el) => el.textContent).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : []));
      expect(wide).toEqual([]);
    }
  };
  const xp = (page) => page.evaluate(async ([save, sdk]) => {
    const { COLLECTIONS } = await import(save);
    const { db } = await import(sdk);
    return db.get(COLLECTIONS.campaign, 'main')?.data.partyXp;
  }, [SAVE, SDK]);
  /** Reads a scene to its end and comes back to where it was opened. */
  const playScene = async (page, back) => {
    await expect(page).toHaveURL(/rpg-story/, long);
    for (let i = 0; i < 160 && !back.test(new URL(page.url()).pathname); i++) {
      const target = page.locator('.rpgu-choice:not(:disabled):not([aria-disabled="true"])').or(button(page, /^(Next|Onward|Turn the page|I will try|On along the line|Lovely|Continue|Skip|Seal it|Roll|Seal my pick|Back to the .*)$/));
      if (await target.first().isVisible()) await target.first().click({ timeout: 1500 }).catch(() => undefined);
      await page.waitForTimeout(150);
    }
    await expect(page).toHaveURL(back, long);
  };

  // the second phone is small and dark, so every picture shows both ends of what has to fit
  await b.setViewportSize({ width: 360, height: 740 });
  await b.emulateMedia({ colorScheme: 'dark' });

  await step('without a Tender there is no slate, only a way on', async () => {
    await goto(a, SLATE);
    await expect(a.getByText('Every line has two ends')).toBeVisible(long);
    await shot('none', { only: 'a' });
  });

  await step('before the harbor is untied Marigold is waiting for chalk', async () => {
    await goto(a, `${SLATE}/dev/seed?tie=0`);
    await expect(a.getByText('The Slate goes up once the harbor is untied. I have ordered chalk.')).toBeVisible(long);
    await expect(button(a, 'Back to the map')).toBeVisible();
    await shot('closed', { only: 'a' });
  });

  await step('both open the Slate, and each has three jobs of their own', async () => {
    await goto(a, `${SLATE}/dev/seed`);
    await expect(jobs(a)).toHaveCount(3, long);
    await goto(b, `${SLATE}/dev/seed`);
    await expect(jobs(b)).toHaveCount(3, long);
    await expect(a.getByText('3 on the slate')).toBeVisible();
    const titles = await Promise.all(both.map((p) => jobs(p).locator('p').first().textContent()));
    expect(titles.every(Boolean)).toBe(true);
    await expect(form(a)).toBeVisible(long);
    await expect(form(b)).toBeVisible(long);
    await expect(form(a)).toHaveAttribute('data-state', 'open');
    // a harbor flag went up within the same visit, the same one or two on both phones
    await expect(a.getByTestId('flag').first()).toBeVisible(long);
    const flags = await a.getByTestId('flag').locator('h3').allTextContents();
    expect(flags.length).toBeLessThanOrEqual(2);
    await expect(b.getByTestId('flag')).toHaveCount(flags.length, long);
    expect(await b.getByTestId('flag').locator('h3').allTextContents()).toEqual(flags);
    await a.waitForTimeout(1200);
    await shot('slate');
    await fits(a, b);
  });

  await step('A finds jobs that did themselves, and stamps one; the shared XP rises on B', async () => {
    await goto(a, `${SLATE}/dev/morning`);
    const ready = a.locator('[data-testid="job"][data-ready]');
    await expect(ready.first()).toBeVisible(long);
    const before = await xp(b);
    const n = await jobs(a).count();
    // the stamp is quick: longer timers on this page leave time for a picture
    await a.evaluate(() => { const real = window.setTimeout; window.realTimeout = real; window.setTimeout = (run, ms, ...rest) => real(run, (ms ?? 0) * 12, ...rest); });
    await button(a, /^File: /).first().click();
    await expect(a.locator('.slate-stamp').first()).toBeVisible(long);
    await shot('stamp', { only: 'a' });
    await a.evaluate(() => { window.setTimeout = window.realTimeout; });
    await expect(jobs(a)).toHaveCount(n - 1, long);
    await expect.poll(() => xp(b), long).toBe(before + 5);
  });

  await step('one form, two paws: A is in, then B, and B stamps it for both', async () => {
    // a form about the two of you at once (In Sync, a fish) has no halves: there both lines are filled together
    await expect(form(a).getByText(/^(Your half is in\.|Both halves are in\.)$/)).toBeVisible(long);
    if (await form(a).getAttribute('data-state') === 'open') {
      await expect(form(b).getByText("Fern's half is in. The other half is open, any time.")).toBeVisible(long);
      await form(b).scrollIntoViewIfNeeded();
      await form(a).scrollIntoViewIfNeeded();
      await shot('pair-half');
    }
    await goto(b, `${SLATE}/dev/morning`);
    await expect(button(b, 'Stamp it for both')).toBeVisible(long);
    await button(b, 'Stamp it for both').click();
    for (const page of both) {
      await expect(form(page)).toHaveAttribute('data-state', 'filed', long);
      await expect(form(page).getByText('Another form tomorrow.')).toBeVisible(long);
      await expect(form(page).getByText('Fern', { exact: true })).toBeVisible();
      await expect(form(page).getByText('Moss', { exact: true })).toBeVisible();
      await form(page).scrollIntoViewIfNeeded();
    }
    await a.waitForTimeout(900);
    await shot('pair-filed');
    await fits(a, b);
  });

  await step('B stamps the lot', async () => {
    const all = button(b, /^Stamp all /);
    if (await all.isVisible()) {
      await all.scrollIntoViewIfNeeded();
      await shot('stamp-all', { only: 'b' });
      await all.click();
      await expect(button(b, 'Lovely')).toBeVisible(long);
      await b.waitForTimeout(1500);
      await shot('stamp-all-sum', { only: 'b' });
      await button(b, 'Lovely').click();
      await expect(button(b, 'Lovely')).toHaveCount(0);
    } else await button(b, /^File: /).first().click();
    await expect(b.locator('[data-testid="job"][data-ready]')).toHaveCount(0, long);
  });

  await step('A leaves a doodle in the margin and B sees it', async () => {
    await button(a, 'Draw a doodle in the margin').click();
    await a.getByRole('radio', { name: 'snail' }).click();
    await expect(a.getByRole('radio', { name: 'snail' })).toHaveAttribute('aria-checked', 'true');
    await a.waitForTimeout(700);
    await shot('margin', { only: 'a' });
    await fits(a);
    await a.goBack();
    await expect(a.getByRole('radio')).toHaveCount(0);
    await expect(b.getByRole('img', { name: "Fern's doodle: snail" })).toBeVisible(long);
  });

  await step('A says yes to an errand and does the first step', async () => {
    // the newest island asks first; this one is an old friend
    await button(a, /^\d+ more$/).click();
    await button(a, /Sole Mates/).click();
    await expect(speech(a)).toHaveText('An Odd Sock has settled down, and would like to know who with.');
    await shot('errand-new', { only: 'a' });
    await button(a, 'Say yes').click();
    await button(a, 'Go looking').click();
    await expect(a).toHaveURL(/rpg-battle/, long);
    const run = new URL(a.url()).pathname.split('/').at(-1);
    await goto(a, `${SLATE}/dev/finish/${run}`);
    await expect(a).toHaveURL(/rpg-quests\/e\/ch0-q-sole-mates$/, long);
    await expect(a.getByText('Done by Fern')).toBeVisible(long);
    await expect(button(a, 'Do your half')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('errand-half', { only: 'a' });
    await fits(a);
  });

  await step('each does a half, any time apart; B finds it on the go', async () => {
    await button(a, 'Do your half').click();
    await playScene(a, /rpg-quests\/e\//);
    await expect(a.getByText('Your half is in. The other half keeps.')).toBeVisible(long);
    await shot('errand-waits', { only: 'a' });
    // B was not told anything: it is simply there, also after a restart
    await reload(b);
    await expect(b.getByRole('heading', { name: 'On the go' })).toBeVisible(long);
    await button(b, /Sole Mates/).click();
    await expect(button(b, 'Do your half')).toBeVisible(long);
    await button(b, 'Do your half').click();
    await playScene(b, /rpg-quests\/e\//);
    await expect(button(b, 'Hand it in')).toBeVisible(long);
    await b.waitForTimeout(500);
    await shot('errand-ready', { only: 'b' });
    await fits(b);
    const before = await xp(a);
    await button(b, 'Hand it in').click();
    await expect(button(b, 'Lovely')).toBeVisible(long);
    await b.waitForTimeout(1800);
    await shot('errand-paid', { only: 'b' });
    await expect.poll(() => xp(a), long).toBe(before + 30);
    await button(b, 'Lovely').click();
    await expect(button(b, 'Back to the Slate')).toBeVisible();
    await expect(button(a, 'Hand it in')).toHaveCount(0, long);
    await shot('errand-done');
  });

  await step('B visits a flag for both, and it is gone on A', async () => {
    await button(a, 'Back to the Slate').click();
    await button(b, 'Back to the Slate').click();
    const title = await b.getByTestId('flag').first().locator('h3').textContent();
    await b.getByTestId('flag').first().getByRole('button', { name: /^Visit / }).click();
    await playScene(b, /rpg-quests\/?$/);
    for (const page of both) await expect(page.getByTestId('flag').filter({ hasText: title })).toHaveCount(0, long);
    for (const page of both) {
      await button(page, /The folder/).click();
      await expect(page.getByText('Sole Mates')).toBeVisible(long);
      await expect(page.getByText(title)).toBeVisible(long);
      await expect(page.getByText('Fern and Moss').or(page.getByText('Moss and Fern'))).toBeVisible();
    }
    await shot('folder');
    await fits(a, b);
  });

  await step('a month later: nine jobs and not a word about it', async () => {
    await goto(a, `${SLATE}/dev/day/30`);
    await expect(jobs(a)).toHaveCount(9, long);
    await expect(form(a)).toHaveAttribute('data-state', 'open', long);
    await expect(a.getByText(/ago|streak|missed|while you were/i)).toHaveCount(0);
    await shot('month', { only: 'a' });
    await goto(a, `${SLATE}/dev/day/0`);
  });

  await step('without a signal everything is still there', async () => {
    await expect(jobs(a).first()).toBeVisible(long);
    await a.context().setOffline(true);
    await expect(a.getByText('The chalk is fine. Filing needs a connection.')).toBeVisible(long);
    for (const file of await button(a, /^(File: |Stamp|Visit )/).all()) await expect(file).toBeDisabled();
    await shot('offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(a.getByText('The chalk is fine. Filing needs a connection.')).toHaveCount(0, long);
  });
}
