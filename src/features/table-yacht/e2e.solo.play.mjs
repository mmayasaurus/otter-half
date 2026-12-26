// Practice with no signal at all, from the first throw to the result card, twice, so that the best card can rise:
//   node scripts/play.mjs table-yacht --unpaired --file src/features/table-yacht/e2e.solo.play.mjs
import { button, headline, moves, table } from './e2e.helpers.mjs';

export const timeout = 900;

export default async function (kit) {
  const { a, shot, step, expect, open, allowErrors, log } = kit;
  const { myGo, turn } = moves(kit);
  let best = 0;
  const root = (p) => p.locator('[data-yacht]');
  /** Tab on until the focus is on something that matches. */
  const tabTo = async (selector) => {
    for (let n = 0; n < 40; n++) {
      if (await a.evaluate((sel) => document.activeElement?.closest(sel) !== null, selector)) return;
      await a.keyboard.press('Tab');
    }
    throw new Error(`no way to ${selector} by Tab`);
  };

  for (const level of ['Swell', 'Surge']) {
    await step(`a whole card against ${level} without a signal`, async () => {
      await open(a, '/');
      if (level === 'Swell') await shot('unpaired-lobby', { only: 'a' });
      await a.getByRole('radio', { name: level }).click();
      allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
      await button(a, 'Start').click();
      await myGo(a);
      // the dev server has no offline cache, so the code is fetched first; from here on there is no network at all
      await a.waitForTimeout(3000);
      await a.context().setOffline(true);
      await a.getByRole('button', { name: 'Game menu', exact: true }).click();
      await a.getByRole('menuitem', { name: 'Comfort' }).click();
      await a.getByRole('radiogroup', { name: 'Animation speed' }).getByRole('radio', { name: level === 'Swell' ? 'Off' : /2|Fast/ }).click();
      if (level === 'Swell') await shot('comfort', { only: 'a' });
      await a.keyboard.press('Escape');
      await expect(a.getByRole('dialog')).toHaveCount(0);
      if (level === 'Swell') {
        // the first turn without touching the screen
        const heard = [];
        await a.exposeFunction('__heard', (text) => heard.push(text));
        await a.evaluate(() => {
          for (const el of document.querySelectorAll('[aria-live="polite"], [role="log"], [role="status"]')) {
            new MutationObserver(() => el.textContent && window.__heard(el.textContent)).observe(el, { subtree: true, childList: true, characterData: true });
          }
        });
        await tabTo('[data-roll] button');
        await a.keyboard.press('Enter');
        await expect(a.locator('[data-tray]')).toHaveAttribute('data-rolls', '1');
        await myGo(a);
        await tabTo('[data-slot="1"] button');
        await a.keyboard.press('Space');
        await expect(a.locator('[data-tray] [data-slot="1"] button')).toHaveAttribute('aria-pressed', 'true');
        await tabTo('[data-box]');
        for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight']) await a.keyboard.press(key);
        expect(await a.evaluate(() => document.activeElement.dataset.box)).toBe('12');
        await a.keyboard.press('Enter');
        await expect(a.locator('[data-box="12"]')).toHaveAttribute('aria-pressed', 'true');
        await shot('by-keyboard', { only: 'a' });
        for (let k = 0; k < 20 && !(await a.evaluate(() => document.activeElement?.textContent === 'Score it')); k++) await a.keyboard.press('Tab');
        await a.keyboard.press('Enter');
        await expect(root(a)).toHaveAttribute('data-yacht', '1');
        await myGo(a);
        log('heard', JSON.stringify(heard.slice(0, 12)));
      }
      for (let n = (await table(a)).done; n < 13; n++) {
        const t = await table(a);
        expect(Math.abs(t.done - t.theirs)).toBeLessThanOrEqual(1);
        await turn(a);
        if (n < 12) await myGo(a);
      }
      await expect(headline(a)).toBeVisible({ timeout: 30_000 });
      await a.waitForTimeout(700);
      const mine = await a.locator('[data-final]').first().innerText();
      await shot(`result-${level.toLowerCase()}`, { only: 'a' });
      const row = a.locator('[data-best]');
      log(level, 'my card', mine, '·', (await row.count()) ? await row.innerText() : 'no new best');
      if (Number(mine) > best) {
        await expect(row).toContainText(best === 0 ? 'First card on the shelf' : 'Your best card yet');
        best = Number(mine);
      } else await expect(row).toHaveCount(0);
      await a.context().setOffline(false);
    });
  }
}
