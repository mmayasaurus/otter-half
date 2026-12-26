// Two phones on the kit's own little demo game (dev/DemoGame.tsx), which uses nothing but the public API: a free run,
// a blind duel, the daily dip, comfort, and a live round with a dropped socket. The kit has no route of its own.
export const timeout = 900;

const DEMO = '/src/kits/arcade-kit/dev/demo.html?s=game';
export const route = DEMO;

export default async function ({ a, b, shot, step, expect, baseUrl, allowErrors }) {
  const id = (page, name) => page.getByTestId(name);
  const see = (page, name, ms = 20_000) => id(page, name).first().waitFor({ timeout: ms });
  const text = (page, name) => id(page, name).first().innerText();
  const until = async (what, read, ms = 20_000) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await read()) return;
      if (Date.now() > end) throw new Error(`never saw: ${what}`);
      await new Promise((r) => setTimeout(r, 150));
    }
  };
  const home = async (page, extra = '') => {
    await page.goto(`${baseUrl}${DEMO}${extra}`);
    await see(page, 'ak-lobby', 90_000);
  };
  const dip = async (page, catches) => {
    await see(page, 'demo-catch');
    for (let i = 0; i < catches; i++) await id(page, 'demo-catch').click();
    await id(page, 'demo-finish').click();
    await see(page, 'ak-results');
  };

  const purse = async (page) => (await text(page, 'demo-purse')).match(/\d+/g).map(Number);
  /** What this Raft has earned since the start, read on both phones. */
  const paid = async (shells, pearls) => {
    for (const page of [a, b]) {
      await expect.poll(async () => {
        const [s, p] = await purse(page);
        return [s - start[0], p - start[1]];
      }, { timeout: 40_000 }).toEqual([shells, pearls]);
    }
  };
  let start = [0, 0];

  await step('both phones open the lobby', async () => {
    await home(a, '&fill=pin');
    await home(b);
    await until('the pinned dip on B', async () => (await id(b, 'ak-dip-card').count()) > 0);
    start = await purse(a);
  });
  await shot('lobby');

  await step('a free run: results at once, buttons that stay put, a quick second dip', async () => {
    await id(a, 'ak-mode-sprint').click();
    await see(a, 'ak-shell');
    await dip(a, 7);
    const before = await id(a, 'ak-retry').boundingBox();
    // The outcome is in once a challenge can be sent. Credits slower than 1.2 s are paid but not listed (spec 4.2), so
    // on a crowded machine the list may stay away; the purse is checked below.
    await until('the outcome', async () => id(a, 'ak-challenge').isEnabled(), 40_000);
    const after = await id(a, 'ak-retry').boundingBox();
    expect([after.x, after.y]).toEqual([before.x, before.y]);
    await shot('results');
    await id(a, 'ak-retry').click();
    await see(a, 'ak-shell');
    expect(await id(a, 'ak-results').count()).toBe(0);
  });

  await step('pausing never resumes by itself', async () => {
    await id(a, 'ak-pause').click();
    await see(a, 'ak-resume');
    await shot('paused');
    await id(a, 'ak-resume').click();
    await until('the sheet closed', async () => (await id(a, 'ak-resume').count()) === 0);
  });

  // The challenged run is A's new best, so its score must reach B neither as a best, nor in the feed, nor as a ping.
  await step('A sends a blind challenge with a note', async () => {
    await dip(a, 9);
    await until('a challenge can be sent', async () => id(a, 'ak-challenge').isEnabled());
    await id(a, 'ak-challenge').click();
    await see(a, 'ak-style-blind');
    await id(a, 'ak-style-blind').click();
    await a.getByRole('textbox').fill('Winner picks the film');
    await shot('challenge-sheet');
    await id(a, 'ak-send').click();
    await a.getByText('Out to sea').waitFor();
  });

  await step('B sees it without a score, and dips once', async () => {
    await see(b, 'ak-challenges');
    await b.waitForTimeout(3000); // anything A's phone was going to say about it has been said
    const page = await b.locator('body').innerText();
    expect(page.includes('900')).toBe(false);
    expect(page.includes('700')).toBe(true); // the best before it stays where it was
    await id(b, 'ak-challenges').getByRole('button').first().click();
    await see(b, 'ak-banner');
    await dip(b, 4);
  });

  await step('both phones open the same result', async () => {
    await see(b, 'ak-reveal');
    await home(a);
    await id(a, 'ak-challenges').getByRole('button').first().click();
    await see(a, 'ak-reveal');
    await shot('ready-to-open');
    await Promise.all([id(a, 'ak-reveal').click(), id(b, 'ak-reveal').click()]);
    await a.waitForTimeout(3500);
    expect(await text(a, 'ak-reveal-line')).toContain('900 to 400');
    expect(await text(b, 'ak-reveal-line')).toContain('900 to 400');
    // The day's Pearl belongs to this duel and has to be on it, on both phones.
    await Promise.all([a, b].map((page) => until('the Pearl on the reveal', async () => (await id(page, 'ak-reveal-pearl').count()) === 2)));
    expect((await text(a, 'ak-reveal-line')).startsWith('You take the knot')).toBe(true);
    expect((await text(b, 'ak-reveal-line')).includes('takes the knot')).toBe(true);
    await shot('reveal');
  });

  await step('one knot, one win, and every credit paid once, on both phones', async () => {
    await Promise.all([home(a), home(b)]);
    // First dip of the day for each (3 + 3), A's better best (3) and the challenge (5 + 5 and its Pearl).
    await paid(19, 1);
    await Promise.all([see(a, 'ak-rivalry'), see(b, 'ak-rivalry')]);
    expect(await text(a, 'ak-rivalry')).toContain('You 1');
    expect(await text(b, 'ak-rivalry')).toContain('You 0');
    await until('nothing left in the lists', async () => (await id(a, 'ak-challenges').count()) + (await id(b, 'ak-challenges').count()) === 0);
  });

  await step('the daily: sealed until both are in', async () => {
    await id(a, 'ak-dip-card').click();
    await see(a, 'ak-banner');
    await dip(a, 8);
    await see(a, 'ak-sealed');
    await until('B hears that A has dipped', async () => (await text(b, 'ak-dip-card')).includes('has dipped'));
    expect((await text(b, 'ak-dip-card')).includes('800')).toBe(false);
    await shot('daily-sealed');
    await id(b, 'ak-dip-card').click();
    await see(b, 'ak-banner');
    await dip(b, 6);
    const open = async (page) => (await id(page, 'ak-daily-ready').count()) + (await id(page, 'ak-daily-result').count()) > 0;
    await until('both daily reveals', async () => (await open(a)) && (await open(b)));
    await shot('daily-both');
    await Promise.all([home(a), home(b)]);
    // B's 600 is a new best and A's phone has it, but A has not opened the day yet: the lobby may tell neither.
    await until('the shells are ready', async () => (await text(a, 'ak-dip-card')).includes('ready to open'));
    const early = await a.locator('body').innerText();
    expect([early.includes('Pair score'), early.includes('600'), early.includes('400')]).toEqual([false, false, true]);
    await shot('daily-unopened');
    for (const page of [a, b]) {
      await id(page, 'ak-dip-card').click();
      await see(page, 'ak-daily-result');
    }
    await Promise.all([home(a), home(b)]);
    await until('B\'s best on A', async () => (await a.locator('body').innerText()).includes('600'));
    await until('the same pair score', async () => (await text(a, 'ak-dip-card')).includes('Pair score'));
    const pair = async (page) => /Pair score \d+/.exec(await text(page, 'ak-dip-card'))?.[0];
    expect(await pair(b)).toBe(await pair(a));
  });

  await step('comfort shows on the other phone', async () => {
    await id(a, 'ak-comfort-row').getByRole('button').click();
    await id(a, 'ak-comfort-calm').click();
    await until('B reads Calm', async () => (await text(b, 'ak-comfort-row')).includes('Calm'));
    await a.keyboard.press('Escape');
    // Closing a sheet takes its step out of the history; a page load started before that is over would be cancelled.
    await expect(id(a, 'ak-comfort-calm')).toHaveCount(0);
    await a.waitForTimeout(1000);
  });

  await step('live: both ready, one start', async () => {
    await Promise.all([home(a), home(b)]);
    for (const page of [a, b]) {
      await until('partner around', async () => (await text(page, 'ak-mode-live')).match(/around|in here/));
      await id(page, 'ak-mode-live').click();
      await see(page, 'ak-ready');
    }
    await id(a, 'ak-ready').click();
    await until('B sees A ready', async () => (await text(b, 'ak-live-lobby')).includes('is ready'));
    await shot('live-lobby');
    await id(b, 'ak-ready').click();
    await Promise.all([see(a, 'demo-splash'), see(b, 'demo-splash')]);
    await shot('live-countdown');
    await a.waitForTimeout(4500);
  });

  await step('live: an event lands exactly once, also across a dropped socket', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to load resource|WebSocket/i);
    await id(a, 'demo-splash').click();
    await until('one splash', async () => (await text(b, 'demo-splashes')).endsWith(' 1'));
    await b.context().setOffline(true);
    await id(a, 'demo-splash').click();
    await id(a, 'demo-splash').click();
    await b.waitForTimeout(3000);
    await b.context().setOffline(false);
    await until('three splashes', async () => (await text(b, 'demo-splashes')).endsWith(' 3'), 40_000);
    await b.waitForTimeout(2000);
    expect((await text(b, 'demo-splashes')).endsWith(' 3')).toBe(true);
  });

  await step('live: the mini-view follows', async () => {
    await until('B is playing', async () => (await id(b, 'ak-holding').count()) === 0 && (await id(b, 'ak-count').count()) === 0, 30_000);
    await id(b, 'demo-catch').click();
    await id(b, 'demo-catch').click();
    await until('A sees two planks', async () => (await text(a, 'demo-partner-view')) === '2');
    await shot('live-round');
  });

  await step('live: B closes the tab, the round floats free and nothing is recorded', async () => {
    await b.goto('about:blank');
    await see(a, 'ak-holding', 30_000);
    await shot('holding');
    await home(b);
    expect(await text(b, 'ak-rivalry')).toContain('You 0');
    expect(/ 1/.test(await text(b, 'ak-rivalry'))).toBe(true);
  });

  const bothLive = async (pages) => {
    for (const page of pages) {
      await until('partner around', async () => (await text(page, 'ak-mode-live')).match(/around|in here/), 40_000);
      await id(page, 'ak-mode-live').click();
    }
    await Promise.all([see(a, 'ak-ready'), see(b, 'ak-ready')]);
    await id(a, 'ak-ready').click();
    await id(b, 'ak-ready').click();
    await Promise.all([see(a, 'demo-splash', 30_000), see(b, 'demo-splash', 30_000)]);
    await a.waitForTimeout(4500);
  };
  const finish = async (page, catches) => {
    for (let i = 0; i < catches; i++) await id(page, 'demo-catch').click();
    await id(page, 'demo-finish').click();
  };

  await step('live: A goes on alone, and the board counts as a run of A alone', async () => {
    // A closed tab says nothing, so the ways on appear when the 45 seconds of grace are over.
    await a.getByRole('button', { name: 'Continue solo' }).click({ timeout: 70_000 });
    await until('A plays on', async () => (await id(a, 'ak-holding').count()) === 0);
    await finish(a, 1);
    await see(a, 'ak-live-lobby');
  });

  await step('live: B goes after A has finished; A is not stuck and gets no second go', async () => {
    await home(a);
    await bothLive([a, b]);
    await finish(a, 2);
    await until('A is done', async () => (await id(a, 'demo-finish').count()) === 0);
    await a.waitForTimeout(3000);
    await b.goto('about:blank');
    await see(a, 'ak-holding', 30_000);
    const count = a.getByRole('button', { name: 'Count mine as a solo dip' });
    await count.waitFor({ timeout: 70_000 });
    expect(await a.getByRole('button', { name: 'Continue solo' }).count()).toBe(0);
    await shot('holding-finished');
    await count.click();
    await until('the kept score', async () => (await text(a, 'ak-live-lobby')).includes('counts as a solo dip'));
  });

  await step('live: a series to its end, which A does not wait for', async () => {
    await Promise.all([home(a), home(b)]);
    await bothLive([a, b]);
    await finish(a, 3);
    await finish(b, 1);
    await until('the next round', async () => (await id(a, 'demo-finish').count()) > 0 && (await id(b, 'demo-finish').count()) > 0, 30_000);
    await a.waitForTimeout(6000);
    await shot('live-round-two');
    await finish(a, 3);
    await a.waitForTimeout(1500);
    await home(a);
    await finish(b, 1);
    await until('the end on B', async () => (await id(b, 'ak-live-lobby').getAttribute('data-status')) === 'ended');
    await shot('live-ended');
    await until('the knot on A', async () => (await text(a, 'ak-rivalry')).includes('You 2'), 40_000);
  });

  await step('live: a rematch', async () => {
    await id(b, 'ak-ready').click();
    await until('partner around', async () => (await text(a, 'ak-mode-live')).match(/around|in here/));
    await id(a, 'ak-mode-live').click();
    await see(a, 'ak-ready');
    await id(a, 'ak-ready').click();
    await Promise.all([see(a, 'demo-splash', 30_000), see(b, 'demo-splash', 30_000)]);
  });
}
