// The Ropewalk on two phones: an errand waved off and opened twice, a bench built by both, and one new lodger.
export const timeout = 600;
const SHED = '/f/rpg-lodge';

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name });
  const mine = (page) => page.getByTestId('door-mine-1');
  const theirs = (page) => page.getByTestId('door-theirs-1');
  const long = { timeout: 45_000 };
  const row = (page, name) => page.getByRole('listitem').filter({ hasText: name });
  /** Nothing on screen can be scrolled sideways, and nothing I can tap reaches over the edge. */
  const fits = async (...pages) => {
    for (const page of pages) {
      const wide = await page.evaluate(() => [...document.querySelectorAll('body, body *')].filter((el) => {
        const box = el.getBoundingClientRect();
        const scrolls = /auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1;
        const over = el.matches('button, a, input') && box.width > 0 && box.right > innerWidth + 1;
        return scrolls || over;
      }).map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''}`).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : []));
      expect(wide).toEqual([]);
    }
  };

  await step('before the harbor is tied the door is closed, kindly', async () => {
    await goto(a, SHED);
    await expect(a.getByText('The Ropewalk is a short walk from the start.')).toBeVisible(long);
    await expect(button(a, 'To the map')).toBeVisible();
    await shot('closed');
    await fits(a);
  });

  await step('both partners walk in', async () => {
    await goto(a, `${SHED}/dev/seed`);
    await expect(a.getByText('Fern is in.')).toBeVisible(long);
    await goto(b, `${SHED}/dev/seed`);
    await expect(b.getByText('Moss is in.')).toBeVisible(long);
    await expect(a.getByText('Moss is in.')).toBeVisible(long);
    for (const page of both) {
      await expect(page.getByText('You are both in.')).toBeVisible(long);
      await expect(row(page, 'Workbench').getByText('Level 1')).toBeVisible();
      await expect(page.getByText('There is a spare bunk. Three have asked.')).toBeVisible();
    }
    await shot('shed');
    await fits(a, b);
  });

  await step('the errand board', async () => {
    await mine(a).getByRole('button', { name: 'Send on an errand' }).click();
    await expect(a.getByRole('radio')).toHaveCount(6);
    await a.getByRole('radio', { name: /Low Water Walk/ }).click();
    await expect(button(a, 'Send Fern')).toBeEnabled();
    await shot('errand-board');
    await fits(a);
    await a.goBack();
    await expect(a.getByRole('radio')).toHaveCount(0);
  });

  await step('A sends a hero, B waves', async () => {
    await goto(a, `${SHED}/dev/quick?s=40`);
    await button(a, 'Send a quick errand').click();
    await expect(mine(a)).toHaveAttribute('data-state', 'out', long);
    await expect(theirs(b)).toHaveAttribute('data-state', 'out', long);
    await button(b, 'Wave Fern off').click();
    await expect(theirs(b).getByText('You waved.')).toBeVisible();
    await expect(mine(a).getByText(/waved you off\./)).toBeVisible();
    await mine(a).scrollIntoViewIfNeeded();
    await theirs(b).scrollIntoViewIfNeeded();
    await shot('waved');
  });

  let note = '';
  await step('B opens the docket first, A reads the same one', async () => {
    await expect(theirs(b)).toHaveAttribute('data-state', 'back', { timeout: 90_000 });
    await theirs(b).getByRole('button', { name: 'Open the docket' }).click();
    const paper = (page) => page.getByRole('group', { name: /Signed, Fern/ });
    await expect(paper(b)).toBeVisible(long);
    await expect(b.getByText('Brought back')).toBeVisible();
    note = await paper(b).getAttribute('aria-label');
    await expect(button(a, /^Docket: /)).toBeVisible(long);
    await expect(mine(a)).toHaveAttribute('data-state', 'free');
    await button(a, /^Docket: /).click();
    await expect(paper(a)).toBeVisible(long);
    expect(await paper(a).getAttribute('aria-label')).toBe(note);
    await shot('docket');
    await fits(a, b);
    for (const page of both) {
      const pin = button(page, 'Pin it up');
      await expect(pin).toBeVisible(long);
      await pin.click();
      await expect(mine(page)).toBeVisible(long);
      await expect(button(page, /^Docket: /)).toHaveCount(0);
    }
  });

  await step('A puts in one half of the bench, B the other', async () => {
    await row(a, 'Workbench').getByRole('button').click();
    const more = (page, item, n) => (async () => { for (let i = 0; i < n; i++) await button(page, `More ${item} to put in`).click(); })();
    await more(a, 'Shells', 3);
    await more(a, 'Spare line', 4);
    await more(a, 'Weathered plank', 1);
    await shot('station-draft', { only: 'a' });
    await button(a, 'Put it in').click();
    await expect(a.getByText('Fern added 4 spare line, 1 weathered plank and 30 Shells.')).toBeVisible(long);
    await row(b, 'Workbench').getByRole('button').click();
    await expect(b.getByText('Fern added 4 spare line, 1 weathered plank and 30 Shells.')).toBeVisible(long);
    await shot('station-half');
    await fits(a, b);
    for (const chip of await b.getByRole('button', { name: 'All that is needed' }).all()) await chip.click();
    // two planks have no shortcut
    await more(b, 'Weathered plank', 2);
    await button(b, 'Put it in').click();
    for (const page of both) {
      await expect(page.getByRole('dialog', { name: /Workbench, level 2/ })).toBeVisible(long);
      await expect(page.getByTestId('ceremony').getByText(/^Level 2, by .* and .*$/)).toBeVisible();
    }
    await a.waitForTimeout(900);
    await shot('ceremony');
    await fits(a, b);
    for (const page of both) {
      await button(page, 'Lovely').click();
      await expect(page.getByTestId('ceremony')).toHaveCount(0);
      await expect(row(page, 'Workbench').getByText('Level 2', { exact: true })).toBeVisible();
    }
  });

  await step('a ceremony is watched once', async () => {
    await reload(b);
    await expect(row(b, 'Workbench').getByText('Level 2', { exact: true })).toBeVisible(long);
    await b.waitForTimeout(1500);
    await expect(b.getByTestId('ceremony')).toHaveCount(0);
  });

  await step('two sealed picks, one lodger', async () => {
    for (const page of both) await button(page, 'Have a look').click();
    await a.getByRole('radio').first().click();
    await button(a, 'Seal my pick').click();
    await expect(b.getByText(/Moss|Fern/).first()).toBeVisible();
    await shot('bunk-sealed');
    await fits(a, b);
    await b.getByRole('radio').nth(1).click();
    await button(b, 'Seal my pick').click();
    const told = [];
    for (const page of both) {
      const line = page.getByText(/ moves in\.$/);
      await expect(line).toBeVisible(long);
      told.push(await line.textContent());
    }
    expect(told[0]).toBe(told[1]);
    await shot('bunk-open');
    const who = told[0].replace(' moves in.', '');
    for (const page of both) {
      await button(page, 'Make up the bunk').click();
      await expect(page.getByText(`${who} has taken the bunk by the window.`)).toBeVisible(long);
      await expect(page.getByText('That is another mug. I have a system.')).toBeVisible();
    }
    await shot('lodger-home');
    await button(a, 'Who lives here').click();
    await expect(a.getByText(who)).toBeVisible();
    await a.getByText(who).click();
    await button(b, 'Read the beam').click();
    await expect(b.getByText('Workbench, level 2')).toBeVisible();
    await shot('lodger-and-beam');
    await fits(a, b);
  });

  await step('without a signal everything is still there', async () => {
    await goto(a, SHED);
    await expect(mine(a)).toBeVisible(long);
    await a.context().setOffline(true);
    await expect(a.getByText('No signal at the harbor. Everything is where you left it.')).toBeVisible(long);
    await expect(mine(a).getByRole('button', { name: 'Send on an errand' })).toBeDisabled();
    await row(a, 'Hearth').getByRole('button').click();
    await expect(button(a, 'Put it in')).toBeDisabled();
    await shot('offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(a.getByText('No signal at the harbor. Everything is where you left it.')).toHaveCount(0, long);
  });
}
