// Two real phones on the real Logbook: a Keystone raised together and paid once, halves joined across phones,
// waiting toasts after a time at sea, and one page kept by both (spec 10, no. 20).
export const route = '/logbook?fixtures=1&reveal=1';
export const timeout = 420;

const TWINS = 'meta-keepsakes.tideline-twins';
const REEF = 'meta-keepsakes.far-reef-twins';
const STONE = 'meta-keepsakes.dev-skipping-stones';

/** Moves inside the app, without a reload, so the fixtures stay. */
const to = (page, path) => page.evaluate(async (p) => (await import('/src/core/nav.ts')).go(p), path);
const kit = (page, name, ...args) => page.evaluate(([n, a]) => window.__otterKeepsakes[n](...a), [name, args]);
/** Payments of this kit as the server knows them: key → Shells. */
const paid = (page) => page.evaluate(async () => {
  const { db } = await import('/src/core/sdk/index.ts');
  const docs = await db.fetch('core.grants');
  return docs.filter((d) => d.data.feature === 'meta-keepsakes').map((d) => d.data.key).sort();
});
const tiers = (page, id) => page.evaluate((s) => {
  const found = window.__otterKeepsakes.world().states.find((x) => x.id === s);
  return Object.keys(found?.state.at ?? {}).join('');
}, id);
const purse = (page) => page.evaluate(async () => {
  const { db } = await import('/src/core/sdk/index.ts');
  const docs = await db.fetch('core.wallet');
  return JSON.stringify(docs.map((d) => d.data));
});
const stoneKeys = (keys) => keys.filter((k) => k.includes(STONE));

export default async function ({ a, b, shot, step, expect, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|NetworkError/i); // the step at sea
  const both = [a, b];
  const heading = (page, name) => page.getByRole('heading', { name, exact: true }).first();

  await step('both phones open the Logbook', async () => {
    for (const page of both) {
      await expect(heading(page, 'The Logbook')).toBeVisible({ timeout: 60_000 });
      await page.waitForFunction(() => window.__otterKeepsakes?.world()?.ambient.ready, null, { timeout: 60_000 });
      await expect(page.getByRole('button', { name: /Keystones/ }).first()).toBeVisible();
    }
    await shot('cover');
  });

  await step('one skip raises one stone on both phones and pays each share once', async () => {
    await kit(a, 'bumpStat', 'meta-keepsakes.dev-skips', 1, { for: 'raft' });
    for (const page of both) {
      // The Logbook's own toast, not the app's Shell toast that also names the stone.
      await expect(page.getByRole('button', { name: /^Keystone · Sandstone\. .*Skipping Stones/ })).toBeVisible({ timeout: 30_000 });
    }
    await shot('toast');
    // Said once: the app's own Shell toast stays out of it.
    for (const page of both) await expect(page.getByText(/\+\d+ Shells/)).toHaveCount(0);
    await expect.poll(async () => stoneKeys(await paid(a)).length, { timeout: 30_000 }).toBe(2);
    expect(new Set(stoneKeys(await paid(a))).size).toBe(2);
    await expect.poll(async () => (await purse(a)) === (await purse(b))).toBe(true);
  });

  await step('Paw Holds still count after the Logbook has been closed', async () => {
    const holds = () => a.evaluate(() => window.__otterKeepsakes.world().read('meta-rhythm.pawHolds').r);
    const hold = () => a.evaluate(async () => {
      const { port } = await import('/src/kits/meta-rhythm/ports.ts');
      port('bumpStat', 'meta-rhythm.pawHolds', 1, { for: 'raft' });
    });
    const before = await holds();
    await hold();
    await expect.poll(holds).toBe(before + 1);
    await to(a, '/');
    await expect(heading(a, 'The Logbook')).toHaveCount(0);
    await hold();
    await expect.poll(holds).toBe(before + 2);
    await to(a, '/logbook');
    await expect(heading(a, 'The Logbook')).toBeVisible();
  });

  await step('each phone found a half; a matching pair is joined on B and closes on A', async () => {
    await kit(a, 'bumpStat', 'meta-keepsakes.dev-skips', 1, { for: 'raft' });
    for (const page of both) await expect.poll(() => tiers(page, STONE), { timeout: 30_000 }).toBe('12');
    for (const page of both) await to(page, `/logbook/sets/${TWINS}`);
    await expect(a.getByRole('heading', { name: 'The tide pool' })).toBeVisible();
    const join = b.getByRole('button', { name: /^Join:/ }).first();
    for (let i = 0; i < 6 && !(await join.isVisible()); i++) {
      for (const page of both) await kit(page, 'collect', TWINS, { seed: `e2e-${i}` });
      await b.waitForTimeout(1200);
    }
    await expect(join).toBeVisible();
    await expect(a.getByRole('button', { name: /^Join:/ }).first()).toBeVisible();
    await shot('tide-pool');
    const name = (await join.getAttribute('aria-label')).replace('Join: ', '');
    await join.click();
    for (const page of both) {
      await expect.poll(() => page.evaluate(() => window.__otterKeepsakes.world().read('meta.pairs-joined').r), { timeout: 20_000 }).toBe(1);
      await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
    }
    await shot('joined');
  });

  await step('stones raised while B was at sea wait, and pay once', async () => {
    await b.context().setOffline(true);
    await kit(a, 'bumpStat', 'meta-keepsakes.dev-skips', 1, { for: 'raft' });
    await expect.poll(() => tiers(a, STONE), { timeout: 30_000 }).toBe('123');
    await expect.poll(async () => stoneKeys(await paid(a)).length, { timeout: 30_000 }).toBe(5);
    await b.context().setOffline(false);
    await expect.poll(() => tiers(b, STONE), { timeout: 60_000 }).toBe('123');
    await expect.poll(async () => stoneKeys(await paid(a)).length, { timeout: 60_000 }).toBe(6);
    for (const page of both) await to(page, `/logbook/keystones/${STONE}`);
    for (const page of both) await expect(heading(page, 'Skipping Stones')).toBeVisible();
    await shot('keystone');
    await b.waitForTimeout(3000);
    expect(stoneKeys(await paid(a))).toHaveLength(6);
  });

  await step('a half bought at the market can be put back, and the price comes back once', async () => {
    // One find on a fresh shelf. The other side opens after some quiet days, so this test Raft's find moves a month back.
    await kit(a, 'collect', REEF, { seed: 'e2e-reef' });
    await a.evaluate(async (setId) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const month = 30 * 86_400_000;
      for (const doc of db.list('meta-keepsakes.items')) {
        if (!doc.id.startsWith(`${setId}.`)) continue;
        const draws = Object.fromEntries(Object.entries(doc.data.draws ?? {}).map(([k, d]) => [k, { at: d.at - month }]));
        await db.merge('meta-keepsakes.items', doc.id, { draws });
      }
      const set = db.get('meta-keepsakes.sets', setId);
      if (set?.data.startedAt) await db.merge('meta-keepsakes.sets', setId, { startedAt: set.data.startedAt - month });
    }, REEF);
    /** Every purchase of this kit as the server knows it, and the ledger lines that gave a price back. */
    const bought = () => a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const receipts = (await db.fetch('core.spends')).filter((d) => d.data.feature === 'meta-keepsakes');
      const back = (await db.fetch(`core.ledger.${new Date().toISOString().slice(0, 7)}`)).filter((d) => d.data.feature === 'meta-keepsakes' && /^Given back/.test(d.data.reason));
      return `${receipts.length} bought, ${receipts.filter((d) => d.data.undoneAt).length} undone, ${back.map((d) => d.data.shells).join('+') || 0} back`;
    });
    await to(a, `/logbook/sets/${REEF}`);
    await expect(heading(a, 'Far Reef Twins')).toBeVisible();
    const offers = a.getByRole('button', { name: /at the market now/ });
    await expect(offers.first()).toBeVisible();
    const before = await offers.count();
    await offers.first().click();
    await shot('market');
    await a.getByRole('button', { name: 'Bring it home' }).click();
    const undo = a.getByRole('button', { name: 'Undo', exact: true });
    await expect(undo).toBeVisible();
    await expect(offers).toHaveCount(before - 1);
    await undo.click();
    await expect(a.getByText(/^Put back\./)).toBeVisible();
    await expect.poll(bought).toMatch(/^1 bought, 1 undone, (20|40) back$/);
    await expect(offers).toHaveCount(before);
  });

  await step('the same page kept by both is one page', async () => {
    const card = {
      kind: 'recap.week', id: 'e2e', day: '2027-01-24', title: 'Tide Report, week 3', art: '📰',
      lines: ['Four Together Days', 'Most replayed: Word Dive'], link: '/logbook',
    };
    const ids = await Promise.all(both.map((page) => kit(page, 'saveCard', card)));
    expect(ids[0]).toBe(ids[1]);
    for (const page of both) {
      await to(page, '/logbook/cards');
      await expect(page.getByRole('button', { name: /Tide Report, week 3/ })).toHaveCount(1);
    }
    await a.getByRole('button', { name: /Tide Report, week 3/ }).click();
    await a.getByRole('switch', { name: /Pin to the cover/ }).click();
    await shot('card');
    await to(b, '/logbook');
    await expect(b.getByText('On the cover', { exact: true })).toBeVisible();
  });

  await step('both pin at the same moment and see the same three', async () => {
    for (const n of [1, 2, 3]) {
      await kit(a, 'saveCard', { kind: 'recap.week', id: `pin${n}`, day: `2027-02-0${n}`, title: `Page ${n}`, art: '🐟', lines: ['Kept.'] });
    }
    await kit(a, 'pinCard', 'recap.week.pin1', true);
    for (const [page, id] of [[a, 'pin2'], [b, 'pin3']]) {
      await to(page, `/logbook/cards/recap.week.${id}`);
      await expect(page.getByRole('switch', { name: /Pin to the cover/ })).not.toBeChecked();
    }
    for (const page of both) await page.context().setOffline(true);
    for (const page of both) await page.getByRole('switch', { name: /Pin to the cover/ }).click();
    for (const page of both) await page.context().setOffline(false);
    for (const page of both) await to(page, '/logbook');
    const cover = (page) => page.locator('section', { hasText: 'On the cover' }).last().getByRole('button').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')).sort().join(' | '));
    await expect.poll(async () => [(await cover(a)) === (await cover(b)), (await cover(a)).split(' | ').length], { timeout: 45_000 }).toEqual([true, 3]);
    await shot('pins');
  });

  await step('the numbers agree on both phones', async () => {
    for (const page of both) await to(page, '/logbook/numbers');
    const read = (page) => page.locator('dl').first().innerText();
    await expect(heading(a, 'Numbers')).toBeVisible();
    await expect.poll(async () => (await read(a)) === (await read(b)), { timeout: 15_000 }).toBe(true);
    await shot('numbers');
    for (const page of both) await to(page, '/logbook/keystones');
    await expect(heading(a, 'Keystones')).toBeVisible();
    await shot('keystones');
  });
}
