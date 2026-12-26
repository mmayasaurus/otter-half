// An untangling on two phones: two Tenders sign on, plan, seal, watch the same round, reload in the middle, hand a round over while one is away, and settle it.
export const timeout = 900;
export const route = '/bench';
export const endlessAnimations = true;

export default async function ({ a, b, step, shot, expect, open, reload, allowErrors, log }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name });
  const fight = (page) => page.getByTestId('fight');
  const phase = (page, name) => expect(fight(page)).toHaveAttribute('data-phase', name, { timeout: 30_000 });
  const at = (page) => fight(page).getAttribute('data-phase', { timeout: 1000 }).catch(() => null);
  const noSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await step('two Tenders sign on', async () => {
    await a.getByLabel('Tender name').fill('Bramble');
    await button(a, 'Sign as Breakwater').click();
    await b.getByLabel('Tender name').fill('Wick');
    await button(b, 'Sign as Whipcord').click();
    await expect(a.getByTestId('party')).toContainText('Bramble and Wick');
    await expect(b.getByTestId('party')).toContainText('Wick and Bramble');
  });

  await step('both open the same untangling', async () => {
    for (const page of both) await button(page, 'Loose threads').click();
    for (const page of both) await phase(page, 'intro');
    expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
    await shot('intro');
  });
  await step('the plan', async () => {
    for (const page of both) await page.locator('.rpgb-footer button').last().click();
    for (const page of both) await phase(page, 'plan');
    await shot('plan-empty');
    for (const page of both) await page.locator('.rpgb-plain:not([data-off])').first().click();
    await shot('plan-one');
    for (const page of both) expect(await noSideways(page)).toBe(true);
  });
}
