// Two phones on the kit's demo page: the vouch loop, live chips and ropes, tap and swipe input, offline verdicts.
export const route = '/src/kits/word-play-kit/dev/demo.html?view=board';
export const timeout = 420;

export default async function ({ a, b, pair, shot, step, expect, reload, allowErrors }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const tab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
  const key = (page, name) => page.getByRole('group', { name: 'Letter keyboard' }).getByRole('button', { name });
  /** Types on the on-screen keys (labels may carry a mark: "A, adrift"). */
  const type = async (page, word) => {
    for (const ch of word) await key(page, new RegExp(`^${ch.toUpperCase()}(,|$)`)).click();
  };
  const cell = (page, row, col) => page.getByRole('gridcell', { name: new RegExp(`^row ${row}, column ${col},`) });
  const middle = async (locator) => {
    const box = await locator.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const swipe = async (page, cells) => {
    const points = [];
    for (const [r, c] of cells) points.push(await middle(cell(page, r, c)));
    await page.mouse.move(points[0].x, points[0].y);
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(p.x, p.y, { steps: 4 });
    await page.mouse.up();
  };

  await step('both phones show the live board', async () => {
    for (const page of [a, b]) await expect(key(page, 'Q')).toBeVisible();
    await expect(a.getByRole('img', { name: /^Guess: C gone, R gone, A gone, N adrift, E anchored/ })).toBeVisible();
    await expect(key(a, 'E, anchored')).toBeVisible();
  });

  await step('A types an unknown word and asks B to vouch', async () => {
    await type(a, 'snorfle');
    await expect(a.getByRole('img', { name: 'Word: S, N, O, R, F, L, E.' })).toBeVisible();
    // The dictionary may still be loading: submit until it has an opinion.
    const ask = a.getByRole('button', { name: "That's a word!" });
    for (let i = 0; i < 20 && !(await ask.isVisible()); i++) {
      await key(a, 'Enter').click();
      await a.waitForTimeout(600);
    }
    await expect(ask).toBeVisible();
    // The toast floats above the keys and never covers them.
    const toast = await a.locator('.wpk-toast').boundingBox();
    const keys = await a.getByRole('group', { name: 'Letter keyboard' }).boundingBox();
    if (toast) expect(toast.y + toast.height).toBeLessThan(keys.y + 1);
    await expect(a.getByRole('img', { name: 'Word: S, N, O, R, F, L, E.' })).toBeVisible();
  });
  await shot('unknown word');
  await step('the vouch sheet asks and confirms', async () => {
    const ask = a.getByRole('button', { name: "That's a word!" });
    if (!(await ask.isVisible())) await key(a, 'Enter').click();
    await ask.click();
    await a.getByRole('button', { name: `Ask ${B} to vouch` }).click();
    await expect(a.getByText(`Asked. ${B} will see it next time they're on the Word Shore.`).first()).toBeVisible();
  });
  await shot('asked');
  await step('two more asks make one notification, not three', async () => {
    await a.getByRole('button', { name: 'Done' }).click();
    for (const word of ['yoinked', 'glorble']) {
      await key(a, 'Delete letter').click({ delay: 700 });
      await type(a, word);
      await key(a, 'Enter').click();
      await a.getByRole('button', { name: "That's a word!" }).click();
      await a.getByRole('button', { name: `Ask ${B} to vouch` }).click();
      await a.getByRole('button', { name: 'Done' }).click();
    }
    await expect(b.getByTestId('who')).toHaveText(`${B} · 3 waiting`);
    await expect(b.getByTestId('inbox')).toHaveText('✉ 1');
  });

  await step('B finds the banner without a reload', async () => {
    await tab(b, 'Vouch');
    await b.getByRole('button', { name: `${A} thinks 3 of these are words` }).first().click();
    const row = b.locator('[data-word="snorfle"]').first();
    await expect(row.getByRole('button', { name: 'Vouch for snorfle' })).toBeVisible();
  });
  await shot('inbox open');
  await step('a verdict can be undone, then it stands, and A hears about it', async () => {
    const row = b.locator('[data-word="snorfle"]').first();
    await row.getByRole('button', { name: 'Not this time, snorfle' }).click();
    await b.waitForTimeout(500); // sooner would count as a double tap
    await row.getByRole('button', { name: 'Undo' }).click();
    await row.getByRole('button', { name: 'Vouch for snorfle' }).click();
    await expect(row.getByText('Vouched')).toBeVisible();
    await Promise.all([
      expect(b.getByText('SNORFLE is now a word on this Raft.').last()).toBeVisible({ timeout: 15_000 }),
      expect(a.getByText(`${B} vouched for SNORFLE. It's a word on this Raft now.`).last()).toBeVisible({ timeout: 15_000 }),
    ]);
    await expect(b.getByTestId('who')).toHaveText(`${B} · 2 waiting`);
  });
  await step('the word now counts on both phones', async () => {
    await key(a, 'Delete letter').click({ delay: 700 });
    await type(a, 'snorfle');
    await key(a, 'Enter').click();
    await tab(b, 'Board');
    for (const page of [a, b]) await expect(page.getByTestId('found').getByText(`snorfle, found by ${A}`)).toBeVisible();
  });
  await shot('vouched word caught');

  await step('B decides offline and it reaches A once B is back', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to load resource|WebSocket/i);
    await tab(b, 'Vouch');
    await b.getByRole('button', { name: `${A} thinks 2 of these are words` }).first().click();
    await b.context().setOffline(true);
    const pick = (word, name) => b.locator(`[data-word="${word}"]`).first().getByRole('button', { name }).click();
    await pick('yoinked', 'Vouch for yoinked');
    await pick('glorble', 'Not this time, glorble');
    await expect(b.getByTestId('who')).toHaveText(B, { timeout: 9000 });
    // Nothing can have reached A yet: both words are still waiting there.
    await expect(a.getByText(/YOINKED|GLORBLE/)).toHaveCount(0);
    await b.context().setOffline(false);
    await expect(a.getByText(new RegExp(`${B} (vouched for YOINKED|vouched for 1|passed on GLORBLE)`)).last()).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId('inbox')).toHaveText('', { timeout: 15_000 });
  });

  await step('A types a word B asked about: the toast says whose call it is, and A decides right there', async () => {
    await tab(b, 'Board');
    await key(b, 'Delete letter').click({ delay: 700 });
    await type(b, 'gorbly');
    await key(b, 'Enter').click();
    await b.getByRole('button', { name: "That's a word!" }).click();
    await b.getByRole('button', { name: `Ask ${A} to vouch` }).click();
    await b.waitForTimeout(500);
    await b.getByRole('button', { name: 'Done' }).click();
    await expect(a.getByTestId('who')).toHaveText(`${A} · 1 waiting`);
    await key(a, 'Delete letter').click({ delay: 700 });
    await type(a, 'gorbly');
    await key(a, 'Enter').click();
    await expect(a.locator('.wpk-toast').getByText(`${B} asked about that one. Your call.`)).toBeVisible();
    await shot('partner asked first', { only: 'a' });
    if (!(await a.getByRole('button', { name: 'Decide' }).isVisible())) await key(a, 'Enter').click();
    await a.getByRole('button', { name: 'Decide' }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet.getByText(`${B} asked about this one first. The verdict is yours.`)).toBeVisible();
    await a.waitForTimeout(400);
    await shot('decide sheet', { only: 'a' });
    await sheet.getByRole('button', { name: 'Vouch', exact: true }).click();
    await expect(sheet.getByRole('button', { name: 'Undo' })).toBeVisible();
  });
  await step('a verdict outlives a reload inside its undo time', async () => {
    await reload(a);
    await expect(b.getByText(`${A} vouched for GORBLY.`, { exact: false }).last()).toBeVisible({ timeout: 30_000 });
    await expect(a.getByTestId('who')).toHaveText(A);
  });
  await step('a hardware Enter sends the word, also after a tab was clicked', async () => {
    await tab(b, 'Board');
    await key(b, 'Delete letter').click({ delay: 700 });
    await tab(b, 'Board');
    await b.keyboard.type('slide');
    await b.keyboard.press('Enter');
    await expect(b.getByTestId('found').getByText(`slide, found by ${B}`)).toBeVisible();
  });

  await step('A swipes a word in the pool and B sees the rope with A on it', async () => {
    await tab(a, 'Pool');
    await tab(b, 'Pool');
    await swipe(a, [[1, 1], [1, 2], [1, 3], [1, 4]]);
    for (const page of [a, b]) {
      await expect(page.getByText(`tide, found by ${A}, 2 points`)).toBeVisible();
      await expect(cell(page, 1, 1)).toHaveAttribute('aria-label', new RegExp(`part of a word found by ${A}`));
    }
    const ropes = b.locator('g[data-owner]');
    await expect(ropes).toHaveCount(1);
    await expect(ropes).toHaveAttribute('data-pattern', 'solid');
  });
  await step('two stones are not a word; a backtrack drops the last one', async () => {
    const count = () => a.locator('g[data-owner]').count();
    await swipe(a, [[1, 1], [1, 2]]);
    expect(await count()).toBe(1);
    const [p1, p2, p3] = [await middle(cell(a, 3, 1)), await middle(cell(a, 3, 2)), await middle(cell(a, 3, 3))];
    await a.mouse.move(p1.x, p1.y);
    await a.mouse.down();
    await a.mouse.move(p2.x, p2.y, { steps: 5 });
    await a.mouse.move(p3.x, p3.y, { steps: 5 });
    await expect(cell(a, 3, 3)).toHaveAttribute('aria-selected', 'true');
    await a.mouse.move(p2.x, p2.y, { steps: 5 });
    await expect(cell(a, 3, 3)).toHaveAttribute('aria-selected', 'false');
    await expect(cell(a, 3, 2)).toHaveAttribute('aria-selected', 'true');
    await a.mouse.move(p1.x, p1.y, { steps: 5 });
    await a.mouse.up();
    expect(await count()).toBe(1);
  });
  await step('a diagonal swipe takes only the diagonal', async () => {
    const [p1, p3] = [await middle(cell(a, 1, 1)), await middle(cell(a, 3, 3))];
    await a.mouse.move(p1.x, p1.y);
    await a.mouse.down();
    await a.mouse.move(p3.x, p3.y, { steps: 3 });
    await expect(a.locator('[role=gridcell][aria-selected=true]')).toHaveCount(3);
    for (const n of [1, 2, 3]) await expect(cell(a, n, n)).toHaveAttribute('aria-selected', 'true');
    await a.mouse.move(p1.x, p1.y, { steps: 3 });
    await a.mouse.up();
  });
  await step('B taps a word out, a far stone changes nothing, and Catch it sends it', async () => {
    for (const [r, c] of [[3, 1], [3, 2], [2, 2]]) await cell(b, r, c).click();
    await cell(b, 5, 5).click();
    await expect(b.locator('[role=gridcell][aria-selected=true]')).toHaveCount(3);
    await b.getByRole('button', { name: 'Clear' }).click();
    await expect(b.locator('[role=gridcell][aria-selected=true]')).toHaveCount(0);
    for (const [r, c] of [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5]]) await cell(b, r, c).click();
    await b.getByRole('button', { name: 'Catch it' }).click();
    await expect(a.getByText(`tides, found by ${B}, 4 points`)).toBeVisible();
    await expect(a.locator('g[data-owner][data-pattern="dashed"]')).toHaveCount(1);
  });
  await shot('pool');

  await step('line mode: a wobbly drag snaps, a crooked end tap keeps the start', async () => {
    await tab(a, 'Line');
    await tab(b, 'Line');
    const p = await middle(cell(a, 1, 1));
    const q = await middle(cell(a, 5, 5));
    await a.mouse.move(p.x, p.y);
    await a.mouse.down();
    await a.mouse.move((p.x + q.x) / 2 + 9, (p.y + q.y) / 2 - 7, { steps: 6 });
    await a.mouse.move(q.x + 6, q.y - 5, { steps: 6 });
    await a.mouse.up();
    await expect(cell(b, 5, 5)).toHaveAttribute('aria-label', new RegExp(`found by ${A}`));
    await cell(b, 1, 10).click();
    await cell(b, 3, 7).click();
    await expect(b.getByText('Not in a straight line.')).toHaveCount(1);
    await expect(cell(b, 1, 10)).toHaveAttribute('aria-selected', 'true');
    await cell(b, 6, 10).click();
    await expect(cell(a, 6, 10)).toHaveAttribute('aria-label', new RegExp(`found by ${B}`));
  });
  await shot('line');

  await step('settings follow the member: A to Z keys after a reload', async () => {
    await tab(a, 'Round');
    // The first visit opens the how-to by itself, once.
    await a.getByRole('button', { name: 'Got it' }).waitFor();
    await a.waitForTimeout(700); // let the sheet finish rising
    await shot('how to');
    await a.getByRole('button', { name: 'Got it' }).click();
    await a.getByRole('radio', { name: 'A to Z' }).click();
    await reload(a);
    await expect.poll(async () => (await key(a, /^A(,|$)/).boundingBox())?.width ?? 0).toBeGreaterThan(43.9);
    await tab(a, 'Round');
    await a.waitForTimeout(900);
    await expect(a.getByRole('button', { name: 'Got it' })).toHaveCount(0);
  });

  await step('both phones show the same second', async () => {
    await tab(b, 'Round');
    const got = b.getByRole('button', { name: 'Got it' });
    await got.click();
    const read = (page) => page.getByRole('timer', { name: 'Shared clock' }).innerText();
    const seconds = (text) => text.match(/(\d+):(\d\d)/).slice(1).reduce((m, s) => Number(m) * 60 + Number(s));
    const [x, y] = (await Promise.all([read(a), read(b)])).map(seconds);
    expect(Math.abs(x - y)).toBeLessThan(2);
  });

  await step('no view is wider than the phone', async () => {
    for (const view of ['Letters', 'Board', 'Rack', 'Pool', 'Line', 'Round', 'Vouch']) {
      await tab(a, view);
      await a.waitForTimeout(250);
      const extra = await a.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (extra > 0) throw new Error(`${view} is ${extra} px wider than the screen`);
    }
  });
}
