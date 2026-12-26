// Two phones, one garden: a Twin that lights a lantern, a Side by side with a paw, a stalk that reaches the light
// while the other phone is away, a tick without a signal, and a reload.
export const timeout = 540;

const STALKS = 'pet-holdfasts.stalks';

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors, pair }) {
  const slow = { timeout: 30_000 };
  const base = '/f/pet-holdfasts';
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const row = (page, title) => page.locator('[data-bed]').filter({ hasText: title });
  const stalk = (page, id) => page.locator(`[data-stalk="${id}"]`);
  const idOf = (page, title) => row(page, title).getAttribute('data-bed');
  const grown = async (page, id, spans, lanterns) => {
    await expect(stalk(page, id)).toHaveAttribute('data-spans', String(spans), slow);
    await expect(stalk(page, id)).toHaveAttribute('data-lanterns', String(lanterns), slow);
  };
  const stored = (page, id) => page.evaluate(async ([coll, key]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(coll);
    return db.get(coll, key)?.data ?? null;
  }, [STALKS, id]);
  const plant = async (page, template) => {
    await goto(page, `${base}/plant/new?t=${template}`);
    await button(page, 'Plant it').click(slow);
    await expect(page).toHaveURL(new RegExp(`${base}/?$`), slow);
  };

  await step('an empty garden has good light, a neighbour and a way to begin', async () => {
    for (const page of [a, b]) await expect(page.getByText('Bare seabed, good light.').first()).toBeVisible(slow);
    await shot('empty');
  });

  await step('A finds "Stretch before bed" in the gallery and plants it', async () => {
    await button(a, 'Plant a holdfast').last().click();
    await expect(a.getByTestId('templates').getByRole('listitem')).toHaveCount(40, slow);
    await shot('gallery', { only: 'a' });
    await button(a, 'Works apart').click();
    expect(await a.getByTestId('templates').getByRole('listitem').count()).toBeLessThan(40);
    await a.getByTestId('templates').getByRole('button', { name: /Stretch before bed/ }).click();
    await expect(a.getByLabel('Title')).toHaveValue('Stretch before bed', slow);
    await a.getByLabel('My tiny version').fill('One long exhale');
    await expect(a.getByTestId('preview')).toContainText('five weeks');
    await shot('plant-editor', { only: 'a' });
    await button(a, 'Plant it').click();
    await expect(row(a, 'Stretch before bed')).toBeVisible(slow);
    await expect(a).toHaveURL(new RegExp(`${base}/?$`), slow);
  });
  const twin = await idOf(a, 'Stretch before bed');

  await step('B gets a join card, and joins at their own size', async () => {
    await expect(b.getByText(/planted Stretch before bed\. Join in at your own size\?/)).toBeVisible(slow);
    await shot('join-card', { only: 'b' });
    await button(b, 'Join in').first().click();
    const sheet = b.getByRole('dialog');
    await sheet.getByLabel('My tiny version').fill('Two toe touches');
    await shot('join-sheet', { only: 'b' });
    await sheet.getByRole('button', { name: 'Join in' }).click();
    await expect(button(b, 'Tick Stretch before bed')).toBeVisible(slow);
  });

  await step('A ticks: one span, and a small present on the row of B', async () => {
    await button(a, 'Tick Stretch before bed').click();
    await grown(a, twin, 1, 0);
    await shot('ticked', { only: 'a', settle: 700 });
    await grown(b, twin, 1, 0);
    await expect(row(b, 'Stretch before bed').getByTestId('company')).toBeVisible(slow);
    await expect(row(a, 'Stretch before bed').getByTestId('company')).toHaveCount(0);
  });

  await step('B ticks the same day: one lantern, on both phones', async () => {
    await button(b, 'Tick Stretch before bed').click();
    for (const page of [a, b]) await grown(page, twin, 2, 1);
    await shot('lantern', { settle: 700 });
  });

  await step('A marks a wander, B adds a paw, the bulb lights for both', async () => {
    await plant(a, 'move-wander');
    const id = await idOf(a, 'A wander');
    await expect(b.getByText(/planted A wander/)).toBeVisible(slow);
    await button(b, 'Not now').click();
    await expect(b.getByText(/planted A wander/)).toHaveCount(0, slow);
    await button(a, 'We did it: A wander').click();
    await grown(a, id, 1, 0);
    await expect(row(a, 'A wander')).toHaveAttribute('data-state', 'marked', slow);
    await expect(b.getByText(/marked A wander as done together/)).toBeVisible(slow);
    await shot('paw-card');
    await button(b, 'Add your paw').first().click();
    for (const page of [a, b]) {
      await grown(page, id, 2, 1);
      await expect(row(page, 'A wander')).toHaveAttribute('data-state', 'lit', slow);
    }
    await expect(b.getByText(/marked A wander as done together/)).toHaveCount(0, slow);
    await shot('garden-two-stalks', { settle: 2500 });
  });

  await step('the story of a stalk is told in "we" terms', async () => {
    await button(a, 'Stretch before bed, open details').click();
    await expect(a.getByTestId('totals')).toContainText('1 lantern', slow);
    await expect(a.getByTestId('totals')).toContainText('Grown 2 spans since');
    await expect(a.getByRole('img', { name: /^Grew on 1 of the last 28 days\. 1 lantern\.$/ })).toBeVisible();
    await expect(a.getByLabel('My tiny version')).toHaveValue('One long exhale');
    expect(await a.locator('body').innerText()).not.toContain('Two toe touches');
    await expect(button(a, 'Step back')).toBeVisible();
    await expect(button(a, 'Let it go to seed')).toHaveCount(0);
    await shot('stalk-detail', { only: 'a' });
    await goto(b, `${base}/?item=${twin}`);
    await expect(b).toHaveURL(new RegExp(`/stalk/${twin}$`), slow);
    await expect(b.getByTestId('totals')).toContainText('1 lantern', slow);
    await goto(a, base);
    await goto(b, base);
  });

  await step('one tick of an Either is enough for both, and can be taken back', async () => {
    await plant(a, 'home-plants');
    const id = await idOf(a, 'Water the plants');
    await button(b, 'Join in').first().click(slow);
    await b.getByRole('dialog').getByRole('button', { name: 'Join in' }).click();
    await button(b, 'Tick Water the plants').click(slow);
    for (const page of [a, b]) await grown(page, id, 1, 0);
    await expect(row(a, 'Water the plants').getByRole('img', { name: `Done by ${pair.b.name}` }).or(row(a, 'Water the plants').getByTestId('company'))).toBeVisible(slow);
    await expect(button(a, 'Tick Water the plants')).toHaveCount(0);
    await button(b, 'Undo Water the plants').click();
    for (const page of [a, b]) await grown(page, id, 0, 0);
    await expect(button(a, 'Tick Water the plants')).toBeVisible(slow);
  });

  await step('a stalk reaches the light while B is away; B hears of it once', async () => {
    await plant(a, 'table-water');
    const id = await idOf(a, 'Water before anything');
    await button(b, 'Join in').first().click(slow);
    await b.getByRole('dialog').getByRole('button', { name: 'Join in' }).click();
    await expect(button(b, 'Tick Water before anything')).toBeVisible(slow);
    await goto(b, '/');
    // Five weeks in a moment: the checkpoint is moved to one span below the light.
    await a.evaluate(async ([coll, key]) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.update(coll, key, (s) => ({ ...s, spans: s.goal - 1 }));
    }, [STALKS, id]);
    const before = Number(await a.getByTestId('canopy-mat').getAttribute('data-width'));
    await button(a, 'Tick Water before anything').click(slow);
    // The big news keeps its line: the everyday one of the tick gives way to it.
    await expect(a.getByRole('status').filter({ hasText: /reached the canopy|broke the surface|made it to the light/ })).toBeVisible(slow);
    await expect(button(a, 'Water before anything, in the canopy, open details')).toBeVisible(slow);
    await shot('canopy', { only: 'a', settle: 500 });
    expect(Number(await a.getByTestId('canopy-mat').getAttribute('data-width'))).toBeGreaterThan(before);
    await expect.poll(async () => (await stored(a, id))?.paid?.c ?? false, slow).toBe(true);
    expect((await stored(a, id)).pearlAt).toBeUndefined();
    await goto(b, base);
    await expect(b.getByText('Since you were here')).toBeVisible(slow);
    await expect(b.getByRole('status').filter({ hasText: 'Water before anything reached the canopy.' })).toBeVisible();
    await shot('since', { only: 'b' });

    // The Pearl was waiting for the other one.
    await button(b, 'Tick Water before anything').click(slow);
    await expect.poll(async () => (await stored(b, id))?.paid?.p ?? false, slow).toBe(true);
    await reload(b);
    await expect(row(b, 'Water before anything')).toBeVisible(slow);
    await b.waitForTimeout(2500);
    await expect(b.getByText('Since you were here')).toHaveCount(0);
    await expect(button(b, 'Water before anything, in the canopy, 1 lantern, open details')).toBeVisible();
  });

  await step('B ticks and plants without a signal; A sees both, and the lantern lights, when B is back', async () => {
    await plant(a, 'kind-thank-you');
    const id = await idOf(a, 'One real thank-you');
    await button(b, 'Join in').first().click(slow);
    await b.getByRole('dialog').getByRole('button', { name: 'Join in' }).click();
    await expect(button(b, 'Tick One real thank-you')).toBeVisible(slow);
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await b.context().setOffline(true);
    await button(a, 'Tick One real thank-you').click();
    await grown(a, id, 1, 0);
    await button(b, 'Tick One real thank-you').click();
    await grown(b, id, 1, 0);
    // Planting needs no signal either.
    await button(b, 'Plant a holdfast').click();
    await b.getByTestId('templates').getByRole('button', { name: /Somewhere new/ }).click(slow);
    await button(b, 'Plant it').click(slow);
    await expect(row(b, 'Somewhere new')).toBeVisible(slow);
    const planted = await idOf(b, 'Somewhere new');
    await grown(b, planted, 0, 0);
    await shot('offline', { only: 'b' });
    await b.context().setOffline(false);
    await expect(row(a, 'Somewhere new')).toBeVisible({ timeout: 45_000 });
    for (const page of [a, b]) {
      await expect(stalk(page, id)).toHaveAttribute('data-spans', '2', { timeout: 45_000 });
      await expect(stalk(page, id)).toHaveAttribute('data-lanterns', '1', slow);
    }
  });

  await step('my Low Tide folds the beds, and the garden keeps', async () => {
    const lowTide = (page, on) => page.evaluate(async (value) => {
      const kit = await import('/src/kits/pet-cove-kit/index.ts');
      await kit.setLowTide({ on: value });
    }, on);
    const spans = await stalk(b, twin).getAttribute('data-spans');
    await lowTide(b, true);
    await expect(b.getByText('Resting. The garden keeps.')).toBeVisible(slow);
    await expect(row(b, 'A wander')).toHaveCount(0);
    expect(await stalk(b, twin).getAttribute('data-spans')).toBe(spans);
    await shot('resting', { only: 'b' });
    await button(b, 'Show the beds anyway').click();
    await expect(row(b, 'A wander')).toBeVisible();
    await lowTide(b, false);
    await expect(b.getByText('Resting. The garden keeps.')).toHaveCount(0, slow);
  });

  await step('what only one of us grows can go to seed, and the Float stays as wide', async () => {
    const mat = Number(await a.getByTestId('canopy-mat').getAttribute('data-width'));
    await plant(a, 'talk-two-good');
    const id = await idOf(a, 'Two good things');
    await goto(a, `${base}/stalk/${id}`);
    await expect(button(a, 'Step back')).toHaveCount(0);
    await button(a, 'Let it go to seed').click(slow);
    await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: 'Let it go to seed', exact: true }).click();
    await expect(a).toHaveURL(new RegExp(`${base}/?$`), slow);
    for (const page of [a, b]) await expect(row(page, 'Two good things')).toHaveCount(0, slow);
    expect(Number(await a.getByTestId('canopy-mat').getAttribute('data-width'))).toBe(mat);
    await goto(b, `${base}/stalk/${id}`);
    await expect(b.getByText('Gone to seed. What it grew stays grown.')).toBeVisible(slow);
    await expect(button(b, 'Join in')).toHaveCount(0);
  });
}
