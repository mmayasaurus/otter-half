// Acceptance item 19 on two real phones, then the purse in the app itself.
// Rewards are asked for on the kit's demo page; the purse, pouches and the coast are used where people find them.
const LAB = '/src/kits/meta-economy/dev/demo.html?view=live';
export const route = LAB;
export const timeout = 600;

export default async function ({ a, b, goto, reload, shot, step, expect, allowErrors }) {
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
  /** The number on a wallet chip, from its label ("312 Shells"). */
  const has = (page, n, what) => expect(page.getByRole('button', { name: `${n} ${what}`, exact: true })).toBeVisible({ timeout: 30_000 });
  const purse = async (page, shells, pearls) => {
    await has(page, shells, 'Shells');
    await has(page, pearls, pearls === 1 ? 'Pearl' : 'Pearls');
  };
  const lovely = (page) => page.getByRole('button', { name: 'Lovely', exact: true });
  const toastUndo = (page) => page.locator('.oh-toast').getByRole('button', { name: 'Undo', exact: true });
  const ledgerUndo = (page) => page.getByRole('listitem').filter({ hasText: 'Undo until' }).getByRole('button', { name: 'Undo', exact: true });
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

  await step('A buys for 25 Pearls, B sees it live, A takes it back', async () => {
    for (let i = 0; i < 4; i++) await press(a, '5 Pearls');
    for (const page of [a, b]) await purse(page, 430, 26);
    await b.getByRole('button', { name: '430 Shells', exact: true }).click(); // the chip leads to the purse
    await expect(b.getByText('Our Pearls')).toBeVisible();
    await press(a, 'Buy for 25 Pearls');
    await expect(a.locator('[data-said]')).toContainText('"ok":true');
    await expect(toastUndo(a)).toBeVisible();
    await purse(a, 430, 1);
    const line = b.getByText(/driftwood arch/).first();
    await line.scrollIntoViewIfNeeded();
    await expect(line).toBeVisible();
    await a.getByRole('button', { name: '430 Shells', exact: true }).click();
    const undo = ledgerUndo(a);
    await undo.scrollIntoViewIfNeeded();
    await shot('bought', { settle: 200 });
    await expect(b.getByText(/^Undo until/)).toHaveCount(0); // only the one who spent it
    await undo.click();
    await expect(undo).toHaveCount(0);
    await a.goBack();
    await b.goBack();
    for (const page of [a, b]) await purse(page, 430, 26);
  });

  await step('the toast after a purchase takes it back too', async () => {
    await press(a, 'Buy for 60 Shells');
    await toastUndo(a).last().click();
    await expect(a.getByText(/back in the purse/i).first()).toBeVisible();
    for (const page of [a, b]) await purse(page, 430, 26);
  });

  await step('a treat set aside leaves the purse and comes back when opened', async () => {
    const gifts = async (page) => {
      await page.locator('.eco-wallet[data-tone="shell"]').click();
      await page.getByText('Set a treat aside', { exact: true }).click();
      await expect(page.getByRole('textbox')).toBeVisible();
    };
    await gifts(a);
    await a.getByRole('textbox').fill('For the good bakery');
    await a.getByRole('button', { name: /^Set it aside/ }).click();
    await has(a, 405, 'Shells');
    await gifts(b);
    await has(b, 405, 'Shells');
    await shot('pouch-sent');
    await b.getByRole('button', { name: /A pouch from/ }).click();
    await press(b, 'Open it');
    await expect(b.getByText('For the good bakery')).toBeVisible();
    await b.waitForTimeout(1000);
    await shot('pouch-opened');
    await press(b, 'Done');
    for (const page of [a, b]) await has(page, 430, 'Shells');
    for (const page of [a, b]) { // the note stays, for both
      await page.goBack();
      const line = page.getByRole('button', { name: /Pouch opened/ });
      await line.scrollIntoViewIfNeeded();
      await line.click();
      await expect(page.getByRole('dialog')).toContainText('For the good bakery');
    }
    await shot('note-again');
    for (const page of [a, b]) await press(page, 'Done');
    await expect(a.getByText(/^Undo until/)).toHaveCount(0);
    await expect(toastUndo(a)).toHaveCount(0); // an opened pouch cannot be called back
  });

  await step('the coast opens on both phones, and a lantern burns until it is taken back', async () => {
    for (const page of [a, b]) await goto(page, LAB);
    await press(a, '120 Shells');
    await press(a, 'Open the coast');
    const news = (page) => page.locator('.eco-pill', { hasText: 'Something new opened' });
    for (const page of [a, b]) {
      await news(page).click();
      await expect(page.getByRole('dialog')).toContainText('The Lantern Coast');
      await lovely(page).click();
      await expect(news(page)).toHaveCount(0);
    }
    await has(a, 550, 'Shells');
    for (const page of [a, b]) {
      await page.locator('.eco-wallet[data-tone="shell"]').click();
      await page.getByText('Light one for something worth keeping').click();
      await expect(page.getByText('No lanterns yet')).toBeVisible();
    }
    await a.getByRole('button', { name: /^Light a lantern/ }).click();
    await a.getByRole('textbox').fill('For the long way home');
    await press(a, 'Light it');
    for (const page of [a, b]) {
      await expect(page.getByText('For the long way home')).toBeVisible();
      await expect(page.getByText(/^Lantern 1 of 100/)).toBeVisible();
      await has(page, 50, 'Shells');
    }
    await a.waitForTimeout(1200);
    await b.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await shot('lantern-lit', { settle: 0 });
    await expect(b.getByRole('button', { name: 'Change the words' })).toHaveCount(0);
    await press(a, 'Change the words');
    await a.getByRole('textbox').fill('For the short way home');
    await press(a, 'Save');
    await expect(b.getByText('For the short way home')).toBeVisible();
    await b.getByRole('button', { name: /^Light a lantern/ }).click(); // 50 Shells are not enough
    await expect(b.getByText('That takes 500 Shells. The coast will still be here.')).toBeVisible();
    await a.goBack();
    await ledgerUndo(a).click();
    await expect(b.getByText('No lanterns yet')).toBeVisible();
    await has(b, 550, 'Shells');
  });

  await step('the same purse in the app itself', async () => {
    await goto(a, '/purse');
    await expect(a.getByText('Coming up', { exact: true })).toBeVisible();
    await expect(a.getByText('550', { exact: true })).toBeVisible();
    await expect(a.getByText('26', { exact: true })).toBeVisible();
    await shot('purse-in-the-app', { only: 'a', settle: 600 });
    const wide = await a.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (wide > 0) throw new Error(`the page is ${wide}px too wide`);
    await expect(a.getByRole('dialog')).toHaveCount(0); // the ceremony was seen; it does not come back
  });

  await step('large text keeps every number whole', async () => {
    await a.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await shot('purse-200', { only: 'a', settle: 300 });
    const lines = await a.getByText('550', { exact: true }).evaluate((el) => el.getClientRects().length && el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight));
    if (lines > 1.6) throw new Error('the balance breaks over several lines');
    const wide = await a.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (wide > 0) throw new Error(`the page is ${wide}px too wide`);
  });

  await step('back from a cold link into the purse leads to the purse', async () => {
    await goto(a, '/purse?view=gifts');
    await press(a, 'Back');
    await expect(a.getByText('Our Pearls')).toBeVisible();
  });

  await step('the switches are in the app settings', async () => {
    await goto(a, '/settings');
    const row = a.getByText('Reward chips', { exact: true });
    await row.scrollIntoViewIfNeeded();
    await expect(row).toBeVisible();
    await shot('settings', { only: 'a', settle: 300 });
  });

  await step('both land a pair in the same moment: one Pearl, and both hear of it', async () => {
    for (const page of [a, b]) await goto(page, LAB);
    for (const page of [a, b]) await purse(page, 550, 26);
    const hears = (page) => expect(page.locator('.eco-chip--pearl').or(page.getByText('A Pearl rolled in: a day you both showed up')).first()).toBeVisible({ timeout: 20_000 });
    await Promise.all([press(a, 'Both days'), press(b, 'Both days'), hears(a), hears(b)]);
    for (const page of [a, b]) await purse(page, 550, 27);
  });

  await step('a wrapped gift is a surprise to the other one', async () => {
    await press(a, 'Wrap a gift');
    for (const page of [a, b]) await purse(page, 510, 27);
    await b.locator('.eco-wallet[data-tone="shell"]').click();
    const row = b.getByRole('listitem').filter({ hasText: 'A surprise' });
    await row.scrollIntoViewIfNeeded();
    await expect(row).toContainText('40');
    await expect(b.getByText(/striped scarf/)).toHaveCount(0);
    await shot('a-surprise', { only: 'b' });
  });

  await step('signing out leaves nothing behind that complains', async () => {
    // Core asks who we are once more when the server says this device is gone. Anything else, a write of ours above all, still fails.
    allowErrors(/status of 401 \(Unauthorized\) \(\/api\/me\)/);
    await press(a, 'Finish a game'); // something is still being written when the phone signs out
    await a.evaluate(async () => {
      const { session } = await import('/src/core/sdk/index.ts');
      await session.signOut();
    });
    await a.waitForTimeout(3000);
    const status = await a.evaluate(async () => (await import('/src/core/sdk/index.ts')).session.get().status);
    if (status !== 'signed-out') throw new Error(`still ${status}`);
  });
}
