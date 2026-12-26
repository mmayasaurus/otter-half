// Two phones on the kit's demo page. Run: node scripts/play.mjs pet-calm-kit
// The page has no route in the app; the harness signs both phones in on it like on any other address.
const DEMO = '/src/kits/pet-calm-kit/dev/demo.html';
export const route = DEMO;
export const timeout = 720;

export default async function ({ a, b, goto, reload, shot, step, expect }) {
  const pacer = (page) => page.locator('[data-pacer]');
  const word = (page) => page.locator('[data-words]');
  const summary = async (page) => JSON.parse(await page.locator('[data-summary]').innerText());
  /** What both phones show at one moment: the phase word and how full the session bar is. */
  const read = (page) =>
    page.evaluate(() => {
      const bar = document.querySelector('[role="progressbar"] > div');
      const box = bar?.parentElement?.getBoundingClientRect().width ?? 1;
      return { at: Date.now(), phase: document.querySelector('[data-phase]')?.getAttribute('data-phase') ?? null, fill: (bar?.getBoundingClientRect().width ?? 0) / box };
    });
  /** Read both phones together until neither read straddles a change of phase. */
  const together = async () => {
    for (let i = 0; i < 12; i++) {
      const [x, y] = await Promise.all([read(a), read(b)]);
      if (x.phase && x.phase === y.phase && Math.abs(x.fill - y.fill) < 0.02) return x;
      await a.waitForTimeout(400);
    }
    throw new Error('the two phones never showed the same phase and session bar together');
  };

  await step('live duet: the same breath on both phones, with nothing sent between them', async () => {
    // Both pages are already up: hand them the plan through the address, as a room would through its document.
    const startAt = (await a.evaluate(() => Date.now())) + 12_000;
    const url = `${DEMO}?pattern=even-tide&seconds=180&startAt=${startAt}`;
    const plan = (page) =>
      page.evaluate((to) => {
        window.history.pushState(null, '', to);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, url);
    await Promise.all([plan(a), plan(b)]);
    await expect(word(a)).toHaveText(/^Starting together in \d+$/);
    await expect(word(b)).toHaveText(/^Starting together in \d+$/);
    await shot('duet-countdown');
    await a.locator('[data-pacer="breathing"]').waitFor({ timeout: 60_000 });
    await b.locator('[data-pacer="breathing"]').waitFor({ timeout: 60_000 });
    await expect(a.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(0);
    await together();
    await shot('duet-breathing', { settle: 0 });
  });

  await step('one phone reloads: it rejoins the same breath, the other never waits', async () => {
    const before = await read(a);
    await reload(b);
    await expect(pacer(a)).toHaveAttribute('data-pacer', 'breathing');
    const after = await read(a);
    if (!(after.fill > before.fill)) throw new Error('phone A stood still while B was away');
    await b.locator('[data-pacer="breathing"]').waitFor({ timeout: 30_000 });
    await together();
    await shot('duet-rejoined', { settle: 0 });
  });

  await step('both finish once, and the phone that was away breathed less', async () => {
    await a.locator('[data-summary]').waitFor({ timeout: 240_000 });
    await b.locator('[data-summary]').waitFor({ timeout: 30_000 });
    const [sa, sb] = [await summary(a), await summary(b)];
    expect(sa.completed).toBe(true);
    expect(sa.duet).toBe(true);
    expect(sb.seconds).toBeLessThan(sa.seconds);
    expect(await word(a).innerText()).toBe(await word(b).innerText());
    for (const page of [a, b]) expect(await page.locator('[data-calls]').getAttribute('data-calls')).toBe('1');
    await shot('duet-done');
  });

  await step('echo: alone beside a soft echo, with a pause, while the other phone is elsewhere', async () => {
    await goto(b, `${DEMO}?view=notes`);
    await goto(a, `${DEMO}?pattern=four-corners&seconds=60&skipHolds=1&echo=1`);
    await a.getByRole('button', { name: 'Begin', exact: true }).click();
    await a.locator('[data-phase="out"]').waitFor({ timeout: 30_000 });
    await expect(a.locator('[data-echo="true"]')).toHaveCount(1);
    await shot('echo', { only: 'a', settle: 0 });
    await a.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(pacer(a)).toHaveAttribute('data-pacer', 'paused');
    await shot('echo-paused', { only: 'a' });
    await a.getByRole('button', { name: 'Resume', exact: true }).click();
    await a.locator('[data-pacer="breathing"]').waitFor({ timeout: 15_000 });
    await a.getByRole('button', { name: 'Finish here', exact: true }).click();
    const s = await summary(a);
    expect(s.completed).toBe(false);
    expect(s.seconds).toBeGreaterThan(3);
  });

  await step('a reload in the middle of a session keeps what was done', async () => {
    const press = (name) => b.getByRole('button', { name, exact: true }).click();
    await press('Start');
    await b.waitForFunction(() => Number(document.querySelector('[data-session]')?.getAttribute('data-elapsed')) >= 12, undefined, { timeout: 60_000 });
    await reload(b);
    await press('Take leftover');
    const left = JSON.parse(await b.locator('[data-leftover]').innerText());
    expect(left.endedBy).toBe('recovered');
    expect(left.elapsedSec).toBeGreaterThan(9);
    await press('Take leftover');
    await expect(b.locator('[data-leftover]')).toHaveText('null');
  });

  await step('ambience starts on a tap, is really audible, and fetches nothing', async () => {
    const fetched = [];
    a.on('request', (r) => fetched.push(r.url()));
    await goto(a, `${DEMO}?view=sound`);
    fetched.length = 0;
    await a.getByRole('button', { name: /^Play / }).first().click();
    await expect(a.locator('[data-soundscape]').first()).toHaveAttribute('data-soundscape', 'playing', { timeout: 20_000 });
    await a.waitForFunction(() => Number(document.querySelector('[data-level]')?.getAttribute('data-level')) > 0.0005, undefined, { timeout: 15_000 });
    await a.getByRole('button', { name: /Drizzle/ }).first().click();
    await a.waitForTimeout(3500);
    await shot('sound', { only: 'a' });
    const media = fetched.filter((u) => /\.(mp3|ogg|wav|m4a|webm|aac)(\?|$)/.test(u) || !u.startsWith('http://127.0.0.1'));
    expect(media).toEqual([]);
    // Leaving every screen with a control stops it.
    await a.getByRole('tab', { name: 'Notes' }).or(a.getByRole('radio', { name: 'Notes' })).or(a.getByText('Notes', { exact: true })).first().click();
    await a.waitForTimeout(4200);
    await a.getByText('Sound', { exact: true }).first().click();
    await expect(a.locator('[data-soundscape]').first()).toHaveAttribute('data-soundscape', 'idle');
  });

  await step('step deck: Next is never blocked, and the summary tells done from skipped', async () => {
    await goto(b, `${DEMO}?view=steps`);
    // A new card takes no taps for its first 400 ms: a person has to see it first.
    const press = async (name) => {
      await b.waitForTimeout(500);
      await b.getByRole('button', { name, exact: true }).click();
    };
    await expect(b.getByRole('button', { name: 'Next', exact: true })).toBeEnabled();
    await shot('steps', { only: 'b' });
    await press('Next');
    await press('Skip');
    await press('Seated version');
    await expect(b.getByText('Same thing, back resting against the chair.')).toBeVisible();
    await press('Done');
    const s = await summary(b);
    expect(s.stepsDone).toEqual(['paws', 'shoulders']);
    expect(s.stepsSkipped).toEqual(['three-things']);
    expect(s.completed).toBe(true);
    const keys = await b.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('calm')));
    for (const k of keys) expect(k.startsWith('oh.pref.pet-calm-kit.')).toBe(true);
  });

  await step('small phone: a double tap on Next moves one card, and the buttons never move', async () => {
    await a.setViewportSize({ width: 360, height: 740 });
    const next = a.getByRole('button', { name: 'Next', exact: true });
    // Both taps come from inside the page: from out here a busy machine can turn 200 ms into a second.
    let at;
    let gap = Infinity;
    for (let i = 0; i < 6 && gap > 330; i++) {
      await goto(a, `${DEMO}?view=steps`);
      await next.waitFor();
      await a.waitForTimeout(700);
      at = await next.boundingBox();
      expect(at.y + at.height).toBeLessThanOrEqual(740); // on screen without scrolling
      gap = await a.evaluate(
        async ([x, y]) => {
          const tap = () => {
            document.elementFromPoint(x, y)?.closest('button')?.click();
            return performance.now();
          };
          const first = tap();
          await new Promise((r) => setTimeout(r, 200));
          return tap() - first;
        },
        [at.x + at.width / 2, at.y + at.height / 2],
      );
    }
    if (gap > 330) throw new Error('this machine is too busy to tap twice quickly');
    await a.waitForTimeout(500);
    await expect(a.getByText('2 of 3')).toBeVisible();
    await expect(a.locator('[data-summary]')).toHaveCount(0);
    expect(Math.abs((await next.boundingBox()).y - at.y)).toBeLessThan(2);
  });

  await step('large text on a small phone: Begin, Pause and Finish here stay on screen', async () => {
    await goto(a, `${DEMO}?pattern=double-sip`);
    const onScreen = async (name) => {
      const button = a.getByRole('button', { name, exact: true });
      await button.waitFor();
      const r = await button.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return { top: box.top, bottom: box.bottom, height: innerHeight, hit: el.contains(hit) };
      });
      if (!(r.top >= 0 && r.bottom <= r.height && r.hit)) throw new Error(`"${name}" cannot be tapped: ${JSON.stringify(r)}`);
    };
    for (const size of ['100%', '130%', '200%']) {
      await a.evaluate((v) => { document.documentElement.style.fontSize = v; }, size);
      await a.waitForTimeout(300);
      await onScreen('Begin');
      await shot(`text-${parseInt(size, 10)}`, { only: 'a' });
    }
    await a.getByRole('button', { name: 'Begin', exact: true }).click();
    await a.locator('[data-phase="out"]').waitFor({ timeout: 30_000 });
    await onScreen('Pause');
    await onScreen('Finish here');
    await expect(word(a)).toBeInViewport({ ratio: 0.9 });
    await shot('text-200-breathing', { only: 'a', settle: 0 });
    // With room again (a screen hides its own controls, the text size goes back), the whole scene returns.
    await a.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
    await expect.poll(() => a.locator('[data-pacer-view]').evaluate((el) => el.scrollTop)).toBe(0);
    await expect(word(a)).toBeInViewport({ ratio: 0.9 });
  });
}
