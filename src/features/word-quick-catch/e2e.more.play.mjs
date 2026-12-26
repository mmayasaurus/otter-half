// The other half of Quick Catch: Same Net without a clock, a category of our own, keepers and the feed, a clock that runs
// out while nobody looks, letting a cast go, and practice.
export const timeout = 720;

export default async function ({ a, b, pair, shot, step, expect, reload, open, goto }) {
  const nameB = pair.b.name;
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const field = (page) => page.getByRole('textbox');
  const slow = { timeout: 30_000 };
  const letterOf = async (page) => {
    const tile = page.locator('[data-letter]').first();
    await expect(tile).toBeVisible(slow);
    return (await tile.getAttribute('data-letter')).toUpperCase();
  };
  const type = async (page, answers) => {
    for (const answer of answers) {
      await field(page).fill(answer);
      await field(page).press('Enter');
    }
  };
  const lobby = (page) => open(page, 'word-quick-catch');
  const cast = async (page, style, clock) => {
    await button(page, 'Cast a new game').tap(slow);
    await page.getByRole('radio', { name: style }).tap(slow);
    await page.getByRole('radio', { name: clock }).tap();
    await button(page, 'Cast').tap();
    await page.waitForURL(/\/g\/[^/]+$/, slow);
  };

  await step('a category of our own reaches both phones', async () => {
    for (const page of [a, b]) await button(page, 'Got it').tap(slow);
    await a.getByText('Categories', { exact: true }).tap();
    await field(a).fill('A noise the boiler makes');
    await button(a, 'Add').tap();
    await expect(a.getByText('A noise the boiler makes')).toBeVisible();
    await field(a).fill('a noise the BOILER makes');
    await button(a, 'Add').tap();
    await expect(a.getByText('Already in your pack.')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('categories');
    await b.getByText('Categories', { exact: true }).tap();
    await expect(b.getByText('A noise the boiler makes')).toBeVisible(slow);
    await b.getByRole('switch', { name: 'Use "A noise the boiler makes"' }).tap();
    await expect(a.getByRole('switch', { name: 'Use "A noise the boiler makes"' })).not.toBeChecked(slow);
    await b.getByRole('switch', { name: 'Use "A noise the boiler makes"' }).tap();
    await expect(a.getByRole('switch', { name: 'Use "A noise the boiler makes"' })).toBeChecked(slow);
  });

  let start;
  let clash;
  await step('a round runs out of clock with nobody there', async () => {
    await lobby(a);
    await cast(a, 'Clash', '75 s');
    clash = new URL(a.url()).pathname;
    await button(a, 'Play round 1').tap();
    await button(a, 'Start').tap();
    start = Date.now();
    const L = await letterOf(a);
    await type(a, [`${L}ean`, `${L}olly`]);
    await goto(a, '/');
    await a.getByText('Your round is waiting').scrollIntoViewIfNeeded(slow);
    await shot('home-card');
  });

  await step('Same Net, no clock: B writes what A writes', async () => {
    await lobby(b);
    await cast(b, 'Same Net', 'No clock');
    const words = ['ark', 'oil', 'ump', 'ink', 'eel', 'yak'];
    for (let n = 1; n <= 3; n++) {
      await button(b, n === 1 ? 'Play round 1' : `Play round ${n} now`).first().tap(slow);
      if (n === 1) await expect(b.getByText('No clock this cast.')).toBeVisible();
      await button(b, 'Start').tap(slow);
      const L = await letterOf(b);
      await expect(button(b, 'Done')).toBeVisible();
      if (n === 1) await shot('playing-calm');
      await type(b, words.map((w) => L + w));
      if (n === 1) await button(b, 'Done').tap();
      else await button(b, 'Reel in').tap();
      await expect(b.getByText('Write a category of your own')).toBeVisible(slow);
    }
    await b.waitForTimeout(500);
    await shot('all-sealed');
  });

  await step('the forgotten round was handed in, once, with its draft', async () => {
    await a.waitForTimeout(Math.max(0, 80_000 - (Date.now() - start)));
    await lobby(a);
    await goto(a, `${clash}/r/1`);
    await expect(a.getByText(/ean$/)).toBeVisible(slow);
    await expect(a.getByText('Slipped away')).toHaveCount(4);
    await expect(a.getByText(/ran out|time's up/i)).toHaveCount(0);
  });

  await step('A lets that cast go', async () => {
    await a.getByRole('button', { name: 'Back', exact: true }).tap();
    await button(a, 'Cast options').tap(slow);
    await a.getByRole('menuitem', { name: 'Let this cast go' }).tap();
    await expect(a.getByText('Nobody scores and it leaves your list.')).toBeVisible();
    await shot('let-go');
    await button(a, 'Let it go').tap();
    await expect(a.getByText('Off it drifts.')).toBeVisible(slow);
    await expect(a.getByText('Clash', { exact: true })).toHaveCount(0);
  });

  /** Opens the curtain and takes everything as it comes. */
  const judge = async (page) => {
    await expect(page.getByText('Both nets are on deck.')).toBeVisible(slow);
    await button(page, 'Done').tap(slow);
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByText(`Category ${i} of 6`)).toBeVisible(slow);
      await page.getByRole('button', { name: /^(Accept .*|Next|Finish)$/ }).tap();
    }
    await button(page, 'Lock in verdicts').tap();
  };

  await step('A answers the Same Net cast with twelve matches', async () => {
    const same = ['ark', 'oil', 'ump', 'ink', 'eel', 'yak'];
    const apart = ['wind', 'rook', 'hush', 'tern', 'quay', 'nook'];
    for (let n = 1; n <= 3; n++) {
      await button(a, `Play round ${n}`).first().tap(slow);
      await button(a, 'Start').tap(slow);
      const L = await letterOf(a);
      await type(a, (n === 3 ? apart : same).map((w) => L + w));
      await button(a, 'Reel in').tap();
      await judge(a);
    }
    await expect(a.getByText(`${nameB} hasn't judged yours yet.`, { exact: false })).toBeVisible(slow);
    await lobby(b);
    for (let n = 1; n <= 3; n++) {
      await button(b, `Reveal round ${n}`).tap(slow);
      await judge(b);
    }
  });

  await step('one tide for both of them', async () => {
    for (const page of [a, b]) {
      await button(page, 'Weigh the catch').tap({ timeout: 45_000 });
      await expect(page.getByText('12 of 18 in the same net')).toBeVisible(slow);
      await expect(page.getByText('Same current')).toBeVisible(slow);
      await expect(page.getByText('84 points between you')).toBeVisible();
    }
    await a.waitForTimeout(2000);
    await shot('finale-net');
  });

  await step('a keeper goes to the wall and to the feed, once', async () => {
    await a.getByText('Round 3', { exact: true }).tap();
    await a.getByRole('button', { name: /^Keep my .*wind$/ }).tap(slow);
    await goto(b, '/f/word-quick-catch/keepers');
    await expect(b.getByText(/wind$/)).toBeVisible(slow);
    await button(b, 'Post to feed').tap();
    await expect(b.getByText('On the feed').first()).toBeVisible(slow);
    await expect(button(b, 'Post to feed')).toHaveCount(0);
    await shot('keepers');
    await goto(a, '/activity');
    await expect(a.getByText(/wind/)).toHaveCount(1, slow);
  });

  await step('practice is mine alone', async () => {
    await goto(b, '/f/word-quick-catch/practice');
    await button(b, 'Start').tap(slow);
    const L = await letterOf(b);
    await type(b, [`${L}oat ${L}ox`, `${L}ean`, 'Zzz']);
    await button(b, 'Reel in').tap();
    await b.getByRole('button', { name: 'Reel in', exact: true }).last().tap();
    await expect(b.getByText('Be your own judge. Keep what deserves keeping.')).toBeVisible(slow);
    await b.getByRole('switch', { name: `Keep ${L}ean` }).tap();
    await b.waitForTimeout(400);
    await shot('practice');
    await button(b, 'Another round').tap();
    await expect(b.getByText('Best so far: 2')).toBeVisible();
    await reload(b);
    await expect(b.getByText('Best so far: 2')).toBeVisible(slow);
  });
}
