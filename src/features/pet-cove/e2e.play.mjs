// Two phones, one Cove (spec 10.19): A founds it, does first run and leaves a keepsake; B arrives later, opens it,
// breathes and paddles off; both see two rings and two Pearls; a paddle comes home; evening, morning, a reload.
export const timeout = 900;

const SLOW = { timeout: 30_000 };
const NOTE = 'Saved you the warm side of the kelp.';

/** Pearls the Cove itself has brought in. The purse can hold more: other parts of the app have rewards of their own. */
const pearls = (page) => page.evaluate(async () => {
  const { db } = await import('/src/core/sdk/index.ts');
  const coll = `core.ledger.${new Date().toISOString().slice(0, 7)}`;
  await db.load(coll);
  return db.list(coll).filter((d) => d.data.kind === 'grant' && d.data.feature.startsWith('pet-cove')).reduce((sum, d) => sum + (d.data.pearls ?? 0), 0);
});
const careToday = (page) => page.evaluate(async () => {
  const { db } = await import('/src/core/sdk/index.ts');
  const month = new Date().toISOString().slice(0, 7);
  const coll = `pet-cove-kit.care.${month}`;
  await db.load(coll);
  return db.list(coll).filter((d) => d.data.source === 'pet-cove').map((d) => ({ kind: d.data.kind, share: d.data.share, by: d.data.by }));
});
const byButton = (page, name) => page.getByRole('button', { name }).first();

const nameField = (page) => page.getByRole('textbox', { name: 'Name' });
const careToast = (page) => page.locator('.ck-fluff');
const tucked = (page) => page.locator('[data-tucked]');

/** Five minutes is a long wait for a test: this paddle is due home in a few seconds instead. */
const nearlyHome = (page) => page.evaluate(async () => {
  const { db, now, session } = await import('/src/core/sdk/index.ts');
  const { setWhereabouts } = await import('/src/kits/pet-cove-kit/index.ts');
  const me = session.get().me.id;
  const backAt = now() + 4000;
  await db.merge('pet-cove.me', me, { firstRun: { paddle: { backAt } } }, { private: true });
  await setWhereabouts({ state: 'voyage', until: backAt, label: 'a first paddle round the point' });
});

export default async function play({ a, b, pair, shot, step, expect, open, reload, log }) {
  const slot = (page, who) => page.locator(`[data-slot="${who}"]`);

  await step('A opens the Cove for the first time and meets their otter', async () => {
    await open(a, '/');
    await expect(nameField(a)).toBeVisible(SLOW);
    await shot('01-meet');
    await nameField(a).fill('Mossy');
    await byButton(a, 'Hello, Mossy').click();
    await expect(a.locator('[data-tiny-card="sip"]')).toBeVisible(SLOW);
    await shot('02-tiny');
    await open(a, '/'); // closed half-way: the Cove takes up the thread where it was left
    await expect(a.locator('[data-tiny-card="sip"]')).toBeVisible(SLOW);
  });

  await step('A has a sip of something and sees the paddle-off', async () => {
    await a.locator('[data-tiny-card="sip"]').click();
    const away = a.locator('[data-beat="away"]').waitFor(SLOW);
    await byButton(a, "It's down").click();
    await away;
    await shot('03-paddle-off');
    await expect(a.locator('[data-beat="gone"]')).toBeVisible(SLOW);
    await expect(careToast(a)).toHaveCount(0); // it would cover the two buttons; the Float shows it
    await shot('04-ring-stays');
    const care = await careToday(a);
    expect(care).toHaveLength(1);
    expect(care[0].kind).toBe('goal');
    expect(await careToday(b)).toHaveLength(0);
  });

  await step('A leaves a keepsake with a note', async () => {
    await byButton(a, 'Leave something for your partner').click();
    await expect(a.locator('[data-keepsake]')).toHaveCount(3, SLOW);
    await a.locator('[data-keepsake] button').first().click();
    await a.getByLabel('A note, if you like').fill(NOTE);
    await shot('05-keepsake');
    await byButton(a, 'Leave it').click();
    await expect(slot(a, 'me')).toHaveAttribute('data-state', 'out', SLOW);
    await expect(a.getByText(/First paddle · back in [1-5] min/)).toBeVisible(SLOW);
    await expect(careToast(a)).toBeVisible(SLOW);
    await shot('06-float-a');
  });

  await step('B arrives: A is out on a paddle and a parcel is waiting', async () => {
    await open(b, '/');
    await expect(b.getByText('Mossy has been keeping a patch of kelp warm.')).toBeVisible(SLOW);
    await expect(slot(b, 'partner')).toHaveAttribute('data-state', 'out', SLOW);
    await shot('07-arrive');
    await byButton(b, 'Tap the parcel to untie it').click();
    await expect(b.locator('[data-opened="welcome"]')).toBeVisible(SLOW);
    await expect(b.getByText(NOTE)).toBeVisible();
    await b.waitForTimeout(900);
    await shot('08-parcel');
    await byButton(b, 'Lovely').click();
    await expect(b.getByText('Yours to keep.')).toBeVisible(SLOW);
  });

  await step('B meets their otter, breathes three times and paddles off', async () => {
    await byButton(b, 'Meet your otter').click();
    await nameField(b).fill('Biscuit');
    await byButton(b, 'Hello, Biscuit').click();
    await b.locator('[data-tiny-card="breaths"]').click();
    await b.waitForTimeout(3500);
    await shot('09-breath');
    await expect(b.locator('[data-beat="gone"]')).toBeVisible({ timeout: 70_000 });
    await byButton(b, 'Have a look around').click();
    await expect(slot(b, 'me')).toHaveAttribute('data-state', 'out', SLOW);
  });

  await step('Two Pearls on both phones, two rings on the water', async () => {
    await expect.poll(() => pearls(a), SLOW).toBe(2);
    await expect.poll(() => pearls(b), SLOW).toBe(2);
    await expect(slot(a, 'partner')).toHaveAttribute('data-pose', 'ring', SLOW);
    await expect(slot(a, 'me')).toHaveAttribute('data-pose', 'ring');
    await shot('10-two-rings');
  });

  await step("A looks at B's otter: a name and a stage, nothing measured", async () => {
    await slot(a, 'partner').click();
    const sheet = a.locator('[data-sheet="partner"]');
    await expect(sheet.getByRole('heading', { name: 'Biscuit' })).toBeVisible(SLOW);
    await expect(sheet).toContainText(`${pair.b.name}'s otter`);
    await expect(sheet).toContainText('Fluff');
    const words = await sheet.innerText();
    for (const secret of [/warmth/i, /tide day/i, /last seen/i, /online/i]) expect(words).not.toMatch(secret);
    await byButton(sheet, 'Wave').click();
    await expect(byButton(sheet, 'Waved')).toBeDisabled(SLOW);
    await a.waitForTimeout(700);
    await shot('11-partner-sheet');
    await a.keyboard.press('Escape');
    await expect(sheet).toBeHidden(SLOW);
    await a.waitForTimeout(600);
    await expect(slot(a, 'partner')).toBeVisible(); // closing a sheet lands on the Float, not a step further back
  });

  await step("B's paddle comes home, and the find is kept once", async () => {
    await nearlyHome(b);
    await expect(byButton(b, 'See what came home')).toBeVisible(SLOW);
    await expect(slot(b, 'me')).toHaveAttribute('data-state', /back|home/, SLOW);
    await b.waitForTimeout(1800);
    await shot('12-paddle-back');
    await reload(b);
    await byButton(b, 'See what came home').click();
    await expect(b.locator('[data-sheet="back"]')).toBeVisible(SLOW);
    await reload(b); // the sheet is a route: a cold open on it waits for the story instead of saying there is none
    await expect(byButton(b, 'Keep it')).toBeVisible(SLOW);
    await b.waitForTimeout(500);
    await shot('13-back-sheet');
    await byButton(b, 'Keep it').click();
    await expect(b.locator('[data-sheet="back"]')).toBeHidden(SLOW);
    await expect(b.getByRole('button', { name: 'See what came home' })).toHaveCount(0, SLOW);
    await expect(slot(b, 'me')).toHaveAttribute('data-state', 'home', SLOW);
    await nearlyHome(a);
    await byButton(a, 'See what came home').click(SLOW);
    await byButton(a, 'Keep it').click(SLOW);
    await expect(a.locator('[data-sheet="back"]')).toBeHidden(SLOW);
    await a.waitForTimeout(600); // the sheet's own steps back are over before the next cold open
    await expect(slot(a, 'me')).toHaveAttribute('data-state', 'home', SLOW);
  });

  await step('A real voyage comes home: news for its owner, plain home for the other phone', async () => {
    await b.evaluate(async () => {
      const { now } = await import('/src/core/sdk/index.ts');
      const { setWhereabouts } = await import('/src/kits/pet-cove-kit/index.ts');
      await setWhereabouts({ state: 'voyage', until: now() + 9000, label: 'Mussel Steps' });
    });
    await expect(slot(a, 'partner')).toHaveAttribute('data-state', 'out', SLOW);
    await expect(slot(b, 'me')).toHaveAttribute('data-state', 'back', SLOW);
    await expect(slot(a, 'partner')).toHaveAttribute('data-state', 'home', SLOW);
    expect(await a.locator('body').innerText()).not.toMatch(/something for you/i);
    await b.waitForTimeout(1500);
    await shot('13b-voyage-back');
    await slot(b, 'me').click();
    await expect.poll(() => new URL(b.url()).pathname, SLOW).toMatch(/^\/f\/pet-voyages/);
    await open(b, '/');
    await expect(slot(b, 'me')).toHaveAttribute('data-state', 'home', SLOW);
  });

  await step('Evening: A holds a paw alone and is wrapped in kelp', async () => {
    await open(a, '/?clock=21:30');
    await expect(a.locator('[data-dock="open"]')).toBeVisible(SLOW);
    await shot('14-dock');
    const pad = a.locator('[data-dock="open"] .ck-pad');
    await pad.focus();
    await a.keyboard.down('Enter');
    await expect(tucked(a)).toContainText('Wrapped in kelp. Anchored for the night.', SLOW);
    await a.keyboard.up('Enter');
    await expect(tucked(a)).toContainText('All tucked in. See you on the morning tide.');
    await expect(slot(a, 'me')).toHaveAttribute('data-pose', 'sleep-kelp', SLOW);
    await a.waitForTimeout(800);
    await shot('15-kelp-wrap');
  });

  await step('The morning after a night only A held: B was anchored, A hears nothing about B', async () => {
    // Before 5 in the morning "tonight" still belongs to yesterday's date, so the morning after it is today.
    const day = new Date().getHours() < 5 ? 0 : 1;
    await open(b, `/?clock=07:30&day=${day}`);
    await expect(b.locator('[data-morning="anchored"]')).toContainText('You were anchored', SLOW);
    await open(a, `/?clock=07:30&day=${day}`);
    const mine = a.locator('[data-morning="kelp"]');
    await expect(mine).toContainText('slept wrapped in kelp', SLOW);
    expect(await mine.innerText()).not.toMatch(/Biscuit/);
    await shot('16-morning');
    await reload(b);
    await expect(slot(b, 'me')).toBeVisible(SLOW);
    await expect(b.locator('[data-morning]')).toHaveCount(0);
  });

  await step('B holds too: rafted up on both phones, one Pearl', async () => {
    const before = await pearls(a);
    await open(a, '/?clock=21:40');
    await open(b, '/?clock=21:40');
    await expect(b.locator('[data-dock="open"]')).toContainText('Turning in? Hold', SLOW);
    await byButton(b, 'Tap instead').click();
    await expect(tucked(b)).toContainText('Rafted up. One Pearl for the two of you.', SLOW);
    await expect(slot(b, 'pair')).toBeVisible(SLOW);
    await expect(slot(a, 'pair')).toBeVisible(SLOW);
    await expect.poll(() => pearls(a), SLOW).toBe(before + 1);
    await expect.poll(() => pearls(b), SLOW).toBe(before + 1);
    await shot('17-rafted');
  });

  await step('The rest of the Cove: my sheet, the map, settings, Low Tide', async () => {
    await open(a, '/me');
    await expect(a.getByText('Your tide days: 1')).toBeVisible(SLOW);
    await open(b, '/map');
    await expect(b.getByRole('heading', { name: 'Cove map' })).toBeVisible(SLOW);
    await b.waitForTimeout(700);
    await shot('18-me-and-map');
    await open(a, '/settings');
    await expect(a.getByText('Just for you')).toBeVisible(SLOW);
    await a.getByRole('radio', { name: 'South' }).click();
    await a.getByRole('radio', { name: 'Ask first' }).click();
    await expect(a.getByText('Pearl spending is now: Ask first')).toBeVisible(SLOW);
    await open(b, '/settings?focus=world');
    await expect(b.getByRole('radio', { name: 'South' })).toBeChecked(SLOW);
    await b.waitForTimeout(500);
    await shot('19-settings');
    await open(a, '/low-tide');
    await a.getByRole('switch', { name: 'Low Tide' }).click();
    const squeeze = byButton(a, 'One squeeze. That counts for today.');
    await expect(squeeze).toBeVisible(SLOW);
    await shot('20-low-tide');
    await squeeze.click();
    await expect(a.getByRole('dialog', { name: 'Low Tide' })).toBeHidden(SLOW);
    await a.waitForTimeout(600); // its steps back are over before the next cold open
    await open(a, '/low-tide');
    await expect(byButton(a, 'Squeezed. That counted.')).toBeDisabled(SLOW);
    log('done');
  });
}
