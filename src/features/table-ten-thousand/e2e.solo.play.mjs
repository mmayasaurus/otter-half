// Practice with no signal at all, from the first throw to the result card, against each level of the Tide:
//   node scripts/play.mjs table-ten-thousand --unpaired --file src/features/table-ten-thousand/e2e.solo.play.mjs
import { button, headline, moves, scores, table } from './e2e.helpers.mjs';

export const timeout = 900;

export default async function (kit) {
  const { a, shot, step, expect, open, allowErrors, log } = kit;
  const { pickAll, mayBank, roll } = moves(kit);

  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`a whole game against ${level} without a signal`, async () => {
      await open(a, '/');
      await a.getByRole('radio', { name: level }).click();
      allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
      await button(a, 'Start').click();
      await expect(a.locator('[data-ten]')).toBeVisible();
      await a.waitForTimeout(3000);
      // the dev server has no offline cache, so the code is fetched first; from here on there is no network at all
      await a.context().setOffline(true);
      if (level === 'Ripple') {
        await a.getByRole('button', { name: 'Game menu', exact: true }).click();
        await a.getByRole('menuitem', { name: 'Comfort' }).click();
        await a.getByRole('radiogroup', { name: 'Animation speed' }).getByRole('radio', { name: 'Off' }).click();
        await shot('comfort', { only: 'a' });
        await a.keyboard.press('Escape');
      }
      let last = '';
      for (let n = 0; n < 600; n++) {
        const t = await table(a);
        if (t.turn === 'over') break;
        if (!t.go) {
          await a.waitForTimeout(150);
          continue;
        }
        if (t.phase !== 'pick') await roll(a);
        else {
          await pickAll(a);
          if (await mayBank(a)) {
            await button(a, 'Bank').click();
            await expect(a.locator('[data-ten]')).toHaveAttribute('data-go', 'false');
          } else await roll(a);
        }
        const now = (await scores(a)).join(' – ');
        if (now !== last) log(level, (last = now));
      }
      await expect(headline(a)).toBeVisible({ timeout: 30_000 });
      await shot(`result-${level.toLowerCase()}`, { only: 'a' });
      await a.context().setOffline(false);
    });
  }
}
