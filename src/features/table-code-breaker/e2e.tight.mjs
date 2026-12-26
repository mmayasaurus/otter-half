// The smallest phone, a code that holds, a guess without signal, and a hide by keyboard only. Run it with
//   node scripts/play.mjs table-code-breaker --file src/features/table-code-breaker/e2e.tight.mjs --w 360 --h 640 --theme dark --reduced-motion --keep
export const timeout = 300;

const THINGS = ['Crab', 'Fish', 'Jelly', 'Kelp', 'Scallop', 'Whelk'];
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const pane = (p, name) => p.locator(`[data-pane="${name}"]`);
const rows = (p) => p.locator('[data-stack] [data-row]');

export default async function ({ a, b, shot, step, expect, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
  const key = (p, d) => p.locator('[data-palette]').getByRole('button', { name: THINGS[d], exact: true });
  const guess = async (p, code) => {
    for (const d of code) await key(p, d).click();
    await button(p, /^Lock it in/).click();
  };
  const whole = async (p) => {
    const over = await p.evaluate(() => ({ x: document.scrollingElement.scrollWidth - innerWidth, y: document.scrollingElement.scrollHeight - innerHeight }));
    expect(over.x).toBeLessThanOrEqual(1);
    expect(over.y).toBeLessThanOrEqual(1);
  };

  await step('A hides a code with the keyboard alone', async () => {
    await button(a, 'New game').click();
    await a.getByRole('radio', { name: /^Single round/ }).click();
    await button(a, 'Set the table').click();
    await expect(pane(a, 'hide')).toBeVisible();
    for (const d of '0012') {
      await key(a, d).focus();
      await a.keyboard.press('Enter');
    }
    await whole(a);
    await shot('tight-hide', a);
    await button(a, /^Lock it in/).focus();
    await a.keyboard.press('Enter');
    await expect(pane(a, 'waiting')).toBeVisible();
    await shot('tight-waiting', a);
  });

  await step('B guesses without signal: it waits, and lands once', async () => {
    await goto(b, `/f/table-code-breaker?m=${new URL(a.url()).searchParams.get('m')}`);
    await expect(b.locator('[data-pane="hide"][data-live="true"]')).toBeVisible();
    await guess(b, '4225');
    await expect(b.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    await b.context().setOffline(true);
    for (const d of '3333') await key(b, d).click();
    await button(b, /^Lock it in/).click({ timeout: 5000 }).catch(() => undefined); // the shell may have closed the button already
    await b.waitForTimeout(2500);
    expect(await rows(b).count()).toBe(0);
    await expect(b.locator('[data-tray]')).toHaveAttribute('data-tray', '3333');
    await shot('tight-offline', b);
    await b.context().setOffline(false);
    await expect
      .poll(async () => {
        const lock = button(b, /^Lock it in/);
        if ((await rows(b).count()) === 0 && (await lock.isVisible()) && (await lock.isEnabled())) await lock.click().catch(() => undefined);
        return rows(b).count();
      }, { timeout: 30_000, intervals: [1500] })
      .toBe(1);
  });

  await step('ten rows, tray and keys are on the screen together', async () => {
    const more = ['3334', '3335', '3343', '3344', '3345', '3353', '3354', '3355'];
    for (const [i, code] of more.entries()) {
      await expect(b.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
      await guess(b, code);
      await expect(rows(b)).toHaveCount(i + 2);
    }
    await expect(b.locator('[data-counter]')).toHaveText('guess 10/10');
    await whole(b);
    const phone = await b.evaluate(() => innerHeight);
    for (const spot of [rows(b).first(), rows(b).last(), b.locator('[data-tray]'), b.locator('[data-palette]'), button(b, /^Lock it in/)]) {
      const box = await spot.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(phone + 1);
    }
    await shot('tight-ten', b);
    await expect(b.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    await guess(b, '5555');
    await expect(pane(b, 'after')).toContainText('holds');
    await shot('tight-held', b);
    await button(b, 'Carry on').click();
  });

  await step('A cracks and takes it; the lanes fit', async () => {
    await expect(a.locator('[data-pane="crack"][data-live="true"]')).toBeVisible();
    await guess(a, '4225');
    for (const p of [a, b]) await button(p, 'Look at the board').click();
    await expect(b.locator('[data-lane="mine"] [data-row]')).toHaveCount(10);
    await whole(b);
    await a.waitForTimeout(500);
    await shot('tight-lanes');
  });
}
