// Two phones: a same-phone match with no network at all and two real thumbs on one screen; a full live match with two
// comfort levels, a real drag and the score compared after every point; a hold, an interruption and a rematch from each
// side; a long rally on two phones; and a reload. The scripted seats are played by the game's own development pilots,
// because a script cannot chase a pearl.
export const timeout = 1200;
/** Two steps pull the plug on purpose. */
export const allowErrors = [/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/];

const LONG = 120_000;
const GAME = 'arcade-pearl-volley';

export default async function ({ a, b, pair, shot, step, expect, open, reload, log }) {
  const id = (page, name) => page.getByTestId(name);
  const see = (page, name, ms = LONG) => id(page, name).first().waitFor({ state: 'visible', timeout: ms });
  const both = (run) => Promise.all([run(a), run(b)]);
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const wallet = (page) => page.evaluate(async () => {
    const { rewards } = await import('/src/core/services/index.ts');
    return rewards.wallet().shells;
  });
  const snap = (page) => page.evaluate(() => window.__pearlVolley?.snapshot() ?? null);
  const pilot = async (page, seats) => {
    await page.waitForFunction(() => window.__pearlVolley, null, { timeout: LONG });
    await page.evaluate((all) => Object.entries(all).forEach(([seat, how]) => window.__pearlVolley.autopilot(Number(seat), how)), seats);
  };
  const solo = (page, how) => pilot(page, { 0: how, 1: how });
  const waits = (page, test, arg) => page.waitForFunction(test, arg, { timeout: LONG, polling: 100 });
  const settled = (page) => waits(page, () => !document.querySelector('[data-testid="ak-count"], [data-testid="live-countdown"]'));
  /** The app goes to the background and comes back, as far as the page can tell. */
  const visibility = (page, state) => page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
  const learn = async (page) => {
    if (await id(page, 'pv-got-it').isVisible().catch(() => false)) await id(page, 'pv-got-it').click();
  };
  const feed = async (page) => (await docs(page, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes('Pearl Volley'));

  await step('A goes calm and B choppy', async () => {
    for (const [page, level] of [[a, 'calm'], [b, 'choppy']]) {
      await see(page, 'pv-hero');
      await id(page, 'ak-comfort-row').getByRole('button').first().click();
      await id(page, `ak-comfort-${level}`).click();
      await page.keyboard.press('Escape');
      await expect(id(page, `ak-comfort-${level}`)).toHaveCount(0);
    }
    await shot('lobby', { settle: 900 });
    await id(a, 'pv-looks').scrollIntoViewIfNeeded();
    await shot('lobby-looks', { only: 'a' });
  });

  await step('offline, on one phone: two thumbs move two otters, and neither can move the other\'s', async () => {
    await id(a, 'ak-mode-sofa').click();
    await see(a, 'pv-first-how');
    await a.waitForTimeout(1200);
    await shot('how-to', { only: 'a', settle: 300 });
    await a.context().setOffline(true);
    await id(a, 'pv-got-it').click();
    await see(a, 'pv-seat-card');
    await shot('seat-card', { only: 'a', settle: 600 });
    await id(a, 'pv-swap').click();
    await expect(id(a, 'pv-end-near')).toContainText(pair.b.name);
    await id(a, 'pv-swap').click();
    await expect(id(a, 'pv-end-near')).toContainText(pair.a.name);
    await id(a, 'pv-play').click();
    await see(a, 'pv-court');
    await a.waitForTimeout(700);
    await shot('sofa-serve', { only: 'a', settle: 0 });

    const box = await id(a, 'pv-court').boundingBox();
    const cdp = await a.context().newCDPSession(a);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([n, x, y]) => ({ id: n, x: box.x + x * box.width, y: box.y + y * box.height })) });
    const still = async () => {
      let last = null;
      for (;;) {
        const { paddles } = await snap(a);
        if (last && last.every((x, i) => Math.abs(x - paddles[i]) < 0.01)) return paddles;
        last = paddles;
        await a.waitForTimeout(250);
      }
    };
    const start = await still();
    await touch('touchStart', [[1, 0.5, 0.8], [2, 0.5, 0.2]]);
    await touch('touchMove', [[1, 0.62, 0.8], [2, 0.4, 0.2]]);
    const apart = await still();
    expect(apart[0]).toBeGreaterThan(start[0] + 20);
    expect(apart[1]).toBeLessThan(start[1] - 20);
    // The near thumb wanders over the midline, still going left: it keeps its own otter, and the far one stays put.
    await touch('touchMove', [[1, 0.5, 0.3], [2, 0.4, 0.2]]);
    const crossed = await still();
    expect(crossed[0]).toBeLessThan(apart[0] - 20);
    expect(Math.abs(crossed[1] - apart[1])).toBeLessThan(1);
    // A pinch does not zoom the page.
    await touch('touchMove', [[1, 0.5, 0.45], [2, 0.5, 0.42]]);
    await touch('touchMove', [[1, 0.5, 0.9], [2, 0.5, 0.1]]);
    await touch('touchEnd', []);
    expect(await a.evaluate(() => window.visualViewport.scale)).toBe(1);
  });

  await step('the app goes to the background mid-rally: it waits, counts three, and goes on from there', async () => {
    await pilot(a, { 0: 'perfect', 1: 'perfect' });
    await waits(a, () => window.__pearlVolley.snapshot().n >= 6);
    await shot('sofa-rally', { only: 'a', settle: 0 });
    await visibility(a, 'hidden');
    await visibility(a, 'visible');
    await see(a, 'ak-resume');
    const was = await snap(a);
    await a.waitForTimeout(600);
    expect((await snap(a)).pearl).toEqual(was.pearl);
    await shot('paused', { only: 'a', settle: 400 });
    await id(a, 'ak-resume').click();
    await see(a, 'ak-count');
    expect((await snap(a)).pearl).toEqual(was.pearl);
    await settled(a);
    await waits(a, (n) => window.__pearlVolley.snapshot().n > n, was.n);
    expect((await snap(a)).score).toEqual(was.score);
  });

  await step('the match runs to seven, "Dip again" serves at once, and the score reaches the other phone later', async () => {
    await pilot(a, { 0: 'perfect', 1: 'miss' });
    await see(a, 'pv-result');
    await expect(id(a, 'pv-big')).toContainText(/7 – \d/);
    await expect(id(a, 'pv-rewards')).toContainText('5');
    await shot('sofa-result', { only: 'a', settle: 900 });
    await id(a, 'pv-again').click();
    await expect(id(a, 'pv-result')).toHaveCount(0);
    await waits(a, () => ['serve', 'flight'].includes(window.__pearlVolley?.snapshot().phase));
    expect((await snap(a)).score).toEqual([0, 0]);
    expect((await docs(b, `${GAME}.matches`)).length).toBe(0);
    await a.context().setOffline(false);
    await open(a, '/');
    await see(a, 'pv-recent');
    await expect(id(b, 'pv-recent')).toContainText(/\d–\d, same phone/, { timeout: LONG });
    await expect(id(b, 'pv-recent')).toContainText(pair.a.name);
  });

  let before = 0;
  await step('two phones: the same countdown, the floats as wide as each of us likes, my otter at the bottom', async () => {
    before = await wallet(b);
    await both(async (page) => {
      await open(page, '/live');
      await learn(page);
      await see(page, 'live-lobby');
    });
    await expect(id(a, 'pv-floats')).toContainText('Choppy');
    await expect(id(b, 'pv-floats')).toContainText('Calm');
    await a.getByRole('button', { name: "I'm ready" }).click();
    await shot('live-lobby', { settle: 900 });
    await b.getByRole('button', { name: "I'm ready" }).click();
    await both((page) => see(page, 'pv-court'));
    await shot('live-countdown', { settle: 0 });
    const [one, two] = [await snap(a), await snap(b)];
    expect(one.widths).toEqual(two.widths);
    expect([...one.widths].sort((x, y) => x - y)).toEqual([60, 96]);

    // A real finger, on B's phone: to the right is to the right, whichever end of the pool B has.
    await both(settled);
    const box = await id(b, 'pv-court').boundingBox();
    const at = (await snap(b)).paddles;
    await b.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.8);
    await b.mouse.down();
    await b.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.8, { steps: 6 });
    await b.mouse.up();
    await waits(b, (x) => window.__pearlVolley.snapshot().paddles.some((p, i) => Math.abs(p - x[i]) > 20), at);
    // A hears about it.
    await waits(a, (x) => window.__pearlVolley.snapshot().paddles.some((p, i) => Math.abs(p - x[i]) > 20), at);
  });

  const agree = async () => {
    await expect.poll(async () => JSON.stringify((await snap(a))?.score) === JSON.stringify((await snap(b))?.score), { timeout: 20_000 }).toBe(true);
    return (await snap(a)).score;
  };

  await step('a full match: the same score on both phones after every point, and the same end', async () => {
    await both((page) => solo(page, 'perfect'));
    await waits(a, () => window.__pearlVolley.snapshot().n >= 5);
    await shot('live-rally', { settle: 0 });
    // B lets two go, then A does.
    await solo(b, 'miss');
    await waits(a, () => window.__pearlVolley.snapshot().score.some((n) => n >= 2));
    const two = await agree();
    log(`after two: ${two.join('–')}`);
    await solo(b, 'perfect');
    await solo(a, 'miss');
    let last = JSON.stringify(two);
    while (!(await id(a, 'pv-result').isVisible())) {
      const now = JSON.stringify(await agree());
      if (now !== last) log(`score ${now}`);
      last = now;
      await a.waitForTimeout(700);
    }
    await both((page) => see(page, 'pv-result'));
    await expect(id(b, 'pv-big')).toContainText('7 – 2');
    await expect(id(a, 'pv-big')).toContainText('2 – 7');
    for (const page of [a, b]) {
      await expect(id(page, 'pv-levels')).toContainText('Calm');
      await expect(id(page, 'pv-levels')).toContainText('Choppy');
      await expect(id(page, 'pv-rewards')).toContainText('5');
    }
    await shot('live-result', { settle: 1000 });
  });

  await step('it counts once: one match, one line in the feed, five Shells each', async () => {
    const live = async (page) => (await docs(page, `${GAME}.matches`)).filter((d) => d.data.mode === 'live');
    await expect.poll(async () => (await live(b)).length, { timeout: 40_000 }).toBe(1);
    expect(await live(a)).toEqual(await live(b));
    expect((await live(a))[0].data.status).toBe('finished');
    await expect.poll(() => wallet(b), { timeout: 40_000 }).toBe(before + 10);
    // Two matches so far, one on the sofa and this one: two wins and two knots between us, on both phones.
    const sum = (rows, field) => rows.reduce((n, d) => n + (d.data[field] ?? 0), 0);
    for (const page of [a, b]) {
      const rivalry = (await docs(page, 'arcade-kit.rivalry')).filter((d) => d.id.includes(GAME));
      expect(sum(rivalry, 'wins')).toBe(2);
      expect(sum(await docs(page, 'arcade-kit.weeks'), 'knots')).toBe(2);
    }
    // The sofa match posted today's line already.
    for (const page of [a, b]) expect((await feed(page)).length).toBe(1);
  });

  const rematch = async (first, second, name) => {
    await id(first, 'pv-again').click();
    await expect(id(first, 'pv-again')).toContainText('Waiting');
    await expect(id(second, 'pv-result')).toContainText(`${name} wants to dip again`, { timeout: 20_000 });
    await expect(id(second, 'pv-again')).toContainText("I'm in");
    if (first === a) await shot('rematch', { settle: 300 });
    await id(second, 'pv-again').click();
    await both((page) => expect(id(page, 'pv-result')).toHaveCount(0, { timeout: 20_000 }));
    await both((page) => waits(page, () => window.__pearlVolley?.snapshot().phase === 'flight'));
    expect(await agree()).toEqual([0, 0]);
  };

  await step('A dips again; A\'s pause sheet stops the pearl for both', async () => {
    await rematch(a, b, pair.a.name);
    await both((page) => solo(page, 'perfect'));
    await waits(b, () => window.__pearlVolley.snapshot().n >= 2);
    await id(a, 'ak-pause').click();
    await see(b, 'pv-held');
    await expect(id(b, 'pv-held')).toContainText(`${pair.a.name} has paused`);
    await shot('held', { settle: 500 });
    const was = (await snap(b)).pearl;
    await b.waitForTimeout(700);
    expect((await snap(b)).pearl).toEqual(was);
    await id(a, 'ak-resume').click();
    await expect(id(b, 'pv-held')).toHaveCount(0, { timeout: 20_000 });
    await both((page) => waits(page, () => window.__pearlVolley.snapshot().n >= 1));
    expect(await agree()).toEqual([0, 0]);
  });

  await step('B\'s phone goes away mid-rally and comes back: the same rally again, no point given', async () => {
    await solo(b, 'miss');
    await waits(a, () => window.__pearlVolley.snapshot().score.some((n) => n >= 1));
    await solo(b, 'perfect');
    await waits(a, () => window.__pearlVolley.snapshot().n >= 2);
    const score = await agree();
    await visibility(b, 'hidden');
    await a.getByText(`Waiting for ${pair.b.name}`).first().waitFor({ state: 'visible', timeout: 15_000 });
    await shot('interrupted', { only: 'a', settle: 400 });
    await a.waitForTimeout(1500);
    await visibility(b, 'visible');
    await expect(a.getByText(`Waiting for ${pair.b.name}`)).toHaveCount(0, { timeout: 30_000 });
    await both((page) => waits(page, () => window.__pearlVolley.snapshot().phase === 'flight'));
    expect(await agree()).toEqual(score);
    await both((page) => solo(page, 'perfect'));
    await both((page) => waits(page, () => window.__pearlVolley.snapshot().n >= 2));
  });

  await step('B reloads in the middle of a rally and lands back in the match, with the score as it was', async () => {
    const score = await agree();
    await reload(b);
    await see(b, 'pv-court');
    await both((page) => waits(page, () => window.__pearlVolley?.snapshot().phase === 'flight'));
    expect(await agree()).toEqual(score);
    await both((page) => solo(page, 'perfect'));
    await both((page) => waits(page, () => window.__pearlVolley.snapshot().n >= 2));
    await shot('after-reload', { settle: 0 });
  });

  await step('B dips again after the next one, and A has to leave: unfinished, and nobody gains a thing', async () => {
    await solo(a, 'miss');
    await both((page) => see(page, 'pv-result', 200_000));
    await expect.poll(() => wallet(b), { timeout: 40_000 }).toBe(before + 20);
    await rematch(b, a, pair.b.name);
    await both((page) => solo(page, 'perfect'));
    await solo(b, 'miss');
    await waits(a, () => window.__pearlVolley.snapshot().score.some((n) => n >= 1));
    await agree();
    await id(a, 'ak-pause').click();
    await see(a, 'ak-resume');
    await a.getByRole('button', { name: /Leave|Quit|lobby/i }).last().click();
    await a.getByText(/Leave at 1–0\?/).waitFor({ state: 'visible', timeout: 15_000 });
    await shot('leave', { only: 'a', settle: 400 });
    await a.getByRole('button', { name: 'Leave', exact: true }).last().click();
    await see(a, 'ak-lobby');
    await expect(id(a, 'pv-recent')).toContainText('Left at 1–0, unfinished', { timeout: 30_000 });
    await expect.poll(async () => (await docs(b, `${GAME}.matches`)).filter((d) => d.data.status === 'unfinished').length, { timeout: 60_000 }).toBe(1);
    await see(b, 'pv-result');
    await shot('left', { settle: 700 });
    expect(await wallet(b)).toBe(before + 20);
  });

  await step('one long rally on two phones: the same count, a record, and a new look for the pearl', async () => {
    await both((page) => open(page, '/rally-live'));
    await both((page) => see(page, 'live-lobby'));
    for (const page of [a, b]) await page.getByRole('button', { name: "I'm ready" }).click();
    await both((page) => solo(page, 'perfect'));
    await both((page) => waits(page, () => window.__pearlVolley.snapshot().n >= 11));
    await shot('rally-live', { settle: 0 });
    await both((page) => solo(page, 'miss'));
    await both((page) => see(page, 'pv-result'));
    const [one, two] = [await id(a, 'pv-big').innerText(), await id(b, 'pv-big').innerText()];
    expect(one).toBe(two);
    expect(parseInt(one, 10)).toBeGreaterThanOrEqual(11);
    await expect(id(a, 'pv-headline')).toContainText('A new best');
    await expect(id(b, 'pv-result')).not.toContainText(/missed|let/i);
    await shot('rally-result', { settle: 1200 });
  });

  await step('after a reload the record, the matches and the open look are still there', async () => {
    await open(a, '/');
    await reload(a);
    await see(a, 'pv-rallies');
    await expect(id(a, 'pv-rallies')).toContainText(/\d\d/);
    await expect(id(a, 'pv-look-blush')).toHaveAttribute('data-open', 'true');
    await id(a, 'pv-look-blush').click();
    await expect(id(a, 'pv-look-blush')).toHaveAttribute('aria-pressed', 'true');
    await open(b, '/');
    await expect(id(b, 'pv-look-blush')).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
    await id(a, 'pv-looks').scrollIntoViewIfNeeded();
    await shot('records', { settle: 700 });
  });

  await step('Pebble plays too', async () => {
    await open(b, '/pebble');
    await see(b, 'pv-court');
    await pilot(b, { 0: 'perfect' });
    await waits(b, () => window.__pearlVolley.snapshot().n >= 4);
    await shot('pebble', { only: 'b', settle: 0 });
    log(`frames a second here: ${(await snap(b)).fps}`);
  });
}
