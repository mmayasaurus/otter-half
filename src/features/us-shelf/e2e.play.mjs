// Two phones, one shelf: putting things up, a private swipe with one overlap, two sealed verdicts opened together, an
// evening that goes ahead without the other phone, and the same title put up twice out of range.
export const timeout = 900;

export default async function play({ a, b, open, reload, shot, step, expect, allowErrors }) {
  const slow = { timeout: 30_000 };
  const row = (page, title) => page.locator(`[data-item="${title}"]`);
  const button = (page, name) => page.getByRole('button', { name }).first();
  const exact = (page, name) => page.getByRole('button', { name, exact: true }).first();
  const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const titleField = (page) => page.getByLabel('What is it?');
  const putUp = async (page, title, kind) => {
    await titleField(page).fill(title);
    if (kind) await page.getByRole('radio', { name: kind }).click();
    await exact(page, 'Put it up').click();
    await expect(titleField(page)).toHaveValue('');
  };
  const NINE = 'Nine Quiet Ferries';
  const SOUP = 'Soup at Midnight';
  const OAR = 'The Third Oar';
  const PIER = 'Notes from a Small Pier';

  await step('an empty shelf on both phones', async () => {
    for (const page of [a, b]) {
      await expect(page.getByText('An empty shelf, a whole evening')).toBeVisible(slow);
      expect(await fits(page)).toBe(true);
    }
    await shot('empty');
  });

  await step('A puts up a film: B sees it, new, with the same cover', async () => {
    await button(a, 'Add something').click();
    await titleField(a).fill(NINE);
    await shot('add', { only: 'a' });
    await exact(a, 'Put it up').click();
    await expect(row(b, NINE)).toBeVisible(slow);
    await expect(row(b, NINE).locator('[data-new]')).toBeVisible();
    const cover = (page) => row(page, NINE).locator('[data-cover]').getAttribute('data-cover');
    expect(await cover(a)).toBe(await cover(b));
    await shot('landed', { settle: false });
  });

  await step('titles with numbers and commas stay whole, and a pasted list goes up in one go', async () => {
    await putUp(a, '12 Quiet Boats');
    await putUp(a, 'Soup, Salt, Sea', /Book/);
    await a.getByRole('radio', { name: /Film/ }).click();
    await titleField(a).evaluate((el, text) => {
      const data = new DataTransfer();
      data.setData('text', text);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, `${SOUP}\n${OAR}\nMarmalade Weather`);
    await expect(a.getByText('Put up all 3?')).toBeVisible();
    await shot('paste', { only: 'a' });
    await exact(a, 'Put them up').click();
    for (const t of ['12 Quiet Boats', 'Soup, Salt, Sea', SOUP, OAR, 'Marmalade Weather']) await expect(row(b, t)).toBeVisible(slow);
    await expect(b.locator('[data-item]')).toHaveCount(6);
  });

  await step('typing finds what is here; the same title again is offered as such', async () => {
    await titleField(a).fill('nine');
    await expect(a.getByRole('list', { name: 'On the shelf already' })).toContainText(NINE);
    await titleField(a).fill(NINE);
    await expect(exact(a, "It's here already: open it")).toBeVisible();
    await shot('duplicate', { only: 'a' });
    await titleField(a).fill('');
    await exact(a, 'Done').click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  await step('B is keen, and A sees the paw; the menu moves a row for both', async () => {
    await button(b, `Keen on ${NINE}`).click();
    await expect(row(a, NINE).getByRole('img', { name: /^Keen: you and / })).toBeVisible(slow);
    await button(a, 'More for Marmalade Weather').click();
    await a.getByRole('menuitem', { name: 'Move to top' }).click();
    for (const page of [a, b]) await expect(page.locator('[data-item]').first()).toHaveAttribute('data-item', 'Marmalade Weather', slow);
    await shot('shelf');
  });

  await step('dragging with a kind filter on lands before the next row that shows', async () => {
    await a.getByRole('button', { name: 'Film', exact: true }).click();
    await expect(a.locator('[data-item]')).toHaveCount(5);
    const grip = (t) => row(a, t).locator('[data-grip]');
    await grip(OAR).scrollIntoViewIfNeeded();
    const from = await grip(OAR).boundingBox();
    const to = await grip('12 Quiet Boats').boundingBox();
    await a.mouse.move(from.x + 30, from.y + 30);
    await a.mouse.down();
    await a.mouse.move(from.x + 30, from.y + 10, { steps: 4 });
    await a.mouse.move(to.x + 30, to.y + 20, { steps: 14 });
    await shot('dragging', { only: 'a', settle: false });
    await a.mouse.up();
    await a.getByRole('button', { name: 'Everything', exact: true }).click();
    const order = (page) => page.locator('[data-item]').evaluateAll((l) => l.map((e) => e.dataset.item).join('|'));
    await expect.poll(() => order(a), slow).toContain(`${OAR}|12 Quiet Boats`);
    await expect.poll(() => order(b), slow).toBe(await order(a));
  });

  const swipe = async (page, yes) => {
    for (let n = 0; n < 12; n++) {
      const top = page.locator('[data-swipe-card="top"] [data-card]');
      if (!(await top.count())) return;
      const title = await top.getAttribute('data-card');
      await page.getByRole('button', { name: yes.includes(title) ? 'Fancy it' : 'Not tonight', exact: true }).click();
      await expect(page.locator(`[data-swipe-card="top"] [data-card="${title}"]`)).toHaveCount(0);
      await page.waitForTimeout(300);
    }
  };

  await step('A deals; B is told, and swipes the same handful', async () => {
    await exact(a, 'Tonight?').click();
    await expect(a.getByText('6 things fit')).toBeVisible(slow);
    await shot('setup', { only: 'a' });
    await exact(a, 'Deal the cards').click();
    await expect(b.locator('[data-now="cards"]')).toBeVisible(slow);
    await expect(a.locator('[data-swipe-card="top"]')).toBeVisible(slow);
    await shot('dealt');
    await exact(b, 'Swipe').click();
    await expect(b.locator('[data-swipe-card="top"]')).toBeVisible(slow);
    await expect(b.getByRole('img', { name: 'Card 1 of 6' })).toBeVisible();
  });

  await step('A is done first and hears nothing about what was turned down', async () => {
    await swipe(a, [NINE, SOUP]);
    await expect(a.getByText('Yours are in.')).toBeVisible(slow);
    await shot('mine-in');
  });

  await step('only the double yes comes back', async () => {
    await swipe(b, [SOUP, OAR]);
    for (const page of [a, b]) {
      await expect(page.getByText('You both fancy this.')).toBeVisible(slow);
      await expect(page.locator('[data-overlap="1"]')).toContainText(SOUP);
      await expect(page.locator('main, body').first()).not.toContainText(NINE);
    }
    await shot('overlap');
  });

  await step('both tap it at once, and there is one answer', async () => {
    await Promise.all([exact(a, 'This one').click(), exact(b, 'This one').click()]);
    for (const page of [a, b]) await expect(page.locator(`[data-picked="${SOUP}"]`)).toBeVisible(slow);
    await shot('picked');
    await exact(a, 'Open it').click();
    await expect(a.getByText('Watching now')).toBeVisible(slow);
    await shot('going', { only: 'a' });
  });

  await step('A finishes it for both and seals five otters; B learns only that there is something', async () => {
    await exact(a, 'Finished it').click();
    await expect(exact(a, 'We both finished it')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('finish', { only: 'a' });
    await exact(a, 'We both finished it').click();
    await a.getByRole('radio', { name: /^Five otters/ }).click();
    await a.getByLabel('In one line').fill('I would move onto that boat.');
    await a.waitForTimeout(700);
    await shot('composer', { only: 'a' });
    await exact(a, 'Seal my verdict').click();
    await expect(exact(a, 'Seal my verdict')).toHaveCount(0, slow);
    await b.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(b.locator('[data-now="add-mine"]')).toBeVisible(slow);
    await expect(b.locator('body')).not.toContainText('move onto that boat');
    await shot('sealed');
  });

  await step('B adds one otter, and both open: opposite shores', async () => {
    await exact(b, 'Add mine').click();
    await expect(b.getByRole('radio', { name: /^One otter/ })).toBeVisible(slow);
    await expect(b.locator('body')).not.toContainText('move onto that boat');
    await b.getByRole('radio', { name: /^One otter/ }).click();
    await b.getByLabel('In one line').fill('Never been so bored on a boat.');
    await exact(b, 'Seal my verdict').click();
    for (const page of [a, b]) {
      const opener = page.getByRole('button', { name: /^Open/ }).first();
      const band = page.locator('[data-band="shores"]');
      await expect(opener.or(band).first()).toBeVisible(slow);
      if (!(await band.count()) && (await opener.count())) await opener.click();
      await expect(band).toBeVisible(slow);
      await expect(page.getByText('Opposite shores!').first()).toBeVisible();
    }
    const line = (page) => page.locator('[data-band-line]').innerText();
    expect(await line(a)).toBe(await line(b));
    await a.waitForTimeout(1500);
    for (const page of [a, b]) await page.locator('[data-band]').scrollIntoViewIfNeeded();
    await shot('reveal');
  });

  await step('it is still open after a reload, on Done, with both counts', async () => {
    for (const page of [a, b]) await reload(page);
    for (const page of [a, b]) await expect(page.locator('[data-band="shores"]')).toBeVisible(slow);
    for (const page of [a, b]) {
      await open(page, '/done');
      await expect(page.getByText('Finished together: 1 film')).toBeVisible(slow);
    }
    await expect(row(a, SOUP).locator('[data-counts]')).toHaveAttribute('data-counts', '5·1');
    await expect(row(b, SOUP).locator('[data-counts]')).toHaveAttribute('data-counts', '1·5');
    await shot('done');
  });

  await step('going again starts a fresh round, and last time stays readable', async () => {
    await row(a, SOUP).getByRole('button').first().click();
    await button(a, 'More').click();
    await a.getByRole('menuitem', { name: 'Go again' }).click();
    await expect(exact(a, 'Start it')).toBeVisible(slow);
    await expect(a.locator('[data-past="1"]')).toContainText('five otters');
    await shot('again', { only: 'a' });
    await open(b, '/');
    await expect(b.locator('[data-item]').first()).toHaveAttribute('data-item', SOUP, slow);
  });

  await step('something for B alone, recommended by A', async () => {
    await open(a, '/new');
    await titleField(a).fill("The Understudy's Umbrella");
    await a.getByRole('radio', { name: /Book/ }).click();
    await a.getByRole('radio', { name: 'Mine', exact: true }).click();
    await exact(a, 'Put it up').click();
    await exact(a, 'Done').click();
    await row(a, "The Understudy's Umbrella").getByRole('button').first().click();
    await button(a, 'More').click();
    await a.getByRole('menuitem', { name: /^Recommend to/ }).click();
    await a.getByLabel('Why them?').fill('It has your kind of rain');
    await exact(a, 'Recommend').click();
    await expect(b.locator('[data-now="rec"]')).toContainText('It has your kind of rain', slow);
    await shot('rec');
    await exact(b, 'Onto my pile').click();
    await expect(b.locator("[data-item=\"The Understudy's Umbrella\"]")).toHaveCount(2, slow);
    await expect(b.locator('[data-now="rec"]')).toHaveCount(0);
  });

  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|net::/);

  await step('B is away: A swipes, goes with one of its own, and B finds out kindly', async () => {
    await b.context().setOffline(true);
    await open(a, '/tonight');
    await exact(a, 'Deal the cards').click();
    await expect(a.locator('[data-swipe-card="top"]')).toBeVisible(slow);
    await swipe(a, [NINE]);
    await exact(a, 'Go with one of mine').click();
    await a.getByRole('button', { name: `This one: ${NINE}` }).click();
    await expect(a.locator(`[data-picked="${NINE}"]`)).toBeVisible(slow);
  });

  await step('and out of range, both put up the same thing: great minds', async () => {
    await expect(b.getByText('Out of range. It all still works and will sync.')).toBeVisible(slow);
    await button(b, 'Add something').click();
    await putUp(b, PIER, /Film/);
    await exact(b, 'Done').click();
    await shot('offline', { only: 'b' });
    await open(a, '/new');
    await putUp(a, PIER, /Film/);
    await exact(a, 'Done').click();
    await b.context().setOffline(false);
    for (const page of [a, b]) await expect(page.locator('[data-twins]')).toContainText(PIER, { timeout: 60_000 });
    await shot('twins');
    await Promise.all([exact(a, 'Fold together').click(), exact(b, 'Fold together').click().catch(() => undefined)]);
    for (const page of [a, b]) {
      await expect(row(page, PIER)).toHaveCount(1, slow);
      await expect(row(page, PIER).getByRole('img', { name: /^Keen: you and / })).toBeVisible(slow);
    }
    await exact(b, 'Tonight?').click();
    await expect(b.getByText(/went ahead with this one\.$/)).toBeVisible(slow);
    await shot('went-ahead', { only: 'b' });
    for (const page of [a, b]) expect(await fits(page)).toBe(true);
  });
}
