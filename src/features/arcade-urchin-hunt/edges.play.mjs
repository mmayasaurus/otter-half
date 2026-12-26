// node scripts/play.mjs arcade-urchin-hunt --file src/features/arcade-urchin-hunt/edges.play.mjs --w 360 --h 640
// What the main scenario has no room for: a short phone, a pool the tide takes, one daily dip for two.
export const timeout = 420;

const board = (page) => page.getByTestId('uh-board');
const num = async (page, name) => Number(await board(page).getAttribute(`data-${name}`));
async function spot(page, cell) {
  const box = await board(page).boundingBox();
  const [x, y, size, cols] = await Promise.all(['x', 'y', 'cell', 'cols'].map((n) => num(page, n)));
  return { x: box.x + x + ((cell % cols) + 0.5) * size, y: box.y + y + (Math.floor(cell / cols) + 0.5) * size, size };
}
async function tap(page, cell) {
  const { x, y } = await spot(page, cell);
  await page.touchscreen.tap(x, y);
}
const poolUrchins = (page) => page.evaluate(async () => {
  const [{ db }, { boardFor }, { SPECS }] = await Promise.all([
    import('/src/core/sdk/index.ts'),
    import('/src/features/arcade-urchin-hunt/logic/layout.ts'),
    import('/src/features/arcade-urchin-hunt/logic/spec.ts'),
  ]);
  const id = location.pathname.split('/').pop();
  const { size, seed, first, gen } = db.get('arcade-urchin-hunt.pools', id).data;
  const { layout } = boardFor(SPECS[size], seed, first, gen);
  return { id, urchins: [...layout.keys()].filter((c) => layout[c]) };
});
const paid = (page, pool) => page.evaluate(async (id) => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load('core.grants');
  return db.list('core.grants').filter((d) => `${d.id} ${JSON.stringify(d.data)}`.includes(id)).length;
}, pool);
const today = (page) => page.evaluate(async () => (await import('/src/core/services/index.ts')).day.today());

export default async function ({ a, b, pair, shot, step, expect, open, goto }) {
  await step('the hunt on a short phone: every row lies above the toolbar', async () => {
    await open(a, '/hunt');
    await a.getByRole('button', { name: 'New game' }).tap();
    await a.getByRole('button', { name: `Hunt with ${pair.b.name}` }).tap();
    await expect(board(a)).toBeVisible();
    await expect.poll(() => num(a, 'open')).toBeGreaterThan(7);
    await goto(b, new URL(a.url()).pathname);
    await expect(board(b)).toBeVisible();
    await expect.poll(() => num(b, 'open')).toBeGreaterThan(7);
    await expect(b.getByTestId('match-banner')).toContainText('Your dip.');
    await b.waitForTimeout(500);
    const clear = async (page) => {
      const last = await spot(page, 119);
      return (await page.getByTestId('uh-sonar').boundingBox()).y - (last.y + last.size / 2);
    };
    expect(await clear(b)).toBeGreaterThanOrEqual(0);
    await shot('hunt-short');
    // Whoever waits also has the match kit's wave button below the board: a scroll beside the board brings the last rows up.
    await a.mouse.move(10, 400);
    await a.mouse.wheel(0, 400);
    await expect.poll(() => clear(a)).toBeGreaterThanOrEqual(0);
  });

  await step('three ouches: the tide comes in for both, kindly, and pays nothing', async () => {
    await open(a, '/pool/new/s');
    await expect(board(a)).toBeVisible();
    await tap(a, 35);
    await expect(a).toHaveURL(/\/pool\/(?!new)/);
    await expect.poll(() => num(a, 'open')).toBeGreaterThan(3);
    const { id, urchins } = await poolUrchins(a);
    await open(b, `/pool/${id}`);
    await expect.poll(() => num(b, 'open')).toBeGreaterThan(3);
    for (let i = 0; i < 3; i++) {
      await tap(i === 1 ? b : a, urchins[i]);
      await expect.poll(() => num(a, 'ouch')).toBe(i + 1);
      await expect.poll(() => num(b, 'ouch')).toBe(i + 1);
    }
    for (const phone of [a, b]) {
      await expect(phone.getByTestId('uh-end')).toHaveAttribute('data-outcome', 'washed', { timeout: 10_000 });
      await expect(phone.getByTestId('uh-end')).toHaveAttribute('data-settled', 'true', { timeout: 15_000 });
    }
    await a.waitForTimeout(1200);
    await shot('pool-washed');
    expect(await paid(a, id)).toBe(0);
    expect(await paid(b, id)).toBe(0);
  });

  await step('today’s dip is the same water for both, and is spent once', async () => {
    const day = await today(a);
    for (const phone of [a, b]) {
      await open(phone, `/?daily=${day}`);
      await expect(phone.getByText('Today’s dip')).toBeVisible();
      await phone.getByTestId('uh-go').tap();
      await expect.poll(() => num(phone, 'open')).toBeGreaterThan(3);
    }
    expect(await num(a, 'open')).toBe(await num(b, 'open'));
    await a.waitForTimeout(600);
    await shot('daily-both');
    for (let cell = 0; cell < 100; cell++) {
      if ((await board(a).count()) === 0 || (await board(a).getAttribute('data-ending'))) break;
      await tap(a, cell);
      await a.waitForTimeout(40);
    }
    await expect(a.getByTestId('ak-results')).toBeVisible({ timeout: 10_000 });
    await a.waitForTimeout(900);
    await shot('daily-results', { only: 'a' });
    await open(a, `/?daily=${day}`);
    await expect(a.getByRole('button', { name: 'Back' }).first()).toBeVisible();
    await a.waitForTimeout(1500);
    await expect(a.getByTestId('uh-go')).toHaveCount(0);
    await shot('daily-spent', { only: 'a' });
  });
}
