// Two phones on the kit's live bench: a voyage recorded on one shows up on the other, two offline finds become one
// record, and a hidden cove hears back exactly once however many people send word. Checklist items 16 to 18.
export const route = '/src/kits/pet-world-kit/dev/live.html';
export const timeout = 420;

const at = (page, id) => page.getByTestId(id);
const kit = (page, fn, arg) => page.evaluate(fn, arg);
/** Lets one phone's plain writes reach the server. */
const flush = (page) => kit(page, () => window.worldKit.db.flush());

export default async function ({ a, b, shot, step, expect, reload, allowErrors }) {
  // the offline steps cut the connection on purpose
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/, /Failed to load resource/);
  const sail = a.getByRole('button', { name: 'Sail', exact: true });

  await step('both phones are ready, with nothing found', async () => {
    for (const page of [a, b]) {
      await expect(at(page, 'ready')).toHaveText('ready', { timeout: 60_000 });
      await expect(at(page, 'counts')).toHaveText('0 found, 0 facts, 0 met');
    }
  });

  await step('A sails three times; B sees the same finds, facts and neighbours', async () => {
    for (let n = 1; n <= 3; n++) {
      await sail.click();
      await expect(at(a, 'counts')).toHaveText(new RegExp(`^${n} found`));
      await expect(at(b, 'counts')).toHaveText(new RegExp(`^${n} found`), { timeout: 20_000 });
    }
    await expect.poll(async () => (await at(a, 'counts').innerText()) === (await at(b, 'counts').innerText()), { timeout: 20_000 }).toBe(true);
    const list = await at(a, 'found').locator('li').allInnerTexts();
    expect(await at(b, 'found').locator('li').allInnerTexts()).toEqual(list);
    await expect(at(b, 'found').locator('li').first()).toHaveAttribute('data-by', '2');
    // the line usage behind "no opening twice" is shared too
    const usage = (page) => kit(page, () => Object.fromEntries(window.worldKit.db.list('pet-world-kit.usage').map((d) => [d.id, d.data])));
    await expect.poll(async () => JSON.stringify(await usage(b)) === JSON.stringify(await usage(a)), { timeout: 20_000 }).toBe(true);
    expect(Object.values((await usage(a)).d).reduce((x, y) => x + y, 0)).toBe(3);
    await shot('sailed');
  });

  await step('a reload keeps everything', async () => {
    const before = await at(b, 'counts').innerText();
    await reload(b);
    await expect(at(b, 'counts')).toHaveText(before, { timeout: 30_000 });
  });

  await step('both find the same thing with no signal: one record, both names', async () => {
    const id = 'gb-float-glass';
    const record = (page) => kit(page, async (found) => window.worldKit.recordDiscovery(found), id);
    await a.context().setOffline(true);
    await b.context().setOffline(true);
    expect((await record(a)).isNew).toBe(true);
    expect((await record(b)).isNew).toBe(true);
    await a.context().setOffline(false);
    await b.context().setOffline(false);
    const doc = (page) => kit(page, (found) => window.worldKit.db.get('pet-world-kit.discoveries', found)?.data, id);
    for (const page of [a, b]) {
      await expect.poll(async () => { const d = await doc(page); return `${Object.keys(d?.by ?? {}).length} ${d?.n}`; }, { timeout: 60_000 }).toBe('2 2');
    }
  });

  await step('with no signal a cove kindly waits', async () => {
    expect(await kit(a, () => window.worldKit.syncHiddenCoves({ coupleTides: 25 }))).toEqual({ found: ['thimble-cove'] });
    await expect(at(b, 'coves').locator('li').first()).toHaveAttribute('data-state', 'found', { timeout: 20_000 });
    await b.context().setOffline(true);
    expect(await kit(b, () => window.worldKit.reviveCove('thimble-cove', { feature: 'pet-cove' }))).toEqual({ ok: false, items: [] });
    await b.context().setOffline(false);
    await expect(at(a, 'coves').locator('li').first()).toHaveAttribute('data-state', 'found');
  });

  await step('both send word at once: one set of gifts, one Pearl, one post', async () => {
    const before = Number(await at(a, 'pearls').innerText());
    // B's line takes a moment to come back after the step above
    for (const page of [a, b]) await expect(at(page, 'line')).toHaveText('online', { timeout: 60_000 });
    const send = (page) => kit(page, () => window.worldKit.reviveCove('thimble-cove', { feature: 'pet-cove' }));
    const results = await Promise.all([send(a), send(b)]);
    expect(results.map((r) => r.ok)).toEqual([true, true]);
    const sets = results.map((r) => r.items).filter((items) => items.length > 0);
    expect(sets.length).toBe(1);
    await Promise.all([flush(a), flush(b)]);
    const gifts = [...sets[0]].sort().join(' ');
    for (const page of [a, b]) {
      await expect(at(page, 'goods')).toHaveText(gifts, { timeout: 30_000 });
      await expect(at(page, 'pearls')).toHaveText(String(before + 1), { timeout: 30_000 });
      await expect(at(page, 'posts')).toHaveText('1', { timeout: 30_000 });
      await expect(at(page, 'coves').locator('li').first()).toHaveAttribute('data-state', 'revived');
      await expect(at(page, 'coves').locator('li').nth(1)).toHaveAttribute('data-state', 'unknown');
    }
  });

  await step('the next cove is heard of only on the next sync, and nothing is paid twice', async () => {
    expect(await kit(b, () => window.worldKit.syncHiddenCoves({}))).toEqual({ found: ['lantern-notch'] });
    await expect(at(a, 'coves').locator('li').nth(1)).toHaveAttribute('data-state', 'found', { timeout: 20_000 });
    expect(await kit(a, () => window.worldKit.syncHiddenCoves({}))).toEqual({ found: [] });
    await expect(at(a, 'posts')).toHaveText('1');
    await shot('coves');
  });
}
