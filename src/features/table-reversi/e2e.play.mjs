// Two phones on one beach: an apart start with a notice and Catch-up, a skipped turn, a reload, a wipe-out with a
// rematch, and practice without a connection. The notice is opened from meta-notify's inbox.
export const timeout = 420;

const button = (p, name) => p.getByRole('button', { name, exact: true });
const cell = (p, id) => p.locator(`button[data-tb-cell="${id}"]`);
const at = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
const moves = (text) => text.match(/[a-h]\d/g).map(at);
const status = (p) => p.locator('[data-status]');
const strip = (p) => p.locator('[data-strip]');
const caption = (p) => p.locator('[data-caption]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** The 64 cells as this phone draws them: '.', '0' or '1' by seat. */
const board = (p) => p.locator('[data-tb-board]').first().evaluate((el) => {
  const spots = Array(64).fill('.');
  for (const t of el.querySelectorAll('[data-tb-token]')) spots[Number(t.getAttribute('data-tb-at'))] = t.getAttribute('data-tb-side');
  return spots.join('');
});
const pebbles = (text) => text.replaceAll('.', '').length;

export default async function ({ a, b, pair, shot, step, expect, reload, goto, open, allowErrors }) {
  const nameOf = (p) => (p === a ? pair.a.name : pair.b.name);
  const other = (p) => (p === a ? b : a);
  const settle = (p, n) => expect.poll(async () => pebbles(await board(p))).toBe(n);
  const myGo = (p) => expect(status(p)).toContainText('Your go');
  /** Sets a pebble, however this phone wants it confirmed, and waits for both phones to agree. */
  const set = async (p, id, n) => {
    await myGo(p);
    await cell(p, id).click();
    if (await button(p, 'Play').isVisible()) await button(p, 'Play').click();
    for (const phone of [a, b]) await settle(phone, n);
    await expect.poll(async () => (await board(a)) === (await board(b))).toBe(true);
  };
  const newMatch = async (p) => {
    await button(p, 'New game').click();
    await button(p, 'Set the table').click();
    await settle(p, 4);
  };

  let one;
  let two;
  await step('A sets the table while B is elsewhere: four pebbles, four dots', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await newMatch(a);
    const mine = (await strip(a).innerText()).includes("You're dark");
    [one, two] = mine ? [a, b] : [b, a];
    if (!mine) {
      const id = matchId(a);
      await goto(a, '/');
      await open(b, `/?m=${id}`);
    }
    await myGo(one);
    await expect(strip(one)).toContainText("You're dark");
    await expect(one.getByRole('button', { name: /you can go here/ })).toHaveCount(4);
    expect(await one.getByRole('button', { name: /you can go here/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label').slice(0, 2)))).toEqual(['e6', 'f5', 'c4', 'd3']);
    const [dark] = await Promise.all([one.locator('[data-tb-at="27"]').getAttribute('data-tb-side')]);
    expect(await one.locator('[data-tb-at="36"]').getAttribute('data-tb-side')).toBe(dark);
    await shot('start', { only: one === a ? 'a' : 'b' });
  });

  await step('a tap is only a preview: ghost, ring and count; a useless spot says why', async () => {
    await cell(one, 0).click();
    await expect(caption(one)).toContainText("That spot isn't next to anything to trap.");
    await cell(one, 27).click();
    await expect(caption(one)).toContainText("There's already a pebble there.");
    await cell(one, 43).click();
    await expect(strip(one)).toContainText('Turns 1 pebble');
    await expect(one.locator('[data-turn-rings="1"]')).toHaveCount(1);
    await expect(cell(one, 43)).toHaveAttribute('aria-label', 'd3: open, lined up');
    await expect(cell(one, 35)).toHaveAttribute('aria-label', /d4: .+'s light pebble, would turn$/);
    expect(pebbles(await board(one))).toBe(4);
    await shot('preview', { only: one === a ? 'a' : 'b' });
    await button(one, 'Play').click();
    await settle(one, 5);
  });

  await step('the other phone gets one notice, watches the pebble land, and has the turn', async () => {
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Reversi');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await settle(two, 5);
    await myGo(two);
    await expect(strip(two)).toContainText("You're light");
    await expect(cell(two, 43)).toHaveAttribute('aria-label', /last move$/);
    await expect(cell(two, 35)).toHaveAttribute('aria-label', /turned last move$/);
    expect(await board(two)).toBe(await board(one));
  });

  await step('a reload keeps the marks and the turn', async () => {
    await reload(two);
    await settle(two, 5);
    await myGo(two);
    await expect(cell(two, 35)).toHaveAttribute('aria-label', /turned last move$/);
  });

  await step('both here: they play on until one of them has nowhere to go', async () => {
    let n = 5;
    let who = two;
    for (const id of moves('c3e6d2d1e1b2c1')) {
      await set(who, id, (n += 1));
      who = other(who);
    }
    for (const p of [a, b]) await expect(strip(p)).toContainText(`${nameOf(one)} had no move. ${nameOf(two)} again.`);
    await myGo(two);
    await expect(status(one)).not.toContainText('Your go');
    await shot('pass');
    await expect(two.getByRole('button', { name: /you can go here/ })).toHaveCount(3);
    await set(two, at('d6'), 13);
  });

  await step('nine pebbles, and every last one is dark: the same card on both phones, and one rematch', async () => {
    await open(a, '/');
    await newMatch(a);
    const id = matchId(a);
    await open(b, `/?m=${id}`);
    await settle(b, 4);
    let who = (await strip(a).innerText()).includes("You're dark") ? a : b;
    const dark = who;
    let n = 4;
    const line = moves('e6f4e3f6g5d6e7f5c5');
    for (const next of line.slice(0, -1)) {
      await set(who, next, (n += 1));
      who = other(who);
    }
    await myGo(who);
    await cell(who, line.at(-1)).click();
    if (await button(who, 'Play').isVisible()) await button(who, 'Play').click();
    const headline = (p) => p.locator('[data-headline]');
    await expect(headline(a)).toBeVisible();
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    expect(await headline(a).innerText()).toContain(nameOf(dark));
    for (const p of [a, b]) {
      await expect(p.locator('[data-feats]')).toContainText('Turned every last pebble');
      await expect(p.locator('[data-result-body] table').first()).toContainText('13');
    }
    await a.waitForTimeout(1500);
    await shot('wipe-out');
    await button(b, 'Rematch').click();
    await expect.poll(() => matchId(b) !== id).toBe(true);
    await a.getByRole('button', { name: /Rematch|Join the rematch/ }).click();
    await expect.poll(() => matchId(a) === matchId(b)).toBe(true);
    for (const p of [a, b]) await settle(p, 4);
    // who starts is the kit's choice; whoever it is, is dark, and both phones know it
    await expect.poll(async () => (await Promise.all([a, b].map((p) => status(p).innerText()))).filter((t) => t.includes('Your go')).length).toBe(1);
    const next = (await status(a).innerText()).includes('Your go') ? a : b;
    await expect(strip(next)).toContainText("You're dark");
    await expect(strip(other(next))).toContainText("You're light");
  });

  await step('practice on Ripple works in flight mode', async () => {
    await open(a, '/');
    await a.getByRole('radio', { name: 'Ripple' }).click();
    await button(a, 'Start').click();
    await expect(a.locator('[data-tb-board]')).toBeVisible();
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await a.context().setOffline(true);
    await myGo(a);
    const before = pebbles(await board(a));
    await a.getByRole('button', { name: /you can go here/ }).first().click();
    await expect.poll(async () => pebbles(await board(a))).toBeGreaterThanOrEqual(before + 2);
    await myGo(a);
    await a.getByRole('button', { name: 'What would the Tide do?' }).click();
    await expect(a.getByRole('button', { name: /suggested/ })).toHaveCount(1);
    await shot('solo', { only: 'a' });
    await a.context().setOffline(false);
  });

  await step('how to play: five pages with small beaches', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (const title of ['Trap a line, turn a line', 'All directions at once', 'Nowhere to play?', 'Most pebbles wins', 'Corners never turn']) {
      await expect(sheet).toContainText(title);
      if (title.startsWith('All')) await b.waitForTimeout(2600);
      await shot(`rules-${title.split(' ')[0].toLowerCase()}`, { only: 'b' });
      if (!title.startsWith('Corners')) await button(sheet, 'Next').click();
    }
  });
}
