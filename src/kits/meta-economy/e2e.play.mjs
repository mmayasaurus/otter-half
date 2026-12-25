// Acceptance item 19 on two real phones, then the purse in the app itself.
// Rewards are asked for on the kit's demo page; the purse, pouches and the coast are used where people find them.
const LAB = '/src/kits/meta-economy/dev/demo.html?view=live';
export const route = LAB;
export const timeout = 420;

export default async function ({ a, b, goto, reload, shot, step, expect, allowErrors }) {
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
  const receipt = async (page) => JSON.parse(await page.locator('[data-receipt]').innerText());
  /** The number on a wallet chip, from its label ("312 Shells"). */
  const has = (page, n, what) => expect(page.getByRole('button', { name: `${n} ${what}`, exact: true })).toBeVisible({ timeout: 30_000 });
  const purse = async (page, shells, pearls) => {
    await has(page, shells, 'Shells');
    await has(page, pearls, pearls === 1 ? 'Pearl' : 'Pearls');
  };
  const lovely = (page) => page.getByRole('button', { name: 'Lovely', exact: true });
  const bondPill = (page) => page.locator('.eco-pill', { hasText: /^Bond/ });

  await step('both start with their starter Shells in one purse', async () => {
    for (const page of [a, b]) await purse(page, 300, 0);
  });

  await step('A finishes a run: Shells now, half a Pearl kept', async () => {
    await press(a, 'Finish a game');
    await expect(a.locator('.eco-chip', { hasText: '+5' }).first()).toBeVisible();
    await press(a, 'Run together');
    await expect(a.locator('[data-receipt]')).toContainText('"pair":"half"');
    await shot('half-a-pearl', { settle: 0 });
    await purse(b, 305, 0);
  });

  await step('B finishes the same run: the Pearl arrives on both phones', async () => {
    await press(a, 'Goal'); // A looks at something else now, so the news comes as a toast
    await expect(a.locator('[data-receipt]')).toContainText('"shells":5');
    await press(b, 'Finish a game');
    await press(b, 'Run together');
    await expect(b.locator('[data-receipt]')).toContainText('"pair":"complete"');
    await expect(b.locator('.eco-chip--pearl')).toBeVisible();
    await expect(a.getByText('A Pearl rolled in: a game together')).toBeVisible({ timeout: 20_000 });
    await shot('pearl-rolled-in', { settle: 0 });
    for (const page of [a, b]) await purse(page, 315, 1);
  });

  await step('B earns three goals offline: chips at once, the purse waits', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/);
    await b.context().setOffline(true);
    for (let i = 0; i < 3; i++) {
      await press(b, 'Goal');
      await expect(b.locator('[data-receipt]')).toContainText('"pending":true');
    }
    await expect(b.locator('.eco-chip', { hasText: '+' }).first()).toBeVisible();
    await shot('offline', { settle: 0 });
    await purse(a, 315, 1);
  });

  await step('A crosses a level: the pill, then the ceremony', async () => {
    await press(a, '40 Bond XP');
    await press(a, '40 Bond XP');
    await expect(bondPill(a)).toBeVisible({ timeout: 30_000 });
    await shot('bond-pill', { only: 'a' });
    await purse(a, 415, 6);
    await bondPill(a).click();
    await expect(a.getByRole('dialog')).toBeVisible();
    await a.waitForTimeout(2200);
    await shot('ceremony', { only: 'a' });
    await expect(lovely(a)).toBeFocused();
    await lovely(a).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect(bondPill(a)).toHaveCount(0);
  });

  await step('B is back: three goals exactly once, and its own ceremony once', async () => {
    await b.context().setOffline(false);
    for (const page of [a, b]) await purse(page, 430, 6);
    await expect(bondPill(b)).toBeVisible({ timeout: 30_000 });
    await bondPill(b).click();
    await lovely(b).click();
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await reload(b);
    await purse(b, 430, 6);
    await b.waitForTimeout(1500);
    await expect(bondPill(b)).toHaveCount(0);
  });

  await step('A buys for 25 Pearls, B sees it, A takes it back', async () => {
    for (let i = 0; i < 4; i++) await press(a, '5 Pearls');
    for (const page of [a, b]) await purse(page, 430, 26);
    await press(a, 'Buy for 25 Pearls');
    await expect(a.locator('[data-said]')).toContainText('"ok":true');
    for (const page of [a, b]) await purse(page, 430, 1);
    await goto(b, '/purse');
    await expect(b.getByText(/driftwood arch/).first()).toBeVisible();
    await shot('bought', { settle: 200 });
    await a.locator('.oh-toast', { hasText: 'driftwood arch' }).getByRole('button', { name: 'Undo' }).click();
    await purse(a, 430, 26);
  });

  await step('a treat set aside leaves the purse and comes back when opened', async () => {
    await goto(a, '/purse?view=gifts');
    await a.getByText('25', { exact: true }).first().click();
    await a.getByRole('textbox').fill('For the good bakery');
    await a.getByRole('button', { name: /^Set/ }).click();
    await has(a, 405, 'Shells');
    await shot('pouch-sent');
    await goto(b, '/purse?view=gifts');
    await has(b, 405, 'Shells');
    await b.getByRole('button', { name: /pouch|treat/i }).first().click();
    await b.getByRole('dialog').getByRole('button', { name: /Open/ }).click();
    await expect(b.getByText('For the good bakery')).toBeVisible();
    await b.waitForTimeout(1000);
    await shot('pouch-opened');
    await b.getByRole('button', { name: 'Done', exact: true }).click();
    for (const page of [a, b]) await has(page, 430, 'Shells');
    await expect(a.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0);
  });

  await step('the purse, whole, after all that', async () => {
    await goto(a, '/purse');
    await goto(b, '/purse?view=ledger');
    await expect(a.getByText('Coming up', { exact: true })).toBeVisible();
    await shot('purse-and-ledger', { settle: 600 });
    for (const page of [a, b]) {
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (wide > 0) throw new Error(`the page is ${wide}px too wide`);
    }
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });
}
