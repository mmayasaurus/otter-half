// Untanglings on two phones: two Tenders, one knot. They read it together, seal, watch the same round, reload in the middle, reach for a
// Splice, hand rounds over while one of them is away, let Fray hold an end, plan without a signal, and wait for two at a Snarl.
export const timeout = 900;
export const route = '/f/rpg-battle/bench';
export const endlessAnimations = true;

export default async function ({ a, b, step, shot, expect, goto, reload, allowErrors }) {
  // the last one: a local Worker without push keys says so with a 503
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket|\/api\/push\/key/);
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name });
  const fight = (page) => page.getByTestId('fight');
  const at = (page) => fight(page).getAttribute('data-phase', { timeout: 4000 });
  const phase = (page, name) => expect(fight(page)).toHaveAttribute('data-phase', name, { timeout: 30_000 });
  const go = (page) => page.locator('.rpgb-footer button').last();
  const move = (page, name) => page.getByTestId('tray').getByRole('button', { name });
  const usable = (page) => page.getByTestId('tray').locator('[data-use]:not([data-off])').first();
  const seal = (page) => button(page, /^Seal/).click();
  const noSideways = async (page) => {
    await inFrame(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  };
  /** The page itself never scrolls: the header is where it was. */
  const inFrame = async (page) => expect(await page.evaluate(() => { const at = document.querySelector('header').getBoundingClientRect(); return at.top >= 0 && at.top < 40; })).toBe(true);
  const strip = (page) => page.locator('.rpgb-pair').getByRole('button').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')).sort());
  const bench = async (page) => {
    await goto(page, '/f/rpg-battle/bench');
    await expect(page.getByTestId('party')).toBeVisible();
  };
  const start = async (page, name, key) => {
    await page.getByLabel('Key').fill(key);
    await button(page, new RegExp(`^${name}$`)).click();
    await expect(fight(page)).toBeVisible({ timeout: 30_000 });
  };
  /** Through the reveal and the playback, to the next plan or to the end. */
  const watch = async (page) => {
    for (let i = 0; i < 80; i++) {
      const now = await at(page);
      if (now === 'plan' || now === 'outcome') return now;
      if (now === 'reveal') await button(page, 'Watch it happen').click({ timeout: 1500 }).catch(() => undefined);
      else if (now === 'playback') {
        await button(page, 'Skip').click({ timeout: 700 }).catch(() => undefined);
        await button(page, 'Onward').click({ timeout: 1500 }).catch(() => undefined);
      } else await page.waitForTimeout(300);
    }
    throw new Error(`stuck in ${await at(page)}`);
  };
  /** One tap per round: the first move that can be used. */
  const choose = async (page, rounds = 1) => {
    if (await page.locator('.rpgb-biscuit').count()) return;
    for (let i = 0; i < rounds; i++) {
      if (i > 0) await button(page, /^Add round/).click();
      if (!(await page.getByTestId('tray').locator('[aria-pressed=true]').count())) await usable(page).click();
    }
  };

  await step('two Tenders sign on', async () => {
    await a.getByLabel('Tender name').fill('Bramble');
    await button(a, 'Sign as Breakwater').click();
    await b.getByLabel('Tender name').fill('Wick');
    await button(b, 'Sign as Whipcord').click();
    await expect(a.getByTestId('party')).toContainText('Bramble and Wick');
    await expect(b.getByTestId('party')).toContainText('Wick and Bramble');
  });

  await step('both open the same untangling, and read who is there', async () => {
    for (const page of both) await start(page, 'Loose threads', '1');
    for (const page of both) await phase(page, 'intro');
    expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
    await expect(a.getByText('First time meeting').first()).toBeVisible();
    await shot('intro');
    for (const page of both) await go(page).click();
    for (const page of both) await phase(page, 'plan');
    await shot('plan-empty');
  });

  let secret = '';
  await step('one seals: the other sees a Signal, and not the move', async () => {
    const pick = usable(a);
    secret = (await pick.locator('[data-name]').textContent()).trim();
    await pick.click();
    await expect(a.getByTestId('preview')).toBeVisible();
    await shot('plan-one');
    await button(a, 'Send a Signal').click();
    await a.getByRole('dialog').getByText('Setting up').click();
    await shot('signal', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await seal(a);
    await phase(a, 'sealed');
    await expect(b.getByText('A has sealed').or(b.getByText(/has sealed/)).first()).toBeVisible();
    await expect(b.getByRole('img', { name: /Setting up/ }).or(b.getByText('Setting up')).first()).toBeVisible();
    expect(await b.locator('body').innerText()).not.toContain(secret);
    await shot('sealed');
    for (const page of both) await noSideways(page);
  });

  await step('both shells open, and both phones see the same round', async () => {
    await choose(b);
    await seal(b);
    for (const page of both) await phase(page, 'reveal');
    await expect(b.getByText(secret).first()).toBeVisible();
    await shot('reveal', { settle: 300 });
    for (const page of both) await phase(page, 'playback');
    await shot('playback', { settle: 500 });
    for (const page of both) expect(['plan', 'outcome']).toContain(await watch(page));
    expect(await strip(a)).toEqual(await strip(b));
  });

  await step('a reload in the middle shows it again and changes nothing', async () => {
    for (const page of both) await choose(page);
    for (const page of both) await seal(page);
    await phase(b, 'playback');
    await reload(b);
    await expect(fight(b)).toHaveAttribute('data-phase', /reveal|playback/, { timeout: 30_000 });
    for (const page of both) await watch(page);
    if ((await at(a)) === 'plan') expect(await strip(a)).toEqual(await strip(b));
  });

  await step('until it is settled, with finds for both', async () => {
    for (let i = 0; i < 12 && (await at(a)) === 'plan'; i++) {
      for (const page of both) await choose(page);
      for (const page of both) await seal(page);
      for (const page of both) await watch(page);
    }
    for (const page of both) await expect(page.getByRole('heading', { name: 'All settled' })).toBeVisible({ timeout: 20_000 });
    await expect(a.getByText('Bramble').first()).toBeVisible();
    await shot('settled', { settle: 2500 });
    await shot('settled-full', { fullPage: true });
    await button(a, 'Onward').last().click();
    await expect(a.getByTestId('party')).toBeVisible();
    await button(b, 'Onward').last().click();
    await expect(b.getByTestId('party')).toBeVisible();
  });

  await step('three pips: one holds out half a Splice, the other takes the other end', async () => {
    await button(a, 'Set out with a third pip').click();
    await expect(a.getByText('Third pip (3)')).toBeVisible();
    for (let i = 0; i < 8 && !(await button(a, /^Fight/).count()); i++) {
      const stop = await button(a, /^Pass 1/).elementHandle();
      await stop.click();
      await expect(button(a, /^(Pass|Fight)/).first()).toBeVisible();
      await a.waitForTimeout(800);
    }
    await button(a, /^Fight/).first().click();
    await phase(a, 'intro');
    await button(b, 'Go to the open one').click();
    await phase(b, 'intro');
    for (const page of both) await go(page).click();
    await a.locator('.rpgb-half-card', { hasText: 'you open' }).click();
    await expect(b.getByText(/is reaching for a Splice/)).toBeVisible();
    await shot('splice-reach');
    await seal(a);
    await button(b, 'Take the other end').click();
    await noSideways(b);
    await shot('splice-offer', { only: 'b' });
    await seal(b);
    await expect(a.getByText('New Splice')).toBeVisible({ timeout: 30_000 });
    await shot('splice-plate', { settle: 500 });
    for (const page of both) await watch(page);
    await shot('after-splice');
  });

  await step('one is away: three rounds in the shell, and they open when the other seals', async () => {
    await bench(a);
    await goto(b, '/');
    await start(a, 'Sock drawer', '1');
    await shot('intro-away', { only: 'a' });
    await button(a, /^Plan ahead for/).click();
    await phase(a, 'plan');
    await choose(a, 3);
    await shot('plan-three', { only: 'a' });
    await seal(a);
    await phase(a, 'sealed');
    await shot('sealed-away', { only: 'a' });
    await goto(a, '/');
    await bench(b);
    await start(b, 'Sock drawer', '1');
    await go(b).click();
    await expect(b.getByText(/has sealed/).first()).toBeVisible();
    await choose(b, 3);
    await seal(b);
    await phase(b, 'reveal');
    await shot('reveal-three', { only: 'b', settle: 400 });
    const end = await watch(b);
    const seen = end === 'plan' ? await strip(b) : null;
    await bench(a);
    await start(a, 'Sock drawer', '1');
    await expect(fight(a)).toHaveAttribute('data-phase', /reveal|playback/, { timeout: 30_000 });
    expect(await watch(a)).toBe(end);
    if (seen) expect(await strip(a)).toEqual(seen);
  });

  await step('Fray holds the other end: a seal opens the round at once', async () => {
    await goto(b, '/');
    await bench(a);
    await start(a, 'Loose threads', '2');
    await button(a, 'Play on with Fray').click();
    await phase(a, 'plan');
    await expect(button(a, 'Seal and go').or(button(a, 'Pick a move first'))).toBeVisible();
    await choose(a);
    await shot('fray-plan', { only: 'a' });
    await seal(a);
    await phase(a, 'reveal');
    await shot('fray-reveal', { only: 'a', settle: 400 });
    await watch(a);
    await button(a, 'More').click();
    await a.getByRole('menuitem', { name: 'What happened' }).click();
    await expect(a.getByRole('dialog')).toBeVisible();
    await shot('log', { only: 'a' });
    await a.keyboard.press('Escape');
  });

  await step('without a signal the plan is safe, and it opens back in range', async () => {
    if ((await at(a)) !== 'plan') await start(a, 'Loose threads', '3');
    await a.context().setOffline(true);
    await choose(a);
    await seal(a);
    await expect(a.getByText(/opens when this phone is back in range/)).toBeVisible({ timeout: 20_000 });
    await shot('offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(fight(a)).toHaveAttribute('data-phase', /reveal|playback|plan|outcome/, { timeout: 60_000 });
    await watch(a);
  });

  await step('a Snarl kept for two waits, and Fray is not offered', async () => {
    await bench(a);
    await start(a, 'Harbor Knot for two', '1');
    await expect(button(a, 'Play on with Fray')).toHaveCount(0);
    await shot('together', { only: 'a' });
    await bench(b);
    await start(b, 'Harbor Knot for two', '1');
    for (const page of both) await go(page).click();
    for (const page of both) await phase(page, 'plan');
    await shot('snarl');
    await a.locator('.rpgb-foe__tap').first().click();
    if (await a.getByRole('dialog').count()) {
      await shot('foe-sheet', { only: 'a' });
      await a.keyboard.press('Escape');
    }
    if (await b.locator('.rpgb-knots').count()) {
      await b.locator('.rpgb-knot').first().click();
      await shot('knot-sheet', { only: 'b' });
      await b.keyboard.press('Escape');
    }
    for (const page of both) await choose(page);
    await shot('snarl-plan');
    for (const page of both) await noSideways(page);
  });

  await step('large text keeps every control in reach, and losing is a kettle', async () => {
    const big = (page, size) => page.evaluate((v) => { document.documentElement.style.fontSize = v; }, size);
    for (const page of both) await big(page, '130%');
    await noSideways(a);
    await expect(go(a)).toBeInViewport({ ratio: 1 });
    await shot('large-text');
    await goto(a, '/f/rpg-battle/bench/regroup');
    await goto(b, '/f/rpg-battle/bench/regroup');
    await big(b, '130%');
    for (const page of both) await expect(button(page, 'Once more')).toBeInViewport({ ratio: 1 });
    await noSideways(b);
    await shot('regroup');
  });
}
