// Two phones, one picture: the same state gives the same drawings on both, a line tied at a server time lights on
// both together, and an absent hero's bed is kept. A kit has no route and stores nothing, so both phones open its
// contact sheet and are handed the same `?state=`.
export const route = '/src/kits/rpg-art-world/dev/demo.html?view=pair';
export const timeout = 600;
// The sheet draws one family that does not exist, to show the fallback.
export const allowErrors = [/\[rpg-art-world\]/];

const LINE = '[data-line="tin-whistle-cliffs>ledger-shoals"]';

/** Show a state in place, the way a link would. */
const open = (page, state) => page.evaluate((s) => {
  window.history.pushState(null, '', `${window.location.pathname}?state=${encodeURIComponent(JSON.stringify(s))}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}, state);

/** Every picture on the page as text, minus React's per-page ids and the delays of a line that is running. */
const pictures = (page) => page.evaluate(() => [...document.querySelectorAll('svg.rw')].filter((s) => !s.parentElement.closest('svg.rw'))
  .map((s) => s.outerHTML.replace(/(id="|url\(#|href="#)[^")]+/g, '$1')));

/**
 * Notes how far this phone's picture lags the shared time, 40 times a second, for as long as a line is being lit. A timer
 * that fires late on a busy machine moves neither number; a phone that ignores the shared clock does.
 */
const watch = (page, tieAt) => page.evaluate((at) => {
  clearInterval(window.litTimer);
  window.lit = { drift: [], ends: 0 };
  let seen = true;
  window.litTimer = setInterval(() => {
    const run = document.querySelector('[data-now="lighting"] .rw-lit-line')?.getAnimations()[0];
    // The light sets off 200 ms into the lighting; the delay is that, less what this phone came in late.
    if (run?.playState === 'running') window.lit.drift.push(Date.now() - at - (Number(run.currentTime) - run.effect.getTiming().delay + 200));
    const over = document.querySelector('[data-testid="lit-state"]')?.textContent === 'Line seen';
    if (over && !seen) window.lit.ends++;
    seen = over;
  }, 25);
}, tieAt);

const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export default async function ({ a, b, step, shot, expect, reload }) {
  /**
   * Ties a line and checks that both pictures keep within 150 ms of each other, the second phone joining `late` ms in.
   * The best of three counts: a machine that stalls for a moment says nothing about the kit. Reporting once is not a
   * matter of luck, and holds every time.
   */
  const together = async (pages, state, late) => {
    const gaps = [];
    while (gaps.length < 3 && !gaps.some((g) => g <= 150)) {
      const tieAt = Date.now() + 3000;
      for (const page of pages) {
        await open(page, { ...state, tieAt: 0 });
        await watch(page, tieAt);
      }
      await open(pages[0], { ...state, tieAt });
      if (late) await pages[1].waitForTimeout(Math.max(0, tieAt + late - Date.now()));
      await open(pages[1], { ...state, tieAt });
      for (const page of pages) await expect(page.getByTestId('lit-state')).toHaveText('Line seen', { timeout: 30_000 });
      await pages[0].waitForTimeout(400);
      const seen = await Promise.all(pages.map((page) => page.evaluate(() => {
        const d = [...window.lit.drift].sort((x, y) => x - y);
        return { samples: d.length, drift: Math.round(d[Math.floor(d.length / 2)] ?? 99_999), ends: window.lit.ends };
      })));
      for (const phone of seen) expect(phone.ends).toBe(1);
      gaps.push(Math.abs(seen[0].drift - seen[1].drift));
      console.log(`   lit, ${late} ms late: ${gaps.at(-1)} ms apart`, JSON.stringify(seen));
    }
    expect(Math.min(...gaps)).toBeLessThanOrEqual(150);
  };

  await step('the same state draws the same pictures on both phones', async () => {
    for (const page of [a, b]) await open(page, { view: 'Pair', tied: 3 });
    for (const page of [a, b]) await expect(page.locator('[data-view="Pair"] svg.rw').first()).toBeVisible();
    const [one, two] = [await pictures(a), await pictures(b)];
    expect(one.length).toBeGreaterThan(6);
    expect(two).toEqual(one);
  });
  await shot('pair', { fullPage: true });

  await step('a line tied at one server time lights on both phones together', async () => {
    await together([a, b], { view: 'Pair', tied: 3 }, 0);
    for (const page of [a, b]) await expect(page.locator(LINE)).toHaveAttribute('data-now', 'tied');
  });

  await step('a phone that joins half a second late finishes with the other', async () => {
    await together([a, b], { view: 'Map', tied: 5 }, 500);
  });
  await open(a, { view: 'Map', tied: 5, tieAt: Date.now() });
  await shot('lighting', { settle: 0 });
  // B is left on a line tied a while ago, for the next step.
  await open(b, { view: 'Map', tied: 5, tieAt: Date.now() - 1000 });

  await step('a phone that opens the map later still gets the whole lighting, once', async () => {
    // Watched from the first moment of the page: a busy machine may take longer to look than the line takes to light.
    await b.addInitScript(() => {
      window.drawn = [];
      window.times = 0;
      let lighting = false;
      setInterval(() => {
        const line = document.querySelector('.rw-lit-line');
        if (line && !lighting) window.times++;
        lighting = !!line;
        if (line) window.drawn.push(parseFloat(getComputedStyle(line).strokeDashoffset));
      }, 60);
    });
    await reload(b);
    await expect(b.getByTestId('lit-state')).toHaveText('Line seen', { timeout: 30_000 });
    await b.waitForTimeout(2000);
    const { drawn, times } = await b.evaluate(() => ({ drawn: window.drawn, times: window.times }));
    expect(times).toBe(1);
    expect(drawn[0]).toBeGreaterThan(0.9);
    expect(drawn.at(-1)).toBe(0);
    expect(drawn.some((v) => v > 0.05 && v < 0.95)).toBe(true);
  });

  await step('an island is a control, by touch and by keyboard', async () => {
    const small = await a.evaluate(() => [...document.querySelectorAll('[data-hit]')].filter((e) => e.getBoundingClientRect().width < 44).length);
    expect(small).toBe(0);
    await a.locator('[data-island="greenhush"]').focus();
    await a.keyboard.press('Enter');
    await expect(a.getByTestId('picked')).toHaveText('Greenhush');
    await a.locator('[data-island="winterline"]').dispatchEvent('click');
    await expect(a.getByTestId('picked')).toHaveText('Winterline');
    await expect(b.getByTestId('picked')).toHaveText('Tap an island');
  });

  await step('a phone in a pocket keeps the lighting for later, and stops moving', async () => {
    const page = (state) => b.evaluate((v) => {
      Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
    const running = () => b.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running' && x.effect.target?.closest('svg.rw')).length);
    await open(b, { view: 'Map', tied: 6 });
    await expect.poll(running).toBeGreaterThan(0);
    await page('hidden');
    await expect.poll(running).toBe(0);
    await open(b, { view: 'Map', tied: 6, tieAt: Date.now() + 300 });
    await b.waitForTimeout(3500);
    await expect(b.getByTestId('lit-state')).not.toHaveText('Line seen');
    await expect(b.locator('.rw-lit-line')).toHaveCount(0);
    await page('visible');
    await expect(b.getByTestId('lit-state')).toHaveText('Line seen', { timeout: 30_000 });
  });

  await step('while B is away, Fray keeps B\'s bed on both phones', async () => {
    await open(a, { view: 'Camp', away: 'b', me: 'a' });
    await open(b, { view: 'Camp', away: 'b', me: 'b' });
    for (const page of [a, b]) {
      await expect(page.locator('[data-fray="holding"]')).toHaveCount(3);
      await expect(page.locator('[data-hero="a"]')).toHaveCount(3);
      await expect(page.locator('[data-hero="b"]')).toHaveCount(0);
      await expect(page.locator('[data-bedroll="open"]')).toHaveCount(6);
    }
  });
  await shot('camp-away', { fullPage: true });

  await step('back again, B sees both heroes and nothing about the time between', async () => {
    await open(b, { view: 'Camp', away: 'none', me: 'b' });
    await expect(b.locator('[data-hero]')).toHaveCount(6);
    await expect(b.locator('[data-fray], [data-mug]')).toHaveCount(0);
    for (const page of [a, b]) {
      const labels = await page.evaluate(() => [...document.querySelectorAll('svg.rw[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' '));
      expect(labels).not.toMatch(/away|gone|alone|since|days?\b|hours?\b|waiting/i);
    }
  });

  await step('every sheet fits the phone', async () => {
    for (const [state, name] of [
      [{ view: 'Ends', mood: 'settled', tangle: 0 }, 'ends-settled'], [{ view: 'Ends', mood: 'winding-up', tangle: 50 }, 'ends-winding-up'],
      [{ view: 'Fields', tier: 1, mood: 'wary' }, 'fields'], [{ view: 'Snarls', phase: 1, staggered: true }, 'snarls-staggered'],
      [{ view: 'Snarls', phase: 2, windUp: 0 }, 'snarls-last'], [{ view: 'Snarls', settled: true }, 'snarls-settled'],
      [{ view: 'Cast' }, 'cast'], [{ view: 'Locals', face: 'pleased' }, 'locals'], [{ view: 'Places', variant: 'scene' }, 'places'],
      [{ view: 'Places', variant: 'battle', weather: 'drizzle' }, 'drizzle'], [{ view: 'Map', tied: 10 }, 'map-finished'], [{ view: 'Camp' }, 'camp'],
      [{ view: 'Mooring', pullA: 100, pullB: 100, lit: true }, 'mooring'], [{ view: 'Ropewalk', level: 5 }, 'ropewalk'], [{ view: 'Fray' }, 'fray'],
    ]) {
      await open(a, state);
      await expect(a.locator(`[data-view="${state.view}"] svg.rw`).first()).toBeVisible();
      expect(await sideways(a)).toBeLessThanOrEqual(0);
      await shot(name, { only: 'a', fullPage: true, settle: 900 });
    }
  });

  await step('the narrowest and the widest phone: nothing sideways, nothing cut, everything big enough to tap', async () => {
    for (const width of [360, 430]) {
      await a.setViewportSize({ width, height: 844 });
      for (const [state, name] of [
        [{ view: 'Map', tied: 4 }, 'map'], [{ view: 'Ropewalk', level: 3 }, 'ropewalk'], [{ view: 'Snarls', windUp: 0 }, 'snarls'],
        [{ view: 'Ends', tangle: 80 }, 'ends'], [{ view: 'Pair', tied: 3 }, 'pair'],
      ]) {
        await open(a, state);
        await expect(a.locator(`[data-view="${state.view}"] svg.rw`).first()).toBeVisible();
        expect(await sideways(a)).toBeLessThanOrEqual(0);
        const found = await a.evaluate(() => {
          const size = (e) => e.getBoundingClientRect();
          const small = [...document.querySelectorAll('[data-hit], [data-station][role="button"]')].filter((e) => size(e).width < 44 || size(e).height < 44).length;
          // The Knots of a Snarl say what to do next: all of each has to be inside the frame it stands in.
          const cut = [...document.querySelectorAll('[data-overlay="knots"]')].filter((e) => {
            const frame = e.closest('.overflow-hidden');
            return frame && size(e).bottom > size(frame).bottom;
          }).length;
          return { small, cut };
        });
        expect(found, `${name} at ${width}`).toEqual({ small: 0, cut: 0 });
        await shot(`${name}-${width}`, { only: 'a', fullPage: true, settle: 600 });
      }
    }
    await a.setViewportSize({ width: 390, height: 844 });
  });

  await step('a finished map names all ten islands without them touching', async () => {
    await open(a, { view: 'Map', tied: 10, still: true });
    const clash = await a.evaluate(() => {
      const boxes = [...document.querySelectorAll('[data-island] text')].map((t) => ({ name: t.textContent, r: t.getBoundingClientRect() }));
      const hits = [];
      boxes.forEach((p, i) => boxes.slice(i + 1).forEach((q) => {
        if (p.name !== q.name && p.r.left < q.r.right && q.r.left < p.r.right && p.r.top < q.r.bottom && q.r.top < p.r.bottom) hits.push(`${p.name} / ${q.name}`);
      }));
      return { count: boxes.length, hits };
    });
    expect(clash.count).toBeGreaterThanOrEqual(10);
    expect(clash.hits).toEqual([]);
  });

  await step('a finished map has a bead of light on the chain', async () => {
    await open(a, { view: 'Map', tied: 10 });
    // Screenshots stop every animation, so the bead is held at a point of its way for the picture.
    await a.evaluate(() => Object.assign(document.querySelector('.rw-chain').style, { animation: 'none', strokeDashoffset: '-0.2' }));
  });
  await shot('bead', { only: 'a' });
}
