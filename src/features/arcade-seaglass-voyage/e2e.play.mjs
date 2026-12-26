// node scripts/play.mjs arcade-seaglass-voyage
// Spec acceptance item 20: clear, open for both, pair, lend a board, watch the replay, take it back, Tide 15.
export const timeout = 420;

/** Play levels the way a finger would, trying again with a fresh board until one is cleared. */
export async function clearLevel(page, n, expect) {
  for (let tries = 0; tries < 25; tries++) {
    await page.evaluate(() => window.__sgv.autoplay());
    const outro = page.getByTestId('sgv-outro');
    const out = page.getByTestId('sgv-out');
    await expect(outro.or(out)).toBeVisible({ timeout: 20_000 });
    if (await outro.isVisible()) return tries + 1;
    await page.getByRole('button', { name: 'Dip again' }).click();
    await expect(out).toBeHidden();
    await expect(page.getByTestId('sg-board')).toBeVisible();
  }
  throw new Error(`Level ${n} was not cleared in 25 boards`);
}
export const peek = (page) => page.evaluate(() => window.__sgv.peek());

/** Documents of one collection as the server gives them to this partner. */
export const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

export default async function play({ a, b, pair, shot, step, expect, open, reload, ready, log }) {
  await step('A opens the lobby, then the chart', async () => {
    await open(a);
    await ready(a);
    await expect(a.getByTestId('sgv-strip')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Sail on · Level 1' })).toBeVisible();
    await shot('01-lobby');
    await a.getByRole('button', { name: /^Open the chart/ }).click();
    await expect(a.getByTestId('sgv-node-1')).toBeVisible();
    await expect(a.getByTestId('sgv-node-1')).toHaveAttribute('data-state', 'next');
    await shot('02-chart-new');
  });

  await step('a level that is not open yet stays closed', async () => {
    await a.getByTestId('sgv-node-2').click();
    await expect(a.getByText('Clear Level 1 first. Either of you will do.')).toBeVisible();
    await open(a, '/level/9');
    await expect(a.getByTestId('sgv-chart')).toBeVisible({ timeout: 10_000 });
  });

  await step('A reads the intro and dips in', async () => {
    await a.getByRole('button', { name: 'Sail on · Level 1' }).click();
    await expect(a.getByTestId('sgv-intro')).toBeVisible();
    await shot('03-intro');
    await a.getByRole('button', { name: 'Dip in' }).click();
    await expect(a.getByTestId('sgv-play')).toBeVisible();
    await expect(a.getByTestId('sg-board')).toBeVisible();
    await a.waitForTimeout(600);
    await shot('04-play');
  });

  await step('a reload in the middle of a level comes back to the same board', async () => {
    await a.evaluate(() => window.__sgv.autoplay(1));
    const before = await peek(a);
    await a.getByTestId('ak-pause').click();
    await a.waitForTimeout(300);
    await shot('05-pause');
    await reload(a);
    await expect(a.getByTestId('sgv-play')).toBeVisible({ timeout: 15_000 });
    const after = await peek(a);
    expect(after).toEqual(before);
  });

  await step('A clears Level 1 and it opens the next for both', async () => {
    log(`cleared on board ${await clearLevel(a, 1, expect)}`);
    await expect(a.getByText('Level 2 is open for you both.')).toBeVisible();
    await a.waitForTimeout(1600);
    await shot('06-outro');
    await open(b, '/map');
    await expect(b.getByTestId('sgv-node-2')).toHaveAttribute('data-state', 'next', { timeout: 10_000 });
    await b.waitForTimeout(500);
    await shot('07-partner-chart');
  });

  await step('B clears Level 1 too: a gold pin and one Pearl', async () => {
    await b.getByTestId('sgv-node-1').click();
    await expect(b.getByTestId('sgv-intro')).toBeVisible();
    await b.getByRole('button', { name: 'Dip in' }).click();
    await expect(b.getByTestId('sg-board')).toBeVisible();
    await clearLevel(b, 1, expect);
    await expect(b.getByText('Paired! You have both cleared this one.')).toBeVisible();
    await b.waitForTimeout(2200);
    await shot('08-paired');
    await expect.poll(async () => (await docsOf(b, pair.b.token, 'core.wallet'))[0]?.data.pearls ?? 0).toBe(1);
    await a.getByRole('button', { name: 'Chart', exact: true }).click();
    await expect(a.getByTestId('sgv-node-1')).toHaveAttribute('data-paired', 'true');
    await a.waitForTimeout(1500);
    await shot('09-chart-paired');
  });

  let sent;
  await step('A starts Level 2, makes a move and asks for a paw', async () => {
    await a.getByRole('button', { name: 'Sail on · Level 2' }).click();
    await a.getByRole('button', { name: 'Dip in' }).click();
    await expect(a.getByTestId('sg-board')).toBeVisible();
    await a.evaluate(() => window.__sgv.autoplay(1));
    sent = await peek(a);
    await a.getByTestId('ak-pause').click();
    await a.getByText('Ask for a paw…').click();
    await expect(a.getByTestId('sgv-rescue-sheet')).toBeVisible();
    await a.getByRole('button', { name: 'Fresh eyes, please.' }).click();
    await a.waitForTimeout(400);
    await shot('10-rescue-sheet');
    await a.getByRole('button', { name: 'Send the board' }).click();
    await expect(a.getByTestId('sgv-moored')).toBeVisible();
    await a.waitForTimeout(2200);
    await shot('11-moored');
  });

  await step('B finds the board waiting and makes three free moves', async () => {
    await open(b);
    const row = b.getByTestId('sgv-boards').getByText(/needs a paw · Level 2/);
    await expect(row).toBeVisible({ timeout: 10_000 });
    await shot('12-board-waiting');
    await row.click();
    await expect(b.getByTestId('sgv-helper')).toBeVisible();
    await expect(b.getByText('Fresh eyes, please.')).toBeVisible();
    await b.waitForTimeout(500);
    await shot('13-helper');
    await b.evaluate(() => window.__sgv.autoplay(1));
    expect((await peek(b)).movesLeft).toBe(sent.movesLeft);
    await expect(b.getByTestId('sgv-pips')).toHaveAttribute('data-left', '2');
    await b.waitForTimeout(500);
    await reload(b);
    await expect(b.getByTestId('sgv-pips')).toHaveAttribute('data-left', '2', { timeout: 15_000 });
    await b.evaluate(() => window.__sgv.autoplay(2));
    await expect(b.getByTestId('sgv-send-back')).toBeVisible();
    await b.getByRole('button', { name: 'Go get it.' }).click();
    await shot('14-send-back');
    await b.getByTestId('sgv-send-back').getByRole('button', { name: 'Send it back' }).click();
    await expect(b.getByTestId('ak-lobby')).toBeVisible();
  });

  await step('A watches the replay and takes it from there with the same moves', async () => {
    await open(a);
    const row = a.getByTestId('sgv-boards').getByText(/took the wheel on your Level 2 board/);
    await expect(row).toBeVisible({ timeout: 10_000 });
    await row.click();
    await expect(a.getByTestId('sgv-replay')).toBeVisible();
    await expect(a.getByText('Go get it.')).toBeVisible();
    await a.waitForTimeout(900);
    await shot('15-replay-paw');
    await expect(a.getByTestId('sgv-replay')).toHaveAttribute('data-over', 'true', { timeout: 30_000 });
    await shot('16-replay-end');
    const helperWon = await a.getByText('The stars are yours.').isVisible();
    if (!helperWon) await expect(a.getByTestId('sgv-replay-moves')).toHaveAttribute('data-moves', String(sent.movesLeft));
    await a.getByRole('button', { name: 'Take it from here' }).click();
    if (helperWon) await expect(a.getByTestId('sgv-outro')).toBeVisible();
    else {
      await expect(a.getByTestId('sgv-play')).toBeVisible();
      expect((await peek(a)).movesLeft).toBe(sent.movesLeft);
    }
  });

  await step('A plays fifteen moves of Tide 15 to the results', async () => {
    await open(a, '/tide');
    await expect(a.getByTestId('sgv-tide')).toBeVisible({ timeout: 10_000 });
    await a.evaluate(() => window.__sgv.autoplay(5));
    await shot('17-tide');
    expect((await peek(a)).movesLeft).toBe(10);
    await a.evaluate(() => window.__sgv.autoplay());
    await expect(a.getByTestId('ak-results')).toBeVisible({ timeout: 15_000 });
    await a.waitForTimeout(1500);
    await shot('18-tide-results');
  });
}
