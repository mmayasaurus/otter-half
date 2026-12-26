// Two phones, one board: an apart start with a preview, the loupe and a free take-back, the choice of a side, Catch-up,
// then live to a five, the same card on both, a reload, a rematch, practice without a connection, and the rules.
// Alone (--unpaired): practice at every level in flight mode. The notice is opened from meta-notify's inbox.
export const timeout = 600;

const button = (p, name) => p.getByRole('button', { name, exact: true });
const status = (p) => p.locator('[data-status]');
const caption = (p) => p.locator('[data-caption]');
const headline = (p) => p.locator('[data-headline]');
const board = (p) => p.locator('main [data-tb-board], [data-tb-board]').first();
const point = (p, cell) => p.locator(`button[data-tb-cell="${cell}"]`);
const stones = (p) => p.locator('[data-tb-token]');
const ghost = (p) => p.locator('[data-tb-mark="ghost"]');
const take = (p, tone) => p.locator(`button[data-take="${tone}"]`);
const key = (p) => p.locator('[data-stone-key]');
const half = (p, tone) => p.locator(`[data-key="${tone}"]`);
const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** The stones a phone draws, as "84:0 85:1 …": cell and tone. */
const position = (p) => stones(p).evaluateAll((all) => all.map((el) => `${el.getAttribute('data-tb-at')}:${el.getAttribute('data-tb-side')}`).sort().join(' '));
const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

/** Solo, whoever begins: gets past the opening, then plays `more` stones that the Tide answers. */
async function practise(kit, more) {
  const { a, expect, log } = kit;
  await expect(status(a)).toContainText('Your go', { timeout: 20_000 });
  const put = async () => {
    const before = await stones(a).count();
    // somewhere open, away from the edge
    const cell = await a.evaluate((from) => [71, 97, 58, 110, 73, 95, 60, 112, 45, 123, 57, 111].filter((c) => /open/.test(document.querySelector(`button[data-tb-cell="${c}"]`)?.getAttribute('aria-label') ?? ''))[from], 0);
    await point(a, cell).click();
    await expect(ghost(a)).toHaveCount(1);
    await button(a, 'Play').click();
    await expect.poll(() => stones(a).count()).toBeGreaterThan(before);
  };
  if ((await key(a).getAttribute('data-stone-key')) === 'choice') {
    log('the Tide opened');
    await expect(stones(a)).toHaveCount(3);
    await take(a, 'light').click();
    await button(a, 'Play').click();
  } else {
    log('the Tide lets me open');
    for (let i = 0; i < 3; i++) await put();
  }
  await expect(key(a)).toHaveAttribute('data-stone-key', 'play', { timeout: 20_000 });
  for (let i = 0; i < more; i++) {
    await expect(status(a)).toContainText('Your go', { timeout: 20_000 });
    const before = await stones(a).count();
    const t = Date.now();
    await put();
    await expect.poll(() => stones(a).count(), { timeout: 20_000 }).toBe(before + 2);
    log(`mine and the answer after ${Date.now() - t} ms`);
  }
  await expect(status(a)).toContainText('Your go', { timeout: 20_000 });
}

async function alone(kit) {
  const { a, shot, step, expect, allowErrors } = kit;
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
  await step('alone: practice is there, and the partner part says what it needs', async () => {
    await expect(a.getByRole('radio', { name: 'Surge' })).toBeVisible();
    await shot('lobby');
  });
  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`alone, in flight mode: ${level} opens or chooses, and answers`, async () => {
      if (await button(a, 'Start fresh').isVisible()) {
        await button(a, 'Start fresh').click();
        await a.getByRole('dialog').getByRole('button', { name: 'Start fresh' }).click();
      }
      await a.getByRole('radio', { name: level }).click();
      await button(a, 'Start').click();
      await expect(board(a)).toBeVisible();
      await a.context().setOffline(true);
      await practise(kit, 2);
      await shot(level.toLowerCase());
      await a.context().setOffline(false);
      await a.getByRole('button', { name: 'Back' }).first().click();
      await expect(button(a, 'Carry on')).toBeVisible();
    });
  }
}

export default async function (kit) {
  await (kit.b ? together(kit) : alone(kit));
}

async function together(kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  const only = (p) => ({ only: p === a ? 'a' : 'b' });
  const nameOf = (p) => (p === a ? pair.a.name : pair.b.name);
  const myGo = (p) => expect(status(p)).toContainText('Your go');
  const put = async (p, cell) => {
    await myGo(p);
    await point(p, cell).click();
    await expect(ghost(p)).toHaveAttribute('data-tb-mark-cell', String(cell));
    await button(p, 'Play').click();
    await expect(p.locator(`[data-tb-token][data-tb-at="${cell}"]`)).toHaveCount(1);
  };
  const same = () => expect.poll(async () => (await position(a)) === (await position(b))).toBe(true);
  let one;
  let two;

  await step('A sets the table while B is elsewhere', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await button(a, 'New game').click();
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await shot('new-match', { only: 'a' });
    await button(a, 'Set the table').click();
    await expect(board(a)).toBeVisible();
    await expect(status(a)).not.toHaveText('');
    const mine = (await status(a).innerText()).includes('Your go');
    [one, two] = mine ? [a, b] : [b, a];
    if (!mine) {
      const id = matchId(a);
      await goto(a, '/');
      await open(b, `/?m=${id}`);
    }
    await myGo(one);
    await expect(stones(one)).toHaveCount(0);
    await expect(one.locator('button[data-tb-cell]')).toHaveCount(169);
    await shot('empty', only(one));
  });

  await step('a tap is a ghost until Play, another point moves it, a double tap commits nothing', async () => {
    await point(one, 83).click();
    await expect(ghost(one)).toHaveAttribute('data-tb-mark-cell', '83');
    await point(one, 84).click();
    await expect(ghost(one)).toHaveCount(1);
    await expect(ghost(one)).toHaveAttribute('data-tb-mark-cell', '84');
    await point(one, 98).dblclick();
    await one.waitForTimeout(500);
    await expect(ghost(one)).toHaveAttribute('data-tb-mark-cell', '98');
    await expect(stones(one)).toHaveCount(0);
    await point(one, 84).click();
    await shot('preview', only(one));
  });

  await step('it all fits: board, key and Play without scrolling', async () => {
    const fit = await one.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const play = [...document.querySelectorAll('button')].find((el) => el.textContent.trim() === 'Play');
      const [grid, key, go] = [document.querySelector('[data-tb-board]'), document.querySelector('[data-stone-key]'), play].map(box);
      return { w: innerWidth, h: innerHeight, board: [grid.left, grid.top, grid.width, grid.bottom].map(Math.round), key: [key.top, key.bottom].map(Math.round), play: [go.top, go.bottom].map(Math.round), wide: document.documentElement.scrollWidth - innerWidth };
    });
    log(JSON.stringify(fit));
    expect(fit.wide).toBeLessThanOrEqual(0);
    expect(fit.board[0]).toBeGreaterThanOrEqual(0);
    expect(fit.board[3]).toBeLessThanOrEqual(fit.key[0] + 1);
    expect(fit.key[1]).toBeLessThanOrEqual(fit.play[0] + 1);
    expect(fit.play[1]).toBeLessThanOrEqual(fit.h);
  });

  await step('press and slide: the loupe opens, lifting proposes, leaving the board means never mind', async () => {
    const at = async (cell, dy = 0) => {
      const r = await point(one, cell).boundingBox();
      return [r.x + r.width / 2, r.y + r.height / 2 + dy];
    };
    await one.mouse.move(...(await at(97)));
    await one.mouse.down();
    await one.mouse.move(...(await at(98)), { steps: 3 });
    await one.mouse.move(...(await at(85)), { steps: 5 });
    await one.waitForTimeout(350);
    await shot('loupe', only(one));
    await one.mouse.up();
    await expect(ghost(one)).toHaveAttribute('data-tb-mark-cell', '85');
    await one.mouse.move(...(await at(97)));
    await one.mouse.down();
    await one.mouse.move(...(await at(98)), { steps: 3 });
    await one.mouse.move(...(await at(98, 500)), { steps: 5 });
    await one.mouse.up();
    await expect(ghost(one)).toHaveAttribute('data-tb-mark-cell', '85');
    await expect(stones(one)).toHaveCount(0);
  });

  await step('three stones in a row by the opener, one of them taken back for free', async () => {
    await put(one, 84);
    await expect(key(one)).toHaveAttribute('data-stone-key', 'opening');
    await put(one, 86);
    await button(one, 'Take it back').click();
    await expect(stones(one)).toHaveCount(1);
    await put(one, 85);
    await put(one, 98);
    expect(await position(one)).toBe('84:0 85:1 98:0');
    await expect(status(one)).not.toContainText('Your go');
    await expect(caption(one)).toContainText(`${nameOf(two)} is picking a side.`);
    await shot('waiting-for-the-choice', only(one));
    await goto(one, '/');
  });

  await step('the other phone has one notice, sees three stones, and both sides to take', async () => {
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Gomoku');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await expect(stones(two)).toHaveCount(3);
    await myGo(two);
    for (const tone of ['dark', 'light']) await expect(take(two, tone)).toBeVisible();
    await point(two, 71).click();
    await expect(caption(two)).toContainText('Pick a colour first: dark or light.');
    await expect(ghost(two)).toHaveCount(0);
    await shot('choice', only(two));
  });

  const id = matchId(two);
  await step('take light, think again, take light: no stone changes, and the chooser goes on', async () => {
    await take(two, 'dark').click();
    await expect(take(two, 'dark')).toHaveAttribute('aria-pressed', 'true');
    await take(two, 'light').click();
    await expect(take(two, 'dark')).toHaveAttribute('aria-pressed', 'false');
    await expect(take(two, 'light')).toHaveAttribute('aria-pressed', 'true');
    await shot('choice-lined-up', only(two));
    await button(two, 'Play').click();
    await expect(half(two, 'light')).toContainText('You');
    await button(two, 'Take it back').click();
    await expect(take(two, 'light')).toBeVisible();
    await take(two, 'light').click();
    await button(two, 'Play').click();
    await expect(half(two, 'light')).toContainText('You');
    await expect(half(two, 'dark')).toContainText(nameOf(one));
    expect(await position(two)).toBe('84:0 85:1 98:0');
    await put(two, 71);
  });

  await step('the opener catches up with the choice and the stone, and it is their go', async () => {
    await open(one, `/?m=${id}`);
    await expect(stones(one)).toHaveCount(4);
    await myGo(one);
    await expect(half(one, 'dark')).toContainText('You');
    await expect(half(one, 'light')).toContainText(nameOf(two));
    await shot('caught-up');
    for (const p of [one, two]) {
      await reload(p);
      await expect(stones(p)).toHaveCount(4);
    }
    await expect(half(two, 'light')).toContainText('You');
    await same();
  });

  await step('both here: they play on, and tapping out of turn gets a kind word', async () => {
    let who = one;
    let n = 4;
    for (const cell of [70, 72, 69, 73, 30, 74, 32]) {
      const other = who === one ? two : one;
      const landed = expect(stones(other)).toHaveCount((n += 1)).then(() => Date.now());
      await put(who, cell);
      const t = Date.now();
      log(`stone ${n} on the other phone ${(await landed) - t} ms after mine`);
      await same();
      who = other;
    }
    await myGo(two);
    await point(one, 0).click();
    await expect(ghost(one)).toHaveCount(0);
    await expect(caption(one)).not.toHaveText('');
    await shot('live');
  });

  await step('g8 to k8: the marks and the card on both phones', async () => {
    await put(two, 75);
    for (const p of [a, b]) {
      await expect(p.locator('[data-tb-mark="win"]')).toHaveCount(5);
      expect(await p.locator('[data-tb-mark="win"]').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-tb-mark-cell'))).sort((x, y) => x - y))).toEqual([71, 72, 73, 74, 75]);
      await expect(headline(p)).toBeVisible();
    }
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    await a.waitForTimeout(1500);
    await shot('five');
    await button(one, 'Look at the board').click();
    await expect(headline(one)).toHaveCount(0);
    await one.waitForTimeout(600);
    await shot('win-line', only(one));
  });

  await step('one record, the same shells for both, once, and the line is there after a reload', async () => {
    const results = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await results()).length).toBe(1);
    const [record] = await results();
    expect(record.data).toMatchObject({ mode: 'partner', outcome: { kind: 'win', reason: 'five' } });
    const ledger = `core.ledger.${new Date(record.data.finishedAt).toISOString().slice(0, 7)}`;
    const shells = async () => {
      const lines = (await docsOf(a, pair.a.token, ledger)).map((d) => d.data).filter((l) => l.feature === 'table-gomoku');
      return record.data.seats.map((who) => lines.filter((l) => l.by === who).reduce((sum, l) => sum + l.shells, 0));
    };
    await expect.poll(async () => new Set(await shells()).size === 1 && (await shells())[0] > 0).toBe(true);
    const earned = await shells();
    log(`shells each: ${earned}`);
    for (const p of [one, two]) {
      await reload(p);
      await expect(p.locator('[data-tb-mark="win"]')).toHaveCount(5);
      await expect(headline(p)).toBeVisible();
    }
    expect(await shells()).toEqual(earned);
    expect(await results()).toHaveLength(1);
  });

  await step('the rematch: one match, and whoever lost opens', async () => {
    await button(two, 'Rematch').click();
    await expect.poll(() => matchId(two) !== id).toBe(true);
    await one.getByRole('button', { name: /Rematch|Join the rematch/ }).click();
    await expect.poll(() => matchId(a) === matchId(b)).toBe(true);
    for (const p of [a, b]) await expect(stones(p)).toHaveCount(0);
    await myGo(one);
    await expect(key(two)).toContainText('Then you pick a side.');
    // live, a stone still waits for Play, and the other phone sees where I am looking
    await point(one, 58).click();
    await expect(ghost(two)).toHaveAttribute('data-tb-mark-cell', '58');
    await shot('rematch');
  });

  await step('practice on Ripple works in flight mode, with a hint', async () => {
    await open(a, '/');
    await a.getByRole('radio', { name: 'Ripple' }).click();
    await button(a, 'Start').click();
    await expect(board(a)).toBeVisible();
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await a.context().setOffline(true);
    await practise(kit, 2);
    const before = await stones(a).count();
    await button(a, 'What would the Tide do?').click();
    await expect(a.locator('[data-tb-mark="hint"]')).toHaveCount(1);
    await expect(stones(a)).toHaveCount(before);
    await shot('solo', { only: 'a' });
    await a.context().setOffline(false);
  });

  await step('how to play: five pages with small boards', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (const title of ['Five in a row', 'You cut, I choose', 'Threes and fours', 'Two threats at once', 'Small board, big thumbs']) {
      await expect(sheet.getByRole('heading', { name: title, exact: true })).toBeVisible();
      if (title === 'Two threats at once') await expect(sheet.locator('[data-tb-mark="win"]')).toHaveCount(5, { timeout: 20_000 });
      if (title === 'Threes and fours') {
        await sheet.locator('button[data-tb-cell="11"]').click();
        await expect(sheet).toContainText('Now it has two open ends.');
      }
      await b.waitForTimeout(700);
      await shot(`rules-${title.toLowerCase().replaceAll(/\W+/g, '-')}`, { only: 'b' });
      if (title !== 'Small board, big thumbs') await sheet.getByRole('button', { name: 'Next' }).click();
    }
  });
}
