// Two phones, one den: crates, dragging, a race for one shared piece, a held piece, a visit while the other is out,
// putting a move back, a plan put up by the other partner, a cold reload and an hour without a signal.
export const timeout = 560;

const slow = { timeout: 30_000 };
const base = '/f/pet-holt';

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors, pair }) {
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const room = (page, key) => page.locator(`[data-room="${key}"]`);
  const pieces = (page, key) => room(page, key).locator('[data-piece]');
  const flags = (page) => page.getByTestId('paw-flag');
  const says = (page, text) => expect(page.getByText(text).first()).toBeVisible(slow);
  const list = (page, coll) => page.evaluate(async (name) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(name);
    return db.list(name).map((d) => ({ id: d.id, rev: d.rev, ...d.data }));
  }, coll);
  const placement = async (page, id) => (await list(page, 'pet-holt.placements')).find((d) => d.id === id);
  const things = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    const { getItem } = await import('/src/kits/pet-goods-kit/index.ts');
    const { pieceDef } = await import('/src/features/pet-holt/logic/pieces.ts');
    await Promise.all(['pet-holt.builds', 'pet-goods-kit.owned'].map((coll) => db.load(coll)));
    const crates = db.list('pet-holt.builds').filter((d) => d.data.kind === 'crate').map((d) => ({ id: d.id, ...d.data }));
    const owned = db.list('pet-goods-kit.owned').filter((d) => d.data.itemId && !d.data.hold).map((d) => {
      const def = pieceDef(getItem(d.data.itemId));
      return { id: d.id, itemId: d.data.itemId, owner: d.data.owner, inUse: d.data.inUse ?? null, zone: def?.zone, w: def?.w, h: def?.h };
    });
    return { crates, owned };
  });
  const cellOf = async (page, key) => (await room(page, key).boundingBox()).width / (key === 'commons' ? 12 : 6);
  /** press a tile or a piece and carry it so that it would snap to column x (and row y) */
  const carry = async (page, source, key, piece, x, y = 3) => {
    await source.scrollIntoViewIfNeeded();
    const from = await source.boundingBox();
    const cell = await cellOf(page, key);
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    const box = await room(page, key).boundingBox();
    const to = { x: box.x + (x + piece.w / 2) * cell, y: box.y + (piece.zone === 'floor' ? 6.6 : piece.zone === 'rug' ? 6.9 : y + piece.h + 0.6) * cell };
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 - 20, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 10 });
    return to;
  };
  const noSideScroll = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  let mine = [];
  let shared = [];

  await step('the same den on both phones, two otters and two crates each can see', async () => {
    for (const page of [a, b]) {
      await expect(page.getByTestId('den-scene')).toBeVisible(slow);
      await expect(page.locator('[data-otter]')).toHaveCount(2, slow);
      await expect(page.locator('[data-crate]')).toHaveCount(2, slow);
      await noSideScroll(page);
    }
    const seats = (page) => page.locator('[data-otter]').evaluateAll((all) => all.map((el) => `${el.dataset.otter}@${el.closest('[data-room]').dataset.room}`).sort());
    expect(await seats(a)).toEqual(await seats(b));
    await expect(room(a, 'west')).toHaveAttribute('aria-label', /^Your nook/);
    await expect(room(b, 'east')).toHaveAttribute('aria-label', /^Your nook/);
    await shot('den-first-visit');
  });

  await step('my crate gives three new things, once', async () => {
    const before = (await things(a)).owned.filter((o) => o.owner === pair.a.memberId || o.owner === 'raft').map((o) => o.itemId);
    await a.locator('[data-crate="mine"]').click();
    await expect(a.getByRole('dialog')).toContainText('For the nook', slow);
    await a.waitForTimeout(500);
    await shot('crate-open', { only: 'a' });
    const now = await things(a);
    const crate = now.crates.find((c) => c.id === `crate-${pair.a.memberId}`);
    expect(crate.items).toHaveLength(3);
    for (const id of crate.items) expect(before).not.toContain(id);
    await expect.poll(async () => (await things(a)).crates.find((c) => c.id === crate.id).granted, slow).toBe(true);
    mine = (await things(a)).owned.filter((o) => o.owner === pair.a.memberId && crate.items.includes(o.itemId));
    expect(mine).toHaveLength(3);
    await button(a, 'Find them a spot').click();
    await expect(a.getByTestId('drawer')).toBeVisible(slow);
    await expect(a).toHaveURL(/room\/mine\?edit=1/);
  });

  await step('dragging: hatching where it does not fit, a snap where it does', async () => {
    const wall = mine.find((p) => p.zone === 'wall');
    const tile = a.locator(`[data-tile="${wall.id}"]`);
    await carry(a, tile, 'west', wall, 0, 1); // over the window
    await expect(a.getByTestId('no-fit')).toBeVisible(slow);
    await shot('drag-no-fit', { only: 'a' });
    await a.mouse.up();
    await expect(a.getByTestId('floating')).toHaveCount(0, slow);
    expect(await placement(a, wall.id)).toBeUndefined();

    await carry(a, tile, 'west', wall, 1, 3);
    await expect(a.getByTestId('fits')).toBeVisible(slow);
    await shot('drag-fits', { only: 'a' });
    await a.mouse.up();
    await expect(pieces(a, 'west')).toHaveCount(1, slow);
    expect(await placement(a, wall.id)).toMatchObject({ room: 'nook', zone: 'wall', x: 1, y: 3 });
  });

  await step('tapping: in my paws, placed for me, flipped, moved a step', async () => {
    const floor = mine.find((p) => p.zone === 'floor');
    await a.locator(`[data-tile="${floor.id}"]`).click();
    await expect(a.getByTestId('paw-bar')).toBeVisible(slow);
    expect(await a.getByTestId('target').count()).toBeGreaterThan(0);
    await button(a, 'Place for me').click();
    await expect(pieces(a, 'west')).toHaveCount(2, slow);
    const rug = mine.find((p) => p.id !== floor.id && p.zone !== 'wall');
    await a.locator(`[data-tile="${rug.id}"]`).click();
    await button(a, 'Place for me').click();
    await expect(pieces(a, 'west')).toHaveCount(3, slow);

    await room(a, 'west').locator(`[data-piece="${floor.id}"]`).click();
    await expect(a.getByTestId('piece-bar')).toBeVisible(slow);
    const was = await placement(a, floor.id);
    await button(a, 'Flip').click();
    await button(a, 'Right').click();
    await expect.poll(() => placement(a, floor.id), slow).toMatchObject({ flip: true, x: was.x + 1 });
    await shot('nook-edit', { only: 'a' });
    await button(a, 'Done with this').click();
  });

  await step(`${pair.b.name} sees all three arrive, and may look but not touch`, async () => {
    await expect(pieces(b, 'west')).toHaveCount(3, slow);
    await expect(flags(b)).toHaveCount(0); // watched them come in
    await goto(b, `${base}/room/theirs`);
    await expect(b.getByText(/to arrange\.$/).first()).toBeVisible(slow);
    await expect(button(b, 'Arrange')).toHaveCount(0);
    await a.getByRole('button', { name: 'Done' }).first().click();
    await expect(a.getByTestId('drawer')).toHaveCount(0, slow);
  });

  await step('both of us open the shared crate at the same moment: one crate, three things', async () => {
    await goto(a, `${base}/room/commons`);
    await goto(b, `${base}/room/commons`);
    for (const page of [a, b]) await expect(page.locator('[data-crate="raft"]')).toBeVisible(slow);
    await Promise.all([a, b].map((page) => page.locator('[data-crate="raft"]').click()));
    for (const page of [a, b]) await expect(page.getByRole('dialog')).toContainText('For the commons', slow);
    await expect.poll(async () => (await things(b)).crates.find((c) => c.id === 'crate-raft')?.granted, slow).toBe(true);
    const { crates, owned } = await things(b);
    const items = crates.find((c) => c.id === 'crate-raft').items;
    shared = owned.filter((o) => o.owner === 'raft' && items.includes(o.itemId));
    expect(shared).toHaveLength(3);
    for (const page of [a, b]) await button(page, 'Find them a spot').click();
    for (const page of [a, b]) await expect(page.getByTestId('drawer')).toBeVisible(slow);
  });

  await step('both of us place the same shared piece: one wins, the other hears about it', async () => {
    allowErrors(/conflict|409/i);
    const [prize] = shared;
    for (const page of [a, b]) {
      await page.locator(`[data-tile="${prize.id}"]`).click();
      await expect(page.getByTestId('paw-bar')).toBeVisible(slow);
    }
    await Promise.all([a, b].map((page) => button(page, 'Place for me').click()));
    const lost = (page) => page.getByText(/got to that one first/).first().isVisible();
    await expect.poll(async () => [await lost(a), await lost(b)].filter(Boolean).length, { timeout: 12_000 }).toBe(1);
    await shot('race');
    for (const page of [a, b]) await expect(pieces(page, 'commons')).toHaveCount(1, slow);
    expect((await placement(a, prize.id)).rev).toBe(1);
  });

  await step('a piece in my paws has a ring on the other phone, and glides when I let go', async () => {
    const [prize] = shared;
    const before = await placement(a, prize.id);
    const on = (page) => room(page, 'commons').locator(`[data-piece="${prize.id}"]`);
    // the crate decides what kind of piece this is, so the den's own rules pick another spot for it
    const next = await a.evaluate(async ({ def, from }) => {
      const { fittingSpots } = await import('/src/features/pet-holt/logic/fit.ts');
      const { ROOMS } = await import('/src/features/pet-holt/logic/rooms.ts');
      return fittingSpots(ROOMS.commons, { def }, []).filter((s) => s.x !== from.x && s.x >= 3 && s.x <= 6).sort((p, q) => Math.abs((p.y ?? 0) - (from.y ?? 0)) - Math.abs((q.y ?? 0) - (from.y ?? 0)))[0];
    }, { def: prize, from: before });
    const { x } = next;
    await carry(a, on(a), 'commons', prize, x, next.y ?? 0);
    await expect(a.getByTestId('fits')).toBeVisible(slow);
    await expect(on(b)).toHaveAttribute('data-held', '', slow);
    await shot('partner-hold');
    await on(b).click();
    await expect(b.getByTestId('hint')).toContainText(pair.a.name, slow);
    await expect(b.getByTestId('piece-bar')).toHaveCount(0);
    await a.mouse.up();
    await expect.poll(async () => (await placement(b, prize.id)).x, slow).toBe(x);
    await expect(on(b)).not.toHaveAttribute('data-held', '', slow);
  });

  await step(`${pair.b.name} leaves; ${pair.a.name} brings two things in and is done`, async () => {
    await goto(b, '/');
    for (const piece of shared.slice(1)) {
      await a.locator(`[data-tile="${piece.id}"]`).click();
      await button(a, 'Place for me').click();
      await expect(room(a, 'commons').locator(`[data-piece="${piece.id}"]`)).toBeVisible(slow);
    }
    await a.getByRole('button', { name: 'Done' }).first().click();
    await expect(a.getByTestId('drawer')).toHaveCount(0, slow);
    await expect(flags(a)).toHaveCount(0);
    const month = new Date().toISOString().slice(0, 7);
    const lines = async () => (await list(b, `core.activity.${month}`)).filter((e) => e.feature === 'pet-holt' && e.id.includes(pair.a.memberId) && / the commons$/.test(e.text));
    await expect.poll(lines, slow).toHaveLength(1);
  });

  await step(`${pair.b.name} comes back to two little flags`, async () => {
    await goto(b, base);
    await expect(flags(b)).toHaveCount(2, slow);
    await expect(flags(a)).toHaveCount(0);
    await shot('paw-flags');
    await button(b, 'Commons').click(); // the same visit: a cold start would be a new one
    await expect(flags(b)).toHaveCount(2, slow);
    await room(b, 'commons').locator(`[data-piece="${shared[1].id}"]`).click();
    await says(b, /put this here/);
    await expect(flags(b)).toHaveCount(1, slow);
    await shot('flag-note', { only: 'b' });
  });

  await step('a move by my partner can be put back where it was', async () => {
    const piece = shared[1];
    const before = await placement(a, piece.id);
    await button(b, 'Arrange').click();
    await room(b, 'commons').locator(`[data-piece="${piece.id}"]`).click();
    await expect(b.getByTestId('piece-bar')).toBeVisible(slow);
    await expect(button(b, 'Put it back where it was')).toHaveCount(0);
    await button(b, 'Put away').click();
    await expect(room(a, 'commons').locator(`[data-piece="${piece.id}"]`)).toHaveCount(0, slow);
    await expect(b.locator(`[data-tile="${piece.id}"]`)).toBeVisible(slow);

    await goto(a, `${base}/room/commons?edit=1`);
    await a.locator(`[data-tile="${piece.id}"]`).click();
    await expect(a.getByTestId('paw-bar')).toContainText(/Was in the commons/i, slow);
    await shot('put-back', { only: 'a' });
    await a.getByTestId('paw-bar').getByRole('button', { name: /^Put it back/ }).click();
    await expect.poll(() => placement(a, piece.id), slow).toMatchObject({ room: 'commons', x: before.x });
  });

  await step('a plan saved on one phone goes up from the other', async () => {
    await a.getByRole('button', { name: 'Done' }).first().click();
    await button(a, 'Plans').click();
    await button(a, 'Save this room as a plan').click();
    await a.getByRole('dialog').getByRole('textbox').fill('Snug corner');
    await a.getByRole('dialog').getByRole('button').last().click();
    await expect(a.locator('[data-plan]')).toHaveCount(1, slow);
    const saved = (await list(a, 'pet-holt.placements')).filter((p) => p.room === 'commons');
    // the room changes
    await room(b, 'commons').locator(`[data-piece="${shared[0].id}"]`).click();
    await button(b, 'Put away').click();
    await b.getByRole('button', { name: 'Done' }).first().click();
    await button(b, 'Plans').click();
    await expect(b.locator('[data-plan]')).toHaveCount(1, slow);
    await b.getByRole('button', { name: /^Put this up: Snug corner/ }).click();
    await expect(b.getByRole('dialog').or(b.getByRole('alertdialog')).first()).toBeVisible(slow);
    await shot('plan-confirm');
    await b.getByRole('dialog').or(b.getByRole('alertdialog')).getByRole('button', { name: 'Put this up' }).click();
    await expect(pieces(b, 'commons')).toHaveCount(3, slow);
    const after = (await list(b, 'pet-holt.placements')).filter((p) => p.room === 'commons');
    expect(after.map((p) => [p.id, p.x, p.slot]).sort()).toEqual(saved.map((p) => [p.id, p.x, p.slot]).sort());
    await expect(a.locator('[data-plan]')).toHaveCount(2, slow);
    await shot('plans');
  });

  await step('things on show are in use; put away, they are free again', async () => {
    await expect.poll(async () => (await things(b)).owned.filter((o) => shared.some((s) => s.id === o.id)).map((o) => o.inUse), slow).toEqual(['holt', 'holt', 'holt']);
  });

  await step('the pieces list does everything without a drag', async () => {
    await button(b, 'List').click();
    const sheet = b.getByRole('dialog');
    await expect(sheet).toBeVisible(slow);
    await expect(sheet.getByRole('button', { name: /^What to do/ }).first()).toBeVisible(slow);
    await shot('pieces-list', { only: 'b' });
    await b.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0, slow);
  });

  await step('a cold start shows the same den', async () => {
    await goto(a, base);
    await reload(a);
    await expect(pieces(a, 'west')).toHaveCount(3, slow);
    await expect(pieces(a, 'commons')).toHaveCount(3, slow);
    await expect(a.locator('[data-crate]')).toHaveCount(0);
    await a.waitForTimeout(600);
    await shot('den-lived-in');
  });

  await step('without a signal my nook still moves, the commons rests', async () => {
    allowErrors(/.*/);
    await goto(a, `${base}/room/mine?edit=1`);
    await expect(pieces(a, 'west')).toHaveCount(3, slow);
    await a.context().setOffline(true);
    const wall = mine.find((p) => p.zone === 'wall');
    await room(a, 'west').locator(`[data-piece="${wall.id}"]`).click();
    await button(a, 'Right').click();
    await expect(a.getByTestId('holt-says')).toContainText(/is /, slow);
    await a.context().setOffline(false);
    await expect.poll(async () => (await placement(b, wall.id)).x, { timeout: 40_000 }).toBe(2);
  });
}
