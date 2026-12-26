// Two phones: controls, a Rising Tide run sent over as a chase, the reveal, the shared well there and back with an undo,
// a reload and a turn passed offline, and a Swell Duel round. Uses the thumb pads, which are real buttons.

export const timeout = 900;
/** One step pulls the plug on purpose. */
export const allowErrors = [/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/];

const WAIT = 20_000;
const id = (page, name) => page.getByTestId(name);
const see = (page, name, ms = WAIT) => id(page, name).first().waitFor({ state: 'visible', timeout: ms });
const phase = (page) => id(page, 'ts-status').getAttribute('data-phase');
const status = (page, key) => id(page, 'ts-status').getAttribute(`data-${key}`);
const playing = (page) => page.waitForFunction(
  () => ['entry', 'falling', 'clearing'].includes(document.querySelector('[data-testid="ts-status"]')?.dataset.phase ?? ''), null, { timeout: WAIT },
);
/** Resolves when the falling piece has settled. The next one follows within a few frames, so this listens instead of polling. */
const locks = (page, ms) => page.evaluate((limit) => new Promise((resolve, reject) => {
  const el = document.querySelector('[data-testid="ts-status"]');
  const watch = new MutationObserver((list) => {
    if (list.some((m) => m.oldValue === 'falling')) done(resolve);
  });
  const timer = setTimeout(() => done(() => reject(new Error(`no piece settled within ${limit} ms`))), limit);
  function done(then) {
    clearTimeout(timer);
    watch.disconnect();
    then();
  }
  watch.observe(el, { attributes: true, attributeFilter: ['data-phase'], attributeOldValue: true });
}), ms);
/** A live round is really running: the count and the last round's card are gone and the board is not held. */
const roundOn = (page) => page.waitForFunction(
  () => !document.querySelector('[data-testid="ts-round"]') && !document.querySelector('[data-testid="ak-count"]')
    && document.querySelector('[data-testid="ak-shell"]')?.dataset.paused === 'false', null, { timeout: WAIT },
);
const pad = (page, name) => id(page, 'ts-pads').getByRole('button', { name, exact: true });

/** Presses a pad with a real touch-length press. */
async function press(page, name) {
  const box = await pad(page, name).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

/** Drops pieces until the well has had enough. */
async function washOver(page) {
  for (let i = 0; i < 90; i++) {
    if ((await id(page, 'ts-over').count()) > 0 || (await id(page, 'ak-results').count()) > 0 || (await id(page, 'ts-round').count()) > 0) return;
    if (await pad(page, 'Drop').count()) await press(page, 'Drop').catch(() => undefined);
    await page.waitForTimeout(170);
  }
  throw new Error('the well never washed over');
}

/** One piece in the shared well: a few moves, a drop, and the wait for it to settle. */
async function placeOne(page, moves = []) {
  const before = Number(await id(page, 'ts-turn').getAttribute('data-placed'));
  for (const move of moves) {
    await press(page, move);
    await page.waitForTimeout(60);
  }
  await press(page, 'Drop');
  await page.waitForFunction(
    (n) => Number(document.querySelector('[data-testid="ts-turn"]')?.dataset.placed) === n, before + 1, { timeout: WAIT },
  );
  await page.waitForTimeout(450);
}
/** A link followed inside the app: no page load. */
const inApp = (page, path) => page.evaluate((to) => window.history.pushState(null, '', to), path);
const myTurn = (page) => page.waitForFunction(
  () => document.querySelector('[data-testid="ts-turn"]')?.dataset.watching === 'false', null, { timeout: WAIT },
);

export default async function ({ a, b, shot, step, expect, open, goto, reload }) {
  const phones = b ? [a, b] : [a];

  await step('both switch to thumb pads and feel them at once', async () => {
    for (const p of phones) {
      await open(p, '/controls');
      await see(p, 'ts-settings');
      await p.getByRole('radio', { name: 'Thumb pads' }).tap();
      await see(p, 'ts-pads');
    }
    await id(a, 'ts-pads').scrollIntoViewIfNeeded();
    // The try-out well keeps no score, so watch the piece instead: a drop lands it long before it would fall by itself.
    await locks(a, WAIT);
    await a.waitForTimeout(300);
    const landed = locks(a, 2000);
    await press(a, 'Drop');
    await landed;
    await shot('controls');
  });

  await step('Home reloaded, then straight into a run; the run reloaded, then the lobby', async () => {
    await goto(a, '/');
    await reload(a);
    await inApp(a, '/f/arcade-tidestack/play/endless');
    await playing(a);
    await reload(a);
    await see(a, 'ak-mode-endless');
    await id(a, 'ak-mode-endless').tap();
    await playing(a);
  });

  await step('the lobby', async () => {
    for (const p of phones) await open(p, '/');
    for (const p of phones) await see(p, 'ak-mode-endless');
    await expect(id(a, 'ts-new')).toBeVisible();
    await shot('lobby');
  });

  await step('A rides the Rising Tide until it washes over', async () => {
    await id(a, 'ak-mode-endless').tap();
    await playing(a);
    for (const move of ['Move left', 'Move left', 'Rotate clockwise', 'Drop', 'Move right', 'Move right', 'Pocket']) {
      if (move === 'Pocket') await id(a, 'ts-pocket').tap();
      else await press(a, move);
      await a.waitForTimeout(180);
    }
    await shot('play');
    await id(a, 'ak-pause').tap();
    await see(a, 'ts-cover');
    await shot('paused');
    await id(a, 'ak-resume').tap();
    await playing(a);
    await washOver(a);
    await see(a, 'ak-results');
    await expect(id(a, 'ak-retry')).toBeEnabled();
    await a.waitForTimeout(900);
    await shot('results');
  });

  if (!b) {
    await step('alone: the rest invites a partner', async () => {
      await id(a, 'ak-exit').tap();
      await see(a, 'ak-mode-well');
      await open(a, '/well');
      await shot('unpaired-well');
      await open(a, '/duel');
      await shot('unpaired-duel');
    });
    return;
  }

  await step('A sends it over as a chase; B finds it and answers', async () => {
    await id(a, 'ak-challenge').tap();
    await id(a, 'ak-style-chase').tap();
    await id(a, 'ak-send').tap();
    await see(b, 'ak-challenges');
    await shot('challenge-waiting');
    await id(b, 'ak-challenges').getByRole('button').first().tap();
    await b.waitForURL(/\/play\/endless\/challenge\//, { timeout: WAIT });
    for (let dip = 0; dip < 3; dip++) {
      await playing(b);
      if (dip === 0) await shot('chase');
      await washOver(b);
      await see(b, 'ak-results');
      // The dip has to reach the server before the reveal is there. Only a dip under the target leaves it out.
      const met = await see(b, 'ak-reveal', 10_000).then(() => true, () => false);
      if (met || dip === 2) break;
      await id(b, 'ak-retry').tap();
    }
    await see(b, 'ak-reveal');
    await shot('chase-done');
  });

  await step('both see the reveal', async () => {
    await open(a, '/');
    await see(a, 'ak-challenges');
    await id(a, 'ak-challenges').getByRole('button').first().tap();
    await see(a, 'ak-reveal');
    await Promise.all([id(a, 'ak-reveal').tap(), id(b, 'ak-reveal').tap()]);
    await Promise.all([see(a, 'ak-reveal-line'), see(b, 'ak-reveal-line')]);
    await a.waitForTimeout(1200);
    await shot('reveal');
  });

  await step('A sets sail, places three with an undo, survives a reload and passes', async () => {
    await open(a, '/well');
    await shot('well-empty');
    await a.getByRole('button', { name: 'Set sail' }).tap();
    await myTurn(a);
    await placeOne(a, ['Move left', 'Move left']);
    await placeOne(a, ['Move right', 'Move right']);
    await id(a, 'ts-undo').tap();
    await expect(id(a, 'ts-turn')).toHaveAttribute('data-placed', '1');
    await placeOne(a, ['Move right', 'Move right', 'Move right']);
    await shot('well-turn');
    await a.waitForTimeout(600);
    await reload(a);
    await myTurn(a);
    await expect(id(a, 'ts-turn')).toHaveAttribute('data-placed', '2');
    await placeOne(a);
    await see(a, 'ts-pass');
    await shot('well-ready');
    await id(a, 'ts-pass').tap();
    await see(a, 'ts-waiting');
  });

  await step('B watches the turn, answers with three, and the tide rises after the sixth', async () => {
    await open(b, '/');
    await expect(id(b, 'ak-mode-well')).toContainText('Your turn', { timeout: WAIT });
    await see(b, 'ts-voyage');
    await b.waitForTimeout(500);
    await shot('well-waiting');
    await id(b, 'ak-mode-well').tap();
    await see(b, 'ts-turn');
    await expect(id(b, 'ts-turn')).toHaveAttribute('data-watching', 'true');
    await b.waitForTimeout(700);
    await shot('well-replay');
    await myTurn(b);
    expect(await status(b, 'tide')).toBe('0');
    await placeOne(b, ['Move left', 'Move left', 'Move left']);
    await placeOne(b, ['Move right', 'Move right', 'Move right']);
    await placeOne(b);
    expect(await status(b, 'tide')).toBe('1');
    await shot('well-tide');
    await id(b, 'ts-pass').tap();
    await see(a, 'ts-turn');
    await myTurn(a);
    expect(await phase(a)).toBe('falling');
    await shot('well-back');
  });

  await step('A passes with no connection and walks off; the turn sails from Home', async () => {
    await a.context().setOffline(true);
    await placeOne(a, ['Move left', 'Move left']);
    await placeOne(a, ['Move right', 'Move right']);
    await placeOne(a);
    await see(a, 'ts-pass');
    await a.waitForTimeout(700);
    await id(a, 'ts-pass').tap();
    await expect(id(a, 'ts-turn')).toContainText('Saved on this phone');
    await shot('well-offline');
    await inApp(a, '/');
    await expect(id(a, 'ts-turn')).toHaveCount(0);
    await a.context().setOffline(false);
    await see(b, 'ts-turn', 40_000);
    await shot('well-sailed');
  });

  await step('Swell Duel: both ready up, same start, one side washes over', async () => {
    await Promise.all([open(a, '/duel'), open(b, '/duel')]);
    await Promise.all([see(a, 'ak-ready'), see(b, 'ak-ready')]);
    await shot('duel-lobby');
    await id(a, 'ak-ready').tap();
    await id(b, 'ak-ready').tap();
    await Promise.all([roundOn(a), roundOn(b)]);
    for (const p of phones) {
      await press(p, 'Move left');
      await press(p, 'Drop');
    }
    await a.waitForTimeout(1000);
    await shot('duel');
    await washOver(a);
    await Promise.all([see(a, 'ts-round'), see(b, 'ts-round')]);
    await expect(id(a, 'ts-round')).toContainText('Blake');
    await shot('duel-round');
    await Promise.all([roundOn(a), roundOn(b)]);
    await washOver(a);
    await Promise.all([see(a, 'ak-live-lobby'), see(b, 'ak-live-lobby')]);
    await a.waitForTimeout(800);
    await shot('duel-series');
  });
}
