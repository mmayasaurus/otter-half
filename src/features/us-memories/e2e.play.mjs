// Two phones on one beach: a memory with a photo and two sealed sides, a laugh, tucking away, photos sent later.
import { crc32, deflateSync } from 'node:zlib';

export const timeout = 480;

const HOME = '/f/us-memories';

/** A small beach, painted by hand: sky, sea, sand and a sun, tinted by `hue`. */
function beach(w, h, hue = 0) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = y / h;
      const sun = Math.hypot(x - w * 0.7, y - h * 0.24) < h * 0.1;
      const shore = 0.72 + Math.sin(x / (w * 0.09)) * 0.012;
      const rgb = sun ? [255, 226, 150] : v < 0.5 ? [250 - hue, 196 + v * 60, 170 + v * 120] : v < shore ? [70 + hue, 150 + (v - 0.5) * 120, 176] : [236, 208 - hue / 3, 166];
      raw.set(rgb, y * (w * 3 + 1) + 1 + x * 3);
    }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const photo = (name, hue, w = 1900, h = 1300) => ({ name, mimeType: 'image/png', buffer: beach(w, h, hue) });

export default async function ({ a, b, shot, step, expect, open, goto, reload, allowErrors, pair }) {
  const [nameA, nameB] = [pair.a.name, pair.b.name];
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const card = (page, title) => page.locator('[data-keepsake]').filter({ hasText: title });
  const fits = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  /** What this phone holds of a collection, straight from the data layer. */
  const docs = (page, coll) =>
    page.evaluate(async (name) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load(name);
      return db.list(name).map((d) => ({ id: d.id, data: d.data ?? null }));
    }, coll);
  const paid = async (page, word) => (await docs(page, 'core.grants')).filter((d) => JSON.stringify(d).includes(word)).length;
  const notices = async (page) => JSON.stringify((await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('us-memories')));
  const back = (page) => button(page, 'Back').first().click();

  await step('an empty beach', async () => {
    await Promise.all([a, b].map((page) => open(page, HOME)));
    await Promise.all([a, b].map((page) => expect(page.getByText("Nothing's washed up yet")).toBeVisible()));
  });
  await shot('empty');

  await step('A keeps a memory with a photo and a side', async () => {
    await button(a, 'Keep a first memory').click();
    await expect(button(a, 'Keep it')).toBeDisabled();
    await a.locator('input[type=file]').setInputFiles([photo('train.png', 10)]);
    await expect(a.locator('[data-photo]')).toHaveCount(1);
    await a.getByLabel('Title').fill('Train picnic');
    await a.getByRole('radio', { name: 'Trip' }).click();
    await a.getByLabel('Caption').fill('Two seats, one table, far too much cheese.');
    await a.getByLabel('Your side').fill('You dropped the olives and bowed');
    await shot('form', a);
    await button(a, 'Keep it').click();
    await expect(a.getByRole('heading', { name: 'Train picnic' })).toBeVisible();
    await expect(a.getByText(`Opens when ${nameB} adds theirs.`)).toBeVisible();
    await expect(a.getByText('You dropped the olives and bowed')).toBeVisible();
  });
  await shot('kept', a);

  await step('B sees the card, the tucked-in badge and the photo, but not the side', async () => {
    await expect(card(b, 'Train picnic')).toBeVisible({ timeout: 4_000 });
    await expect(card(b, 'Train picnic').getByText(`${nameA}'s side is tucked in`)).toBeVisible();
    await expect(card(b, 'Train picnic').locator('img')).toHaveCount(1, { timeout: 20_000 });
    await expect.poll(() => card(b, 'Train picnic').locator('img').evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    // A card asks for the small picture only.
    expect(await card(b, 'Train picnic').locator('img').evaluate((el) => Math.max(el.naturalWidth, el.naturalHeight))).toBeLessThanOrEqual(480);
    await shot('timeline-tucked', b);
    await button(b, /^Trip: Train picnic/).click();
    await expect(b.getByText(`${nameA}'s side is tucked in.`).first()).toBeVisible();
    await expect(b.getByText('dropped the olives')).toHaveCount(0);
    expect(await notices(b)).not.toMatch(/olives|picnic/i);
  });
  await shot('clams-closed', b);

  await step('B adds a side: both open on B', async () => {
    await button(b, 'Add yours to open both').click();
    const sheet = b.getByRole('dialog');
    await expect(sheet.getByLabel('Your side')).toBeVisible();
    await sheet.getByLabel('Your side').fill('I bowed because you were already laughing');
    await b.waitForTimeout(1_200);
    await shot('side-sheet', b);
    await button(b, 'Tuck it in').click();
    await expect(button(b, 'Open together')).toBeVisible({ timeout: 10_000 });
    // Never by itself, also not for the second one in.
    await b.waitForTimeout(800);
    await expect(b.getByText('dropped the olives')).toHaveCount(0);
    await button(b, 'Open together').click();
    await expect(b.locator('[data-sides="two"]')).toBeVisible({ timeout: 10_000 });
    await expect(b.getByText('You dropped the olives and bowed')).toBeVisible({ timeout: 10_000 });
    await expect(b.getByText('I bowed because you were already laughing')).toBeVisible();
    await expect.poll(() => paid(b, 'memory.both-sides')).toBe(1);
  });
  await b.waitForTimeout(900);
  await shot('clams-open', b);

  await step('A opens the pair in their own time, and it pays once', async () => {
    await expect(button(a, 'Open together')).toBeVisible();
    await expect(a.getByText('I bowed because')).toHaveCount(0);
    await shot('both-in', a);
    await back(a);
    await expect(card(a, 'Train picnic').getByText('Both sides are in')).toBeVisible();
    await button(a, /^Trip: Train picnic/).click();
    await button(a, 'Open together').click();
    await expect(a.getByText('I bowed because you were already laughing')).toBeVisible({ timeout: 10_000 });
    await expect(a.getByText('You dropped the olives and bowed')).toBeVisible();
    await a.waitForTimeout(1_500);
    expect(await paid(a, 'memory.both-sides')).toBe(1);
    // Both lines are on the keepsake itself now.
    await expect.poll(async () => Object.keys((await docs(a, 'us-common-kit.keepsakes')).find((d) => d.data?.title === 'Train picnic')?.data?.sides ?? {}).length).toBe(2);
    // Having seen it answers the notices about it.
    await expect.poll(async () => (await notices(a)).includes('Both sides are in')).toBe(false);
  });
  await shot('two-sides', a);

  await step('it all survives a reload, and a reaction crosses over', async () => {
    await reload(b);
    await expect(b.getByText('You dropped the olives and bowed')).toBeVisible();
    await button(b, 'React').click();
    await b.getByRole('button', { name: /otter/i }).first().click();
    await expect(a.getByRole('button', { name: new RegExp(`${nameB}.*reaction`) })).toBeVisible();
  });

  await step('the photo opens full screen', async () => {
    await button(b, 'Photo 1 of 1 from Train picnic').click();
    await expect(b.getByRole('dialog', { name: 'Photos from Train picnic' })).toBeVisible();
    await expect.poll(() => b.locator('.dw-viewer img[alt^="Photo 1"]').evaluate((el) => el.naturalWidth)).toBe(1600);
    await b.waitForTimeout(300);
    await shot('viewer', b);
    await button(b, 'Close').click();
    await expect(b.getByRole('heading', { name: 'Train picnic' })).toBeVisible();
  });

  await step('only the author may edit', async () => {
    const id = new URL(a.url()).pathname.split('/').pop();
    await goto(b, `${HOME}/memory/${id}/edit`);
    await expect(b).toHaveURL(new RegExp(`/memory/${id}$`));
    await button(b, 'More for Train picnic').click();
    await expect(b.getByRole('menuitem', { name: 'Tuck away' })).toBeVisible();
    await expect(b.getByRole('menuitem', { name: /Edit|Delete/ })).toHaveCount(0);
    await b.keyboard.press('Escape');
    const before = await notices(b);
    await button(a, 'More for Train picnic').click();
    await a.getByRole('menuitem', { name: 'Edit memory' }).click();
    await a.getByLabel('Title').fill('Train picnic, again');
    await shot('edit', a);
    await button(a, 'Save').click();
    await expect(b.getByRole('heading', { name: 'Train picnic, again' })).toBeVisible();
    expect(await notices(b)).toBe(before);
    expect(await paid(a, 'memory.added')).toBe(1);
  });

  await step('A banks a laugh, then a quote, without leaving the bar', async () => {
    await goto(a, `${HOME}/vault`);
    await expect(a.getByText("The vault's empty. For now.")).toBeVisible();
    await shot('vault-empty', a);
    const field = a.getByLabel('The laugh');
    await field.fill('pigeon with ambition');
    await button(a, 'Bank it').click();
    await expect(a.locator('[data-laugh]')).toHaveCount(1);
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
    await a.getByRole('radio', { name: 'Quote' }).click();
    await button(a, nameB).click();
    await field.fill('I meant to park it sideways');
    await button(a, 'Bank it').click();
    await expect(a.locator('[data-laugh]')).toHaveCount(2);
    await goto(b, `${HOME}/vault`);
    await expect(b.getByText('pigeon with ambition')).toBeVisible();
    await expect(b.locator('[data-laugh]').filter({ hasText: 'sideways' })).toContainText(nameB);
  });
  await a.waitForTimeout(600);
  await shot('vault');

  await step('B pulls one out', async () => {
    await button(b, 'Pull one out').click();
    await expect(b.locator('[data-drawn]')).toBeVisible();
    const first = await b.locator('[data-drawn]').getAttribute('data-drawn');
    await b.waitForTimeout(400);
    await shot('pull-one-out', b);
    await button(b, 'Another').click();
    await expect(b.locator('[data-drawn]')).not.toHaveAttribute('data-drawn', first);
    await b.keyboard.press('Escape');
    await b.getByRole('button', { name: /^Inside joke: pigeon/ }).click();
    await b.getByRole('switch', { name: /Resurfaces now and then/ }).click();
    await expect(b.getByText('Stays in the vault')).toBeVisible();
    await shot('laugh', b);
  });

  await step('B tucks the memory away; A brings it back', async () => {
    await goto(a, HOME);
    await goto(b, HOME);
    await expect(card(a, 'Train picnic')).toBeVisible();
    await button(b, 'More for Train picnic, again').click();
    await shot('menu', b);
    await b.getByRole('menuitem', { name: 'Tuck away' }).click();
    await expect(card(b, 'Train picnic')).toHaveCount(0);
    await expect(card(a, 'Train picnic')).toHaveCount(0, { timeout: 4_000 });
    await button(a, 'Driftwood menu').click();
    await a.getByRole('menuitem', { name: /Tucked away/ }).click();
    await shot('tucked-away', a);
    await button(a, 'Bring back Train picnic, again').click();
    await expect(a.getByText("Nothing's tucked away.")).toBeVisible();
    await expect(card(b, 'Train picnic')).toBeVisible({ timeout: 4_000 });
  });

  await step('things kept elsewhere, and years ago, wash up here', async () => {
    await a.evaluate(async () => {
      const { keep } = await import('/src/kits/us-common-kit/index.ts');
      const now = new Date();
      const ago = (years, months = 0, days = 0) => {
        const d = new Date(now.getFullYear() - years, now.getMonth() - months, Math.min(now.getDate(), 28) - days);
        return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
      };
      const same = (years) => `${now.getFullYear() - years}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const put = (kind, day, title, module, k, id, extra = {}) => keep({ kind, day, title, by: 'both', source: { module, kind: k, id, title }, ...extra });
      await put('date', same(1), 'Rooftop noodles in the wind', 'us-dates', 'date', 'd1', { body: 'We held the menus down with our elbows.' });
      await put('first', same(3), 'First night with the keys', 'us-dates', 'date', 'd2');
      await put('answer', ago(0, 1, 3), 'What sound means home to you?', 'us-tide-question', 'day', 'q1', { depth: 1 });
      await put('milestone', ago(0, 2), '1,000 days together', 'us-common-kit', 'milestone', 'days-1000');
      for (let i = 0; i < 50; i++) await put('win', ago(1, i % 24, i % 20), `Small win number ${i + 1}`, 'us-dates', 'date', `w${i}`);
    });
    await goto(a, HOME);
    await expect(a.getByRole('heading', { name: 'Washed back up' })).toBeVisible();
    await expect(a.locator('[data-echo]').first()).toContainText(/3 years ago today|1 year ago today/);
    await a.waitForTimeout(700);
    await shot('washed-up', a);
    await a.getByRole('radio', { name: 'Dates' }).click();
    await expect(a).toHaveURL(/\/only\/dates$/);
    await expect(card(a, 'Rooftop noodles')).toBeVisible();
    await expect(card(a, 'Train picnic')).toHaveCount(0);
    await button(a, 'More for Rooftop noodles in the wind').click();
    await expect(a.getByRole('menuitem', { name: 'Open the original' })).toBeVisible();
    await expect(a.getByRole('menuitem', { name: /Edit|Delete/ })).toHaveCount(0);
    await a.keyboard.press('Escape');
    await a.getByRole('radio', { name: 'All' }).click();
    await a.locator('[data-month] h2 button').first().click();
    const months = a.getByRole('dialog').getByRole('button', { name: /, \d+$/ });
    await a.waitForTimeout(400);
    await shot('jump', a);
    const last = await months.last().getAttribute('aria-label');
    await months.last().click();
    await a.waitForTimeout(700);
    await expect(a.getByRole('heading', { name: new RegExp(last.replace(/,.*/, '')) })).toBeInViewport();
    // The plank held under the chips knows that it is held, also after a jump that skipped everything between.
    await expect.poll(() => a.evaluate(() => {
      const chips = document.querySelector('.dw-chips').getBoundingClientRect();
      return document.elementFromPoint(innerWidth / 2, chips.bottom + 20)?.closest('h2')?.classList.contains('dw-stuck') ?? null;
    })).toBe(true);
    await shot('years-back', a);
    await fits(a);
  });

  await step('offline: a memory with two photos waits on this phone', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await goto(a, `${HOME}/new`);
    await a.context().setOffline(true);
    await a.locator('input[type=file]').setInputFiles([photo('one.png', 60, 900, 1200), photo('two.png', 110)]);
    await expect(a.locator('[data-photo]')).toHaveCount(2);
    await a.getByLabel('Caption').fill('No signal, two sandwiches and a very confident gull on the wall');
    await button(a, 'Keep it').click();
    await expect(a.getByRole('heading', { name: /^No signal, two sandwiches/ })).toBeVisible();
    await expect(a.locator('[data-mosaic="2"] img')).toHaveCount(2);
    await back(a);
    await expect(a.getByText('2 photos will sync')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('offline', a);
  });

  await step('back online: they go up once each, in order', async () => {
    await a.context().setOffline(false);
    await reload(a);
    await expect(a.getByText(/photos? will sync/)).toHaveCount(0, { timeout: 40_000 });
    await expect(card(b, 'No signal').locator('img')).toHaveCount(2, { timeout: 20_000 });
    const kept = (await docs(b, 'us-common-kit.keepsakes')).find((d) => d.data?.title?.startsWith('No signal'));
    expect(kept.data.photos).toHaveLength(2);
    const meta = (await docs(b, 'us-memories.meta')).find((d) => d.id === kept.id);
    expect(Object.keys(meta.data.photos)).toHaveLength(2);
    // The upright picture was picked first and stayed first.
    expect(meta.data.photos[kept.data.photos[0]].h).toBeGreaterThan(meta.data.photos[kept.data.photos[0]].w);
    await goto(b, HOME);
    await b.waitForTimeout(500);
    await shot('landed', b);
  });

  await step('deleting takes it from both phones', async () => {
    await button(a, /^More for No signal/).click();
    await a.getByRole('menuitem', { name: 'Delete' }).click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: 'Delete' }).click();
    await expect(card(a, 'No signal')).toHaveCount(0);
    await expect(card(b, 'No signal')).toHaveCount(0);
    expect((await docs(a, 'us-memories.meta')).filter((d) => Object.keys(d.data?.photos ?? {}).length === 2)).toHaveLength(0);
  });

  await step('Home shows what washed up', async () => {
    await goto(a, '/');
    // Home shows a few cards at a time: put others away, as a person would, until this one has its turn.
    const widget = a.locator('[data-card="widget:us-memories"]');
    const cards = a.locator('[data-card]:not([hidden])').filter({ has: a.getByRole('button', { name: 'Tuck this card away' }) });
    await expect(cards.first()).toBeVisible({ timeout: 15_000 });
    for (let i = 0; i < 25 && !(await widget.isVisible()); i++) {
      const id = await cards.first().getAttribute('data-card');
      await a.locator(`[data-card="${id}"]`).getByRole('button', { name: 'Tuck this card away' }).click();
      await expect(a.locator(`[data-card="${id}"]:not([hidden])`)).toHaveCount(0);
      await a.waitForTimeout(400);
    }
    await expect(widget).toBeVisible();
    await expect(widget.locator('[data-widget-row="echo"]')).toContainText(/ago today/);
    await widget.scrollIntoViewIfNeeded();
    await shot('home', a);
    await widget.locator('[data-widget-row="echo"]').click();
    await expect(a).toHaveURL(/\/f\/us-memories\/today$/);
    await expect(a.getByText('Rooftop noodles in the wind')).toBeVisible();
    await shot('today', a);
  });
}
