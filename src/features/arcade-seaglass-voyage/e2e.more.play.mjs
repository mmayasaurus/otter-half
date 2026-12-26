// node scripts/play.mjs arcade-seaglass-voyage --file src/features/arcade-seaglass-voyage/e2e.more.play.mjs
// What the main scenario leaves out: clearing without a connection, taking a lent board back early, passing a level,
// starting over a saved board, the Open Sea, a Tide 15 challenge and the free dip after it, and a board that came back late.
import { clearLevel, docsOf, peek } from './e2e.play.mjs';

export const timeout = 880;
export const allowErrors = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to load resource/];

const ID = 'arcade-seaglass-voyage';
const FUN = 'Dip again, just for fun';
const path = (page) => new URL(page.url()).pathname.replace(`/f/${ID}`, '') || '/';

export default async function more({ a, b, pair, shot, step, expect, open }) {
  const inbox = async (page, who, part) => (await docsOf(page, pair[who].token, 'core.inbox'))
    .filter((d) => d.data.to === pair[who].memberId && d.data.key?.includes(part)).length;

  await step('A clears Level 1 without a connection, and the next level opens at once', async () => {
    await open(b, '/map');
    await expect(b.getByTestId('sgv-node-1')).toHaveAttribute('data-state', 'next');
    await open(a, '/level/1');
    await a.getByRole('button', { name: 'Dip in' }).click();
    await expect(a.getByTestId('sg-board')).toBeVisible();
    await a.context().setOffline(true);
    await clearLevel(a, 1, expect);
    await expect(a.getByText('Level 2 is open for you both.')).toBeVisible();
    await shot('offline-outro');
    await a.getByRole('button', { name: 'Next level' }).click();
    await expect(a.getByTestId('sgv-intro')).toBeVisible();
    await a.context().setOffline(false);
    await expect(b.getByTestId('sgv-node-2')).toHaveAttribute('data-state', 'next', { timeout: 60_000 });
  });

  await step('A lends a board and takes it back before B gets to it', async () => {
    await a.getByRole('button', { name: 'Dip in' }).click();
    await expect(a.getByTestId('sg-board')).toBeVisible();
    await a.evaluate(() => window.__sgv.nudge());
    const sent = await peek(a);
    await a.getByTestId('ak-pause').click();
    await a.getByText('Ask for a paw…').click();
    await a.getByRole('button', { name: 'Send the board' }).click();
    await expect(a.getByTestId('sgv-moored')).toBeVisible();
    await open(b);
    await expect(b.getByTestId('sgv-boards').getByText(/needs a paw · Level 2/)).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => inbox(b, 'b', 'wheel')).toBe(1);
    await a.getByRole('button', { name: 'Play it myself instead' }).click();
    await expect(a.getByTestId('sgv-play')).toBeVisible();
    expect(await peek(a)).toEqual(sent);
    await expect(b.getByTestId('sgv-boards')).toBeHidden();
    await expect.poll(() => inbox(b, 'b', 'wheel')).toBe(0);
  });

  await step('A passes the level, B clears it, and A hears about it once', async () => {
    await a.getByTestId('ak-pause').click();
    await a.getByText('Ask for a paw…').click();
    await a.getByRole('button', { name: 'Pass it over' }).click();
    const row = b.getByTestId('sgv-boards').getByText(/passed Level 2 to you/);
    await expect(row).toBeVisible({ timeout: 20_000 });
    await open(b, '/map');
    await expect(b.getByRole('button', { name: /Level 2\..*passed this one to you/ })).toBeVisible();
    await shot('passed');
    await b.getByTestId('sgv-node-2').click();
    await expect(b.getByText(/passed this one to you/)).toBeVisible();
    await b.getByRole('button', { name: 'Dip in' }).click();
    await expect(b.getByTestId('sg-board')).toBeVisible();
    await clearLevel(b, 2, expect);
    await expect.poll(() => inbox(a, 'a', 'pass-done')).toBe(1);
    await expect.poll(() => inbox(b, 'b', 'pass')).toBe(0);
  });

  await step('starting another level over a begun board asks first', async () => {
    for (let i = 0; i < 3; i++) await a.evaluate(() => window.__sgv.nudge());
    // The page goes away right after a move, without a pause: nothing may be missing from the board that was saved.
    const last = await peek(a);
    expect(last.status).toBe('playing');
    await open(a, '/level/2?play=1');
    await expect(a.getByTestId('sg-board')).toBeVisible({ timeout: 20_000 });
    expect(await peek(a)).toEqual(last);
    await open(a, '/level/3');
    await a.getByRole('button', { name: 'Dip in' }).click();
    await expect(a.getByText('Starting Level 3 replaces your saved Level 2 board.')).toBeVisible();
    await shot('replace-board');
    await a.getByRole('button', { name: 'Keep it' }).click();
    await expect(a.getByTestId('sgv-intro')).toBeVisible();
  });

  await step('past the last island the Open Sea is the same on both phones', async () => {
    const res = await a.evaluate(async ([t, coll]) => {
      const r = await fetch('/api/docs/batch', {
        method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ id: `sgv-e2e-${Date.now()}`, ops: [{ op: 'set', coll, id: 'chart', data: { v: 1, furthest: 121, paired: 0, chapters: 10 } }] }),
      });
      return { status: r.status, text: await r.text() };
    }, [pair.a.token, `${ID}.map`]);
    expect(res.status, res.text).toBe(200);
    await open(a, '/map');
    await expect(a.getByTestId('sgv-node-121')).toHaveAttribute('data-state', 'next', { timeout: 20_000 });
    await expect(a.getByTestId('sgv-node-121')).toBeInViewport();
    await a.getByRole('button', { name: 'Onward' }).click({ timeout: 15_000 });
    await expect(a.getByTestId('sgv-chapter-card')).toBeHidden();
    await Promise.all([open(b, '/level/121'), a.getByTestId('sgv-node-121').click()]);
    const goals = (page) => page.getByTestId('sgv-intro').getByTestId('sg-objectives').innerText();
    for (const page of [a, b]) await expect(page.getByTestId('sgv-intro')).toBeVisible({ timeout: 60_000 });
    expect(await goals(a)).toBe(await goals(b));
    expect(await a.getByTestId('sgv-moves').innerText()).toBe(await b.getByTestId('sgv-moves').innerText());
    await shot('open-sea-intro');
    await b.getByRole('button', { name: 'Dip in' }).click();
    await expect(b.getByTestId('sg-board')).toBeVisible();
    await b.evaluate(() => window.__sgv.nudge());
    await open(a, '/map');
    await expect(a.getByTestId('sgv-node-121')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('open-sea');
  });

  let challenge;
  await step('a finished dip offers one more just for fun, on a board and at an address of its own', async () => {
    await open(a, '/tide');
    await expect(a.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    await a.evaluate(() => window.__sgv.autoplay());
    await expect(a.getByTestId('ak-results')).toBeVisible({ timeout: 20_000 });
    await a.getByTestId('ak-challenge').click();
    await a.getByTestId('ak-send').click();
    await expect.poll(async () => (await docsOf(b, pair.b.token, 'arcade-kit.challenges')).length).toBe(1);
    [challenge] = await docsOf(b, pair.b.token, 'arcade-kit.challenges');
    await open(a, `/?challenge=${challenge.id}`);
    await expect(a.getByTestId('ak-notice')).toBeVisible({ timeout: 20_000 });
    await expect(a.getByRole('button', { name: 'Back', exact: true })).toHaveCount(1);
    await shot('challenge-sent', { only: 'a' });
    await a.getByRole('button', { name: FUN }).click();
    await expect(a.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    expect(path(a)).toBe('/tide');
    expect(await peek(a)).toMatchObject({ movesLeft: 15, score: 0 });
  });

  await step('a free dip is kept without a warning, and a new one asks before replacing it', async () => {
    for (let i = 0; i < 4; i++) await a.evaluate(() => window.__sgv.nudge());
    const kept = await peek(a);
    expect(kept.movesLeft).toBe(11);
    await a.waitForTimeout(10_000);                       // past the shell's "too short to ask about"
    await a.getByTestId('ak-pause').click();
    await a.getByText('Leave', { exact: true }).click();
    await expect(a.getByTestId('ak-lobby')).toBeVisible();
    await open(a, '/tide');
    await expect(a.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    expect(await peek(a)).toEqual(kept);

    const again = async () => {
      await open(a, `/?challenge=${challenge.id}`);
      await a.getByRole('button', { name: FUN }).click({ timeout: 20_000 });
      await expect(a.getByText('A new board replaces the Tide 15 you left with 11 moves to go.')).toBeVisible();
    };
    await again();
    await shot('tide-replace', { only: 'a' });
    await a.getByRole('button', { name: 'Back to that one' }).click();
    await expect(a.getByTestId('sgv-tide')).toBeVisible();
    expect(await peek(a)).toEqual(kept);
    await again();
    await a.getByRole('button', { name: 'New board' }).click();
    await expect(a.getByTestId('sgv-tide')).toBeVisible();
    expect(await peek(a)).toMatchObject({ movesLeft: 15, score: 0 });
  });

  await step('a Tide 15 challenge gives B the same board, survives a reload, and counts once', async () => {
    await open(b, `/?challenge=${challenge.id}`);
    await expect(b.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    await expect(b.getByText('Same board for you both')).toBeVisible();
    await b.evaluate(() => window.__sgv.nudge());
    const before = await peek(b);
    await b.getByTestId('ak-pause').click();
    await expect(b.getByText('Save for later')).toBeVisible();
    await expect(b.getByText('Start over')).toBeHidden();
    await shot('challenge-pause', { only: 'b' });
    await open(b, `/?challenge=${challenge.id}`);
    await expect(b.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    expect(await peek(b)).toEqual(before);
    await b.evaluate(() => window.__sgv.autoplay());
    await expect(b.getByTestId('ak-results')).toBeVisible({ timeout: 20_000 });
    await shot('challenge-results', { only: 'b', settle: 1500 });
    await b.getByTestId('ak-retry').click();
    await expect(b.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    expect(path(b)).toBe('/tide');
    expect(new URL(b.url()).search).toBe('');
    expect(await peek(b)).toMatchObject({ movesLeft: 15, score: 0 });
    await open(b, `/?challenge=${challenge.id}`);
    await expect(b.getByTestId('ak-notice')).toBeVisible({ timeout: 20_000 });
    await expect(b.getByTestId('sgv-tide')).toBeHidden();
  });

  await step('a board that came back never overwrites newer moves without asking, and the goals wait for the glass', async () => {
    // Level 3 is open for both by now; whatever A had saved is replaced.
    await open(a, '/level/3');
    await a.getByRole('button', { name: 'Dip in' }).click();
    const sure = a.getByRole('button', { name: 'Start this one' });
    await expect(sure.or(a.getByTestId('sg-board'))).toBeVisible();
    if (await sure.isVisible()) await sure.click();
    await expect(a.getByTestId('sg-board')).toBeVisible();
    const seen = await a.evaluate(async () => {
      const hud = () => document.querySelector('[data-testid="sgv-stars"]').getAttribute('aria-label');
      const before = hud();
      const during = new Set();
      let over = false;
      const move = window.__sgv.nudge().then(() => { over = true; });
      while (!over) { during.add(hud()); await new Promise((next) => { setTimeout(next, 16); }); }
      await move;
      await new Promise((next) => { setTimeout(next, 200); });
      return { before, during: [...during], after: hud() };
    });
    expect(seen.after).not.toBe(seen.before);
    expect(seen.during.filter((line) => line !== seen.before && line !== seen.after)).toEqual([]);
    expect(seen.during[0]).toBe(seen.before);

    await a.getByTestId('ak-pause').click();
    await a.getByText('Ask for a paw…').click();
    await a.getByRole('button', { name: 'Send the board' }).click();
    await expect(a.getByTestId('sgv-moored')).toBeVisible();
    await open(b);
    await b.getByTestId('sgv-boards').getByText(/needs a paw · Level 3/).click({ timeout: 20_000 });
    await expect(b.getByTestId('sgv-helper')).toBeVisible();
    await b.evaluate(() => window.__sgv.nudge());
    await b.getByRole('button', { name: 'Send back now' }).click();
    await b.getByTestId('sgv-send-back').getByRole('button', { name: 'Send it back' }).click();
    await expect(a.getByRole('button', { name: 'Watch what they did' })).toBeVisible({ timeout: 20_000 });
    await shot('returned-intro', { only: 'a' });
    await a.getByRole('button', { name: /^Resume/ }).click();
    await expect(a.getByTestId('sg-board')).toBeVisible();
    await a.evaluate(() => window.__sgv.nudge());
    const newer = await peek(a);
    await open(a);
    await a.getByTestId('sgv-boards').getByText(/took the wheel on your Level 3 board/).click({ timeout: 20_000 });
    await a.getByRole('button', { name: 'Skip' }).click();
    await a.getByRole('button', { name: 'Take it from here' }).click();
    await expect(a.getByText(/You have sailed on with this Level 3 board/)).toBeVisible();
    await shot('take-back-asks', { only: 'a' });
    await a.getByRole('button', { name: 'Not yet' }).click();
    await open(a, '/level/3?play=1');
    await expect(a.getByTestId('sg-board')).toBeVisible({ timeout: 20_000 });
    expect(await peek(a)).toEqual(newer);
  });

  await step("the day's dip counts once, and one more just for fun is a free board", async () => {
    // The day picks a game for each couple. This couple's day is pinned to this one.
    const daily = `arcade-kit.daily.${new Date().getUTCFullYear()}`;
    let pin;
    await expect.poll(async () => { [pin] = (await docsOf(a, pair.a.token, daily)).slice(-1); return !!pin; }, { timeout: 20_000 }).toBe(true);
    const res = await a.evaluate(async ([t, coll, id, data]) => {
      const r = await fetch('/api/docs/batch', {
        method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ id: `sgv-day-${Date.now()}`, ops: [{ op: 'set', coll, id, data }] }),
      });
      return { status: r.status, text: await r.text() };
    }, [pair.a.token, daily, pin.id, { gameId: ID, variantId: 'tide15', seed: 20260101 }]);
    expect(res.status, res.text).toBe(200);
    await open(a, `/?daily=${pin.id}`);
    await expect(a.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    expect(new URL(a.url()).search).toBe(`?daily=${pin.id}`);
    await shot('daily-play', { only: 'a' });
    await a.evaluate(() => window.__sgv.autoplay());
    await expect(a.getByTestId('ak-results')).toBeVisible({ timeout: 30_000 });
    await open(a, `/?daily=${pin.id}`);
    await expect(a.getByTestId('ak-notice')).toBeVisible({ timeout: 20_000 });
    await expect(a.getByRole('button', { name: 'Back', exact: true })).toHaveCount(1);
    await shot('daily-done', { only: 'a' });
    await a.getByRole('button', { name: FUN }).click();
    await expect(a.getByTestId('sgv-tide')).toBeVisible({ timeout: 20_000 });
    expect(path(a)).toBe('/tide');
    expect(new URL(a.url()).search).toBe('');
    expect(await peek(a)).toMatchObject({ movesLeft: 15, score: 0 });
  });
}
