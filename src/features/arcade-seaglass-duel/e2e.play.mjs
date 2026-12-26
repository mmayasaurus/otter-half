// Two phones on one raft: a passed board from the deal to its end (away, live, reload, offline, rope, rematch), a practice
// board, and a Same Tide sent blind and opened on both phones.
export const timeout = 900;

export default async function ({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors, log }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const tid = (page, id) => page.getByTestId(id);
  const path = (page) => new URL(page.url()).pathname.replace('/f/arcade-seaglass-duel', '') || '/';
  const rested = (page) => expect(tid(page, 'tot-match')).toHaveAttribute('data-rested', 'true', { timeout: 60_000 });
  const packed = (page) => page.evaluate(() => window.__tot.packed());
  const meters = (page) => page.evaluate(() => window.__tot.meters());
  const banner = (page) => tid(page, 'match-banner');
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  /** Everything the rope has counted this week, both partners together. */
  const marks = async (page) => (await docs(page, 'arcade-kit.weeks')).reduce((n, d) => n + (d.data.knots ?? 0) + (d.data.together ?? 0), 0);
  const turnNotices = async (page) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('/pass/m/'));
  /** Both phones show the same tides and the same board. */
  const agree = async () => {
    await expect.poll(async () => (await meters(a)).join() === (await meters(b)).join() && (await packed(a)) === (await packed(b)), { timeout: 30_000 }).toBe(true);
  };
  /** One swap through the dev hook; the board is a canvas. */
  const swap = (page) => page.evaluate(async () => {
    const move = window.__tot.hint();
    if (!move) throw new Error('no swap to make');
    await window.__tot.play(move);
  });
  const mine = async (page) => /Your turn|1 swap left/.test(await banner(page).innerText());

  // ------------------------------------------------------------ Pass the Board

  await step('A opens the start sheet and deals a board', async () => {
    await expect(tid(a, 'ak-mode-pass')).toContainText('Pass the Board');
    await expect(tid(a, 'ak-mode-tide')).toContainText('Same Tide');
    await expect(tid(a, 'ak-mode-practice')).toContainText('Practice');
    await shot('lobby', { fullPage: true });
    await tid(a, 'ak-mode-pass').tap();
    await expect(tid(a, 'tot-opener')).toContainText('You open this one');
    await shot('start-sheet', { only: 'a' });
    await a.getByRole('button', { name: 'Deal the colours' }).tap();
    await expect(tid(a, 'tot-deal')).toBeVisible();
    await shot('deal', { only: 'a', settle: 1500 });
    await a.getByRole('button', { name: 'Got it' }).tap();
    await expect(banner(a)).toContainText('Your turn · 2 swaps');
  });
  await shot('my-turn', { only: 'a', settle: 900 });

  await step('A swaps with a finger, then once more, and passes the board', async () => {
    const move = await a.evaluate(() => window.__tot.hint());
    const box = await tid(a, 'sg-board').boundingBox();
    const unit = box.width / 362;
    for (const cell of [move.a, move.b]) await a.touchscreen.tap(box.x + (31 + (cell % 7) * 50) * unit, box.y + (31 + Math.floor(cell / 7) * 50) * unit);
    await expect(banner(a)).toContainText('1 swap left', { timeout: 30_000 });
    await rested(a);
    await swap(a);
    await expect(banner(a)).toContainText(`${B}'s turn`);
    await expect(tid(a, 'tot-meanwhile')).toContainText('Dip a Same Tide');
    const total = (await meters(a)).reduce((x, y) => x + y, 0);
    expect(total).toBeGreaterThanOrEqual(7); // the head start and at least two matches of three
  });
  await shot('passed', { only: 'a' });

  await step('B finds it waiting, watches both swaps, and the phones agree', async () => {
    await expect.poll(async () => (await turnNotices(b)).length, { timeout: 30_000 }).toBe(1);
    await expect(tid(b, 'ak-mode-pass')).toContainText('Your turn');
    await tid(b, 'ak-mode-pass').tap();
    await expect(tid(b, 'tot-deal')).toBeVisible();
    await b.getByRole('button', { name: 'Got it' }).tap();
    await expect(banner(b)).toContainText(`${A}'s turn · swap 1 of 2`);
    await shot('replay', { only: 'b', settle: 200 });
    await expect(banner(b)).toContainText('Your turn · 2 swaps', { timeout: 30_000 });
    await rested(b);
    await agree();
    await expect(tid(b, 'tot-replay')).toBeVisible();
  });

  await step('B plays while A watches: each cascade arrives, and round 2 begins on both', async () => {
    for (let i = 0; i < 2; i++) {
      await swap(b);
      await rested(b);
      await rested(a);
      await agree();
    }
    for (const page of [a, b]) await expect(tid(page, 'tot-round')).toContainText('Round 2 of 12');
    await expect(banner(a)).toContainText('Your turn');
    await expect(banner(b)).toContainText(`${A} is here`);
    await expect(b.getByRole('button', { name: `Wave at ${A}` })).toHaveCount(0);
  });
  await shot('round-2', { settle: 900 });

  await step('a reload in the middle of a turn changes nothing', async () => {
    await swap(a);
    await rested(a);
    const before = [await packed(a), (await meters(a)).join()];
    await reload(a);
    await rested(a);
    expect([await packed(a), (await meters(a)).join()]).toEqual(before);
    await expect(banner(a)).toContainText('1 swap left');
    await expect(tid(a, 'tot-deal')).toHaveCount(0);
  });

  await step('offline the board is for looking only', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to load resource|Failed to fetch|WebSocket/i);
    await a.context().setOffline(true);
    await expect(banner(a)).toContainText('offline', { ignoreCase: true, timeout: 30_000 });
    await shot('offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(banner(a)).toContainText('1 swap left', { timeout: 60_000 });
  });

  await step('skipping: B leaves, A finishes the turn, B comes back and jumps to the end', async () => {
    await open(b, '/');
    await swap(a);
    await expect(tid(b, 'ak-mode-pass')).toContainText('Your turn', { timeout: 30_000 });
    await tid(b, 'ak-mode-pass').tap();
    await tid(b, 'tot-skip').tap();
    await expect(banner(b)).toContainText('Your turn · 2 swaps');
    await rested(a);
    await agree();
  });

  const matchPath = path(a);
  await step('the match is played to its end, and both phones tell the same story', async () => {
    let turns = 0;
    for (let i = 0; i < 48; i++) {
      await Promise.all([rested(a), rested(b)]);
      if (await tid(a, 'tot-result').count()) break;
      const page = (await mine(a)) ? a : b;
      if (i === 8) await shot('mid-match', { settle: 100 });
      await swap(page);
      turns += 0.5;
    }
    log(`played ${turns} more turns, meters ${(await meters(a)).join(' to ')}`);
    await expect(tid(a, 'tot-result')).toBeVisible();
    await expect(tid(b, 'tot-result')).toBeVisible();
    await agree();
    const numbers = async (page) => (await banner(page).innerText()).match(/\d+ to \d+/)?.[0];
    expect(await numbers(a)).toBeTruthy();
    expect(await numbers(a)).toBe(await numbers(b));
    await expect.poll(() => marks(a), { timeout: 30_000 }).toBe(1);
  });
  await shot('finished', { settle: 1500 });
  await shot('finished-full', { fullPage: true });

  await step('however often it is opened again, it stays one knot', async () => {
    await reload(b);
    await expect(tid(b, 'tot-result')).toBeVisible();
    await open(a, '/');
    await open(a, matchPath);
    await expect(tid(a, 'tot-result')).toBeVisible();
    await a.waitForTimeout(1200);
    expect(await marks(a)).toBe(1);
    expect(await marks(b)).toBe(1);
  });

  await step('a rematch: one new board, and the other partner opens', async () => {
    await a.getByRole('button', { name: 'Rematch' }).tap();
    await expect.poll(() => path(a)).not.toBe(matchPath);
    await a.getByRole('button', { name: 'Got it' }).tap();
    await expect(banner(a)).toContainText(B);
    await open(b, '/');
    await tid(b, 'ak-mode-pass').tap();
    await b.getByRole('button', { name: 'Got it' }).tap();
    await expect(banner(b)).toContainText('Your turn · 2 swaps');
    expect(path(b)).toBe(path(a));
    await agree();
  });

  // ------------------------------------------------------------ Practice

  await step('practice: the otter answers with two swaps, and nobody is told', async () => {
    const before = (await turnNotices(b)).length;
    await open(a, '/');
    await tid(a, 'ak-mode-practice').tap();
    await a.getByRole('button', { name: 'Got it' }).tap();
    for (let i = 0; i < 2; i++) {
      await rested(a);
      await swap(a);
    }
    await expect(tid(a, 'tot-round')).toContainText('Round 2', { timeout: 60_000 });
    await expect(banner(a)).toContainText('Your turn · 2 swaps', { timeout: 30_000 });
    await shot('practice', { only: 'a' });
    expect((await turnNotices(b)).length).toBe(before);
    await open(a, '/pass');
    await expect(a.getByText('Tug of Tides').first()).toBeVisible();
    await shot('all-matches', { only: 'a' });
  });

  // ------------------------------------------------------------ Same Tide

  /** Plays a dip to its results. Returns the board it began on. */
  const dip = async (page) => {
    await expect(tid(page, 'tot-tide')).toBeVisible();
    await page.waitForFunction(() => window.__tot !== undefined);
    const start = await packed(page);
    for (let i = 0; i < 20; i++) {
      await page.waitForFunction(() => window.__tot?.rested(), undefined, { timeout: 30_000 });
      await swap(page);
      if (i === 2) await shot(`dip-${page === a ? 'a' : 'b'}`, { only: page === a ? 'a' : 'b' });
    }
    await expect(tid(page, 'ak-results')).toBeVisible({ timeout: 30_000 });
    return start;
  };

  let startA;
  await step('A plays a free Same Tide to its results, offline', async () => {
    await open(a, '/');
    await expect(tid(a, 'ak-mode-tide')).toBeVisible();
    await a.context().setOffline(true);
    await tid(a, 'ak-mode-tide').tap();
    startA = await dip(a);
    await expect(tid(a, 'tot-my-splash')).toContainText('Your biggest splash');
    await a.context().setOffline(false);
  });
  await shot('results', { only: 'a', fullPage: true });

  let challengeId;
  await step('A sends that dip to B, sealed', async () => {
    await expect(tid(a, 'ak-challenge')).toBeEnabled({ timeout: 60_000 });
    await tid(a, 'ak-challenge').tap();
    await tid(a, 'ak-style-blind').tap();
    await tid(a, 'ak-send').tap();
    await expect.poll(async () => (await docs(b, 'arcade-kit.challenges')).length, { timeout: 30_000 }).toBe(1);
    challengeId = (await docs(b, 'arcade-kit.challenges'))[0].id;
  });

  await step('B dips from the same start and sees nothing of A before the reveal', async () => {
    await open(b, `/?challenge=${challengeId}`);
    const startB = await dip(b);
    expect(startB).toBe(startA);
    await expect(tid(b, 'ak-reveal')).toBeVisible({ timeout: 60_000 });
    await expect(tid(b, 'tot-both-splashes')).toHaveCount(0);
    await expect(b.getByText(`${A}'s biggest splash`)).toHaveCount(0);
    await shot('sealed', { only: 'b' });
  });

  await step('both open it: two scores, then both biggest splashes', async () => {
    await open(a, `/?challenge=${challengeId}`);
    for (const [page, name] of [[a, B], [b, A]]) {
      await tid(page, 'ak-reveal').tap();
      await expect(tid(page, 'ak-reveal-line')).toBeVisible({ timeout: 30_000 });
      if (page === a) await shot('reveal-scores', { only: 'a' });
      await expect(tid(page, 'tot-splash-mine')).toContainText('Your biggest splash', { timeout: 30_000 });
      await tid(page, 'tot-both-splashes').scrollIntoViewIfNeeded();
      await expect(tid(page, 'tot-splash-theirs')).toContainText(`${name}'s biggest splash`, { timeout: 60_000 });
    }
    await tid(a, 'tot-both-splashes').scrollIntoViewIfNeeded();
    await tid(b, 'tot-both-splashes').scrollIntoViewIfNeeded();
  });
  await shot('reveal-theirs', { settle: 2500 });
  await shot('reveal-full', { fullPage: true });

  await step('an unknown board says so kindly', async () => {
    await goto(b, '/f/arcade-seaglass-duel/pass/m/nothing-here');
    await expect(b.getByText('drifted out of sight')).toBeVisible();
    await b.getByRole('button', { name: 'Back to Tug of Tides' }).tap();
    await expect(tid(b, 'ak-lobby')).toBeVisible();
  });
}
