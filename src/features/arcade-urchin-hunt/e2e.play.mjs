// node scripts/play.mjs arcade-urchin-hunt          (also: --theme dark, --w 360 --h 640, --unpaired)
// Two phones: a shared pool (together, at the same moment, apart and offline, to the end), a hunt with the
// second splash and the sonar, then solo, Quick Dip and the otter, each with a reload.
export const timeout = 600;

const HERE = '/f/arcade-urchin-hunt';
const board = (page) => page.getByTestId('uh-board');
const num = async (page, name) => Number(await board(page).getAttribute(`data-${name}`));

/** Where a cell is on the screen. */
async function spot(page, cell) {
  const box = await board(page).boundingBox();
  const [x, y, size, cols] = await Promise.all(['x', 'y', 'cell', 'cols'].map((n) => num(page, n)));
  return { x: box.x + x + ((cell % cols) + 0.5) * size, y: box.y + y + (Math.floor(cell / cols) + 0.5) * size };
}
async function tap(page, cell) {
  const { x, y } = await spot(page, cell);
  await page.touchscreen.tap(x, y);
}
async function hold(page, cell) {
  const { x, y } = await spot(page, cell);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

/** What reasoning can prove on the pool this phone is showing, plus the truth, for the test's own choices. */
const peekPool = (page) => page.evaluate(async () => {
  // Written out in full: the harness serves only addresses it finds in this file.
  const [{ db }, log, layout, solver, { SPECS }] = await Promise.all([
    import('/src/core/sdk/index.ts'),
    import('/src/features/arcade-urchin-hunt/logic/log.ts'),
    import('/src/features/arcade-urchin-hunt/logic/layout.ts'),
    import('/src/features/arcade-urchin-hunt/logic/solver.ts'),
    import('/src/features/arcade-urchin-hunt/logic/spec.ts'),
  ]);
  const id = location.pathname.split('/').pop();
  const pool = db.get('arcade-urchin-hunt.pools', id).data;
  const moves = db.list(`arcade-urchin-hunt.log.${id}`).map((d) => ({ id: d.id, by: 1, move: d.data }));
  const { state } = log.replayStored(SPECS[pool.size], pool, moves);
  const found = solver.deduce({ spec: state.spec, counts: state.counts, open: state.open, shown: state.ouch, total: layout.urchinTotal(state.layout) });
  return { id, safe: found.safe, urchins: [...state.layout.keys()].filter((c) => state.layout[c] && !state.ouch[c]), done: !!pool.done };
});

const peekHunt = (page) => page.evaluate(async () => {
  const [{ db }, hunt] = await Promise.all([import('/src/core/sdk/index.ts'), import('/src/features/arcade-urchin-hunt/logic/hunt.ts')]);
  const { state, players } = db.get('arcade-urchin-hunt.matches', location.pathname.split('/').pop()).data;
  const { layout, counts } = hunt.huntBoard(state);
  const cells = hunt.huntCells(state);
  const covered = [...cells.keys()].filter((c) => cells[c] === 0);
  return {
    urchins: covered.filter((c) => layout[c]), clues: covered.filter((c) => !layout[c] && counts[c] > 0), scores: state.scores, passes: state.passes,
    splash: state.splash.length, starter: players[state.starter].id, open: [...cells].filter((c) => c === 1).length, turn: state.turn, phase: state.phase,
    ping: hunt.pingValue(hunt.HUNT_SPEC, layout, 55),
  };
});

/** Who has been granted something for this pool. */
const shares = (page, pool) => page.evaluate(async (id) => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load('core.grants');
  return db.list('core.grants').filter((d) => `${d.id} ${JSON.stringify(d.data)}`.includes(id)).map((d) => d.data.by);
}, pool);
const inbox = (page) => page.evaluate(async () => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load('core.inbox');
  return JSON.stringify(db.list('core.inbox').map((d) => d.data));
});

export default async function ({ a, b, pair, shot, step, expect, goto, open, reload, ready, allowErrors }) {
  // Two steps switch a phone offline; the browser reports the failed requests itself.
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  if (b) {
    let pool = '';
    await step('A fills a Lagoon while B is elsewhere; B gets one note', async () => {
      await goto(b, '/');
      await expect(a.getByTestId('ak-mode-pool')).toBeVisible();
      await shot('lobby', { only: 'a' });
      await a.getByTestId('ak-mode-pool').tap();
      await expect(a.getByText('No pools yet', { exact: false })).toBeVisible();
      await shot('pools-empty', { only: 'a' });
      await a.getByRole('button', { name: 'Fill a new Lagoon' }).tap();
      await expect(a.getByText('Dip anywhere to fill this pool', { exact: false })).toBeVisible();
      await expect(a.getByRole('radio', { name: 'Kelp' })).toBeDisabled();
      await shot('pool-new', { only: 'a' });
      await tap(a, 44);
      await expect(a).toHaveURL(/\/pool\/(?!new)/);
      await expect.poll(() => num(a, 'open')).toBeGreaterThan(3);
      pool = (await peekPool(a)).id;
      await expect.poll(() => inbox(b), { timeout: 10_000 }).toContain('filled a tide pool');
      expect((await inbox(b)).split('filled a tide pool').length - 1).toBe(1);
    });

    await step('B finds it in the list, hops in and sees the same water', async () => {
      await open(b, '/pools');
      await expect(b.getByTestId('uh-open-pool')).toHaveCount(1);
      await expect(b.getByText(`${pair.a.name} is here`)).toBeVisible({ timeout: 10_000 });
      await shot('pools-open', { only: 'b' });
      await b.getByRole('button', { name: 'Hop in' }).tap();
      await expect.poll(() => num(b, 'open')).toBe(await num(a, 'open'));
      await expect(a.getByTestId('uh-partner')).toHaveAttribute('data-here', 'true', { timeout: 10_000 });
      await expect(b.getByTestId('uh-partner')).toHaveAttribute('data-here', 'true', { timeout: 10_000 });
    });

    await step('A dips, B sees it ripple; B plants kelp, A sees it', async () => {
      const before = await num(b, 'open');
      const { safe, urchins } = await peekPool(a);
      await tap(a, safe[0]);
      await expect.poll(() => num(b, 'open')).toBeGreaterThan(before);
      await shot('pool-together');
      await hold(b, urchins[0]);
      await expect.poll(() => num(a, 'kelp')).toBe(1);
      await expect.poll(() => num(b, 'kelp')).toBe(1);
      await tap(b, urchins[0]);
      await expect.poll(() => num(b, 'ouch')).toBe(0);
    });

    await step('both tap the same cell in the same moment: one cell, one state', async () => {
      const { safe } = await peekPool(a);
      await Promise.all([tap(a, safe[0]), tap(b, safe[0])]);
      await a.waitForTimeout(1500);
      expect(await num(a, 'open')).toBe(await num(b, 'open'));
      expect(await num(a, 'ouch')).toBe(0);
      await shot('pool-same-cell');
    });

    await step('one ouch is shared, kindly', async () => {
      const { urchins } = await peekPool(b);
      await tap(b, urchins[urchins.length - 1]);
      await expect.poll(() => num(a, 'ouch')).toBe(1);
      await expect(a.getByTestId('uh-pads').first()).toHaveAttribute('data-ouches', '1');
      await shot('pool-ouch');
    });

    await step('apart: B dips offline while A is away; both end on the same board', async () => {
      await a.waitForTimeout(500);
      await a.getByRole('button', { name: 'Back' }).first().tap();
      await expect(a.getByTestId('uh-open-pool')).toBeVisible();
      await b.context().setOffline(true);
      const from = await num(b, 'open');
      for (let i = 0; i < 5; i++) {
        const { safe } = await peekPool(b);
        if (safe.length === 0) break;
        await tap(b, safe[0]);
        await b.waitForTimeout(250);
      }
      await expect.poll(() => num(b, 'open')).toBeGreaterThan(from);
      const there = await num(b, 'open');
      await shot('pool-offline', { only: 'b' });
      await b.context().setOffline(false);
      await expect(a.getByText('since your last visit')).toBeVisible({ timeout: 40_000 });
      await a.getByRole('button', { name: 'Hop in' }).tap();
      await expect(a.getByText(/while you were away|since you left|opened \d+ cells and planted/)).toBeVisible();
      await shot('pool-away', { only: 'a' });
      await expect.poll(() => num(a, 'open')).toBe(there);
      await reload(a);
      await expect.poll(() => num(a, 'open')).toBe(there);
      await expect.poll(() => num(a, 'ouch')).toBe(1);
    });

    await step('B leaves; A finishes it by reasoning alone', async () => {
      await goto(b, '/');
      for (let i = 0; i < 200; i++) {
        const { safe, done } = await peekPool(a);
        if (done || safe.length === 0) break;
        await tap(a, safe[0]);
        await a.waitForTimeout(90);
      }
      await expect(a.getByTestId('uh-end')).toHaveAttribute('data-outcome', 'cleared', { timeout: 10_000 });
      await expect(a.getByTestId('uh-end')).toHaveAttribute('data-settled', 'true', { timeout: 15_000 });
      await expect(a.getByText('Joint best')).toBeVisible({ timeout: 10_000 });
      await a.waitForTimeout(900);
      await shot('pool-clear', { only: 'a' });
      expect(await num(a, 'ouch')).toBe(1);
      await expect.poll(() => inbox(b), { timeout: 10_000 }).toContain('is clear!');
      expect(await inbox(b)).not.toContain('filled a tide pool');
      await expect.poll(() => shares(a, pool)).toContain(pair.a.memberId);
      expect(await shares(a, pool)).not.toContain(pair.b.memberId);
    });

    await step('B picks up the same share from the list, and only once', async () => {
      await open(b, '/pools');
      await expect(b.getByText('Finished lately')).toBeVisible();
      await expect.poll(() => shares(b, pool), { timeout: 10_000 }).toContain(pair.b.memberId);
      const once = await shares(b, pool);
      await reload(b);
      await expect(b.getByText('Finished lately')).toBeVisible();
      await b.waitForTimeout(1500);
      expect(await shares(b, pool)).toEqual(once);
      await shot('pools-finished', { only: 'b' });
      await b.getByRole('button', { name: /clear in/ }).tap();
      await expect(b.getByTestId('uh-end')).toHaveAttribute('data-outcome', 'cleared');
      await expect(b).toHaveURL(new RegExp(pool));
    });

    await step('an unknown pool says so kindly', async () => {
      await open(b, '/pool/nothing-here');
      await expect(b.getByText('That pool has drained away.')).toBeVisible({ timeout: 10_000 });
    });

    let first;
    let second;
    await step('A starts a hunt; the low-tide patch is open for both, and B begins', async () => {
      await open(a, '/hunt');
      await expect(a.getByTestId('uh-no-hunts')).toBeVisible();
      await shot('hunt-lobby', { only: 'a' });
      await a.getByRole('button', { name: 'New game' }).tap();
      await shot('hunt-new', { only: 'a' });
      await a.getByRole('button', { name: `Hunt with ${pair.b.name}` }).tap();
      await expect(board(a)).toBeVisible();
      await expect.poll(() => num(a, 'open')).toBeGreaterThan(7);
      // The first hunt is started by whoever did not create it.
      await expect(a.getByTestId('uh-hunt')).toHaveAttribute('data-starter', 'them');
      const path = new URL(a.url()).pathname;
      const id = path.split('/').pop();
      await open(b, `/m/${id}`);
      await expect(b).toHaveURL(new RegExp(`/hunt/m/${id}`));
      await expect.poll(() => num(b, 'open')).toBe(await num(a, 'open'));
      await expect(b.getByTestId('match-banner')).toContainText('Your dip.');
      first = b;
      second = a;
    });

    await step('a find keeps the turn; a safe dip passes it and opens the second splash once', async () => {
      await goto(second, '/');
      const { urchins } = await peekHunt(first);
      await tap(first, urchins[0]);
      await expect(first.getByTestId('uh-dip')).toBeEnabled();
      await shot('hunt-select', { only: 'b' });
      await first.getByTestId('uh-dip').tap();
      await expect.poll(() => num(first, 'found')).toBe(1);
      await expect(first.getByTestId('match-banner')).toContainText('Found one! Dip again.');
      await shot('hunt-found', { only: 'b' });
      const { clues } = await peekHunt(first);
      await tap(first, clues[0]);
      await tap(first, clues[0]);
      await expect(first.getByTestId('match-banner')).toContainText('turn. They’ll get a nudge.');
      const now = await peekHunt(first);
      expect(now.passes).toBe(1);
      expect(now.phase).toBe('play');
      expect(now.splash).toBeGreaterThan(0);
      await shot('hunt-passed', { only: 'b' });
      await expect.poll(() => inbox(second), { timeout: 10_000 }).toContain('Your dip in The Hunt');
    });

    await step('the other hunter sees the recap and the splash, then listens with the sonar', async () => {
      await open(second, '/hunt');
      await expect(second.locator('li[data-match]')).toHaveAttribute('data-my-turn', 'true');
      await second.locator('li[data-match]').getByRole('button').tap();
      await expect(second.getByTestId('match-banner')).toContainText('found 1, then opened a', { timeout: 5000 });
      await expect(second.getByTestId('match-banner')).toContainText('A second splash, just for you.', { timeout: 5000 });
      await shot('hunt-splash', { only: 'a' });
      const { ping } = await peekHunt(second);
      await second.getByTestId('uh-sonar').tap();
      await tap(second, 55);
      await shot('hunt-sonar-place', { only: 'a' });
      await second.getByTestId('uh-listen').tap();
      await expect(second.getByTestId('uh-ping')).toContainText(`${ping} here`);
      await expect(second.getByTestId('uh-sonar')).toContainText('Sonar used');
      await expect(first.getByTestId('uh-ping')).toContainText('sonar is spent');
      await expect(first.getByTestId('uh-ping')).not.toContainText('here ·');
      await second.waitForTimeout(800);
      await shot('hunt-sonar');
      await reload(second);
      await expect(second.getByTestId('uh-ping')).toContainText(`${ping} here`);
      await expect(second.getByTestId('match-banner')).toContainText('Your dip.');
    });

    await step('private notes stay private', async () => {
      const { urchins } = await peekHunt(second);
      await hold(second, urchins[1]);
      await expect.poll(() => num(second, 'kelp')).toBe(1);
      await second.waitForTimeout(1200);
      expect(await num(first, 'kelp')).toBe(0);
      await hold(second, urchins[1]);
      await expect.poll(() => num(second, 'kelp')).toBe(0);
    });

    await step('offline, a hunt move is refused kindly and costs nothing', async () => {
      const was = await num(second, 'found');
      await second.context().setOffline(true);
      await second.waitForTimeout(500);
      const { urchins } = await peekHunt(second);
      await tap(second, urchins[0]);
      await tap(second, urchins[0]);
      await expect(second.getByText('Your turn will keep', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
      await shot('hunt-offline', { only: 'a' });
      await second.context().setOffline(false);
      await expect.poll(async () => {
        const { urchins: left } = await peekHunt(second);
        if ((await num(second, 'found')) > was) return true;
        if (await second.getByTestId('uh-hunt').isVisible()) {
          await tap(second, left[0]);
          await second.waitForTimeout(200);
          if (await second.getByTestId('uh-dip').isEnabled()) await second.getByTestId('uh-dip').tap();
        }
        await second.waitForTimeout(1200);
        return (await num(second, 'found')) > was;
      }, { timeout: 60_000 }).toBe(true);
    });

    await step('the bucket fills at fifteen and the hunt is over, with the same thanks for both', async () => {
      for (let i = 0; i < 16; i++) {
        const { urchins, phase } = await peekHunt(second);
        if (phase === 'over') break;
        const found = await num(second, 'found');
        await tap(second, urchins[0]);
        await second.getByTestId('uh-dip').tap();
        await expect.poll(() => num(second, 'found')).toBe(found + 1);
      }
      const end = await peekHunt(second);
      expect(Math.max(...end.scores)).toBe(15);
      await expect(second.getByTestId('match-banner')).toContainText('bucket');
      await expect(first.getByTestId('uh-hunt-again')).toBeVisible();
      await second.waitForTimeout(900);
      await shot('hunt-over');
    });

    await step('Hunt again hands the start to the other otter', async () => {
      await second.getByTestId('uh-hunt-again').tap();
      await expect(second.getByTestId('uh-hunt')).toHaveAttribute('data-starter', 'me');
      await expect(second.getByTestId('uh-hunt')).toHaveAttribute('data-passes', '0');
      await expect(second.getByTestId('match-banner')).toContainText('Your dip.');
      await open(second, '/');
      await expect(second.getByTestId('uh-hunts')).toBeVisible();
      await shot('lobby-record', { only: 'a' });
    });
  } else {
    await step('not paired: shared pools and partner hunts wait, the rest is ready', async () => {
      await open(a, '/pools');
      await expect(a.getByText('These pools fit two otters')).toBeVisible();
      await shot('unpaired-pools');
      await open(a, '/hunt');
      await a.getByRole('button', { name: 'New game' }).tap();
      await expect(a.getByText('Hunting together takes two')).toBeVisible();
      await shot('unpaired-hunt');
    });
  }

  await step('solo: a pool survives a reload, and the clock hides the board', async () => {
    await open(a, '/solo');
    await shot('solo-picker', { only: 'a' });
    await a.getByTestId('uh-size-l').tap();
    await expect(a.getByText('Your first dip is always safe', { exact: false })).toBeVisible();
    await tap(a, 80);
    await expect.poll(() => num(a, 'open')).toBeGreaterThan(3);
    await a.waitForTimeout(700);
    await shot('solo-deep', { only: 'a' });
    const was = await num(a, 'open');
    await a.getByTestId('ak-pause').tap();
    await expect(board(a)).toHaveCount(0);
    await shot('solo-paused', { only: 'a' });
    await a.getByTestId('ak-resume').tap();
    await reload(a);
    await expect.poll(() => num(a, 'open')).toBe(was);
    await open(a, '/solo');
    await a.getByTestId('uh-size-l').tap();
    await expect(a.getByText('Continue your Deep Pool?')).toBeVisible();
    await a.getByRole('button', { name: 'Start fresh' }).tap();
    await expect(a.getByText('Your first dip is always safe', { exact: false })).toBeVisible();
    await expect.poll(() => num(a, 'open')).toBe(0);
  });

  await step('links: a day that has not come yet leads to the lobby, a mode to its screen', async () => {
    await open(a, '/?daily=2999-01-01');
    await expect(a.getByTestId('ak-mode-pool')).toBeVisible();
    await open(a, '/?mode=solo');
    await expect(a.getByTestId('uh-size-s')).toBeVisible();
  });

  await step('Quick Dip: an unfinished dip waits, and can be let go', async () => {
    await open(a, '/run');
    await a.getByTestId('uh-go').tap();
    await expect.poll(() => num(a, 'open')).toBeGreaterThan(3);
    await a.waitForTimeout(2500);
    await reload(a);
    await expect(a.getByTestId('uh-go')).toHaveText('Pick it up again');
    await a.getByRole('button', { name: 'Start fresh' }).tap();
    await expect(a.getByTestId('uh-go')).toHaveText('Dip');
  });

  await step('Quick Dip: starts on the button, ends in the kit’s results', async () => {
    await open(a, '/run');
    await expect(a.getByTestId('uh-intro')).toBeVisible();
    await expect(a.getByTestId('uh-go')).toBeVisible();
    await shot('quick-intro', { only: 'a' });
    await a.getByTestId('uh-go').tap();
    await expect.poll(() => num(a, 'open')).toBeGreaterThan(3);
    await a.waitForTimeout(700);
    // Three guesses on covered cells that touch nothing we know: sooner or later the tide comes in, or it clears.
    for (let cell = 0; cell < 100 && (await a.getByTestId('ak-results').count()) === 0; cell++) {
      if ((await board(a).count()) === 0) break;
      if (await board(a).getAttribute('data-ending')) break;
      await tap(a, cell);
      await a.waitForTimeout(40);
    }
    await expect(a.getByTestId('ak-results')).toBeVisible({ timeout: 10_000 });
    await a.waitForTimeout(900);
    await shot('quick-results', { only: 'a' });
    await a.getByTestId('ak-retry').tap();
    await expect(a.getByTestId('uh-go')).toBeVisible();
  });

  await step('calm comfort offers a hint; the otter bot plays a hunt', async () => {
    await open(a, '/');
    await a.getByTestId('ak-comfort-row').getByRole('button').tap();
    await a.getByTestId('ak-comfort-calm').tap();
    await expect(a.getByTestId('ak-comfort-calm')).toHaveAttribute('aria-checked', 'true');
    await shot('comfort', { only: 'a' });
    await open(a, '/solo/s');
    await tap(a, 35);
    await expect.poll(() => num(a, 'open')).toBeGreaterThan(3);
    await a.getByTestId('uh-hint').tap();
    await expect(a.getByTestId('uh-line')).not.toBeEmpty();
    await shot('solo-hint', { only: 'a' });
    await open(a, '/hunt');
    await a.getByRole('button', { name: 'New game' }).tap();
    await a.getByRole('radio', { name: 'Hard' }).tap();
    await a.getByRole('button', { name: 'Hunt with the otter' }).tap();
    await expect(a.getByTestId('match-banner')).toContainText('Your dip.');
    const { clues } = await peekHunt(a);
    await tap(a, clues[0]);
    await a.getByTestId('uh-dip').tap();
    await expect.poll(async () => (await peekHunt(a)).passes, { timeout: 40_000 }).toBeGreaterThan(1);
    await expect(a.getByTestId('match-banner')).toContainText('Your dip.');
    await shot('hunt-bot', { only: 'a' });
    await reload(a);
    await expect(a.getByTestId('match-banner')).toContainText('Your dip.');
    await ready(a);
    expect(new URL(a.url()).pathname.startsWith(HERE)).toBe(true);
  });
}
