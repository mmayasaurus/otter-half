// Two phones, one table: the same deal, honest hidden hands, live draws and discards, private order, one draw per turn.
// Checklist items 19 and 20 of the spec, plus what only a real browser can show: touch drags and flights that clean up.
const DEMO = '/src/kits/table-cards-kit/dev/demo.html';
export const route = `${DEMO}?tab=phones`;
export const timeout = 300;

const hand = (page) => page.locator('[data-tc-zone="hand"] [data-hand-index] [data-tc-card]').evaluateAll((els) => els.map((e) => Number(e.dataset.tcCard)));
const everyId = (page) => page.locator('[data-tc-card]').evaluateAll((els) => els.map((e) => Number(e.dataset.tcCard)));
const zone = (page, name) => page.locator(`[data-tc-zone="${name}"]`);
const settled = async (page, expect) => {
  await expect(page.locator('[data-tc-clone]')).toHaveCount(0);
  await expect(page.locator('[data-tc-away]')).toHaveCount(0);
};

/** Notes every card in flight, frame by frame, that is not fully on the screen. */
const watchFlights = (page) => page.evaluate(() => {
  const seen = { flights: 0, astray: [] };
  window.cardFlights = seen;
  const look = () => {
    if (window.cardFlights !== seen) return;
    for (const el of document.querySelectorAll('[data-tc-clone]')) {
      const r = el.getBoundingClientRect();
      seen.flights++;
      if (r.left < -1 || r.right > innerWidth + 1) seen.astray.push(Math.round(r.left));
    }
    requestAnimationFrame(look);
  };
  look();
});
const flightsStayed = async (page, expect) => {
  const { flights, astray } = await page.evaluate(() => window.cardFlights);
  expect(flights).toBeGreaterThan(0);
  expect(astray).toEqual([]);
};

export default async function ({ a, b, shot, step, expect, goto }) {
  const secretsKept = async () => {
    const [mine, theirs, onA, onB] = [await hand(a), await hand(b), await everyId(a), await everyId(b)];
    expect(mine.filter((id) => onB.includes(id))).toEqual([]);
    expect(theirs.filter((id) => onA.includes(id))).toEqual([]);
  };

  await step('A deals; both phones show the same table and only their own cards', async () => {
    await a.getByRole('button', { name: 'Deal', exact: true }).click();
    for (const p of [a, b]) {
      await expect(zone(p, 'stock')).toHaveAttribute('aria-label', /^Stock, 37 cards/);
      await expect(zone(p, 'opp')).toHaveAttribute('aria-label', /7 cards, face down/);
      await expect.poll(async () => (await hand(p)).length).toBe(7);
      await settled(p, expect);
    }
    expect(await zone(b, 'discard').getAttribute('aria-label')).toContain((await zone(a, 'discard').getAttribute('aria-label')).match(/top card [a-z ]+/)[0]);
    await secretsKept();
    await shot('dealt');
  });

  let drawn;
  await step('A draws: eight cards and a new mark on A, a count on B', async () => {
    const before = await hand(a);
    await zone(a, 'stock').click();
    // The mark stays for four seconds only, so it is looked for first.
    await expect(a.getByRole('button', { name: /just drawn/ })).toHaveCount(1);
    await expect(zone(b, 'opp')).toHaveAttribute('aria-label', /8 cards, face down/);
    await expect(zone(b, 'stock')).toHaveAttribute('aria-label', /^Stock, 36 cards/);
    await expect.poll(async () => (await hand(a)).length).toBe(8);
    drawn = (await hand(a)).find((id) => !before.includes(id));
    await settled(a, expect);
    await settled(b, expect);
    await secretsKept();
    await shot('drawn');
  });

  await step("A sorts and drags; nothing moves on B's phone", async () => {
    const before = await zone(b, 'opp').evaluate((el) => el.outerHTML);
    await a.getByRole('button', { name: /^Sort: ranks/ }).click();
    const sorted = await hand(a);
    const [from, to] = await Promise.all([0, 4].map((i) => a.locator(`[data-hand-index="${i}"] [data-tc-card]`).boundingBox()));
    await a.mouse.move(from.x + 12, from.y + 40);
    await a.mouse.down();
    await a.mouse.move(to.x + 12, to.y + 40, { steps: 8 });
    await shot('arranging');
    await a.mouse.up();
    const moved = [...sorted.slice(1, 5), sorted[0], ...sorted.slice(5)];
    await expect.poll(() => hand(a)).toEqual(moved);
    await a.waitForTimeout(600);
    expect(await zone(b, 'opp').evaluate((el) => el.outerHTML)).toBe(before);
  });

  await step('A lifts a card and taps the discard pile; both phones show it there', async () => {
    const card = a.locator(`[data-hand-index] [data-tc-card="${drawn}"]`);
    const name = (await card.getAttribute('aria-label')).split(',')[0];
    await card.click({ position: { x: 12, y: 30 } });
    await expect(card).toHaveAttribute('aria-label', `${name}, lifted`);
    await shot('lifted');
    await zone(a, 'discard').click();
    for (const p of [a, b]) {
      await expect(zone(p, 'discard')).toHaveAttribute('aria-label', new RegExp(`2 cards, top card ${name}`));
      await settled(p, expect);
    }
    await secretsKept();
  });

  await step('B draws and drags a card up onto the table', async () => {
    await zone(b, 'stock').click();
    await expect.poll(async () => (await hand(b)).length).toBe(8);
    await settled(b, expect);
    const box = await b.locator('[data-hand-index="3"] [data-tc-card]').boundingBox();
    await b.mouse.move(box.x + 12, box.y + 40);
    await b.mouse.down();
    await b.mouse.move(box.x + 14, box.y - 70, { steps: 8 });
    await b.mouse.up();
    for (const p of [a, b]) {
      await expect(zone(p, 'discard')).toHaveAttribute('aria-label', /3 cards/);
      await settled(p, expect);
    }
    expect(await hand(b)).toHaveLength(7);
    await secretsKept();
  });

  await step('both tap the stock at the same moment: one card is drawn, by the seat whose turn it is', async () => {
    const tap = (p) => zone(p, 'stock').evaluate((el) => {
      el.disabled = false;
      el.click();
    });
    await Promise.all([tap(a), tap(b)]);
    await expect(zone(b, 'stock')).toHaveAttribute('aria-label', /^Stock, 34 cards/);
    await a.waitForTimeout(1200);
    await expect(zone(a, 'stock')).toHaveAttribute('aria-label', /^Stock, 34 cards/);
    expect([(await hand(a)).length, (await hand(b)).length]).toEqual([8, 7]);
    await secretsKept();
  });

  await step('a new deal flies in, and leaves nothing behind', async () => {
    for (const p of [a, b]) await watchFlights(p);
    await b.getByRole('button', { name: 'Deal again' }).click();
    await expect(b.locator('[data-tc-clone]').first()).toBeVisible();
    await b.waitForTimeout(500);
    await shot('dealing');
    for (const p of [a, b]) {
      await expect.poll(async () => (await hand(p)).length).toBe(7);
      await settled(p, expect);
      await flightsStayed(p, expect);
    }
    await secretsKept();
  });

  await step('no shelf of the gallery scrolls sideways', async () => {
    for (const tab of ['hand', 'table', 'cards', 'zones']) {
      await goto(a, `${DEMO}?tab=${tab}`);
      expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const wide = await a.locator('[data-tc-zone]').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.dataset.tcZone));
      expect(wide).toEqual([]);
    }
  });
}
