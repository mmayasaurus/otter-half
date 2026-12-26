// node scripts/play.mjs arcade-seaglass-voyage --file src/features/arcade-seaglass-voyage/e2e.more.play.mjs
// What the main scenario leaves out: clearing without a connection, taking a lent board back early, passing a level,
// the Open Sea, and starting over a saved board.
import { clearLevel, docsOf, peek } from './e2e.play.mjs';

export const timeout = 480;
export const allowErrors = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to load resource/];

const ID = 'arcade-seaglass-voyage';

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
    expect((await peek(a)).status).toBe('playing');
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
    const later = a.getByRole('button', { name: 'Onward' });
    if (await later.isVisible()) await later.click();
    await a.waitForTimeout(1200);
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
}
