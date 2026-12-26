// Two phones at the market: the same tables, a heart, a wrapped surprise, a fresh table and a purchase.
export const timeout = 720;
// Any screen but the stall itself: the welcome basket waits there, and the wallet has to be read before it.
export const route = '/f/pet-market/staples';

const M = '/f/pet-market';
const DISH = 'decor-scallop-dish'; // 20 Shells, not in the starter kit
const ROPE = 'ring-rope'; // 25 Shells, not in the starter kit
const NOTE = 'For the shelf by your side of the Holt.';

export default async function ({ a, b, goto, shot, step, expect, reload, allowErrors, pair }) {
  const phones = [a, b];
  const both = (fn) => Promise.all(phones.map(fn));
  const wallet = (page) => page.getByTestId('wallet');
  const shells = async (page) => Number(/has (\d+) Shell/.exec((await wallet(page).getAttribute('aria-label')) ?? '')?.[1] ?? NaN);
  const holds = (page, n) => expect(wallet(page)).toHaveAttribute('aria-label', new RegExp(`has ${n} Shells? and`), { timeout: 20_000 });
  const cards = (page) => page.locator('button[data-item]').evaluateAll((all) => all.map((x) => x.getAttribute('data-item')));
  const button = (page, name) => page.getByRole('button', { name });
  const lines = async (page) => [await page.getByTestId('quill-line').textContent(), await page.getByTestId('marigold-line').textContent()];
  /**
   * What the purse holds once it has come to rest. The platform pays into it by itself (a hello per phone, a new Bond
   * level), so nothing here counts from a fixed number or across a long stretch.
   */
  const settled = async () => {
    let last = '';
    let since = Date.now();
    await expect.poll(async () => {
      const [x, y] = await both(shells);
      const seen = `${x}/${y}`;
      if (seen !== last) { last = seen; since = Date.now(); }
      return x > 0 && x === y && Date.now() - since > 8000;
    }, { timeout: 90_000, intervals: [1000] }).toBe(true);
    return shells(a);
  };
  let table = [];

  await step('each of us finds a welcome basket, once', async () => {
    await expect(wallet(a)).toBeVisible();
    const start = await settled();
    for (const p of phones) {
      await goto(p, M);
      await expect(p.getByTestId('marigold-line')).toContainText('New neighbours!');
    }
    expect(await settled()).toBeGreaterThanOrEqual(start + 60);
    // the line only comes with a basket that was paid
    await reload(a);
    await expect(a.locator('button[data-item]').first()).toBeVisible();
    await expect(a.getByTestId('marigold-line')).not.toContainText('New neighbours!');
  });

  await step('both stalls show the same things and the same lines, also after a reload', async () => {
    await reload(b);
    await both((p) => expect(p.locator('button[data-item]')).toHaveCount(8));
    table = await cards(a);
    expect(await cards(b)).toEqual(table);
    expect(await lines(b)).toEqual(await lines(a));
    const overflow = await both((p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
    expect(overflow).toEqual([0, 0]);
  });
  await shot('stall');

  await step('trying something on changes nothing in the wardrobe', async () => {
    await goto(a, `${M}/item/${ROPE}`);
    await expect(a.getByText(/wearing the/)).toHaveCount(1);
    await expect(a.getByTestId('where')).toHaveText('A staple. Always here.');
    await button(a, /^Compare/).click();
    await expect(a.getByText(/as they are now/)).toHaveCount(1);
    await button(a, /^Compare/).click();
    await a.getByRole('radio').nth(1).click();
    await expect(a).toHaveURL(/try=partner/);
    await expect(a.getByText('In your wardrobe.')).toHaveCount(0);
  });
  await shot('item-try-on');

  await step(`a heart on ${pair.a.name}'s phone is a wish on ${pair.b.name}'s`, async () => {
    await goto(a, `${M}/staples?kind=holt`);
    await a.locator(`button[data-item="${DISH}"]`).click();
    await expect(a).toHaveURL(new RegExp(`/item/${DISH}`));
    await button(a, /^Wish for the/).click();
    await expect(button(a, /, on your wishes/)).toHaveAttribute('aria-pressed', 'true');
    await expect(b.getByTestId('wish-dot')).toBeVisible({ timeout: 20_000 });
    await b.getByRole('button', { name: /^Wishes/ }).click();
    await expect(b.getByTestId(`wish-${DISH}`)).toBeVisible();
  });
  await shot('wishes-partner');

  await step(`${pair.b.name} wraps it with a note`, async () => {
    await button(b, /^Wrap the/).click();
    await b.getByLabel(/A line to go with it/).fill(`${NOTE}\n${'x'.repeat(200)}`);
    await expect(b.getByText('140 / 140')).toBeVisible();
    await b.getByLabel(/A line to go with it/).fill(NOTE);
    await button(b, 'Kelp').or(b.locator('fieldset button').nth(2)).first().click();
    await b.getByRole('radio', { name: 'At a time' }).click();
    await b.getByLabel('Arrives').fill('2020-01-01T08:00');
    await expect(b.getByText('Pick a time at least ten minutes from now.')).toBeVisible();
    await expect(button(b, /^Wrap it/)).toBeDisabled();
    await b.getByRole('radio', { name: 'Now' }).click();
  });
  await shot('gift-composer');

  await step('it goes off, and only the giver has a mark', async () => {
    const before = await settled();
    await button(b, /^Wrap it/).click();
    await holds(a, before - 20); // the giver's screen has no purse on it just now
    await expect(b.getByText('On its way.')).toBeVisible({ timeout: 30_000 });
    await b.getByRole('button', { name: 'Back to the stall' }).click();
    await settled(); // and it reads the same on both phones
    await expect(b.getByTestId('wish-dot')).toHaveCount(0);
    await goto(b, `${M}/wishes?who=partner`);
    await expect(b.getByTestId(`wish-${DISH}`)).toContainText('You wrapped this on');
    await expect(button(b, /^Wrap the/)).toHaveCount(0);
    await expect(b.getByText(/opened|delivered/i)).toHaveCount(0);
  });

  await step(`${pair.a.name} finds a parcel, the wish still in place, and unties it`, async () => {
    await goto(a, `${M}/wishes`);
    await expect(a.getByTestId(`wish-${DISH}`)).toBeVisible();
    await goto(a, M);
    await expect(a.getByTestId('pocket')).toBeVisible({ timeout: 20_000 });
    await shot('pocket');
    await a.getByTestId('pocket').getByRole('button').first().click();
    await a.getByRole('dialog').getByRole('button', { name: 'Untie it' }).last().click();
    await expect(a.getByText(NOTE)).toBeVisible({ timeout: 20_000 });
    await shot('unwrapped');
    await a.getByRole('button', { name: 'Done' }).click();
    await expect(a.getByTestId('pocket')).toHaveCount(0);
    await goto(a, `${M}/wishes`);
    await expect(a.getByText('Heart something on the tables.')).toBeVisible();
    await goto(a, `${M}/item/${DISH}`);
    await expect(a.getByText('You have one of these.')).toBeVisible();
  });

  await step('a fresh table for both, without moving anything under a thumb', async () => {
    await goto(b, M);
    await expect(b.locator('button[data-item]')).toHaveCount(8);
    await goto(a, M);
    await button(a, 'Ask for a fresh table').click();
    await expect(a.getByRole('tab', { name: 'Fresh table' })).toHaveAttribute('aria-selected', 'true');
    await expect(a.getByText("You've asked for today's fresh table.")).toBeVisible();
    await expect(a.locator('button[data-item]')).toHaveCount(8);
    const fresh = await cards(a);
    expect(fresh.filter((id) => table.includes(id))).toEqual([]);
    const pill = button(b, 'Quill and Marigold laid out a fresh table.');
    await expect(pill).toBeVisible({ timeout: 20_000 });
    expect(await cards(b)).toEqual(table);
    await pill.click();
    await expect.poll(() => cards(b)).toEqual(fresh);
    await a.getByRole('tab', { name: 'First table' }).click();
    await expect.poll(() => cards(a)).toEqual(table);
  });
  await shot('fresh-table');

  await step('asking works offline and arrives later: three tables, nobody can ask again', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await b.context().setOffline(true);
    await expect(b.getByText('Offline. Looking is free; buying waits for a connection.')).toBeVisible({ timeout: 30_000 });
    await button(b, 'Ask for a fresh table').click();
    await expect(b.getByRole('tab')).toHaveCount(3);
    await expect(a.getByRole('tab')).toHaveCount(2);
    await b.context().setOffline(false);
    await expect(a.getByRole('tab')).toHaveCount(3, { timeout: 45_000 });
    await both((p) => expect(button(p, 'Ask for a fresh table')).toHaveCount(0));
  });

  await step(`${pair.a.name} buys the rope after a confirm step, and both wallets agree`, async () => {
    await goto(a, `${M}/item/${ROPE}`);
    const before = await settled();
    await button(a, /^Get it for me/).click();
    await expect(a.getByText(`Leaves the purse at ${before - 25}`)).toBeVisible();
    await holds(a, before);
    await button(a, 'Bring it home').click();
    await both((p) => holds(p, before - 25));
    await expect(a.getByRole('heading', { name: "It's yours." })).toBeVisible({ timeout: 30_000 });
    await shot('bought');
    await button(a, 'Put it on').click();
    await expect(a.getByText('In your wardrobe.')).toBeVisible();
    await expect(button(a, /^Get it for me/)).toHaveCount(0);
    await reload(a);
    await expect(a.getByText('In your wardrobe.')).toBeVisible();
  });

  await step('when the raft is short, the shortfall is right', async () => {
    await goto(a, `${M}?table=1`);
    await expect(a.locator('button[data-item]')).toHaveCount(8);
    const goods = (await a.locator('button[data-item]').evaluateAll((all) => all.map((x) => ({
      id: x.getAttribute('data-item'), price: Number(/(\d+) Shell/.exec(x.getAttribute('aria-label') ?? '')?.[1] ?? 0),
    })))).sort((x, y) => y.price - x.price);
    const dear = goods[0];
    let left = await settled();
    // spend the purse down until the dearest thing is out of reach
    for (const g of goods) {
      if (left < dear.price) break;
      if (g.price > left) continue;
      await goto(a, `${M}/item/${g.id}`);
      await expect(a.getByTestId('where')).toBeVisible();
      if ((await button(a, /^Get it for me/).count()) === 0) continue;
      await button(a, /^Get it for me/).click();
      await button(a, 'Bring it home').click();
      await expect(a.getByRole('heading', { name: "It's yours." })).toBeVisible({ timeout: 30_000 });
      await holds(a, left - g.price);
      left = await settled();
    }
    expect(left).toBeLessThan(dear.price);
    await goto(b, `${M}/item/${dear.id}`);
    await holds(b, left);
    await expect(b.getByTestId('short')).toHaveText(`The raft is ${dear.price - left} Shell${dear.price - left === 1 ? '' : 's'} short for this one. It'll keep.`);
    await expect(button(b, /^Get it for me/)).toBeDisabled();
  });
  await shot('short');

  await step('a fourth heart offers a swap', async () => {
    const free = table.filter((id) => id !== ROPE);
    let hearts = 0;
    for (const id of free) {
      await goto(b, `${M}/item/${id}`);
      const wish = button(b, /^Wish for the/);
      await expect(b.getByTestId('where')).toBeVisible();
      if ((await wish.count()) === 0) continue;
      await wish.click();
      hearts += 1;
      if (hearts === 4) break;
      await expect(button(b, /, on your wishes/)).toBeVisible();
    }
    expect(hearts).toBe(4);
    await expect(b.getByText('Your three wishes are full. Swap one out?')).toBeVisible();
    await shot('swap');
    await button(b, /^Swap out the/).first().click();
    await expect(button(b, /, on your wishes/)).toBeVisible();
    await goto(b, `${M}/wishes`);
    await expect(b.locator('[data-testid^="wish-"]')).toHaveCount(3);
  });
  await shot('wishes-mine');
}
