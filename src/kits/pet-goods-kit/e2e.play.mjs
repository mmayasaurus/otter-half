// Two phones on the kit's own bench: the stall, a gift that stays a surprise, a rainy-day parcel, asking first,
// wishes, loot that both phones hand out, and a phone without a signal.
export const route = '/src/kits/pet-goods-kit/dev/demo.html?view=live';
export const timeout = 480;
// the last steps take phone B's signal away; the browser logs every request it then refuses
export const allowErrors = [/ERR_INTERNET_DISCONNECTED/];

export default async function ({ a, b, shot, step, expect, reload }) {
  const slow = { timeout: 30_000 };
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
  const shelfCard = (page, name) => page.getByTestId('shelf').getByRole('button', { name: new RegExp(name) });
  const parcels = (page) => page.getByRole('button', { name: /^A parcel from/ });
  const slots = (page) => page.getByTestId('stall').getAttribute('data-slots');
  const own = (page, name) => page.getByTestId('things').getByText(name, { exact: true });
  const sheet = (page) => page.getByRole('dialog');

  await step('both phones start with their starter things, once', async () => {
    for (const p of [a, b]) {
      await expect(p.getByTestId('ready')).toBeVisible(slow);
      await expect(own(p, 'Reed Mat')).toHaveCount(2, slow);
      await expect(own(p, 'Bulb Lantern')).toHaveCount(1);
    }
    await reload(a);
    await expect(a.getByTestId('ready')).toBeVisible(slow);
    await expect(own(a, 'Reed Mat')).toHaveCount(2, slow);
    await expect(own(b, 'Reed Mat')).toHaveCount(2);
  });

  await step('the stall is the same on both, and buying from it does not reshape it', async () => {
    await press(a, 'Fill the purse');
    await press(b, 'Fill the purse');
    const before = await slots(a);
    expect(before.split(',')).toHaveLength(8);
    expect(await slots(b)).toBe(before);
    await a.getByTestId('stall').getByRole('button').nth(1).click();
    await expect(sheet(a).getByRole('button', { name: 'Bring it home' })).toBeEnabled(slow);
    await shot('buy-sheet', { only: 'a' });
    await sheet(a).getByRole('button', { name: 'Bring it home' }).click();
    await expect(sheet(a)).toHaveCount(0, slow);
    await expect(a.getByTestId('stall').getByRole('button').nth(1)).toContainText('Yours', slow);
    expect(await slots(a)).toBe(before);
    expect(await slots(b)).toBe(before);
  });

  await step('B wishes for the cushion, A sees it', async () => {
    await shelfCard(b, 'Anemone Cushion').click();
    await sheet(b).getByRole('button', { name: 'Wish for the Anemone Cushion' }).click();
    await expect(a.getByTestId('their-wishes')).toContainText('decor-anemone-cushion', slow);
    await b.keyboard.press('Escape');
    await expect(sheet(b)).toHaveCount(0);
  });

  await step('A buys it as a gift and sends it: B finds a parcel, not an answer', async () => {
    await shelfCard(a, 'Anemone Cushion').click();
    await sheet(a).getByRole('radio', { name: /^For / }).click();
    await sheet(a).getByRole('button', { name: 'Wrap it up' }).click();
    await expect(sheet(a).getByText(/^A parcel for/)).toBeVisible(slow);
    await expect(sheet(a).getByRole('button', { name: /Anemone Cushion/, pressed: true })).toBeVisible();
    await sheet(a).getByLabel(/^A note/).fill('For the draughty corner.');
    await shot('gift-sheet', { only: 'a' });
    await sheet(a).getByRole('button', { name: 'Send it off' }).click();
    await expect(sheet(a).getByText(/^Tucked into/)).toBeVisible(slow);
    await shot('gift-sent', { only: 'a' });
    await sheet(a).getByRole('button', { name: 'Done' }).click();
    await expect(parcels(b)).toHaveCount(1, slow);
    await expect(shelfCard(b, 'Anemone Cushion')).not.toContainText('Yours');
    await expect(own(b, 'Anemone Cushion')).toHaveCount(0);
    await expect(shelfCard(a, 'Anemone Cushion')).toContainText('From you');
  });

  await step('B opens it, reads the note and sends a squeeze; nothing on A changes', async () => {
    const before = await shelfCard(a, 'Anemone Cushion').textContent();
    await parcels(b).click();
    await shot('parcel', { only: 'b' });
    await sheet(b).getByRole('button', { name: 'Untie it' }).last().click();
    await expect(sheet(b).getByText('For the draughty corner.')).toBeVisible(slow);
    await expect(sheet(b).getByText('Anemone Cushion')).toBeVisible();
    await shot('opened', { only: 'b', settle: 900 });
    expect(await shelfCard(a, 'Anemone Cushion').textContent()).toBe(before);
    await sheet(b).getByRole('button', { name: 'Paw squeeze' }).click();
    await expect(sheet(b).getByText('Paw squeeze sent.')).toBeVisible(slow);
    await sheet(b).getByRole('button', { name: 'Find it a spot' }).click();
    await expect(b.getByTestId('used')).toHaveText('Used decor-anemone-cushion');
    await expect(shelfCard(b, 'Anemone Cushion')).toContainText('Yours', slow);
    await expect(parcels(b)).toHaveCount(0);
  });

  await step('a rainy-day parcel stays out of sight until a rough day', async () => {
    await press(a, 'Wrap a parcel');
    await sheet(a).getByRole('button', { name: /Reed Mat/ }).click();
    await sheet(a).getByRole('radio', { name: 'A rainy day' }).click();
    await shot('rainy-choice', { only: 'a' });
    await sheet(a).getByRole('button', { name: 'Send it off' }).click();
    await expect(sheet(a).getByText('Tucked away for a rainy day.')).toBeVisible(slow);
    await sheet(a).getByRole('button', { name: 'Done' }).click();
    await b.waitForTimeout(1500);
    await expect(parcels(b)).toHaveCount(0);
    await b.getByRole('switch', { name: 'A rough day' }).click();
    await expect(parcels(b)).toHaveCount(1, slow);
    await expect(a.getByTestId('released')).toHaveCount(0);
    await parcels(b).click();
    await expect(sheet(b).getByText('Tucked away for a day like this.')).toBeVisible();
    await shot('rainy-parcel', { only: 'b' });
    await sheet(b).getByRole('button', { name: 'Keep it for later' }).click();
    await reload(b);
    await expect(parcels(b)).toHaveCount(1, slow);
  });

  await step('ask first: a yes spends once and both have it', async () => {
    await a.getByRole('switch', { name: 'Ask before spending Pearls' }).click();
    await expect(b.getByRole('switch', { name: 'Ask before spending Pearls' })).toBeChecked(slow);
    await shelfCard(a, 'Tandem Float').click();
    await sheet(a).getByRole('button', { name: /^Ask / }).click();
    await expect(sheet(a).getByText('Asked. It will wait on the shelf.')).toBeVisible(slow);
    await sheet(a).getByRole('button', { name: 'Close' }).last().click();
    await expect(b.getByRole('button', { name: "Yes, let's" })).toBeEnabled(slow);
    await shot('ask');
    await press(b, "Yes, let's");
    for (const p of [a, b]) await expect(shelfCard(p, 'Tandem Float')).toContainText('Yours', slow);
    await expect(b.getByRole('button', { name: "Yes, let's" })).toHaveCount(0);
  });

  await step('loot handed out late, by a phone that was away, leaves a parcel alone', async () => {
    // no screen of the kit hands things out, so this goes through its own functions; loaded while there is a signal
    for (const page of [a, b]) {
      await page.evaluate(async () => {
        const { grantItem, sendGift } = await import('/src/kits/pet-goods-kit/index.ts');
        const { session } = await import('/src/core/sdk/index.ts');
        window.goodsTest = { grantItem, sendGift, session };
      });
    }
    const to = await a.evaluate(() => window.goodsTest.session.get().me.id);
    const grant = (page) => page.evaluate((owner) => window.goodsTest.grantItem('keep-echo-shell', { to: owner, via: 'voyage', key: 'voyage:e2e:find', quiet: true }), to);
    const waiting = () => b.evaluate(() => localStorage.getItem('pet-goods-kit.grants'));
    await b.context().setOffline(true); // before A finds it, so B cannot know
    await expect.poll(() => b.evaluate(() => navigator.onLine)).toBe(false);
    const found = await grant(a);
    expect(found.fresh).toBe(true);
    await a.evaluate((id) => {
      const { sendGift, session } = window.goodsTest;
      return sendGift({ to: session.get().partner.id, ownedIds: [id], deliver: 'now', note: 'Listen to this one.' });
    }, found.id);
    expect((await grant(b)).id).toBe(found.id);
    expect(await waiting()).toContain('keep-echo-shell');
    await b.context().setOffline(false);
    await expect.poll(waiting, slow).toBeNull();
    // the rainy-day parcel is still there, beside the new one
    await expect(parcels(b)).toHaveCount(2, slow);
    await parcels(b).last().click();
    await sheet(b).getByRole('button', { name: 'Untie it' }).last().click();
    await expect(sheet(b).getByText('Listen to this one.')).toBeVisible(slow);
    await expect(sheet(b).getByText('Echo Shell')).toBeVisible();
    await sheet(b).getByRole('button', { name: 'Done' }).click();
    await expect(sheet(b)).toHaveCount(0, slow);
  });

  await step('without a signal the market waits, and says so', async () => {
    await b.context().setOffline(true);
    await shelfCard(b, 'Fog Bell').click();
    await expect(sheet(b).getByText('The market needs a signal. Your Shells are safe.')).toBeVisible(slow);
    await expect(sheet(b).getByRole('button', { name: 'Bring it home' })).toBeDisabled();
    await shot('offline', { only: 'b' });
    await b.context().setOffline(false);
    await expect(sheet(b).getByRole('button', { name: 'Bring it home' })).toBeEnabled(slow);
  });
}
