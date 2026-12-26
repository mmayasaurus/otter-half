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

const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export default async function ({ a, b, step, shot, expect, reload }) {
  await step('the same state draws the same pictures on both phones', async () => {
    for (const page of [a, b]) await open(page, { view: 'Pair', tied: 3 });
    for (const page of [a, b]) await expect(page.locator('[data-view="Pair"] svg.rw').first()).toBeVisible();
    const [one, two] = [await pictures(a), await pictures(b)];
    expect(one.length).toBeGreaterThan(6);
    expect(two).toEqual(one);
  });
  await shot('pair', { fullPage: true });

  await step('a line tied at one server time lights on both phones together', async () => {
    for (const page of [a, b]) {
      await page.evaluate((line) => {
        window.lit = {};
        const look = () => {
          if (document.querySelector(line)?.dataset.now === 'lighting') window.lit.start ??= Date.now();
          if (document.querySelector('[data-testid="lit-state"]')?.textContent === 'Line seen') window.lit.end ??= Date.now();
        };
        new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      }, LINE);
    }
    const tieAt = Date.now() + 4000;
    await Promise.all([a, b].map((page) => open(page, { view: 'Pair', tied: 3, tieAt })));
    for (const page of [a, b]) await expect(page.getByTestId('lit-state')).toHaveText('Line seen', { timeout: 30_000 });
    const [one, two] = await Promise.all([a, b].map((page) => page.evaluate(() => window.lit)));
    console.log('   lit', { startA: one.start - tieAt, startB: two.start - tieAt, endA: one.end - tieAt, endB: two.end - tieAt });
    expect(Math.abs(one.start - two.start)).toBeLessThanOrEqual(150);
    expect(Math.abs(one.end - two.end)).toBeLessThanOrEqual(150);
    for (const page of [a, b]) await expect(page.locator(LINE)).toHaveAttribute('data-now', 'tied');
  });

  await step('a phone that joins half a second late finishes with the other', async () => {
    const tieAt = Date.now() + 1500;
    await open(a, { view: 'Map', tied: 5, tieAt });
    await b.waitForTimeout(Math.max(0, tieAt + 500 - Date.now()));
    await open(b, { view: 'Map', tied: 5, tieAt });
    await shot('lighting', { settle: 0 });
    for (const page of [a, b]) await expect(page.getByTestId('lit-state')).toHaveText('Line seen', { timeout: 30_000 });
  });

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
