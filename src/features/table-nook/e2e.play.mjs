// Two phones at the Driftwood Table, with real games: table-four-in-a-row is played for real, table-reversi and
// table-mancala lend their lobbies, and a stack of older results for table-chess, table-checkers and table-dots-boxes is
// written straight into core's collection so that the full Records and Passport pages can be looked at.
//
// The clock cannot be turned, so the two weeks of quiet are made by dating an existing match back.
export const timeout = 600;

const HUB = '/f/table-nook';
const FOUR = 'table-four-in-a-row';
const DAY = 86_400_000;

const button = (p, name, exact = true) => p.getByRole('button', { name, exact });
const tab = (p, name) => p.getByRole('tab', { name });
const tile = (p, id) => p.locator(`[data-tile="${id}"]`);
const bucket = (p, name) => p.locator(`[data-bucket="${name}"]`);
const row = (p, id) => p.locator(`[data-match="${id}"]`);
const status = (p) => p.locator('[data-status]');
const discs = (p) => p.locator('[data-testid="rack"] [data-disc]');
const chosen = (p) => p.getByRole('group', { name: 'Filter the shelf' }).locator('[aria-pressed="true"]');

/** No sideways scrolling, and nothing to tap that is smaller than a fingertip. */
async function fits(p, expect) {
  const found = await p.evaluate(() => {
    const main = document.querySelector('main');
    const small = [...document.querySelectorAll('main button, header button')]
      .filter((el) => el.offsetParent !== null && !el.closest('.oh-chip, .oh-btn')) // the UI kit widens the touch area of these
      .map((el) => ({ name: el.getAttribute('aria-label') ?? el.textContent, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ name, r }) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
    return { page: document.documentElement.scrollWidth - innerWidth, main: main ? main.scrollWidth - main.clientWidth : 0, small };
  });
  expect(found).toEqual({ page: 0, main: 0, small: [] });
}

async function alone({ a, shot, step, expect, goto }) {
  await step('alone: the shelf works, and nothing asks for a partner', async () => {
    await expect(tile(a, FOUR)).toBeVisible();
    await expect(tile(a, FOUR)).toContainText('Ready when you are');
    await button(a, 'More for Four in a Row').click();
    await expect(a.getByRole('menuitem')).toHaveText(['Open', 'Practise against the Tide', 'Add to favourites']);
    await shot('alone-menu');
    await a.keyboard.press('Escape');
    await fits(a, expect);
  });
  await step('alone: the other tabs say what they are for', async () => {
    await tab(a, 'Matches').click();
    await expect(a.getByText('Matches need two')).toBeVisible();
    await shot('alone-matches');
    await tab(a, 'Records').click();
    await expect(a.getByText('Records are for two')).toBeVisible();
    await tab(a, 'Passport').click();
    await expect(a.getByText('Stamps are for games you finish together.')).toBeVisible();
    await shot('alone-passport');
    await goto(a, `${HUB}/records/${FOUR}`);
    await expect(a.getByText('Records are for two')).toBeVisible();
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });
}

export default async function (kit) {
  if (!kit.b) return alone(kit);
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors } = kit;
  const nameOf = (p) => (p === a ? pair.a.name : pair.b.name);
  const only = (p) => ({ only: p === a ? 'a' : 'b' });
  let one;
  let two;
  let first;

  /** Plays disc number `n` of the open match, however this phone wants it confirmed. */
  const drop = async (p, col, n) => {
    await expect(status(p)).toContainText('Your go');
    await expect(discs(p)).toHaveCount(n - 1);
    await p.getByRole('button', { name: new RegExp(`^Column ${col + 1}, (\\d of 6 filled|full)`) }).click();
    if (await button(p, 'Play').isVisible()) await button(p, 'Play').click();
    await expect(discs(p)).toHaveCount(n);
  };
  const patch = (p, coll, id, change) => p.evaluate(async ([c, i, x]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    await db.merge(c, i, x);
    await db.flush?.();
  }, [coll, id, change]);
  const ageMatch = async (p, game, id, days) => {
    const then = Date.now() - days * DAY;
    await patch(p, `${game}.matches`, id, { startedAt: then, updatedAt: then, table: { lastRun: { at: then } } });
    await patch(p, 'table-core-kit.index', id, { startedAt: then - DAY, movedAt: then, keptAt: null });
  };
  /** Sets up a four in a row from the hub's menu and returns its id. */
  const start = async (p) => {
    await open(p, '/');
    await button(p, 'More for Four in a Row').click();
    await p.getByRole('menuitem', { name: /^New game with/ }).click();
    await expect(p).toHaveURL(/\/f\/table-four-in-a-row\/?\?new=1&mode=partner/);
    await button(p, 'Set the table').click();
    await expect(p.getByTestId('rack')).toBeVisible();
    return new URL(p.url()).searchParams.get('m');
  };

  await step('the shelf holds the games of this build in catalog order, and nothing else', async () => {
    await expect(tile(a, FOUR)).toBeVisible();
    const got = await a.locator('[data-tile]').evaluateAll((all) => all.map((el) => el.getAttribute('data-tile')));
    expect(new Set(got).size).toBe(got.length);
    const known = [FOUR, 'table-reversi', 'table-mancala', 'table-dots-boxes', 'table-checkers', 'table-chess'];
    expect(got.filter((id) => known.includes(id))).toEqual(known.filter((id) => got.includes(id)));
    await expect(tile(a, FOUR)).toContainText('3–8 min · Skill');
    await expect(tile(a, FOUR)).toContainText('New to you two');
    await expect(tile(a, FOUR).getByRole('button').first()).toHaveAccessibleName('Four in a Row. 3 to 8 minutes. Skill. Board game. Good while apart. New to you two.');
    await fits(a, expect);
    await shot('shelf');
  });

  await step('empty tabs invite', async () => {
    await tab(a, 'Matches').click();
    await expect(a.getByText('Nothing on the go')).toBeVisible();
    await tab(b, 'Records').click();
    await expect(b.getByText('No scores to settle yet')).toBeVisible();
    await shot('empty');
    await button(a, 'See the shelf').click();
    await tab(b, 'Shelf').click();
    await expect(tile(a, FOUR)).toBeVisible();
  });

  await step('hearts: mine at once, my partner sees it, together it moves to the front', async () => {
    await tile(a, 'table-reversi').getByRole('button', { name: 'Add to favourites' }).click();
    await expect(a.locator('[data-tile]').first()).toHaveAttribute('data-tile', 'table-reversi');
    await expect(tile(b, 'table-reversi').locator('[data-heart="theirs"]')).toBeVisible();
    await tile(b, 'table-reversi').getByRole('button', { name: 'Add to favourites' }).click();
    await expect(tile(a, 'table-reversi').locator('[data-heart="theirs"]')).toBeVisible();
    await expect(tile(a, 'table-reversi').locator('[data-heart="mine"]')).toBeVisible();
  });

  await step('filters work together, survive a reload and clear again', async () => {
    const chips = a.getByRole('group', { name: 'Filter the shelf' });
    await chips.getByRole('button', { name: /10 minutes/ }).click();
    await expect(tile(a, 'table-reversi')).toHaveCount(0);
    await expect(tile(a, FOUR)).toBeVisible();
    await chips.getByRole('button', { name: 'Favourites' }).click(); // our only one, Reversi, takes longer
    await expect(a.getByText('Nothing on the shelf fits that')).toBeVisible();
    await shot('no-fit', { only: 'a' });
    await reload(a);
    await expect(a.getByText('Nothing on the shelf fits that')).toBeVisible();
    await expect(chosen(a)).toHaveCount(2);
    await button(a, 'Clear filters').click();
    await expect(chosen(a)).toHaveCount(0);
    await chips.getByRole('button', { name: 'Favourites' }).click();
    await expect(a.locator('[data-tile]')).toHaveCount(1);
    await button(a, 'Clear').click();
    await expect(tile(a, FOUR)).toBeVisible();
  });

  await step('a long press opens the same menu as More, and does not open the game', async () => {
    const face = await tile(a, FOUR).boundingBox();
    await a.mouse.move(face.x + 60, face.y + 80);
    await a.mouse.down();
    await expect(a.getByRole('menuitem').first()).toBeVisible();
    await a.mouse.up();
    await expect(a.getByRole('menuitem')).toHaveText(['Open', `New game with ${pair.b.name}`, 'Practise against the Tide', 'Add to favourites']);
    await shot('menu', { only: 'a' });
    await expect(a).toHaveURL(new RegExp(`${HUB}/?$`));
    await a.keyboard.press('Escape');
    await expect(a.getByRole('menuitem')).toHaveCount(0);
  });

  await step('a game from the menu; whoever starts makes a move while the other is at the hub', async () => {
    await b.getByRole('tab', { name: 'Shelf' }).waitFor();
    first = await start(a);
    await expect(status(a)).not.toHaveText('');
    if ((await status(a).innerText()).includes('Your go')) [one, two] = [a, b];
    else {
      [one, two] = [b, a];
      await open(a, '/');
      await expect(tile(b, FOUR)).toContainText('Your move');
      await goto(b, `/f/${FOUR}?m=${first}`);
    }
    await drop(one, 3, 1);
  });

  await step('the other phone: badge on the tile, count on the tab, the row, and both otters at the table', async () => {
    await expect(tile(two, FOUR)).toContainText('Your move');
    await expect(tab(two, 'Matches')).toContainText('1');
    await expect(two.locator('[data-strip="1"]')).toBeVisible();
    await expect(two.getByTestId('said')).toHaveText('Your move in Four in a Row');
    await expect(two.locator('[data-plank="both"]')).toBeVisible();
    await expect(two.getByText(`${nameOf(one)} is at the table too`)).toBeVisible();
    await shot('your-move', only(two));
    await tab(two, 'Matches').click();
    await expect(bucket(two, 'mine').locator('[data-match]')).toHaveCount(1);
    await expect(row(two, first)).toContainText('Move 1');
    expect(await row(two, first).innerText()).not.toMatch(/ago|just now|yesterday/i);
    await shot('matches-mine', only(two));
  });

  await step('the reply is made from the row, and the row changes sides on both phones', async () => {
    await row(two, first).getByRole('button', { name: /Four in a Row/ }).first().click();
    await expect(two).toHaveURL(new RegExp(`m=${first}`));
    await drop(two, 0, 2);
    for (const p of [one, two]) await open(p, '/matches');
    await expect(bucket(two, 'theirs').locator(`[data-match="${first}"]`)).toBeVisible();
    await expect(bucket(one, 'mine').locator(`[data-match="${first}"]`)).toBeVisible();
    await expect(tab(one, 'Matches')).toContainText('1');
  });

  await step('one of them puts it on the Back Shelf, the other brings it back', async () => {
    await row(two, first).getByRole('button', { name: 'More for Four in a Row' }).click();
    await two.getByRole('menuitem', { name: 'Put it on the Back Shelf' }).click();
    await expect(two.getByText('Put this one on the Back Shelf?')).toBeVisible();
    await button(two, 'Shelve it').click();
    await expect(two.getByText('Resting on the Back Shelf.')).toBeVisible();
    for (const p of [one, two]) await expect(bucket(p, 'shelf').locator(`[data-match="${first}"]`)).toBeVisible();
    await shot('back-shelf');
    await fits(one, expect);
    await button(one, 'Bring back Four in a Row').click();
    await expect(bucket(one, 'mine').locator(`[data-match="${first}"]`)).toBeVisible();
    await expect(bucket(two, 'theirs').locator(`[data-match="${first}"]`)).toBeVisible();
  });

  await step('no signal: everything stays readable, a heart is kept, the shelf has to wait', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await one.context().setOffline(true);
    await expect(one.getByTestId('offline-line')).toHaveText('Offline. Showing what this phone remembers.');
    await row(one, first).getByRole('button', { name: 'More for Four in a Row' }).click();
    const item = one.getByRole('menuitem', { name: /Put it on the Back Shelf/ });
    await expect(item).toContainText('Needs a connection');
    await expect(item).toBeDisabled();
    await shot('offline', only(one));
    await one.keyboard.press('Escape');
    await tab(one, 'Shelf').click();
    await tile(one, 'table-mancala').getByRole('button', { name: 'Add to favourites' }).click();
    await expect(tile(one, 'table-mancala').locator('[data-heart="mine"]')).toBeVisible();
    await one.context().setOffline(false);
    await expect(one.getByTestId('offline-line')).toHaveCount(0, { timeout: 40_000 });
    await tab(two, 'Shelf').click();
    await expect(tile(two, 'table-mancala').locator('[data-heart="theirs"]')).toBeVisible({ timeout: 40_000 });
  });

  await step('two quiet weeks: each phone asks once, and "Keep it going" settles it for that phone alone', async () => {
    await ageMatch(one, FOUR, first, 15);
    for (const p of [one, two]) await open(p, '/matches');
    for (const p of [one, two]) await expect(p.locator('[data-quiet="ask"]')).toBeVisible();
    await expect(button(one, 'Keep it going')).toBeVisible();
    await shot('quiet');
    await button(one, 'Keep it going').click();
    await expect(one.getByText('Kept. It will be here.')).toBeVisible();
    await expect(one.locator('[data-quiet]')).toHaveCount(0);
    await expect(two.getByText(`${nameOf(one)} would happily keep it going.`)).toBeVisible();
    await reload(one);
    await expect(row(one, first)).toBeVisible();
    await expect(one.locator('[data-quiet]')).toHaveCount(0);
  });

  await step('a suggested draw is an answer the other one gives', async () => {
    await button(two, 'Call it a draw').click();
    await expect(two.getByText(`${nameOf(one)} gets to agree first.`)).toBeVisible();
    await button(two, 'Suggest it').click();
    await expect(two.locator('[data-quiet]')).toHaveCount(0);
    await expect(row(two, first)).toContainText('Draw suggested');
    await expect(one.locator('[data-quiet="draw-offered"]')).toContainText(`${nameOf(two)} suggests calling Four in a Row a draw.`);
    await expect(bucket(one, 'mine').locator(`[data-match="${first}"]`)).toContainText(`${nameOf(two)} suggests a draw`);
    await shot('draw-offered');
    await one.locator('[data-quiet="draw-offered"]').getByRole('button', { name: 'Call it a draw' }).click();
    for (const p of [one, two]) await expect(p.locator(`[data-finished="${first}"]`)).toContainText('Drawn');
    // one move each is no full game: it is listed, and counts nowhere
    for (const p of [one, two]) {
      await tab(p, 'Records').click();
      await expect(p.getByText('No scores to settle yet')).toBeVisible();
    }
  });

  let winner;
  await step('a whole game: records and passport say the same on both phones', async () => {
    const second = await start(one);
    await goto(two, `/f/${FOUR}?m=${second}`);
    for (const p of [one, two]) await expect(status(p)).not.toHaveText('');
    const mine = (await status(one).innerText()).includes('Your go');
    const [x, y] = mine ? [one, two] : [two, one];
    winner = x;
    for (let n = 0; n < 3; n++) {
      await drop(x, 3, 2 * n + 1);
      await drop(y, 0, 2 * n + 2);
    }
    await drop(x, 3, 7);
    for (const p of [a, b]) await open(p, '/records');
    for (const p of [a, b]) await expect(p.getByTestId('overall')).toContainText(`Played 1`);
    expect(await a.getByTestId('overall').innerText()).toBe(await b.getByTestId('overall').innerText());
    await expect(a.getByTestId('overall')).toContainText(`${nameOf(winner)} 1`);
  });

  await step('the stamp lands once for each of us', async () => {
    for (const p of [a, b]) {
      await tab(p, 'Passport').click();
      await expect(p.locator(`[data-slot="${FOUR}"]`)).toHaveAttribute('data-arrival', '0');
      await expect(p.getByTestId('cover')).toHaveAttribute('data-stamps', '1');
    }
    await shot('first-stamp', { settle: 1800 });
    await reload(a);
    await expect(a.locator(`[data-stamp="${FOUR}"]`)).toBeVisible();
    await expect(a.locator('[data-arrival]')).toHaveCount(0);
    await a.locator(`[data-slot="${FOUR}"]`).click();
    await expect(a.getByTestId('stamp-sheet')).toContainText('Sea-Glass Quay');
    await expect(a.getByTestId('stamp-sheet')).toContainText(`${nameOf(winner)} took it`);
    await shot('stamp-sheet', { only: 'a' });
    await a.goBack();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect(a).toHaveURL(/\/passport$/);
  });

  await step('a couple with history', async () => {
    await open(b, '/'); // away from the passport, so the new stamps are news when it opens
    await a.evaluate(async ([m, partner, day]) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const coll = 'table-core-kit.results';
      await db.load(coll);
      const [s0, s1] = Object.values(db.list(coll)[0].data.seats);
      let n = 0;
      const put = (game, over) => {
        n += 1;
        const at = Date.now() - (40 - n) * day * 0.7;
        return db.set(coll, `seed-${String(n).padStart(3, '0')}`, {
          matchId: `seed-${String(n).padStart(3, '0')}`, game, mode: 'partner', finishedAt: at, outcome: { kind: 'win', winner: 0, reason: 'line' }, seats: [s0, s1],
          firstSeat: n % 2, commits: 20, feats: [], featsDone: true, tags: {}, rewarded: true, weight: 1, settled: { [m]: at, [partner]: at }, ...over,
        });
      };
      const win = (seat, reason = 'line') => ({ outcome: { kind: 'win', winner: seat, reason } });
      const draw = { outcome: { kind: 'draw', reason: 'agreed' } };
      const list = [
        ['table-checkers', win(1)], ['table-checkers', win(0)], ['table-checkers', { ...win(1), scores: [3, 8] }], ['table-dots-boxes', { ...win(0), scores: [14, 11] }],
        ['table-dots-boxes', { ...win(1), scores: [9, 16], featLines: ['Fourteen boxes in one go'] }], ['table-dots-boxes', win(1)], ['table-chess', draw], ['table-chess', { ...win(0, 'checkmate') }],
        ['table-reversi', { ...win(1), scores: [20, 44], headStart: { forSeat: 1, optionId: 'corner' } }], ['table-reversi', { ...win(0), scores: [40, 24] }],
        ['table-reversi', { ...win(1), called: true }], ['table-dots-boxes', { ...win(0), scores: [13, 12] }], ['table-dots-boxes', { ...win(0), scores: [15, 10] }],
        ['table-dots-boxes', draw], ['table-dots-boxes', { ...win(1), scores: [8, 17] }], ['table-mancala', { mode: 'team', seats: [s0, 'tide'], ...win(0) }],
        ['table-dots-boxes', { outcome: { kind: 'together', reason: 'duet', tier: 2, score: 31 } }], ['table-yacht', win(1)],
      ];
      for (const [game, over] of list) await put(game, over);
      await db.flush?.();
    }, [pair.a.memberId, pair.b.memberId, DAY]);
    await open(a, '/records');
    await open(b, '/passport');
    await expect(a.getByTestId('overall')).toContainText('Played 16');
    await expect(b.locator('[data-arrival]')).toHaveCount(3);
    await shot('history', { settle: 3200 });
    await a.getByTestId('by-game').getByRole('button', { name: /Dots and Boxes/ }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet.getByTestId('big-score')).toHaveText('3 – 3');
    await expect(sheet).toContainText('Finished together');
    await shot('game-record', { only: 'a' });
    await sheet.getByTestId('game-record').getByText('Last results').scrollIntoViewIfNeeded();
    await shot('game-record-results', { only: 'a' });
    await reload(a);
    await expect(a.getByRole('dialog').getByTestId('big-score')).toHaveText('3 – 3');
    await goto(a, `${HUB}/records/table-reversi`);
    await expect(a.getByRole('dialog').getByTestId('big-score')).toHaveText('1 – 1');
    await expect(a.getByRole('dialog')).toContainText('With a Head Start');
    await button(a.getByRole('dialog'), 'Close').click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect(a).toHaveURL(/\/records$/);
    await fits(a, expect);
    await fits(b, expect);
  });

  await step('old links lead somewhere sensible', async () => {
    await goto(a, `${HUB}?tab=matches`);
    await expect(tab(a, 'Matches')).toHaveAttribute('aria-selected', 'true');
    await expect(a).toHaveURL(/\/table-nook\/matches$/);
    for (const path of ['/night', '/records/table-nowhere', '/records/trophy/board', '?tab=night']) {
      await goto(a, HUB + path);
      await expect(a).toHaveURL(new RegExp(`${HUB}/?$`));
      await expect(tab(a, 'Shelf')).toHaveAttribute('aria-selected', 'true');
    }
  });

  await step('settings: the shelf as a list, and it stays one', async () => {
    await button(a, 'Table settings').click();
    await a.getByRole('radio', { name: 'List' }).click();
    await shot('settings', { only: 'a' });
    await button(a.getByRole('dialog'), 'Close').click();
    await expect(a.locator('[data-layout="list"]')).toBeVisible();
    await reload(a);
    await expect(a.locator('[data-layout="list"]')).toBeVisible();
    await expect(tile(a, 'table-dots-boxes')).toContainText('3 – 3');
    await fits(a, expect);
    await open(b, '/');
    await expect(b.locator('[data-layout="tiles"]')).toBeVisible();
    await b.locator('main').evaluate((el) => { el.scrollTop = 420; });
    await shot('list-and-scrolled');
  });
}
