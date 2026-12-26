// Two phones, two Raft days: a solo dip and a late pair across a midnight, then a whole day done together.
// Dips are made on this module's own /dev bench, so no game has to be played.
export const timeout = 900;

/** Two time zones that are one calendar day apart right now, so a phone can cross midnight without waiting for it. */
function zones() {
  return new Date().getUTCHours() < 12 ? { early: 'Etc/GMT+12', late: 'UTC' } : { early: 'UTC', late: 'Etc/GMT-14' };
}
const dayIn = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
  const today = (page) => page.getByTestId('dip-today');
  const state = (page, value) => expect(today(page)).toHaveAttribute('data-state', value, { timeout: 25_000 });
  const count = (page, text) => expect(page.getByTestId('shore-count')).toHaveText(text, { timeout: 25_000 });
  const devices = new Map();
  const travel = async (page, timezoneId) => {
    if (!devices.has(page)) devices.set(page, await page.context().newCDPSession(page));
    await devices.get(page).send('Emulation.setTimezoneOverride', { timezoneId });
  };
  /** An in-app visit: what a tap on a link does, without the cost of a cold start. */
  const visit = (page, sub) => page.evaluate((path) => window.history.pushState({ ohDepth: 1 }, '', path), `/f/arcade-daily-dip${sub === '/' ? '' : sub}`);
  /** Any game may be the day's pick, so scores are a share of the variant's middling run. */
  const dip = async (page, share, midway = async () => {}) => {
    await visit(page, '/dev');
    const field = page.getByLabel('Score');
    await field.waitFor();
    await midway();
    await field.fill(String(Math.round(Number(await field.getAttribute('placeholder')) * share)));
    await page.getByTestId('dev-today').tap();
    await expect(page.getByTestId('dev-note')).toHaveText('counted as daily', { timeout: 20_000 });
  };

  if (await a.getByTestId('dip-today-empty').or(today(a)).first().waitFor({ timeout: 60_000 }).then(() => a.getByTestId('dip-today-empty').isVisible())) {
    await step('no dip-ready game installed: the rest of the hub still renders', async () => {
      for (const id of ['dip-challenges', 'tug-card', 'records-wall', 'games-dir']) await expect(a.getByTestId(id)).toBeAttached();
    });
    await shot('hub-empty');
    return;
  }

  const { early, late } = zones();
  const [firstDay, secondDay] = [dayIn(early), dayIn(late)];

  await step('both phones show the same pool', async () => {
    await travel(a, early);
    await travel(b, early);
    await reload(a);
    await reload(b);
    await state(a, 'open');
    await state(b, 'open');
    for (const id of ['dip-game', 'dip-variant']) {
      await expect(b.getByTestId(id)).toHaveText(await a.getByTestId(id).innerText(), { timeout: 15_000 });
    }
  });
  await shot('hub-open');

  await step('the buttons lead into the game: the dip with its day, the warm-up without', async () => {
    await a.getByRole('button', { name: 'Dip in' }).tap();
    await a.waitForURL((url) => url.searchParams.get('daily') === firstDay && !url.pathname.includes('daily-dip'));
    await visit(a, '/');
    await a.getByRole('button', { name: 'Warm up first' }).tap();
    await a.waitForURL((url) => !url.search && !url.pathname.includes('daily-dip'));
    await visit(a, '/');
  });

  await step('midnight passes in the middle of B\'s dip, and A has not dipped: a solo reveal, once', async () => {
    await dip(b, 1, () => travel(b, late));
    await reload(b);
    await visit(b, '/');
    await b.getByTestId('dip-yesterday').getByRole('button').tap();
    await expect(b.getByTestId('dip-ceremony')).toHaveAttribute('data-kind', 'solo');
    await b.getByTestId('reveal-open').tap();
    await expect(b.getByTestId('reveal-mark')).toBeVisible({ timeout: 15_000 });
    await expect(b.getByRole('button', { name: 'Back to the Dip' })).toBeVisible({ timeout: 15_000 });
    await expect(b.getByTestId('reveal-pair')).toHaveCount(0);
    await expect(b.getByTestId('reveal-caption')).toHaveCount(0);
    await shot('solo-reveal', { only: 'b' });
    await b.getByRole('button', { name: 'Back to the Dip' }).tap();
    await state(b, 'open');
    await expect(b.getByTestId('dip-yesterday')).toHaveCount(0);
  });

  await step('A, still on the day before, dips too: a late pair for both, Pearl and all', async () => {
    await state(a, 'open-partner-in');
    await dip(a, 0.9);
    await visit(a, '/');
    await state(a, 'pair-ready');
    const chip = b.getByTestId('dip-unopened').getByRole('button');
    await expect(chip).toContainText(new RegExp(`${pair.a.name}’s \\w+ dip came in`), { timeout: 25_000 });
    await shot('late-pair-waits');
    await chip.tap();
    await b.getByTestId('reveal-open').tap();
    // Reduced motion has no count-up to skip: the result is there at once and takes the focus.
    const calm = await b.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (calm) {
      await expect(b.getByRole('button', { name: 'Back to the Dip' })).toBeFocused();
      await expect(b.getByRole('button', { name: 'Skip' })).toHaveCount(0);
    } else {
      await expect(b.getByRole('button', { name: 'Skip' })).toBeFocused();
      await b.getByRole('button', { name: 'Skip' }).tap();
    }
    await expect(b.getByTestId('reveal-caption')).toHaveText('This one came in on a later tide. The pearl and the shell still count.');
    await expect(b.getByTestId('reveal-spoken')).toContainText('Pair score');
    await shot('late-reveal', { only: 'b' });
  });

  await step('A opens that one alone, and both read the same number', async () => {
    await a.getByRole('button', { name: 'Open the shells' }).tap();
    await a.getByTestId('reveal-open').tap();
    await expect(a.getByRole('button', { name: 'Back to the Dip' })).toBeVisible({ timeout: 20_000 });
    await expect(a.getByTestId('reveal-pair')).toHaveText(await b.getByTestId('reveal-pair').innerText());
  });

  await step('midnight for A as well: a new pool, and yesterday is settled', async () => {
    await visit(a, '/');
    await travel(a, late);
    await reload(a);
    await visit(b, '/');
    await state(a, 'open');
    await state(b, 'open');
    await expect(a.getByTestId('dip-unopened')).toHaveCount(0);
    await count(a, '1 day you both dipped');
  });

  let mine = '';
  await step('A dips: sealed for A, a closed shell with no score for B', async () => {
    await dip(a, 1.17);
    await visit(a, '/');
    await state(a, 'sealed');
    mine = await a.getByTestId('dip-mine').innerText();
    expect(mine).toMatch(/\d/);
    await state(b, 'open-partner-in');
    expect(await b.locator('body').innerText()).not.toContain(mine);
    await visit(b, '/dev'); // the home widget sits on the bench too
    await expect(b.getByTestId('dip-widget')).toHaveAttribute('data-state', 'open-partner-in');
    expect(await b.getByTestId('dip-widget').innerText()).not.toMatch(/\d/);
    await shot('widget', { only: 'b' });
    await visit(b, '/');
  });

  await step('A waves once', async () => {
    await a.getByRole('button', { name: 'Send a wave' }).tap();
    await expect(a.getByText('Wave sent')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Send a wave' })).toHaveCount(0);
    await reload(a);
    await expect(a.getByText('Wave sent')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Send a wave' })).toHaveCount(0);
  });
  await shot('hub-sealed');

  await step('B dips: both shells are ready and neither phone shows a score', async () => {
    await dip(b, 1.02);
    await visit(b, '/');
    await state(a, 'pair-ready');
    await state(b, 'pair-ready');
    for (const page of [a, b]) {
      expect(await today(page).innerText()).not.toMatch(/Pair score/);
      for (const id of ['dip-mine', 'dip-theirs']) await expect(page.getByTestId(id)).toHaveText('Ready to open');
    }
  });
  await shot('hub-pair-ready');

  const record = (page, title) => page.getByTestId('records-wall').getByRole('heading', { level: 3 }).getByRole('button', { name: title });
  await step('the records wall does not tell before the reveal has', async () => {
    const title = await a.getByTestId('dip-game').innerText();
    await record(a, title).tap();
    // Partner and Raft best, for each variant that can be the day's pool.
    const hidden = a.getByTestId('records-wall').getByText('Under the shell');
    await expect(hidden.first()).toBeVisible();
    expect(await hidden.count() % 2).toBe(0);
    await shot('records-veiled', { only: 'a' });
    await record(a, title).tap();
  });

  await step('one tap opens both phones', async () => {
    await a.getByRole('button', { name: 'Open the shells' }).tap();
    await b.getByRole('button', { name: 'Open the shells' }).tap();
    await expect(a.getByText(`${pair.b.name} is here too.`)).toBeVisible({ timeout: 15_000 });
    await shot('reveal-ready');
    await a.getByTestId('reveal-open').tap();
    await expect(b.getByTestId('dip-ceremony')).not.toHaveAttribute('data-phase', 'ready', { timeout: 4_000 });
    await shot('reveal-counting');
    await expect(b.getByTestId('reveal-pair')).toBeVisible({ timeout: 15_000 });
    for (const page of [a, b]) await expect(page.getByRole('button', { name: 'Back to the Dip' })).toBeVisible({ timeout: 20_000 });
    for (const id of ['reveal-pair', 'reveal-line', 'reveal-band']) {
      expect(await b.getByTestId(id).innerText()).toBe(await a.getByTestId(id).innerText());
    }
    await expect(a.getByTestId('reveal-mine')).toHaveText(mine);
    await expect(b.getByTestId('reveal-theirs')).toHaveText(mine);
    await expect(a.getByTestId('reveal-caption')).toContainText('Pearl day');
    await expect(b.getByTestId('reveal-spoken')).toContainText('Pair score');
  });
  await shot('reveal-done');

  await step('back on the hub everything is open, and survives a reload', async () => {
    for (const page of [a, b]) {
      await page.getByRole('button', { name: 'Back to the Dip' }).tap();
      await state(page, 'pair-seen');
      await count(page, '2 days you both dipped');
    }
    await reload(b);
    await state(b, 'pair-seen');
    await expect(b.getByRole('button', { name: 'Replay the reveal' })).toBeVisible();
    const title = await a.getByTestId('dip-game').innerText();
    await record(a, title).tap();
    await expect(a.getByTestId('records-wall').getByText('Raft best').first()).toBeVisible();
    await expect(a.getByTestId('records-wall').getByText('Under the shell')).toHaveCount(0);
    await record(a, title).tap();
  });
  await shot('hub-pair-seen');

  await step('one step back leaves the hub, with no reveal in the way', async () => {
    await a.getByRole('button', { name: 'Back', exact: true }).tap(); // the bench is where A came from
    await expect(a.getByTestId('dev-today')).toBeVisible();
    await open(b, `/reveal/${secondDay}`); // a cold link has no hub behind it
    await b.getByRole('button', { name: 'Back to the Dip' }).tap();
    await state(b, 'pair-seen');
    await b.getByRole('button', { name: 'Back', exact: true }).tap();
    await b.waitForURL((url) => url.pathname === '/');
    await open(b, '/'); // home may greet B with a Bond level; a fresh load leaves that behind
    await visit(a, '/');
  });

  await step('with "Open together" off, B is left alone', async () => {
    await b.getByRole('button', { name: 'Dip settings' }).tap();
    await b.getByRole('switch', { name: 'Open together' }).tap();
    await expect(b.getByRole('switch', { name: 'Open together' })).toHaveAttribute('aria-checked', 'false');
    await shot('settings', { only: 'b' });
    await b.keyboard.press('Escape');
    for (const page of [a, b]) {
      await visit(page, `/reveal/${secondDay}`);
      await page.getByRole('button', { name: 'Replay', exact: true }).tap();
    }
    await expect(a.getByText(`${pair.b.name} is here too.`)).toBeVisible({ timeout: 15_000 });
    await a.getByTestId('reveal-open').tap();
    await expect(a.getByTestId('dip-ceremony')).not.toHaveAttribute('data-phase', 'ready');
    await b.waitForTimeout(2_000);
    await expect(b.getByTestId('dip-ceremony')).toHaveAttribute('data-phase', 'ready');
  });

  await step('two shells on the beach, and the rope is where the link says', async () => {
    await visit(a, '/shoreline');
    const shells = a.getByRole('button', { name: /you both dipped/ });
    await expect(shells).toHaveCount(2);
    await open(b, '/tug');
    await expect(b.getByTestId('tug-card')).toBeInViewport({ ratio: 0.6 });
    await shot('shoreline-and-tug');
    await shells.last().tap();
    await a.getByRole('button', { name: 'Replay the reveal' }).tap();
    await expect(a.getByRole('button', { name: 'Replay', exact: true })).toBeVisible();
    await a.getByRole('button', { name: 'Back to the shoreline' }).tap();
    await expect(shells).toHaveCount(2);
  });

  await step('records and the games list', async () => {
    await visit(a, '/records');
    await expect(a.getByTestId('records-wall')).toBeInViewport();
    await a.getByTestId('records-wall').getByRole('button', { expanded: false }).first().tap();
    await shot('records', { only: 'a' });
    await visit(a, '/games');
    await a.getByTestId('games-dir').getByRole('button', { name: 'Together', exact: true }).tap();
    await shot('games', { only: 'a' });
  });

  await step('offline: the hub still renders and says so', async () => {
    await visit(b, '/');
    await b.context().setOffline(true);
    await expect(b.getByText('Offline. You can still dip')).toBeVisible({ timeout: 30_000 });
    await state(b, 'pair-seen');
    await b.context().setOffline(false);
    await expect(b.getByText('Offline. You can still dip')).toHaveCount(0, { timeout: 40_000 });
  });

  await step('a link to a day that is not open says so kindly', async () => {
    await visit(b, '/reveal/not-a-day');
    await expect(b.getByText('This pool isn’t open for you right now.')).toBeVisible();
    await expect(b.getByRole('button', { name: 'Back to the Dip' })).toBeVisible();
    // Tomorrow's pool keeps its name to itself.
    const next = new Date(Date.parse(secondDay) + 86_400_000).toISOString().slice(0, 10);
    await visit(b, `/reveal/${next}`);
    await expect(b.getByTestId('reveal-shut')).toHaveAttribute('data-state', 'not-yet', { timeout: 15_000 });
    await expect(b.locator('.oh-screen__subtitle')).toHaveCount(0);
  });
}
