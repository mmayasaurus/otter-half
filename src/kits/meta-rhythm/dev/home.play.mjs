// A third scenario, on the real Home: the tenth Together Day, the Tide Goal card in its place, and tallies that keep
// their days. Needs '/src/kits/meta-rhythm/index.ts' and '/src/core/sdk/index.ts' in the build (written out for the harness).
// node scripts/play.mjs meta-rhythm --file src/kits/meta-rhythm/dev/home.play.mjs
export const route = '/';
export const timeout = 420;
/** Home asks for the push key; the local Worker has none and says so with a 503. Nothing else is let through. */
export const allowErrors = [/503 .*\/api\/push\/key/];

/** Run `fn(kit, sdk)` inside the page. */
const inApp = (page, fn) => page.evaluate(async (source) => {
  const kit = await import('/src/kits/meta-rhythm/index.ts');
  const sdk = await import('/src/core/sdk/index.ts');
  return new Function('kit', 'sdk', `return (${source})(kit, sdk)`)(kit, sdk);
}, fn.toString());

const raft = (page) => inApp(page, async (_kit, { db }) => {
  await db.load('meta-rhythm.state');
  return db.get('meta-rhythm.state', 'raft')?.data ?? null;
});

export default async function ({ a, b, shot, step, expect, goto, reload, log }) {
  await step('nine earlier Together Days are on the Raft, and Home is past its first day', async () => {
    for (const page of [a, b]) {
      await inApp(page, async (kit, { db, session }) => {
        await db.merge('meta-home.me', session.get().me.id, { firstDay: kit.addDays(kit.localDay(), -9) }, { private: true });
        await db.flush();
      });
    }
    await inApp(a, async (kit, { db, session, now }) => {
      const stamps = Object.fromEntries(session.get().space.members.map((m) => [m.id, true]));
      const days = Array.from({ length: 9 }, (_, i) => kit.addDays(kit.localDay(), -1 - i));
      await db.batch([
        ...days.map((day) => ({ op: 'set', coll: 'meta-rhythm.days', id: day, data: { day, stamps } })),
        { op: 'merge', coll: 'meta-economy.unlocks', id: 'raft', patch: { 'o_meta.tide-goal': { at: now() - 9 * 86_400_000, by: 'day' } } },
      ]);
      await db.flush();
    });
    await expect.poll(async () => (await raft(b))?.togetherDays, { timeout: 60_000 }).toBe(9);
  });

  await step('the tenth opens its sheet once on each phone and is granted once', async () => {
    for (const page of [a, b]) await inApp(page, (kit) => kit.stampDay('care', 'meta-rhythm'));
    // The tide marks of the same week raise the Bond level: that sheet comes first, and this one waits its turn.
    for (const page of [a, b]) {
      const bond = page.getByRole('dialog').getByText(/^Bond \d/);
      const tenth = page.getByRole('dialog').getByText('Ten Together Days');
      await expect(bond.or(tenth).first()).toBeVisible({ timeout: 90_000 });
      if (await bond.isVisible()) {
        await expect(tenth).toHaveCount(0);
        await page.getByRole('button', { name: 'Lovely' }).click();
      }
      await expect(tenth).toBeVisible({ timeout: 60_000 });
    }
    await shot('tenth-day');
    const state = await raft(a);
    log(JSON.stringify(state));
    expect(state.togetherDays).toBe(10);
    await expect.poll(async () => (await raft(b)).milestones['10']?.paid, { timeout: 30_000 }).toBe(true);
    for (const page of [a, b]) await page.getByRole('button', { name: 'Lovely' }).click();
  });

  await step('Home shows the chart and the Tide Goal once each, and the sheet does not come back', async () => {
    await Promise.all([reload(a), goto(b, '/')]);
    for (const page of [a, b]) {
      await expect(page.getByRole('img', { name: 'Together Days: 10' }).first()).toBeVisible({ timeout: 60_000 });
      await expect(page.getByRole('heading', { name: "This week's tide" })).toHaveCount(1, { timeout: 60_000 });
      await page.waitForTimeout(3000); // longer than the quiet moment the sheet waits for
      await expect(page.getByRole('button', { name: 'Lovely' })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByRole('heading', { name: "This week's tide" }).scrollIntoViewIfNeeded();
    }
    await shot('home-tide-goal');
    for (const page of [a, b]) await page.getByRole('img', { name: 'Together Days: 10' }).first().scrollIntoViewIfNeeded();
    await shot('home-chart');
    // Home gives the small row what the pill leaves over: the shells shrink, they never run into each other.
    for (const page of [a, b]) {
      const clear = await page.evaluate(() => {
        const row = [...document.querySelectorAll('section[aria-labelledby="mh-tide"] button span.grid > span > span, section[aria-labelledby="mh-tide"] button span.grid > span > svg')].map((el) => el.getBoundingClientRect());
        return row.length === 7 && row.every((box, i) => box.width >= 10 && (i === 0 || box.left >= row[i - 1].right));
      });
      expect(clear).toBe(true);
    }
  });

  await step('two tallies bumped at once right after a start keep their earlier days', async () => {
    await inApp(a, async (kit, { db, session }) => {
      const me = session.get().me.id;
      const [y, m, d] = kit.addDays(kit.localDay(), -1).split('-');
      const days = { [me]: { [`${y}-${m}`]: { [d]: 1 } } };
      for (const scope of ['x.one', 'x.two']) await db.set('meta-rhythm.tally', `${scope}.raft`, { total: 5, days });
      await db.flush();
    });
    await reload(a);
    await inApp(a, (kit) => Promise.all([kit.bumpTally('x.one'), kit.bumpTally('x.two')]).then(() => undefined));
    const read = (page) => inApp(page, async (_kit, { db }) => {
      await db.load('meta-rhythm.tally');
      return db.list('meta-rhythm.tally').map((doc) => [doc.data.total, Object.values(doc.data.days).flatMap((months) => Object.values(months).flatMap(Object.keys)).length]);
    });
    for (const page of [a, b]) await expect.poll(() => read(page), { timeout: 30_000 }).toEqual([[6, 2], [6, 2]]);
  });
}
