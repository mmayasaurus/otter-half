// node scripts/play.mjs arcade-sand-sketches
// Two phones: a picture alone (with a reload), a shared grid (live, crossing strokes, offline, completion),
// a drawn gift with a repair, Half the Clues with a ping, and a timed Tide Pattern sent on sealed and answered.
export const timeout = 900;

export default async function ({ a, b, pair, shot, step, expect, reload, baseUrl }) {
  const ROOT = '/f/arcade-sand-sketches';
  const open = async (page, sub = '/') => { await page.goto(`${baseUrl}${ROOT}${sub}`); };
  const id = (page, name) => page.getByTestId(name);
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const seam = (page) => page.waitForFunction(() => typeof window.__ss?.fill === 'function');
  const fill = async (page, leave = 0) => { await seam(page); await page.evaluate((n) => window.__ss.fill({ leave: n }), leave); };
  const progress = (page) => id(page, 'ss-progress');
  /** Drags across grains with real pointer events. */
  const drag = async (page, from, to) => {
    const grid = id(page, 'ss-grid');
    const box = await grid.boundingBox();
    const size = Number(await grid.getAttribute('data-size'));
    const at = ([row, col]) => [box.x + ((col + 0.5) * box.width) / size, box.y + ((row + 0.5) * box.height) / size];
    await page.mouse.move(...at(from));
    await page.mouse.down();
    await page.mouse.move(...at(to), { steps: 6 });
    await page.mouse.up();
  };

  await step('the lobby offers the first picture', async () => {
    await Promise.all([open(a), open(b)]);
    await expect(id(a, 'ss-main')).toHaveText('Next sketch · Pebbles 1', { timeout: 60_000 });
    await expect(id(a, 'ss-shore')).toHaveCount(0);
  });
  await shot('lobby');

  // ---------------------------------------------------------------- alone
  await step('A traces, undoes, and finds the grid again after a reload', async () => {
    await open(a, '/play/pebbles-02');
    await expect(id(a, 'ss-grid')).toBeVisible();
    await drag(a, [2, 0], [2, 2]);
    await expect(progress(a)).toHaveText(/^3 of/);
    await button(a, 'Undo').tap();
    await expect(progress(a)).toHaveText(/^0 of/);
    await button(a, 'Redo').tap();
    await expect(progress(a)).toHaveText(/^3 of/);
    await shot('solo');
    await reload(a);
    await expect(progress(a)).toHaveText(/^3 of/);
  });
  await step('uncovering it shows its colours and its name', async () => {
    await open(a, '/play/pebbles-01');
    await fill(a);
    await expect(id(a, 'ss-title')).toBeVisible();
    await expect(id(a, 'ss-grants')).toContainText('3');
    await shot('uncovered');
    await button(a, 'Sketchbook').tap();
    await expect(id(a, 'ss-tile-pebbles-01')).toHaveAttribute('data-state', 'solved');
  });
  await step('B sees a dot on that tile, never the picture', async () => {
    await open(b, '/pack');
    await expect(id(b, 'ss-tile-pebbles-01')).toHaveAttribute('data-state', 'new');
    await expect(id(b, 'ss-tile-pebbles-01')).toHaveAttribute('aria-label', new RegExp(`${pair.a.name} has uncovered it`));
  });
  await shot('sketchbook');

  // ---------------------------------------------------------------- one grid, two phones
  const BOARD = '/board/s.p-shelf-04';
  await step('A opens a sketch for two and B finds it on the shore', async () => {
    await id(a, 'ss-tile-shelf-04').tap();
    await shot('picture sheet');
    await button(a, 'Sketch it together').tap();
    await expect(id(a, 'ss-grid')).toBeVisible();
    await open(b);
    await expect(id(b, 'ss-main')).toHaveText('Back to our sketch');
    await expect(id(b, 'ss-board-s.p-shelf-04')).toBeVisible();
    await id(b, 'ss-main').tap();
    await expect(a.getByText(`${pair.b.name} is here`)).toBeVisible();
    await expect(b.getByText(`${pair.a.name} is here`)).toBeVisible();
  });
  await step('strokes made at the same moment both survive, live', async () => {
    await Promise.all([drag(a, [0, 0], [0, 2]), drag(b, [7, 5], [7, 7])]);
    await expect(progress(a)).toHaveText(/^6 of/, { timeout: 4000 });
    await expect(progress(b)).toHaveText(/^6 of/, { timeout: 4000 });
    await shot('shared');
  });
  await step('undo takes back my own stroke only', async () => {
    await button(b, 'Undo').tap();
    await expect(progress(a)).toHaveText(/^3 of/);
    await button(a, 'Undo').tap();
    await expect(progress(b)).toHaveText(/^0 of/);
  });
  await step('strokes made offline join in afterwards', async () => {
    await a.context().setOffline(true);
    await drag(a, [1, 0], [1, 2]);
    await expect(progress(a)).toHaveText(/^3 of/);
    await drag(b, [6, 4], [6, 5]);
    await expect(progress(b)).toHaveText(/^2 of/);
    await a.context().setOffline(false);
    await expect(progress(a)).toHaveText(/^5 of/, { timeout: 30_000 });
    await expect(progress(b)).toHaveText(/^5 of/, { timeout: 30_000 });
    await button(a, 'Undo').tap();
    await button(b, 'Undo').tap();
    await expect(progress(a)).toHaveText(/^0 of/);
    await expect(progress(b)).toHaveText(/^0 of/);
  });
  await step('the last grain uncovers it on both phones', async () => {
    await fill(a, 12);
    await expect.poll(() => progress(b).innerText()).not.toMatch(/^0 of/);
    await shot('shared, both hands');
    await fill(b);
    await Promise.all([a, b].map((page) => expect(id(page, 'ss-title')).toBeVisible()));
    await Promise.all([a, b].map((page) => expect(id(page, 'ss-grants')).toBeVisible()));
    await button(a, 'See our paw prints').tap();
    await shot('shared, uncovered');
    await button(b, 'Gallery').tap();
    await id(b, 'ss-gallery').getByRole('button').first().tap();
    await expect(b.getByText('Uncovered together')).toBeVisible();
    await button(b, 'See our paw prints').tap();
    await shot('paw prints');
  });

  // ---------------------------------------------------------------- a gift
  await step('A draws something unfair and takes the gentlest fix', async () => {
    await open(a, '/draw');
    await expect(id(a, 'ss-fair')).toHaveAttribute('data-kind', 'thin');
    await a.waitForFunction(() => typeof window.__ss?.draw === 'function');
    // Two loose grains that could swap places: nobody could tell which way round they go.
    await a.evaluate(() => window.__ss.draw([
      '..........', '..1.......', '..........', '.......1..', '..........', '...6666...', '..666666..', '..666666..', '...6666...', '..........',
    ]));
    await expect(id(a, 'ss-fair')).toHaveAttribute('data-kind', 'stuck');
    await expect(button(a, 'Wrap it')).toBeDisabled();
    await shot('editor');
    await button(a, 'See fixes').tap();
    await expect(a.getByTestId(/^ss-fix-/).first()).toBeVisible({ timeout: 15_000 });
    await shot('fixes');
    await a.getByTestId(/^ss-fix-/).first().tap();
    await expect(id(a, 'ss-fair')).toHaveAttribute('data-kind', 'fair');
  });
  await step('the draft survives a reload, and B cannot see it', async () => {
    await reload(a);
    await expect(id(a, 'ss-fair')).toHaveAttribute('data-kind', 'fair');
    await open(b);
    await expect(id(b, 'ss-main')).toBeVisible();
    await expect(id(b, 'ss-shore')).toHaveCount(0);
  });
  await step('A wraps it with a title and a note', async () => {
    await button(a, 'Wrap it').tap();
    await a.getByLabel(/^Title/).fill('Four lost buttons');
    await a.getByLabel(/^Note/).fill('Found these under the sofa.\nThe big one is yours.');
    await a.getByRole('radio', { name: 'star net' }).tap();
    await shot('wrap');
    await button(a, `Send to ${pair.b.name}`).tap();
    await expect(id(a, 'ss-shore')).toContainText('is still wrapped', { timeout: 15_000 });
  });
  await step('B gets a parcel that gives nothing away', async () => {
    await expect(id(b, 'ss-main')).toHaveText(`Unwrap ${pair.a.name}'s sketch`);
    await shot('on the shore');
    await id(b, 'ss-main').tap();
    await expect(id(b, 'ss-parcel')).toBeVisible();
    await expect(b.getByText('Four lost buttons')).toHaveCount(0);
    await shot('parcel');
    await button(b, 'Unwrap').first().tap();
    await expect(id(b, 'ss-grid')).toBeVisible();
  });
  await step('B leaves halfway, comes back and uncovers it', async () => {
    await fill(b, 6);
    const half = await progress(b).innerText();
    await b.waitForTimeout(2500); // private work is written at most every two seconds, and a reload is the hardest way to leave
    await reload(b);
    await expect(progress(b)).toHaveText(half);
    await fill(b);
    await expect(id(b, 'ss-title')).toHaveText('Four lost buttons');
    await expect(id(b, 'ss-note')).toContainText('The big one is yours.');
    await shot('gift uncovered');
    await b.getByLabel(/^Say something back/).fill('Keeping the big one');
    await button(b, 'Send').tap();
    await expect(id(b, 'ss-reply')).toContainText('Keeping the big one');
  });
  await step('A sees it was uncovered, with the reply', async () => {
    await open(a, '/gallery');
    await button(a, /^Four lost buttons/).tap();
    await expect(id(a, 'ss-reply')).toContainText('Keeping the big one');
    await shot('gift in the gallery');
  });

  // ---------------------------------------------------------------- half the clues
  await step('Half the Clues: each phone holds one side, and a ping crosses over', async () => {
    await open(a, '/together?split=1');
    await button(a, 'Surprise pattern').tap();
    await button(a, 'Start it').tap();
    await expect(id(a, 'ss-split')).toContainText('You hold the rows');
    await open(b);
    await expect(id(b, 'ss-main')).toHaveText('Back to our sketch');
    await id(b, 'ss-main').tap();
    await expect(id(b, 'ss-split')).toContainText('You hold the columns');
    await expect(a.getByText(`${pair.b.name} is here`)).toBeVisible();
    await a.getByRole('button', { name: /^Row 3, clue/ }).tap();
    await button(a, /Look here/).tap();
    await expect(id(b, 'ss-ping')).toBeVisible({ timeout: 2000 });
    await shot('half the clues');
    await fill(a, 8);
    await fill(b);
    await Promise.all([a, b].map((page) => expect(id(page, 'ss-title')).toHaveText('Tide pattern')));
  });

  // ---------------------------------------------------------------- against the clock
  await step('Tide Pattern: covered until the first tap, and whenever it is paused', async () => {
    await open(a, '/pattern');
    await expect(id(a, 'ss-cover')).toBeVisible();
    await expect(id(a, 'ss-grid')).toBeHidden();
    await shot('covered');
    await id(a, 'ss-cover').tap();
    await expect(id(a, 'ss-grid')).toBeVisible();
    await fill(a, 10);
    await id(a, 'ak-pause').tap();
    await expect(id(a, 'ss-grid')).toBeHidden();
    await shot('paused');
    await reload(a);
    await expect(id(a, 'ss-cover')).toContainText('so far');
    await id(a, 'ss-cover').tap();
    await fill(a);
    await expect(id(a, 'ak-results')).toBeVisible();
    await expect(id(a, 'ss-pattern-card')).toBeVisible();
    await shot('results');
  });
  await step('A seals the same pattern for B, and neither sees a time until both have uncovered it', async () => {
    await expect(id(a, 'ak-challenge')).toHaveCount(0);
    await id(a, 'ss-seal').tap();
    await expect(id(a, 'ss-sealed')).toContainText(pair.b.name);
    await open(b);
    await expect(id(b, 'ak-challenges')).toBeVisible({ timeout: 15_000 });
    await shot('sealed');
    await id(b, 'ak-challenges').getByRole('button').first().tap();
    await expect(id(b, 'ss-cover')).toBeVisible({ timeout: 15_000 });
    await shot('sealed dip');
    await id(b, 'ss-cover').tap();
    await fill(b);
    await expect(id(b, 'ak-results')).toBeVisible();
    await expect(id(b, 'ss-seal')).toHaveCount(0);
    await shot('sealed, both in');
  });
  await step('dipping again starts at once', async () => {
    await id(a, 'ak-retry').tap();
    await expect(id(a, 'ss-cover')).toBeVisible({ timeout: 1000 });
  });
}
