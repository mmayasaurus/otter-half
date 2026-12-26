// The Kitbag on two phones: loot, a gift with a note, a delivery while one phone is away, mending, making, a Twin, tidying.
// Seeds through the kit on each phone (spec 11.3). Needs no other feature.
export const timeout = 780;
const BAG = '/f/rpg-gear';

const HEROES = {
  a: { name: 'Pebble', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3A857', trim: '#D98A2B' } },
  b: { name: 'Moss', calling: 'whipcord', fur: 'driftwood-gray', palette: { main: '#5E7F63', accent: '#C76B5A', trim: '#E3E3E6' } },
};

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const long = { timeout: 30_000 };
  const button = (page, name, o = {}) => page.getByRole('button', { name, ...o });
  const sign = (page, h) => page.evaluate(async (who) => {
    const { rpg } = await import('/src/kits/rpg-save/index.ts');
    const { loadIndex, defaultLoadout, knownSkillsAt } = await import('/src/kits/rpg-content/index.ts');
    const c = await loadIndex([]);
    const [t1, t2] = c.all('temperament').map((t) => t.id);
    await rpg.createHero({
      name: who.name, calling: who.calling, origin: c.all('origin')[0].id, temperaments: [t1, t2],
      look: { kin: 'otter', fur: who.fur, face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: who.palette },
      traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, who.calling, 1), knownSkillIds: knownSkillsAt(c, who.calling, 1),
    });
  }, h);
  const grant = (page, bundle, key, to) => page.evaluate(async ([x, k, t]) => {
    const { rpg } = await import('/src/kits/rpg-save/index.ts');
    return (await rpg.grant(x, k, t ? { to: t } : {})).items;
  }, [bundle, key, to]);
  const item = (baseId, stat, value, more = {}) => ({ baseId, ilvl: 1, rarity: 0, plus: 0, stat: { id: stat, value }, ...more });
  /** Reads "You 12" for one material. */
  const have = async (page, id) => Number((await page.locator(`[data-material="${id}"]`).innerText()).match(/You (\d+)/)?.[1]);
  const stores = async (page) => { await page.getByRole('radio', { name: 'Stores' }).click(); await expect(page.locator('[data-material="spare-line"]')).toBeVisible(long); };
  /** A dialog is gone, and so is the step in the history that let the back gesture close it. */
  const closed = async (page) => { await expect(page.getByRole('dialog')).toHaveCount(0, long); await page.waitForTimeout(400); };
  const tray = (page) => page.getByTestId('tray');

  await step('without a campaign the bag points to the Adventure', async () => {
    await expect(a.getByText('The bag comes with the job')).toBeVisible(long);
    await shot('no-campaign', { only: 'a' });
  });

  await step('two Tenders, two empty bags', async () => {
    await sign(a, HEROES.a);
    await sign(b, HEROES.b);
    for (const page of [a, b]) {
      await goto(page, BAG);
      await expect(page.getByTestId('stats')).toBeVisible(long);
      await expect(button(page, 'Back to the map')).toBeVisible();
    }
    await expect(a.getByRole('radio', { name: 'Moss' })).toBeVisible(long);
  });
  await shot('empty');

  const ids = await a.evaluate(async () => {
    const { theKit } = await import('/src/kits/rpg-save/instance.ts');
    const { me, partner } = theKit().env.crew();
    return { a: me.id, b: partner.id };
  });

  await step('A finds something for both: B has a parcel, A has a dot', async () => {
    await grant(a, { items: [item('it-second-best-oar', 'power', 2)] }, 'gear.loot.1');
    await expect(button(a, /Second-Best Oar, Common Tool, power plus 2, new/)).toBeVisible(long);
    await expect(tray(a)).toHaveCount(0);
    await expect(button(b, 'Parcel from Pebble')).toBeVisible(long);
    await shot('parcel');
    await button(b, 'Parcel from Pebble').click();
    await expect(b.getByTestId('unwrap')).toBeVisible();
    await shot('unwrap', { only: 'b' });
    await b.getByTestId('unwrap').click();
    await expect(b.getByTestId('unwrapped')).toBeVisible();
    await expect(b.getByText(/Unwrapped: Second-Best Oar, Common Tool, power plus 2\./)).toBeAttached();
    await b.waitForTimeout(400);
    await shot('unwrapped', { only: 'b' });
    await button(b, 'Into the bag').click();
    await expect(tray(b)).toHaveCount(0);
    await reload(b);
    await expect(b.getByTestId('grid')).toBeVisible(long);
    await expect(tray(b)).toHaveCount(0);
  });

  await step('A tries it on: the numbers promised are the numbers worn', async () => {
    await grant(a, { items: [item('it-lucky-bailer', 'power', 9, { rarity: 1, traitId: 'tr-early-riser' })] }, 'gear.a.2', ids.a);
    await button(a, /Lucky Bailer/).click();
    await expect(a.getByTestId('compare')).toContainText('Nothing worn here yet');
    await button(a, 'Wear it').click();
    await expect(button(a, 'Take it off')).toBeVisible(long);
    await a.goBack();
    await button(a, /Second-Best Oar/).click();
    const line = a.getByTestId('compare').locator('[data-stat="power"]').first();
    const promised = (await line.count()) ? Number((await line.innerText()).match(/→ (\d+)/)[1]) : null;
    await shot('compare', { only: 'a' });
    await button(a, 'Wear it').click();
    await expect(button(a, 'Take it off')).toBeVisible(long);
    await a.goBack();
    if (promised !== null) await expect(a.getByTestId('stats').locator('[data-stat="power"]')).toHaveText(String(promised));
    await expect(button(a, 'Tool: Second-Best Oar')).toBeVisible();
  });

  await step('A wraps what is worn, with a note; B has it at once, wears it, and A sees the ribbon', async () => {
    await button(a, 'Tool: Second-Best Oar').click();
    await button(a, 'Wrap as a gift').click();
    await expect(a.getByText('You are wearing this. It comes off when it is wrapped.')).toBeVisible();
    await a.getByLabel('A note, if you like').fill('For the long way home. שלום 🌊');
    await a.waitForTimeout(400);
    await shot('gift-sheet', { only: 'a' });
    await button(a, 'Tie the ribbon').click();
    await expect(button(a, 'Tool, empty')).toBeVisible(long);
    await expect(button(b, 'Gift from Pebble')).toBeVisible(long);
    await button(b, 'Gift from Pebble').click();
    await expect(b.getByText('From Pebble, with a note')).toBeVisible();
    await b.waitForTimeout(300);
    await shot('gift-parcel', { only: 'b' });
    await b.getByTestId('unwrap').click();
    await expect(b.getByText('For the long way home. שלום 🌊').first()).toBeVisible();
    await b.waitForTimeout(500);
    await shot('gift-open', { only: 'b' });
    await button(b, 'Wear it').click();
    await expect(button(b, 'Tool: Second-Best Oar, a gift')).toBeVisible(long);
    await a.getByRole('radio', { name: 'Moss' }).click();
    await expect(button(a, 'Tool: Second-Best Oar, a gift')).toBeVisible(long);
    await expect(a.getByText('Having a look. Moss does the packing.')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('ribbon');
    const told = await b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const inbox = (await db.fetch('core.inbox')).map((d) => d.data).filter((d) => d.link?.startsWith('/f/rpg-gear/item/'));
      const seen = (await db.fetch('rpg-gear.seen')).map((d) => d.id);
      return { inbox: inbox.map((d) => d.link), seen };
    });
    expect(told.inbox).toHaveLength(1);
    expect(told.seen).toEqual([ids.b]); // what A has opened never reaches B's phone
    await goto(b, told.inbox[0]);
    await expect(b.getByTestId('item')).toContainText('Second-Best Oar');
    await goto(b, BAG);
    await button(a, 'Tool: Second-Best Oar, a gift').click();
    await expect(a.getByText('For the long way home. שלום 🌊')).toBeVisible();
    for (const name of ['Wear it', 'Take it off', 'Wrap as a gift', 'Break down', 'Keep']) await expect(button(a, name, { exact: true })).toHaveCount(0);
    await goto(a, BAG);
  });

  await step('B is away while A sends a gift and four spare line; both are waiting afterwards', async () => {
    for (const [page, id] of [[a, ids.a], [b, ids.b]]) await grant(page, { mats: { 'spare-line': 30, 'tumbled-glass': 6, 'weathered-plank': 4, 'claim-ticket': 1 } }, `gear.mats.${id}`, id);
    await grant(a, { items: [item('it-good-pebble', 'ward', 3)] }, 'gear.a.3', ids.a);
    await stores(b);
    await expect.poll(() => have(b, 'spare-line'), long).toBe(30);
    await b.context().setOffline(true);
    await expect(b.getByText('Browsing only until the signal is back. Nothing is lost.')).toBeVisible(long);
    await shot('offline', { only: 'b' });

    await stores(a);
    await expect.poll(() => have(a, 'spare-line'), long).toBe(30);
    await a.locator('[data-material="spare-line"]').click();
    for (let i = 0; i < 3; i++) await button(a, /^(Increase|More)/).click();
    await a.waitForTimeout(300);
    await shot('give', { only: 'a' });
    await button(a, 'Give 4 to Moss').click();
    await expect.poll(() => have(a, 'spare-line'), long).toBe(26);
    await shot('stores', { only: 'a' });
    await a.getByRole('radio', { name: 'Bag' }).click();
    await a.getByTestId('grid').getByRole('button').filter({ hasNotText: 'Bailer' }).first().waitFor();
    await button(a, /Pebble, Common Memento/).click();
    await button(a, 'Wrap as a gift').click();
    await button(a, 'Tie the ribbon').click();
    await expect(button(a, /Pebble, Common Memento/)).toHaveCount(0, long);

    await b.context().setOffline(false);
    await expect(b.getByText('Browsing only until the signal is back.')).toHaveCount(0, long);
    await expect.poll(() => have(b, 'spare-line'), long).toBe(34);
    await b.getByRole('radio', { name: 'Bag' }).click();
    await expect(button(b, 'Gift from Pebble')).toBeVisible(long);
    await button(b, 'Bundle from Pebble').click();
    await expect(b.getByText(/Pebble left you 4 spare line\./i)).toBeVisible();
    await b.waitForTimeout(300);
    await shot('bundle', { only: 'b' });
    await button(b, 'Lovely').click();
    await b.getByTestId('unwrap').click();
    await button(b, 'Into the bag').click();
    await expect(tray(b)).toHaveCount(0);
  });

  await step('mending costs exactly what it says and stops at the Workbench level', async () => {
    await a.getByRole('radio', { name: 'Bench' }).click();
    await expect(a.getByText('Workbench level 1')).toBeVisible(long);
    await shot('bench', { only: 'a' });
    await button(a, 'Something from the bag').click();
    await a.getByTestId('picker').getByRole('button', { name: /Lucky Bailer/ }).click();
    await a.waitForTimeout(400);
    await shot('mend', { only: 'a' });
    await button(a, 'Mend it up').click();
    await expect(a.getByRole('dialog').getByText('Lucky Bailer +1')).toBeVisible(long);
    await button(a, 'Mend it up').click();
    await expect(a.getByText('Needs Workbench level 2').last()).toBeVisible(long);
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0, long);
    await stores(a);
    await expect.poll(() => have(a, 'spare-line'), long).toBe(18);
    await expect.poll(() => have(a, 'tumbled-glass'), long).toBe(5);
  });

  await step('making something pays once and stamps the page on both phones', async () => {
    await a.getByRole('radio', { name: 'Bench' }).click();
    await a.locator('[data-recipe="rc-borrowed-line"]').click();
    await expect(a.getByTestId('recipe')).toBeVisible();
    await shot('recipe', { only: 'a' });
    await button(a, 'Make it').click();
    await expect(a.getByTestId('unwrap')).toBeVisible(long);
    await a.waitForTimeout(300);
    await shot('cloth', { only: 'a' });
    await a.getByTestId('unwrap').click();
    await expect(a.getByTestId('unwrapped')).toBeVisible();
    await a.waitForTimeout(300);
    await shot('made', { only: 'a' });
    await button(a, 'Into the bag').click();
    await expect(a.locator('[data-recipe="rc-borrowed-line"]')).toContainText('Made', { ignoreCase: true, ...long });
    await b.getByRole('radio', { name: 'Bench' }).click();
    await expect(b.locator('[data-recipe="rc-borrowed-line"]')).toContainText('Made', { ignoreCase: true, ...long });
    await stores(a);
    await expect.poll(() => have(a, 'spare-line'), long).toBe(6);
  });

  await step('a Twin wakes once on each phone', async () => {
    for (const page of [a, b]) await goto(page, BAG);
    await grant(a, { items: [item('it-needle', 'power', 4)] }, 'gear.twin.a', ids.a);
    await grant(b, { items: [item('it-thread', 'power', 4)] }, 'gear.twin.b', ids.b);
    await button(a, /Needle, Common Tool/).click();
    await expect(a.getByTestId('twin')).toContainText('Half of Needle and Thread');
    await shot('twin-half', { only: 'a' });
    await button(a, 'Wear it').click();
    await expect(button(a, 'Take it off')).toBeVisible(long);
    await button(b, /Thread, Common Tool/).click();
    await button(b, 'Wear it').click();
    for (const page of [a, b]) {
      await expect(page.getByTestId('twin-ceremony')).toBeVisible(long);
      await expect(page.getByTestId('twin-ceremony')).toContainText('Needle and Thread');
    }
    await a.waitForTimeout(1900);
    await shot('twin');
    for (const page of [a, b]) {
      await button(page, 'Onward').click();
      await expect(page.getByTestId('twin')).toContainText('Awake');
      await closed(page);
      await reload(page);
      await expect(page.getByTestId('twin')).toContainText('Awake', long);
      await expect(page.getByTestId('twin-ceremony')).toHaveCount(0);
    }
  });

  await step('spares become rope, and the bag says what it gained', async () => {
    const many = Array.from({ length: 12 }, (_, i) => item(['it-sensible-vest', 'it-second-best-oar', 'it-working-whistle'][i % 3], ['poise', 'power', 'ward'][i % 3], 2 + (i % 5)));
    await grant(a, { items: many }, 'gear.a.many', ids.a);
    await goto(a, BAG);
    // the bailer, the heaving line, the needle and these twelve
    await expect(a.getByRole('button', { name: /^All/ }).or(a.getByRole('radio', { name: /^All/ })).first()).toContainText('15', long);
    await shot('full-bag', { only: 'a' });
    // looked at for a second, then on to another screen: the dots are out, and what is not new can be spare
    await a.waitForTimeout(1000);
    await stores(a);
    await expect.poll(() => have(a, 'spare-line'), long).toBe(6);
    await a.waitForTimeout(800);
    await goto(a, `${BAG}/tidy`);
    await expect(a.getByTestId('suggested').getByRole('button').first()).toBeVisible(long);
    await shot('tidy', { only: 'a' });
    const gives = Number((await a.getByTestId('gives').innerText()).match(/(\d+) spare line/i)[1]);
    await button(a, /^Break down \d/).click();
    await shot('confirm', { only: 'a' });
    await a.getByRole('alertdialog').getByRole('button', { name: 'Break down' }).click();
    await expect(a.getByTestId('broken')).toBeVisible({ timeout: 60_000 });
    await a.waitForTimeout(900);
    await shot('broken', { only: 'a' });
    await button(a, 'Lovely').click();
    await closed(a);
    await goto(a, `${BAG}/stores`);
    await expect.poll(() => have(a, 'spare-line'), long).toBe(6 + gives);
  });

  await step('nothing scrolls sideways on any screen', async () => {
    for (const path of ['', '/partner', '/slot/tool', '/bench', '/bench/rc-borrowed-line', '/stores', '/tidy']) {
      await goto(a, `${BAG}${path}`);
      await a.waitForTimeout(700);
      const [wide, room] = await a.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(wide, path || '/').toBeLessThanOrEqual(room);
    }
  });
}
