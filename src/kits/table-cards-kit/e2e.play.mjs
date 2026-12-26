// Two phones, one table: the same deal, honest hidden hands, live draws and discards, private order, one draw per turn.
// Checklist items 19 and 20 of the spec, plus what only a real browser can show: touch drags and flights that clean up.
const DEMO = '/src/kits/table-cards-kit/dev/demo.html';
export const route = `${DEMO}?tab=phones`;
export const timeout = 480;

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

/** Notes, frame by frame, where each flying card is headed and how many copies of it can be seen. */
const watchLanding = (page) => page.evaluate(() => {
  const seen = { aims: {}, doubles: 0, holes: 0, most: 0 };
  window.cardLanding = seen;
  const shown = (el) => !el.closest('[data-tc-away]');
  const look = () => {
    if (window.cardLanding !== seen) return;
    for (const layer of document.querySelectorAll('[data-tc-layer]')) {
      const box = layer.getBoundingClientRect();
      const clones = [...layer.querySelectorAll('[data-tc-clone]')];
      seen.most = Math.max(seen.most, clones.length);
      for (const el of clones) {
        const { left, top, width, height } = el.style;
        const id = el.dataset.tcClone;
        seen.aims[id] = { x: box.left + scrollX + parseFloat(left) + parseFloat(width) / 2, y: box.top + scrollY + parseFloat(top) + parseFloat(height) / 2, w: parseFloat(width) };
        if (id !== 'back' && [...layer.parentElement.querySelectorAll(`[data-tc-card="${id}"]`)].filter(shown).length !== 1) seen.doubles++;
      }
      const pile = layer.parentElement.querySelector('[data-tc-zone="m-discard"]');
      if (pile && clones.length && ![...pile.querySelectorAll('[data-tc-card], [data-pile-under]')].some(shown)) seen.holes++;
    }
    requestAnimationFrame(look);
  };
  look();
});

/** A finger on the glass: real touch events, which a mouse does not send. */
const finger = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  return (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
};

export default async function ({ a, b, shot, step, expect, goto, log }) {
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

  await step('cards land where the table draws them, and are never seen twice', async () => {
    await goto(a, `${DEMO}?tab=table&on=slow`);
    const lab = a.locator('[data-tc-zone="m-hand"]');
    await lab.scrollIntoViewIfNeeded();
    for (const [name, picture] of [['Take', 'taking'], ['Lay a run', 'laying'], ['Lay off'], ['Draw'], ['Discard']]) {
      await watchLanding(a);
      await a.getByRole('button', { name, exact: true }).click();
      if (picture) {
        await expect(a.locator('[data-tc-clone]').first()).toBeAttached();
        await shot(picture, { only: 'a', settle: 60 });
      }
      await expect(a.getByRole('button', { name: 'Start over' })).toBeEnabled();
      await settled(a, expect);
      const { aims, doubles, holes, most } = await a.evaluate(() => window.cardLanding);
      expect(most, name).toBeGreaterThan(0);
      expect([doubles, holes], `${name}: seen twice, or a hole in the pile`).toEqual([0, 0]);
      await a.waitForTimeout(500);
      for (const [id, aim] of Object.entries(aims)) {
        const at = await a.locator(`[data-tc-zone^="m-"] [data-tc-card="${id}"]`).evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left + scrollX + r.width / 2, y: r.top + scrollY + r.height / 2, w: el.offsetWidth };
        });
        log(`${name}, card ${id}: aimed at ${JSON.stringify(aim)}, lies at ${JSON.stringify(at)}`);
        expect(at.w, name).toBe(aim.w);
        if (name === 'Draw' || name === 'Take') continue; // the hand may have to close up around it
        expect(Math.hypot(at.x - aim.x, at.y - aim.y), `${name}, card ${id}`).toBeLessThan(2);
      }
    }
  });

  await step('a card dragged up out of a sliding hand stays in sight', async () => {
    await goto(a, `${DEMO}?tab=hand&cards=30`); // too many for two rows on every phone
    await expect(a.locator('[data-hand-scroll]')).toBeVisible();
    const touch = await finger(a);
    const box = await a.locator('[data-hand-index="4"]').boundingBox();
    const [x, y] = [box.x + 14, box.y + 40];
    await touch('touchStart', x, y);
    for (const up of [12, 30, 60, 100]) await touch('touchMove', x, y - up);
    const held = await a.locator('[data-hand-held]').boundingBox();
    expect(Math.abs(held.x - box.x)).toBeLessThan(2);
    expect(Math.abs(held.y - (box.y - 124))).toBeLessThan(2);
    await shot('held-above-sliding-hand', { only: 'a', settle: 60 });
    await touch('touchEnd');
    await expect(a.getByTestId('hand-log')).toHaveText(/^Played/);
  });

  await step('dragging survives a hand that changes under the finger', async () => {
    await goto(a, `${DEMO}?tab=hand&cards=8`);
    const touch = await finger(a);
    const box = await a.locator('[data-hand-index="7"]').boundingBox();
    await touch('touchStart', box.x + 14, box.y + 40);
    await a.getByRole('button', { name: /fewer|less|decrease|minus/i }).first().evaluate((el) => el.click());
    await expect(a.locator('[data-hand-index]')).toHaveCount(7);
    for (const up of [60, 160, 260]) await touch('touchMove', box.x + 14, box.y + 40 - up);
    await touch('touchEnd');
    const other = await a.locator('[data-hand-index="3"]').boundingBox();
    await touch('touchStart', other.x + 14, other.y + 40);
    for (const up of [12, 40, 90]) await touch('touchMove', other.x + 14, other.y + 40 - up);
    await touch('touchEnd');
    await expect(a.getByTestId('hand-log')).toHaveText(/^Played/);
  });

  await step('a card played with Enter hands the focus to its neighbour', async () => {
    await goto(a, `${DEMO}?tab=table`);
    await zone(a, 'stock').click();
    await expect(a.locator('[data-tc-zone="hand"] [data-hand-index]')).toHaveCount(8);
    await settled(a, expect);
    await a.locator('[data-tc-zone="hand"] [data-hand-index="2"] button').focus();
    await a.keyboard.press('Enter');
    await a.keyboard.press('Enter');
    await expect(a.locator('[data-tc-zone="hand"] [data-hand-index]')).toHaveCount(7);
    expect(await a.evaluate(() => document.activeElement.closest('[data-hand-index]')?.dataset.handIndex)).toBe('2');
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
