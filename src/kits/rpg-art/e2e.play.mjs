// Two phones, one in each theme, must draw the same two heroes. Also in a real browser: bitmaps, effects, reduced motion.
export const route = '/src/kits/rpg-art/dev/demo.html?only=pair,small,poses,held,pairs,fx';
export const timeout = 600;

const scrollTo = (page, id) => page.evaluate((x) => document.getElementById(x).scrollIntoView(), id);
const hashes = (page) => page.evaluate(() => [...document.querySelectorAll('[data-art-hash]')].map((e) => e.dataset.artHash));
/** What is really in the page for the fixture pair, element ids aside. */
const drawn = (page) => page.evaluate(() => [...document.querySelectorAll('[data-art-hash]')]
  .map((e) => e.innerHTML.replace(/rpga-[\w-]+?-(a|b|glow|ring|line)/g, '$1')).join('\n'));

/** Stops every animation `ms` after its start and bakes that moment in, so a screenshot shows it. */
const freezeAt = (page, id, ms) => page.evaluate(([x, t]) => {
  const box = document.getElementById(x);
  const moves = document.getAnimations().filter((m) => box.contains(m.effect.target));
  for (const m of moves) { m.pause(); m.currentTime = t; }
  const still = moves.map((m) => [m.effect.target, getComputedStyle(m.effect.target)])
    .map(([el, s]) => [el, s.transform, s.opacity, s.strokeDashoffset]);
  for (const [el, transform, opacity, strokeDashoffset] of still) Object.assign(el.style, { animation: 'none', transform, opacity, strokeDashoffset });
  return moves.length;
}, [id, ms]);

export default async function ({ a, b, shot, step, expect, reload }) {
  await step('phone A is in Day Cove, phone B in Night Cove', async () => {
    for (const [page, theme] of [[a, 'light'], [b, 'dark']]) {
      await expect(page.getByTestId('rpg-art-gallery')).toBeVisible();
      await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    }
    const mark = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--rpga-mark-soaked').trim());
    expect(await mark(a)).toBe('#2f8fb0');
    expect(await mark(b)).toBe('#63abc4');
  });

  await step('both draw the same two heroes and the same pulling pair', async () => {
    const mine = await hashes(a);
    expect(mine).toHaveLength(3);
    expect(new Set(mine).size).toBe(3);
    expect(await hashes(b)).toEqual(mine);
    expect(await drawn(b)).toBe(await drawn(a));
    for (const page of [a, b]) await expect(page.getByRole('img', { name: 'Mo and Juniper hauling the line' })).toBeVisible();
  });
  await shot('same-pair-two-themes');

  await step('a figure becomes one shared bitmap at the density of the screen', async () => {
    for (const page of [a, b]) {
      const side = await page.evaluate(() => Math.ceil(80 * Math.min(devicePixelRatio, 3)));
      await expect(page.locator('[data-bitmap]')).toHaveAttribute('data-bitmap', `shared ${side}x${side}`);
      const inked = await page.locator('[data-bitmap]').evaluate((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 200).length);
      expect(inked).toBeGreaterThan(side * side * 0.15);
      const thumbs = await page.locator('#small img').evaluateAll((all) => all.map((i) => i.naturalWidth));
      expect(thumbs.every((w) => w > 0)).toBe(true);
    }
  });

  await step('poses move around the right joints', async () => {
    for (const page of [a, b]) {
      await scrollTo(page, 'poses');
      expect(await freezeAt(page, 'poses', 150)).toBeGreaterThan(20);
    }
  });
  await shot('poses-mid-motion');
  await step('auras circle the head', async () => {
    for (const page of [a, b]) {
      await scrollTo(page, 'held');
      expect(await freezeAt(page, 'held', 700)).toBeGreaterThan(20);
    }
  });
  await shot('auras-mid-motion');

  await step('two look-alikes: both phones swap the same trim', async () => {
    const twins = (page) => page.locator('[data-twins]').getAttribute('data-twins');
    const mine = await twins(a);
    expect(new Set(mine.split(' ')).size).toBe(2);
    expect(await twins(b)).toBe(mine);
    for (const page of [a, b]) await page.locator('[data-twins]').scrollIntoViewIfNeeded();
  });
  await shot('pair-scenes');

  await step('every effect plays and finishes once', async () => {
    const kinds = await a.locator('[data-play]').evaluateAll((all) => all.map((e) => e.dataset.play));
    expect(kinds).toHaveLength(7);
    for (const page of [a, b]) {
      await scrollTo(page, 'fx');
      for (const kind of kinds) await page.locator(`[data-play="${kind}"]`).dispatchEvent('click');
      await freezeAt(page, 'fx', 230);
      await expect(page.getByText('Finished so far: 7', { exact: false })).toBeVisible();
    }
  });
  await shot('effects-mid-motion');

  await step('with reduced motion nothing moves, and effects still finish', async () => {
    await a.emulateMedia({ reducedMotion: 'reduce' });
    await reload(a);
    await expect(a.getByTestId('rpg-art-gallery')).toBeVisible();
    await scrollTo(a, 'fx');
    await a.locator('[data-play="confetti"]').dispatchEvent('click');
    await expect(a.getByText('Finished so far: 1', { exact: false })).toBeVisible();
    expect(await a.locator('[class*="rpga-anim"]').count()).toBe(0);
    expect(await hashes(a)).toEqual(await hashes(b));
  });

  await step('with reduced motion an effect is still seen: one frame that fades', async () => {
    const seen = await a.evaluate(async () => {
      document.querySelector('[data-play="splash"]').click();
      await new Promise(requestAnimationFrame);
      const svg = document.querySelector('[data-fx="splash"]');
      const [fade] = svg.getAnimations();
      fade.pause();
      return [90, 200, 240].map((t) => { fade.currentTime = t; return Number(getComputedStyle(svg).opacity); });
    });
    expect(seen[0]).toBe(1);
    expect(seen[1]).toBeGreaterThan(0);
    expect(seen[1]).toBeLessThan(1);
    expect(seen[2]).toBe(0);
    await expect(a.getByText('Finished so far: 2', { exact: false })).toBeVisible();
  });

  await step('nothing is wider than the phone', async () => {
    for (const page of [a, b]) {
      expect(await page.evaluate(() => [...document.querySelectorAll('section')].every((s) => s.scrollWidth <= innerWidth))).toBe(true);
    }
  });
}
