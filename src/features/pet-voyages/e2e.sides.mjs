// The rarer paths, on two phones: the same tide, care along the way, a stand-in, a late reply and the kept postcard.
//   node scripts/play.mjs pet-voyages --keep --file src/features/pet-voyages/e2e.sides.mjs
export const timeout = 900;

const root = '/f/pet-voyages';

export default async function ({ a, b, shot, step, expect, reload, goto, log }) {
  const phones = [a, b];
  const both = (run) => Promise.all(phones.map(run));
  const id = (page, name) => page.getByTestId(name);
  const tap = (page, name) => page.getByRole('button', { name }).first().click();
  const warmth = (page) => id(page, 'warmth-line').getByText(/^Warmth \d+$/);
  const voyage = (page, key) => page.evaluate((k) => window.__voyages.voyage(k), key);
  const cards = (page, key) => page.evaluate((k) => window.__voyages.items.filter((i) => i.meta?.voyageId === k).map((i) => ({ itemId: i.itemId, owner: i.owner, meta: i.meta })), key);
  const traits = (page) => page.evaluate(() => window.__voyages.otter?.traits);
  const idOf = (page) => new URL(page.url()).pathname.split('/').pop();
  const toQuestion = async (page) => {
    await expect(id(page, 'homecoming')).toBeVisible({ timeout: 90_000 });
    await page.getByRole('button', { name: 'Unpack' }).click({ timeout: 30_000 });
    const more = page.getByRole('button', { name: 'And then?' });
    while (await more.isVisible()) await more.click();
    await tap(page, 'Next');
    await tap(page, 'Next');
    await expect(id(page, 'loot')).toBeVisible({ timeout: 30_000 });
  };

  await step('grow both otters into Foragers and warm up', async () => {
    await both(async (page) => {
      await page.evaluate(() => localStorage.setItem('pet-voyages.fast', '135'));
      await reload(page);
      await page.waitForFunction(() => window.__voyages?.otter);
      // the kit writes nothing until the server has confirmed what is stored, and says: call again with the same count
      await expect(async () => {
        await page.evaluate(() => window.__voyages.grow(30));
        await expect(id(page, 'place-tall-green')).toBeVisible({ timeout: 3_000 });
      }).toPass({ timeout: 60_000 });
      await tap(page, 'Dev: warm up');
      await expect(warmth(page)).toHaveText('Warmth 30', { timeout: 90_000 });
    });
  });
  await shot('sides-lookout');

  let key = '';
  await step('the same place and length at the same moment is one boat, and each pays once', async () => {
    await both((page) => goto(page, `${root}/plan/tall-green`));
    await both((page) => page.getByRole('radio', { name: /^Paddle/ }).click());
    await shot('sides-plan');
    await both((page) => tap(page, /^Send .* off · 10 Warmth$/));
    await both((page) => expect(id(page, 'away')).toBeVisible({ timeout: 20_000 }));
    const ids = phones.map(idOf);
    expect(ids[0]).toBe(ids[1]);
    key = ids[0];
    await expect.poll(async () => Object.values((await voyage(a, key)).crew).filter((s) => s.role === 'paddling' && s.paidAt && s.cost === 10).length, { timeout: 10_000 }).toBe(2);
  });

  await step('care on either phone fills the same dots and never moves the clock', async () => {
    const before = (await voyage(a, key)).returnsAt;
    await a.evaluate(() => window.__voyages.care('breath'));
    await b.evaluate(() => window.__voyages.care('gratitude'));
    await both((page) => expect(id(page, 'side-dots')).toHaveAttribute('data-count', '2', { timeout: 15_000 }));
    expect((await voyage(b, key)).returnsAt).toBe(before);
    await shot('sides-care');
  });

  let first;
  await step('A unpacks and seals; B only knows that there is something sealed', async () => {
    const shy = await traits(a);
    await toQuestion(a);
    await shot('sides-loot', { only: 'a' });
    await tap(a, 'Next');
    await id(a, 'reply-a').click();
    await a.getByRole('textbox').fill('one very good crab');
    await tap(a, 'Seal it');
    await expect(id(a, 'sealed-mine')).toBeVisible({ timeout: 15_000 });
    first = await voyage(a, key);
    expect(first.sideGranted).toBe(2);
    await expect.poll(async () => JSON.stringify(await traits(a))).not.toBe(JSON.stringify(shy));
  });

  await step('a day later A sees a stand-in, and the card keeps what is sealed to itself', async () => {
    await expect(id(a, 'replies-open')).toBeVisible({ timeout: 200_000 });
    await expect(a.locator('[data-testid^="standin-"]')).toHaveCount(1);
    await expect.poll(async () => (await voyage(b, key)).postcard?.ownedId ?? '', { timeout: 20_000 }).not.toBe('');
    const seen = (await cards(b, key)).filter((c) => c.itemId.includes('postcard') || c.meta['crew']);
    log(JSON.stringify(seen));
    expect(seen).toHaveLength(1);
    expect(seen[0].owner).toBe('raft');
    expect(Object.keys(seen[0].meta).length).toBeLessThanOrEqual(8);
    expect(JSON.stringify(seen)).not.toContain('one very good crab');
    await id(a, 'replies').scrollIntoViewIfNeeded();
  });
  await shot('sides-standin', { only: 'a' });

  await step('B comes back: a kept seat, no pair scene, and a real answer opens both', async () => {
    await toQuestion(b);
    await tap(b, 'Next');
    await expect(b.getByText(/kept your seat warm/)).toBeVisible();
    await shot('sides-kept-question', { only: 'b' });
    await goto(b, `${root}/v/${key}`);
    await expect(b.locator('[data-testid^="standin-"]')).toBeVisible();
    await expect(id(b, 'pair-line')).toHaveCount(0);
    await expect(b.getByText('one very good crab')).toHaveCount(0);
    await expect(id(b, 'postcard')).toContainText('still sealed');
    await id(b, 'replies').scrollIntoViewIfNeeded();
    await shot('sides-kept', { only: 'b' });
    await tap(b, 'Add your own');
    await id(b, 'reply-a').click();
    await b.getByRole('textbox').fill('the way back');
    await tap(b, 'Seal it');
    await both(async (page) => {
      await expect(id(page, 'replies-open')).toContainText('one very good crab', { timeout: 20_000 });
      await expect(id(page, 'replies-open')).toContainText('the way back');
      await expect(id(page, 'pair-line')).toBeVisible();
    });
    await expect.poll(async () => JSON.stringify(await cards(a, key)), { timeout: 20_000 }).toContain('one very good crab');
    const card = (await cards(a, key)).find((c) => c.meta['crew']);
    expect(JSON.stringify(card)).toContain('the way back');
    expect(Object.keys(card.meta).length).toBeLessThanOrEqual(8);
    await both((page) => id(page, 'replies').scrollIntoViewIfNeeded());
  });
  await shot('sides-late');

  await step('opening it again pays nothing', async () => {
    const wallet = await a.evaluate(() => JSON.stringify(window.__voyages.wallet));
    await reload(a);
    await a.waitForFunction(() => window.__voyages?.otter);
    await expect(id(a, 'replies-open')).toBeVisible({ timeout: 20_000 });
    expect(await a.evaluate(() => JSON.stringify(window.__voyages.wallet))).toBe(wallet);
    const now = await voyage(a, key);
    expect(now.granted).toEqual(first.granted);
  });
}
