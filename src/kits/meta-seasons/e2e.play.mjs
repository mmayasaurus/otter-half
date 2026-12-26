// The two-phone scenario of the spec (section 10, item 20) through the real routes, documents and economy. The day,
// the stamps and the unlock come from the dev handle (dev/handle.ts), set alike on both phones.
export const route = '/almanac';
export const timeout = 420;

const dev = (page, fn, ...args) => page.evaluate(([name, rest]) => window.__almanacDev[name](...rest), [fn, args]);
const stone = (page, n, state) => page.getByRole('button', { name: new RegExp(`^Step ${n} of 28, .*, ${state}$`) });
/** The shared purse, straight from the platform's wallet on that phone. */
const purse = (page) => page.evaluate(async () => {
  const { shells, pearls } = (await import('/src/core/services/index.ts')).rewards.wallet();
  return { shells, pearls };
});

export default async function ({ a, b, shot, step, expect, ready, allowErrors, log }) {
  const both = (fn) => Promise.all([fn(a, 'a'), fn(b, 'b')]);
  /** In-app navigation keeps the dev handle; a cold open would lose it. */
  const nav = async (page, path) => {
    await page.evaluate(async (to) => (await import('/src/core/nav.ts')).go(to), path);
    await ready(page);
  };
  const day = (d) => both((p) => dev(p, 'setDay', d));
  const names = await both((p) => p.evaluate(async () => (await import('/src/core/sdk/index.ts')).session.get().me.name));

  await step('the runtime is up and it is 4 January 2027', async () => {
    await both((p) => p.waitForFunction(() => window.__almanacDev !== undefined));
    await day('2027-01-04');
    await both((p) => expect(p.getByText('Monday 4 January')).toBeVisible());
  });

  await step('one answer settles the season for both', async () => {
    await both((p) => expect(p.getByRole('dialog', { name: 'Which season is it where you are?' })).toBeVisible());
    await shot('season-question');
    await a.getByRole('radio', { name: 'Winter' }).click();
    await a.getByRole('button', { name: 'That\'s right' }).click();
    await both((p) => expect(p.getByRole('dialog')).toHaveCount(0));
    await both((p) => expect(p.getByText('Winter', { exact: true }).first()).toBeVisible());
    await shot('year');
  });

  await step('before the unlock the paths show a date, and stamps earn nothing', async () => {
    await both((p) => nav(p, '/almanac/paths'));
    await both((p) => expect(p.getByText(/^Season paths open at Bond 9, or on /)).toBeVisible());
    await shot('locked');
    await both((p) => dev(p, 'openPaths'));
    await both((p) => expect(p.getByText(/step 0 of 28/).first()).toBeVisible());
  });

  await step('stamps and a Paw Hold are three steps, however often they are counted', async () => {
    await both((p) => dev(p, 'stamp', 'me'));
    await both((p) => expect(p.getByText('Today: 1 step', { exact: true })).toBeVisible());
    await both((p) => dev(p, 'stamp', 'both', true));
    await both((p) => expect(p.getByText('Today: 3 steps')).toBeVisible());
    await both((p) => dev(p, 'stamp', 'both', true));
    await both((p) => expect(p.getByText(/step 3 of 28/).first()).toBeVisible());
    await day('2027-01-05');
    await both((p) => dev(p, 'stamp', 'both', true));
    await both((p) => expect(p.getByText(/step 6 of 28/).first()).toBeVisible());
    for (let n = 1; n <= 6; n++) await expect(stone(a, n, 'reached, not opened')).toBeVisible();
  });

  await step('one phone opens all six: both see it, and it is paid once', async () => {
    const before = await purse(a);
    const from = Date.now();
    await a.getByRole('button', { name: 'Open all (6)' }).click();
    await expect(a.getByRole('dialog', { name: 'Opened 6 gifts' })).toBeVisible({ timeout: 40_000 }); // six round trips, on a busy machine
    log(`six gifts in ${Date.now() - from} ms`);
    for (let n = 1; n <= 6; n++) await expect(stone(b, n, 'opened')).toBeVisible();
    await expect(b.getByText(`${names[0]} opened 6 gifts: Frost Fern Pane, 50 Shells for each of you.`)).toBeVisible();
    await both((p) => expect.poll(async () => (await purse(p)).shells).toBe(before.shells + 100));
    await both((p) => expect.poll(async () => (await dev(p, 'read')).earned.length).toBe(1));
    await shot('six-gifts');
    await a.getByRole('button', { name: 'Lovely' }).click();
  });

  await step('a switch shows on the other phone and moves only new steps', async () => {
    await nav(b, '/almanac/paths/greenwater');
    await b.getByRole('button', { name: 'Walk this one' }).click();
    await expect(a.getByText('Now walking: Greenwater Path')).toBeVisible();
    await expect(a.getByText('Today\'s 3 steps are on the Frostglass Path')).toBeVisible();
    await shot('switched-today');
    await day('2027-01-06');
    await both((p) => dev(p, 'stamp', 'me'));
    await both((p) => expect.poll(async () => (await dev(p, 'read')).steps).toMatchObject({ greenwater: 1, frostglass: 6 }));
    await shot('switched');
  });

  await step('offline a gift stays wrapped and steps are kept, and both arrive later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
    await nav(b, '/almanac/paths');
    await b.context().setOffline(true);
    await dev(b, 'stamp', 'both');
    await expect(b.getByText(/step 2 of 28/).first()).toBeVisible();
    await stone(b, 1, 'reached, not opened').click();
    await expect(b.getByText('This one needs a connection.')).toBeVisible();
    await expect(stone(b, 1, 'reached, not opened')).toBeVisible();
    await shot('offline');
    expect((await dev(a, 'read')).steps.greenwater).toBe(1);
    await b.context().setOffline(false);
    await expect.poll(async () => (await dev(a, 'read')).steps, { timeout: 30_000 }).toMatchObject({ greenwater: 2, frostglass: 6 });
    // the phone may still be finding its connection: the gift opens as soon as it has one
    await expect(async () => {
      if (await stone(b, 1, 'reached, not opened').count()) await stone(b, 1, 'reached, not opened').click();
      await expect(b.getByRole('button', { name: 'Lovely' })).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
    await b.getByRole('button', { name: 'Lovely' }).click();
    await nav(a, '/almanac/paths');
    await expect(stone(a, 1, 'opened')).toBeVisible();
  });

  await step('a shared day, and a plan only its writer can read', async () => {
    await nav(a, '/almanac');
    await a.getByRole('button', { name: /^Your Days/ }).click();
    await a.getByRole('button', { name: 'Add a day' }).click();
    await a.getByRole('button', { name: 'Our anniversary' }).click();
    await a.getByLabel('Month').selectOption('1');
    await a.getByLabel('Day', { exact: true }).selectOption('13');
    await a.getByRole('button', { name: 'Save' }).click();
    await nav(b, '/almanac/days');
    await both((p) => expect(p.getByText('Wednesday 13 January')).toBeVisible());
    await both((p) => p.getByRole('button', { name: /Our anniversary/ }).click());
    await both((p) => expect(p.getByText('Only you can see this.')).toBeVisible());
    await a.getByLabel('Your plan').fill('Pancakes on the roof');
    await a.getByLabel('Your plan').blur();
    await expect.poll(async () => (await dev(a, 'read')).prep).toBe(1);
    await b.waitForTimeout(1500);
    await expect(b.getByLabel('Your plan')).toHaveValue('');
    expect((await dev(b, 'read')).prep).toBe(0);
    await shot('prep');
  });

  await step('closing a day is one step back: the arrow then leaves the list', async () => {
    const dialog = a.getByRole('dialog');
    const row = a.getByRole('button', { name: /Our anniversary/ });
    const closes = [
      () => a.getByRole('button', { name: 'Save' }).click(), () => a.keyboard.press('Escape'), () => a.goBack(),
    ];
    for (const [i, close] of closes.entries()) {
      if (i > 0) await row.click();
      await expect(dialog).toBeVisible();
      await a.waitForTimeout(500); // the sheet takes its place in the history once it is up
      await close();
      await expect(dialog).toHaveCount(0);
      await expect.poll(() => a.evaluate(() => location.pathname)).toBe('/almanac/days');
    }
    await a.getByRole('button', { name: 'Add a day' }).click();
    await a.getByRole('button', { name: 'Something else' }).click();
    await a.getByLabel('Name', { exact: true }).fill('Kite day');
    await a.getByRole('button', { name: 'Save' }).click();
    await a.getByRole('button', { name: /Kite day/ }).click();
    await a.getByRole('button', { name: 'Remove this day' }).click();
    await a.getByRole('button', { name: 'Remove it' }).click();
    await expect(a.getByText('Kite day')).toHaveCount(0);
    await expect(dialog).toHaveCount(0);
    await expect(a.getByText('Up to six days that are yours.')).toBeVisible();
    await a.waitForTimeout(600);
    await a.getByRole('button', { name: 'Back', exact: true }).click();
    await expect.poll(() => a.evaluate(() => location.pathname)).toBe('/almanac');
    await a.waitForTimeout(600);
    await expect(dialog).toHaveCount(0);
  });

  await step('two sealed answers open together and pay three Pearls once', async () => {
    await both((p) => dev(p, 'setPairedDay', '2026-12-06'));
    await both((p) => nav(p, '/almanac/raft-days/1'));
    const before = await purse(a);
    await a.getByLabel('Your answer').fill('The smell of rain on the deck');
    await a.getByRole('button', { name: 'Seal my answer' }).click();
    await expect(b.getByText(`${names[0]}'s answer is sealed until yours is in.`)).toBeVisible();
    await expect(b.getByText('The smell of rain on the deck')).toHaveCount(0);
    await shot('sealed');
    await b.getByLabel('Your answer').fill('Tea at midnight');
    await b.getByRole('button', { name: 'Seal my answer' }).click();
    for (const text of ['The smell of rain on the deck', 'Tea at midnight']) await both((p) => expect(p.getByText(text)).toBeVisible());
    await both((p) => expect.poll(async () => (await purse(p)).pearls).toBe(before.pearls + 3));
    await shot('revealed');
  });

  await step('sealed at the same time without a connection: both open, and nothing stays waiting', async () => {
    await both((p) => dev(p, 'setPairedDay', '2026-11-06'));
    await both((p) => nav(p, '/almanac/raft-days/2'));
    await both((p) => expect(p.getByLabel('Your answer')).toHaveValue(''));
    await both((p) => p.context().setOffline(true));
    const words = ['A window seat', 'Two bicycles'];
    await both(async (p, who) => {
      await p.getByLabel('Your answer').fill(words[who === 'a' ? 0 : 1]);
      await p.getByRole('button', { name: 'Seal my answer' }).click();
    });
    await both((p) => expect(p.getByText('Saved here. It travels when you\'re back in range.')).toBeVisible());
    await shot('sealed-offline');
    await both((p) => p.context().setOffline(false));
    for (const text of words) await both((p) => expect(p.getByText(text)).toBeVisible({ timeout: 40_000 }));
    await both((p) => expect.poll(() => p.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const all = (await db.fetch('meta-notify.notices')).map((d) => d.data).filter((n) => n?.kind?.startsWith('raftday.'));
      return all.filter((n) => n.actionable && n.resolvedAt === undefined).length;
    }), { timeout: 30_000 }).toBe(0));
  });

  await step('a small tide leaves one gift for both', async () => {
    await day('2027-01-08');
    await both((p) => dev(p, 'stamp', 'me'));
    await both((p) => nav(p, '/almanac/tide/tide.first-slides'));
    await both((p) => expect(p.getByRole('button', { name: 'Washed up: open it' })).toBeVisible());
    await b.getByRole('button', { name: 'Washed up: open it' }).click();
    await expect(b.getByRole('dialog', { name: 'Snow-Slide Ramp' })).toBeVisible();
    await expect(a.getByText(/^In the Cove since /)).toBeVisible();
    await shot('tide-gift');
    await a.waitForTimeout(500);
    await a.keyboard.press('Escape');
    await expect.poll(() => a.evaluate(() => location.pathname)).toBe('/almanac/raft-days/2'); // where the link was followed from
  });

  await step('Home shows the day to prepare for, then the path with the tide on it', async () => {
    await both((p) => nav(p, '/'));
    await both((p) => expect(p.getByText('Our anniversary is on Wednesday 13 January')).toBeVisible());
    await b.getByText('Our anniversary is on Wednesday 13 January').scrollIntoViewIfNeeded();
    await shot('home-prep');
    await b.getByRole('region', { name: 'Our anniversary is on' }).getByRole('button', { name: 'Got it' }).click();
    await expect(b.getByText('step 3 of 28')).toBeVisible();
    await expect(b.getByText('First Slides').first()).toBeVisible();
    await expect(a.getByRole('region', { name: 'Our anniversary is on' }).getByRole('button', { name: 'Got it' })).toBeVisible();
    await b.getByText('step 3 of 28').scrollIntoViewIfNeeded();
    await shot('home-path');
  });

  await step('an opened gift is no longer announced on either phone', async () => {
    // the reader's own copy of each notice: it was sent, and it is settled
    await both((p) => expect.poll(() => p.evaluate(async () => {
      const { db, session } = await import('/src/core/sdk/index.ts');
      const me = session.get().me.id;
      const gifts = (await db.fetch('meta-notify.notices')).map((d) => d.data).filter((n) => n?.to === me && /frostglass/i.test(JSON.stringify(n)));
      return gifts.length > 0 && gifts.every((n) => n.resolvedAt !== undefined);
    })).toBe(true));
  });

  await step('the section is in the settings', async () => {
    await nav(a, '/almanac');
    await a.getByRole('button', { name: 'Almanac settings' }).click();
    await expect(a.getByText('Our seasons')).toBeInViewport();
    await expect(a.getByText('Show moon tides')).toBeVisible();
    await shot('settings');
  });
}
