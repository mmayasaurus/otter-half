// Two phones at one bench board: B sees A's move happen to the same cells with A's paw on it, a reload shows the result,
// two moves at once are one move, an offline move is not sent, and looks stay personal. Checklist items 18 and 19.
const DEMO = '/src/kits/table-board-kit/dev/demo.html';
export const route = `${DEMO}?bench=main`;
export const timeout = 300;

const cell = (page, id) => page.locator(`[data-tb-cell="${id}"]`);
const pieces = (page) => page.locator('[data-tb-token]').evaluateAll((els) => els.map((el) => `${el.dataset.tbToken}@${el.dataset.tbAt}`).sort().join(' '));
const at = (page, id) => page.locator(`[data-tb-token="${id}"]`);
const marks = (page, kind) => page.locator(`[data-tb-mark="${kind}"]`).evaluateAll((els) => els.map((el) => el.dataset.tbMarkCell).sort().join(' '));
const onStep = (page, n) => page.locator(`[data-step="${n}"]`);
const play = (page) => page.getByRole('button', { name: 'Play', exact: true });
const groundOf = (page) => page.locator('[data-tb-board] rect').first().getAttribute('fill');
const bodyOf = (page, id) => at(page, id).locator('circle[fill^="#"]').first().getAttribute('fill');

export default async function ({ a, b, shot, step, expect, reload, goto }) {
  await step('both phones see the same bench, B from the other side', async () => {
    for (const phone of [a, b]) {
      await expect(onStep(phone, 0)).toBeVisible();
      await expect(phone.locator('[data-tb-token]')).toHaveCount(8);
    }
    expect(await pieces(b)).toBe(await pieces(a));
    const [onA, onB] = [await cell(a, 0).boundingBox(), await cell(b, 0).boundingBox()];
    expect(onB.x).toBeGreaterThan(onA.x + 200);
    expect(onB.y).toBeGreaterThan(onA.y + 200);
    await shot('fresh');
  });

  await step('A selects and lines up a move; B sees nothing of it', async () => {
    await cell(a, 8).click();
    await expect(cell(a, 8)).toHaveAttribute('aria-pressed', 'true');
    expect(await marks(a, 'legal')).toBe('14 2 7 9');
    await cell(a, 14).click();
    expect(await marks(a, 'ghost')).toBe('14');
    expect(await marks(b, 'selected')).toBe('');
    expect(await marks(b, 'ghost')).toBe('');
    await shot('lined-up');
  });

  await step("A plays; B sees the same piece slide to the same cell with A's paw on it", async () => {
    // Written down inside the page: the paw is there for a quarter of a second, and a look from outside can miss it.
    for (const phone of [a, b]) await phone.evaluate(() => {
      window.__paws = [];
      new MutationObserver((changes) => {
        for (const node of changes.flatMap((c) => [...c.addedNodes])) {
          if (node instanceof Element && (node.matches('[data-tb-extra="paw"]') || node.querySelector('[data-tb-extra="paw"]'))) window.__paws.push(document.querySelector('[data-tb-token="d3"]')?.getAttribute('data-tb-at'));
        }
      }).observe(document.body, { childList: true, subtree: true });
    });
    await play(a).click();
    await expect.poll(() => b.evaluate(() => window.__paws)).toEqual(['14']);
    for (const phone of [a, b]) {
      await expect(onStep(phone, 1)).toBeVisible();
      await expect(at(phone, 'd3')).toHaveAttribute('data-tb-at', '14');
      await expect(phone.locator('[data-tb-token]')).toHaveCount(8);
      expect([await marks(phone, 'last-from'), await marks(phone, 'last-to')]).toEqual(['8', '14']);
    }
    expect(await a.evaluate(() => window.__paws)).toEqual([]);
    expect(await pieces(b)).toBe(await pieces(a));
    await shot('after-one-move');
  });

  await step('B reloads: the result, its marks, and no replay', async () => {
    const before = await pieces(b);
    await reload(b);
    await expect(onStep(b, 1)).toBeVisible();
    expect(await pieces(b)).toBe(before);
    expect(await b.locator('[data-tb-extra]').count()).toBe(0);
    expect([await marks(b, 'last-from'), await marks(b, 'last-to')]).toEqual(['8', '14']);
  });

  await step('both play at the same moment: one move counts, on both phones', async () => {
    await cell(a, 1).click();
    await cell(a, 7).click();
    await cell(b, 27).click();
    await cell(b, 21).click();
    // `force`: the slower phone may already have heard of the other move and put its own away.
    await Promise.all([a, b].map((phone) => play(phone).click({ force: true })));
    for (const phone of [a, b]) await expect(onStep(phone, 2)).toBeVisible();
    await expect.poll(async () => (await Promise.all([a, b].map((phone) => phone.getByText('The other phone was quicker.').count()))).join('')).toMatch(/^(10|01)$/);
    await a.waitForTimeout(1000);
    for (const phone of [a, b]) await expect(onStep(phone, 2)).toBeVisible();
    expect(await pieces(b)).toBe(await pieces(a));
    const moved = await pieces(a);
    expect([moved.includes('d0@7'), moved.includes('l0@21')].filter(Boolean)).toHaveLength(1);
    await shot('after-the-race');
  });

  await step('offline, A can still line up a move, and is told it was not sent', async () => {
    const before = await pieces(b);
    await a.context().setOffline(true);
    await cell(a, 5).click();
    await cell(a, 11).click();
    expect(await marks(a, 'ghost')).toBe('11');
    await play(a).click();
    await expect(a.locator('[data-note]')).toHaveText("You're offline, so that move was not sent.");
    expect(await marks(a, 'ghost')).toBe('');
    expect(await pieces(a)).toBe(before);
    await shot('offline');
    await a.context().setOffline(false);
    await a.waitForTimeout(1500);
    expect(await pieces(b)).toBe(before);
    await expect(onStep(b, 2)).toBeVisible();
  });

  await step("A changes board and pieces; B's phone keeps its own, and dark stays dark on both", async () => {
    const [ground, body] = [await groundOf(b), await bodyOf(b, 'd1')];
    expect(await groundOf(a)).toBe(ground);
    await a.getByRole('button', { name: 'Night water' }).click();
    await a.getByRole('button', { name: 'Shellwork' }).click();
    await expect.poll(() => groundOf(a)).not.toBe(ground);
    await expect.poll(() => bodyOf(a, 'd1')).not.toBe(body);
    await b.waitForTimeout(1000);
    expect([await groundOf(b), await bodyOf(b, 'd1')]).toEqual([ground, body]);
    await expect(cell(a, 3)).toHaveAccessibleName('d6: dark checker');
    await expect(cell(b, 3)).toHaveAccessibleName('d6: dark checker');
    await shot('own-looks');
  });

  await step('the gallery fits a small and a large phone in both themes', async () => {
    await a.setViewportSize({ width: 360, height: 740 });
    await b.setViewportSize({ width: 430, height: 932 });
    await Promise.all([[a, 'light'], [b, 'dark']].map(([phone, theme]) => goto(phone, `${DEMO}?theme=${theme}&part=stack-hit,chess-capture,select,edges`)));
    for (const phone of [a, b]) {
      await expect(phone.locator('[data-tb-board]').first()).toBeVisible();
      expect(await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    }
    await shot('gallery');
  });
}
