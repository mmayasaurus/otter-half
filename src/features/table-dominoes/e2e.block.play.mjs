// The Block game on two phones: no drawing, passes by themselves, jams, and a whole match to 50.
//   node scripts/play.mjs table-dominoes --file src/features/table-dominoes/e2e.block.play.mjs
import { button, card, hands, headline, look, matchId, table } from './e2e.helpers.mjs';

export const timeout = 900;

export default async function (kit) {
  const { a, b, shot, step, expect, goto, open, log } = kit;
  const { lay, mover } = hands(kit);
  await step('both sit down to a Block game', async () => {
    await goto(a, '/f/table-dominoes?new=1&mode=partner&preset=block');
    await button(a, 'Set the table').click();
    await expect(table(a)).toBeVisible();
    await open(b, `/?m=${matchId(a)}`);
    await expect(table(b)).toBeVisible();
  });
  await step('they play until somebody has 50', async () => {
    const rounds = [];
    for (let n = 0; n < 400; n++) {
      const p = await mover(a, b);
      if (!p) break;
      await expect(p.locator('[data-draw]')).toHaveCount(0);
      const q = p === a ? b : a;
      if ((await look(p)).card) {
        const sum = await card(p).locator('[data-sum]').innerText();
        await expect(card(q)).toBeVisible({ timeout: 20_000 });
        await expect(card(q).locator('[data-sum]')).toHaveText(sum);
        if (rounds.length === 0) {
          await p.waitForTimeout(900);
          await shot('block-card');
        }
        rounds.push(`${await card(p).locator('[data-round-headline]').innerText()} (${sum})`);
        await button(p, /^Deal round/).click();
        await expect(card(p)).toHaveCount(0, { timeout: 20_000 });
        await button(q, /^On to round/).click({ timeout: 20_000 });
        continue;
      }
      expect((await look(p)).bones).toBe(14);
      await lay(p);
    }
    for (const line of rounds) log(line);
    for (const p of [a, b]) await expect(headline(p)).toBeVisible({ timeout: 20_000 });
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    // the Block game has no draws to talk about
    await expect(a.locator('[data-result-body]')).not.toContainText('Tiles drawn');
    await shot('block-result');
  });
}
