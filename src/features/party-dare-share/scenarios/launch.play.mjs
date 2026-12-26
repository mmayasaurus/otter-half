// A step of a planned evening: one capped game on both phones (spec section 10, item 17).
import { tools } from './tools.mjs';

export const timeout = 400;

export default async function (ctx) {
  const { a, b, shot, step, expect, goto } = ctx;
  const { btn, gameId, docs, quickTurn, fits } = tools(ctx);
  const returnTo = '/f/party-sandbar';
  const entry = (p, opts) => p.evaluate(async (o) => {
    const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
    return partyLink('party-dare-share', o);
  }, opts);
  const plan = `plan-${Date.now().toString(36)}`;

  await step('a plain quick start opens the quick card', async () => {
    await goto(a, await entry(a, { rounds: 4 }));
    await expect(a.locator('[data-card]')).toHaveCount(1, { timeout: 15000 });
    expect(new URL(a.url()).pathname).toBe('/f/party-dare-share/new/quick');
  });

  let game;
  await step('both phones follow the same link into one game', async () => {
    const link = await entry(a, { playlistId: plan, stepIndex: 1, returnTo });
    await Promise.all([goto(a, link), goto(b, link)]);
    for (const p of [a, b]) await expect.poll(() => gameId(p), { timeout: 20000 }).toBeTruthy();
    await a.waitForTimeout(1500);
    game = gameId(a);
    expect(gameId(b)).toBe(game);
    const coll = await a.evaluate(async () => (await import('/src/features/party-dare-share/game.ts')).game.collection);
    const launched = (await docs(a, coll)).filter((d) => d.data?.config?.launch?.playlistId === plan && d.data.status !== 'abandoned');
    expect(launched).toHaveLength(1);
    expect(launched[0].data.config.cap).toBe(6);
  });
  await shot('launched');

  await step('six cards, and it ends by itself', async () => {
    const mine = a.getByRole('radio', { name: /^Share/ });
    let [now, next] = await mine.count() ? [a, b] : [b, a];
    for (let i = 0; i < 6; i++) {
      await expect(now.getByRole('radio', { name: /^Share/ })).toBeVisible();
      if (i < 5) await quickTurn(now, 'Share');
      else {
        await now.getByRole('radio', { name: /^Share/ }).click();
        await btn(now, 'Said it on a call').click();
      }
      [now, next] = [next, now];
    }
    for (const p of [a, b]) {
      await expect(p.getByText('Cards down.')).toBeVisible();
      await expect(p.getByText('6 cards: 6 shares.')).toBeVisible();
      await expect(btn(p, 'Back to Moonpath')).toBeVisible();
      await fits(p, 'the launched summary');
    }
  });
  await shot('launched-summary');

  await step('the result is handed over and the way back works', async () => {
    const result = () => a.evaluate(async ({ plan: id }) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load('party-play-kit.handoffs');
      return db.list('party-play-kit.handoffs').filter((d) => d.id.includes(id)).map((d) => d.data?.summaryLine);
    }, { plan });
    await expect.poll(result, { timeout: 15000 }).toEqual(['6 cards: 6 shares.']);
    await btn(a, 'Back to Moonpath').click();
    await expect.poll(() => new URL(a.url()).pathname).toBe(returnTo);
  });
}
