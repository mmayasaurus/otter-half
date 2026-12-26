// Acceptance 19 on two phones: two Tenders made side by side with a live peek, both signings, the other half's sheet, a loadout swap,
// a Standing Order and Fray trying it, then level 8 through the workbench and a Pair Knack sealed one after the other.
export const timeout = 600;

/** Read this module's or the save kit's documents through the app's own SDK. */
const docs = (page, coll) => page.evaluate(async (name) => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load(name);
  return db.list(name).filter((d) => d.data).map((d) => ({ id: d.id, ...d.data }));
}, coll);

export default async function ({ a, b, pair, shot, step, expect, goto, reload, log }) {
  const next = (page) => page.getByRole('button', { name: 'Next', exact: true });
  const radio = (page, name) => page.getByRole('radio', { name });
  const names = { a: pair.a.name, b: pair.b.name };

  await step('both phones open on a finished-looking Tender', async () => {
    for (const p of [a, b]) {
      await expect(p.getByText('1 of 6: Look')).toBeVisible();
      await expect(next(p)).toBeEnabled();
    }
    await shot('look');
  });

  await step('A shuffles and B sees it', async () => {
    await expect(b.getByTestId('their-place')).toHaveAttribute('data-seen', 'peek');
    await a.getByRole('button', { name: 'Shuffle' }).click();
    await a.getByRole('button', { name: 'Shuffle' }).click();
    const mine = await a.getByTestId('my-figure').getByRole('img').getAttribute('aria-label');
    const coat = /with (.+?) and/.exec(mine)[1];
    await expect(b.getByTestId('their-place').getByRole('img')).toHaveAttribute('aria-label', new RegExp(coat), { timeout: 3000 });
    await a.getByRole('button', { name: 'Undo' }).click();
    await radio(a, 'Colors: Ember').click();
    await expect(radio(a, 'Colors: Ember')).toBeChecked();
    await shot('peek');
  });

  await step('A names the Tender, and a reload keeps the place', async () => {
    await next(a).click();
    await expect(next(a)).toBeDisabled();
    await expect(a.getByText('A name first. Any name.')).toBeVisible();
    await a.getByLabel('Name', { exact: true }).fill('Juniper');
    await expect(a.getByText('This is Juniper.')).toBeVisible();
    await shot('name');
    await next(a).click();
    await expect(a.getByText('3 of 6: Origin')).toBeVisible();
    await radio(a, /Harbor Clerk|Clerk/).click();
    await a.waitForTimeout(700);
    await reload(a);
    await expect(a.getByText('3 of 6: Origin')).toBeVisible();
    await expect(radio(a, /Clerk/)).toBeChecked();
    expect((await docs(b, 'rpg-hero.drafts')).every((d) => d.name !== 'Juniper')).toBe(true);
    await shot('origin');
    // an address past the first open step leads back to it
    await goto(a, '/f/rpg-hero/new/traits');
    await expect(a.getByText('4 of 6: Temperaments')).toBeVisible();
  });

  await step('A picks two words, Breakwater and Traits, and signs', async () => {
    await a.getByRole('button', { name: /^Steady/ }).click();
    await expect(a.getByText('One more word.')).toBeVisible();
    await a.getByRole('button', { name: /^Dreamy/ }).click();
    await expect(a.getByText('Mostly Steady, a little Dreamy')).toBeVisible();
    await shot('temperaments');
    await next(a).click();
    await radio(a, /^Breakwater/).click();
    await expect(a.getByText(`Every pair works. ${names.b} can pick anything after you.`)).toBeVisible();
    await shot('calling-a');
    await next(a).click();
    await expect(a.locator('[data-trait="brawn"]')).toHaveAttribute('data-value', '2');
    await a.locator('[data-trait="heart"]').click();
    await a.locator('[data-trait="wits"]').click();
    await a.locator('[data-trait="wits"]').click();
    await a.locator('[data-trait="finesse"]').click();
    await shot('traits');
    await a.getByRole('button', { name: 'Suggested' }).click();
    await next(a).click();
    await expect(a.getByText(/^Juniper, a .+ turned Breakwater\. Mostly Steady, a little Dreamy\.$/)).toBeVisible();
    await shot('sign');
    await a.getByRole('button', { name: 'Sign the register' }).dblclick();
    await expect(a.getByRole('heading', { name: 'One end tied.' })).toBeVisible({ timeout: 20000 });
    await shot('welcome-one');
    await expect(b.getByTestId('their-place')).toHaveAttribute('data-seen', 'saved');
  });

  await step('B makes the other half and reads what the two do together', async () => {
    await next(b).click();
    await b.getByRole('group', { name: 'Name ideas' }).getByRole('button').first().click();
    await b.getByLabel('Name', { exact: true }).fill('Mo');
    await next(b).click();
    await radio(b, /^Second Career|Second Career/).click();
    await radio(b, 'Brawn').click();
    await next(b).click();
    await b.getByRole('button', { name: /^Wry/ }).click();
    await b.getByRole('button', { name: /^Sunny/ }).click();
    await next(b).click();
    await radio(b, /^Whipcord/).click();
    const panel = b.getByTestId('pair-panel');
    await expect(panel.getByText('2 links', { exact: true })).toBeVisible();
    await expect(panel).toContainText('Seawall Whipping');
    await expect(panel).toContainText('Snapline Swell');
    await b.waitForTimeout(400);
    await panel.scrollIntoViewIfNeeded();
    await shot('calling-b');
    await next(b).click();
    await next(b).click();
    await b.getByRole('button', { name: 'Sign the register' }).click();
    await b.waitForTimeout(950);
    await shot('signing');
    await expect(b.getByRole('heading', { name: 'That is both ends.' })).toBeVisible({ timeout: 20000 });
    await expect(a.getByRole('heading', { name: 'That is both ends.' })).toBeVisible();
    await shot('welcome-both');
    const heroes = await docs(a, 'rpg-save.heroes');
    expect(heroes).toHaveLength(2);
    expect(heroes.every((h) => h.equip.memento)).toBe(true);
    expect(await docs(a, 'rpg-save.items')).toHaveLength(2);
  });

  await step('A reads the other sheet and cannot change it', async () => {
    await a.getByRole('button', { name: 'Look over my Tender' }).click();
    await expect(a.getByTestId('hero-name')).toHaveText('Juniper');
    await shot('sheet');
    await a.getByRole('navigation', { name: 'Whose Tender' }).getByRole('button', { name: /Mo/ }).click();
    await expect(a.getByTestId('hero-name')).toHaveText('Mo');
    await expect(a.getByTestId('edit-row')).toHaveCount(0);
    await expect(a.getByTestId('pending')).toHaveCount(0);
    await a.getByRole('tab', { name: 'Orders' }).click();
    await expect(a.getByText(`${names.b}'s list, as Fray reads it.`)).toBeVisible();
    for (const n of ['Add an order', 'Watch Fray try it', /^Move order/, /^Clear order/]) await expect(a.getByRole('button', { name: n })).toHaveCount(0);
    await shot('partner-orders');
    await a.getByRole('navigation', { name: 'Whose Tender' }).getByRole('button', { name: /Juniper/ }).click();
  });

  await step('A changes an order and watches Fray try it', async () => {
    const first = a.locator('[data-rule="0"]');
    await expect(first).toBeVisible();
    await a.getByRole('button', { name: 'Clear order 2' }).click();
    await expect(a.getByText('Orders saved')).toBeVisible();
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(a.locator('[data-rule="2"]')).toBeVisible();
    await a.locator('[data-rule="2"]').getByRole('button').first().click();
    await a.getByRole('radio', { name: 'I have Focus saved' }).click();
    await a.getByRole('radio', { name: '2', exact: true }).click();
    await a.getByRole('radio', { name: 'Go big' }).click();
    await a.getByRole('radio', { name: 'The least tangled' }).click();
    await a.waitForTimeout(400);
    await shot('rule');
    const words = await a.getByTestId('rule-sentence').locator('.sr-only').innerText();
    await a.getByRole('button', { name: 'Done' }).click();
    await expect(a.locator('[data-rule="2"]')).toContainText(words);
    await shot('orders');
    const count = async () => (await Promise.all(['rpg-save.runs', 'rpg-save.receipts', 'rpg-save.items', 'rpg-save.yarn'].map((x) => docs(a, x)))).map((x) => x.length).join();
    const before = await count();
    await a.getByRole('button', { name: 'Watch Fray try it' }).click();
    await expect(a.getByTestId('try-it')).toBeVisible();
    log(`three untanglings in ${await a.evaluate(() => document.documentElement.dataset.tryMs)} ms`);
    await a.waitForTimeout(400);
    await shot('try-it');
    await a.getByRole('button', { name: 'Try three more' }).click();
    await expect(a.getByTestId('try-it')).toHaveAttribute('data-press', '1');
    expect(await count()).toBe(before);
    await a.getByTestId('tally').scrollIntoViewIfNeeded();
    await shot('tally');
    await a.keyboard.press('Escape');
    await expect(a.getByTestId('try-it')).toHaveCount(0);
  });

  await step('level 8 brings a fourth skill, a Trait point and a Pair Knack', async () => {
    await goto(a, '/f/rpg-hero/dev');
    await a.getByRole('button', { name: 'Grant XP to level 8' }).click();
    await expect(a.getByText('Level 8')).toBeVisible();
    await goto(a, '/f/rpg-hero');
    await expect(a.getByTestId('pending')).toContainText('A Pair Knack is ready');
    await a.waitForTimeout(800);
    await shot('sheet-8');
    await a.getByRole('tab', { name: /Skills/ }).click();
    const loadout = a.getByTestId('loadout').getByRole('button');
    await expect(loadout).toHaveCount(4);
    await loadout.first().click();
    await shot('swap');
    await a.locator('li', { has: a.getByText('new', { exact: true }) }).getByRole('button').last().click();
    await a.waitForTimeout(500);
    await shot('skills');
    await a.getByRole('tab', { name: /Growth/ }).click();
    await a.getByRole('button', { name: 'Brawn, one more' }).click();
    await shot('growth');
    await a.getByRole('button', { name: 'Save' }).click();
    await expect(a.getByText('All placed')).toBeVisible();
  });

  await step('A seals a Knack; B sees that, and not what', async () => {
    await a.getByRole('tab', { name: /Knacks/ }).click();
    const offers = a.locator('[data-tier="1"] [data-offer]');
    await expect(offers).toHaveCount(3);
    await offers.nth(0).click();
    await shot('knack-open');
    await a.getByRole('button', { name: 'Seal my pick' }).click();
    await expect(a.getByText('Picked and sealed.')).toBeVisible();
    await b.getByRole('button', { name: 'Look over my Tender' }).click();
    await b.getByRole('tab', { name: /Knacks/ }).click();
    await expect(b.getByText(new RegExp(`${names.a} has picked`))).toBeVisible();
    await expect(b.getByTestId('slot-theirs').locator('[data-knack]')).toHaveCount(0);
    await shot('knack-sealed');
    const same = (page) => page.locator('[data-tier="1"] [data-offer]').evaluateAll((all) => all.map((x) => x.dataset.offer).join());
    expect(await same(b)).toMatch(/^kn-1-.+,kn-1-.+,kn-1-/);
  });

  await step('B seals another; both phones end with the same one', async () => {
    await b.locator('[data-tier="1"] [data-offer]').nth(1).click();
    await b.getByRole('button', { name: 'Seal my pick' }).click();
    for (const p of [a, b]) await expect(p.locator('[data-tier="1"][data-state="chosen"]')).toBeVisible({ timeout: 20000 });
    await shot('knack-chosen');
    const [x, y] = await Promise.all([a, b].map((p) => p.locator('[data-tier="1"] [data-knack]').getAttribute('data-knack')));
    expect(x).toBe(y);
    const camp = (await docs(a, 'rpg-save.campaign'))[0];
    expect(camp.knacks).toEqual([x]);
    expect([pair.a.id, pair.b.id]).toContain(camp.swayHeldBy);
    await reload(b);
    await expect(b.locator(`[data-tier="1"] [data-knack="${x}"]`)).toBeVisible();
    await expect(b.getByText('Both of you have this')).toBeVisible();
    const feed = (await docs(a, 'core.feed').catch(() => [])).filter((f) => JSON.stringify(f).includes('rpg.knack.8'));
    log(`feed lines for the Knack: ${feed.length}`);
  });
}
