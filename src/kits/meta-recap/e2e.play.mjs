// Two phones, eight days in a few minutes: a welcome back for each, one Tide Report for both, one keepsake counted once.
// The days pass on this kit's own dev clock (window.__recapDev), so the phones never reload after the first shift.
export const timeout = 480;
const DAY = 86_400_000;

export default async function ({ a, b, goto, step, shot, expect }) {
  const both = [a, b];
  const dev = (page, days) =>
    page.evaluate(async (ms) => {
      window.__recapDev.shiftClock(ms);
      await window.__recapDev.run();
    }, days * DAY);
  const nav = (page, path) => page.evaluate(async (to) => (await import('/src/core/nav.ts')).go(to), path);
  const ashore = (page) => page.getByRole('region', { name: 'While you were ashore' });
  // The notice in a waiting tray may carry the same title, so the tile is found by its second line.
  const tile = (page) => page.getByRole('button', { name: /Three small cards, corked up tight/ });
  const cards = (page) => page.locator('article[data-slot]');
  // A card takes a moment to turn, and a tap inside that moment counts as a bounce.
  const next = async (page) => {
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: 'Next', exact: true }).tap();
  };

  await step('both open the app and leave something in the day', async () => {
    await Promise.all(both.map((page) => goto(page, '/')));
    for (const page of both) {
      await expect.poll(() => page.evaluate(() => typeof window.__recapDev)).toBe('object');
      await page.evaluate(async () => (await import('/src/core/days/index.ts')).stampDay('tool', 'meta-recap'));
      await dev(page, 0);
      await expect(ashore(page)).toHaveCount(0);
      await expect(tile(page)).toHaveCount(0);
    }
    await a.evaluate(async () => {
      const { feed } = await import('/src/core/feed/index.ts');
      const { session } = await import('/src/core/sdk/index.ts');
      const { members } = session.get().space;
      await feed.post({ kind: 'play.finish', moduleId: 'meta-recap', actors: members.map((m) => m.id), line: '{actors} finished a round of Pebbles', weight: 1 });
    });
    for (const page of both) {
      await page.evaluate(async () => {
        const { feed } = await import('/src/core/feed/index.ts');
        for (let i = 0; i < 100; i++) {
          const item = (await feed.range(Date.now() - 86_400_000, Date.now() + 86_400_000)).find((x) => x.kind === 'play.finish');
          if (item) return feed.react(item.id, 'heart');
          await new Promise((r) => setTimeout(r, 100));
        }
        throw new Error('the Wake item never arrived');
      });
    }
  });

  await step('the report day is set on A and arrives on B', async () => {
    const day = await a.evaluate(async () => {
      const label = (await import('/src/core/days/index.ts')).localDay();
      return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${label}T12:00:00Z`).getUTCDay()];
    });
    await Promise.all(both.map((page) => nav(page, '/report')));
    await expect(a.getByText('washes up after your first full week', { exact: false })).toBeVisible();
    await a.getByRole('radio', { name: day }).or(a.getByRole('button', { name: day, exact: true })).first().tap();
    const chip = b.getByRole('radio', { name: day }).or(b.getByRole('button', { name: day, exact: true })).first();
    await expect.poll(async () => (await chip.getAttribute('aria-checked')) ?? chip.getAttribute('aria-pressed')).toBe('true');
    await shot('an empty shelf');
    await Promise.all(both.map((page) => nav(page, '/')));
  });

  await step('eight days later each is welcomed with three cards and a gift', async () => {
    await Promise.all(both.map((page) => dev(page, 8)));
    for (const page of both) {
      await expect(ashore(page).locator('.snap-start')).toHaveCount(3);
      await expect(ashore(page).getByText('Your otter kept something for you')).toBeVisible();
      await expect(ashore(page)).toContainText('finished a round of Pebbles');
      await expect(ashore(page)).not.toContainText(/\b(8|eight)\b/i);
    }
  });
  await shot('welcome back');

  await step('A opens the gift, sees the Shells, and is done', async () => {
    await ashore(a).getByRole('button', { name: 'Open', exact: true }).tap();
    await expect(ashore(a).getByText('Your otter kept something for you')).toHaveCount(0);
    await expect(ashore(a)).toContainText('15');
    await shot('the gift', { only: 'a' });
    await ashore(a).getByRole('button', { name: 'Got it' }).tap();
    await expect(ashore(a)).toHaveCount(0);
    await expect(ashore(b)).toHaveCount(1);
  });

  const seen = [];
  await step('A reads the three cards one by one and leaves a heart', async () => {
    await tile(a).tap();
    for (const slot of ['moment', 'number', 'suggestion']) {
      const card = a.locator(`article[data-slot="${slot}"]`);
      await expect(card).toBeVisible();
      seen.push(await card.locator('h2, p').allTextContents());
      if (slot === 'number') await shot('the number', { only: 'a' });
      await next(a);
    }
    expect(seen[0].join(' ')).toContain('finished a round of Pebbles');
    await a.getByRole('button', { name: 'Heart' }).tap();
    await expect(a.getByRole('button', { name: 'Heart' })).toHaveAttribute('aria-pressed', 'true');
  });

  await step('B reads the same words and sees the heart, however fast the thumb', async () => {
    await expect(tile(b)).toBeVisible();
    await nav(b, '/report');
    await b.getByRole('button', { name: /Newest/ }).tap();
    const thumb = await b.getByRole('button', { name: 'Next', exact: true }).boundingBox();
    for (const words of seen) {
      await expect(cards(b)).toHaveCount(1);
      await expect.poll(() => cards(b).locator('h2, p').allTextContents()).toEqual(words);
      await next(b);
    }
    // A thumb that goes on tapping where Next was closes nothing.
    for (let i = 0; i < 5; i++) await b.touchscreen.tap(thumb.x + thumb.width * 0.7, thumb.y + thumb.height / 2);
    await expect(b.getByText('left a heart')).toBeVisible();
    expect(new URL(b.url()).pathname).toMatch(/^\/report\/\d{4}-W\d\d$/);
  });

  await step('both keep it at the same moment, and it counts once', async () => {
    await Promise.all(both.map((page) => page.getByRole('button', { name: 'Keep in the Logbook' }).tap()));
    for (const page of both) await expect(page.getByRole('button', { name: 'In the Logbook' })).toBeVisible();
    const count = (page) => page.evaluate(async () => (await import('/src/core/keepsakes/index.ts')).readStat('meta-recap.kept').r);
    const claimed = () => a.evaluate(async () => (await (await import('/src/core/sdk/index.ts')).db.fetch('meta-recap.reports'))[0].data.kept?.counted);
    await expect.poll(claimed).toBe(true);
    await expect.poll(() => count(a)).toBe(1);
    await a.waitForTimeout(1500); // room for a second count that must not come
    expect(await count(a)).toBe(1);
    expect(await count(b)).toBe(1);
  });
  await shot('kept on both');

  await step('B adds a hug, and the one page in the Logbook carries both', async () => {
    await b.getByRole('button', { name: 'Hug' }).tap();
    const pages = () => a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      return (await db.fetch('meta-keepsakes.cards')).filter((d) => d.data.kind === 'recap.week').map((d) => Object.values(d.data.data.reactions).sort());
    });
    await expect.poll(pages).toEqual([['heart', 'hug']]);
    const stored = await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const bottles = (await db.fetch('core.inbox')).filter((d) => d.data.title === "This week's Tide Report is in");
      const reports = await db.fetch('meta-recap.reports');
      return { reports: reports.length, reactions: reports[0].data.snapshot.reactions, bottles: bottles.map((d) => d.data.to) };
    });
    expect(stored.reports).toBe(1);
    expect(stored.reactions).toBeGreaterThanOrEqual(1); // the Wake's own totals reach the report
    expect(stored.bottles.length).toBe(2);
    expect(new Set(stored.bottles).size).toBe(2);
  });

  await step('A puts the page away, and "In the Logbook" brings it back', async () => {
    const page = () => a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const doc = (await db.fetch('meta-keepsakes.cards')).find((d) => d.data.kind === 'recap.week');
      return { id: doc.id, tucked: Boolean(doc.data.tucked) };
    });
    const { id } = await page();
    await a.evaluate(async (docId) => (await import('/src/core/keepsakes/index.ts')).keepsakes.tuckCard(docId, true), id);
    expect((await page()).tucked).toBe(true);
    await a.getByRole('button', { name: 'In the Logbook' }).tap();
    await expect.poll(() => decodeURIComponent(new URL(a.url()).pathname)).toBe(`/logbook/cards/${id}`);
    await expect(a.getByText(/^Tide Report · /).first()).toBeVisible();
    await expect.poll(async () => (await page()).tucked).toBe(false);
    await shot('the page in the Logbook', { only: 'a' });
  });

  await step('B is away four more days: cards, no gift, no number, and nothing on A', async () => {
    await Promise.all(both.map((page) => nav(page, '/')));
    await expect(tile(a)).toHaveCount(0);
    await dev(b, 4);
    await expect(ashore(b).locator('.snap-start')).toHaveCount(3);
    await expect(ashore(b).getByText('Your otter kept something for you')).toHaveCount(0);
    await expect(ashore(b)).not.toContainText(/\d/);
    await expect(ashore(a)).toHaveCount(0);
    const mine = await a.evaluate(async () => (await (await import('/src/core/sdk/index.ts')).db.fetch('meta-recap.me')).length);
    expect(mine).toBe(1);
  });
  await shot('only B is welcomed');
}
