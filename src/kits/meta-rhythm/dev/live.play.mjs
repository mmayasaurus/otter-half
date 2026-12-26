// A second scenario: both thumbs down at the same moment, then the kit inside the real app (Home and Settings).
// node scripts/play.mjs meta-rhythm --file src/kits/meta-rhythm/dev/live.play.mjs
import { hold } from '../e2e.play.mjs';

export const route = '/src/kits/meta-rhythm/dev/demo.html?section=live';
export const timeout = 300;

/** The "both down" line lives for a second or two: noted down in the page, so a slow machine cannot miss it. */
const watch = (page) => page.evaluate(() => {
  window.__seen = [];
  const note = () => {
    const text = document.querySelector('.mr-pad')?.closest('.flex')?.querySelector('[role="status"]')?.textContent ?? '';
    if (!window.__seen.includes(text)) window.__seen.push(text);
  };
  new MutationObserver(note).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  note();
});

export default async function ({ a, b, shot, step, expect, goto, log }) {
  await step('each phone sees the other pad going down', async () => {
    await Promise.all([watch(a), watch(b)]);
    await Promise.all([hold(a, 2600), hold(b, 2600)]);
    for (const page of [a, b]) await expect(page.getByText('Paws held, at the very same moment.')).toBeVisible({ timeout: 20_000 });
    const seen = await Promise.all([a, b].map((page) => page.evaluate(() => window.__seen)));
    log(JSON.stringify(seen));
    for (const list of seen) expect(list.some((line) => line.includes('Both paws down. Hold on.'))).toBe(true);
    await shot('live-met');
  });

  await step('Home shows the finished hold once, and nothing of the kit twice', async () => {
    await Promise.all([goto(a, '/'), goto(b, '/')]);
    for (const page of [a, b]) {
      await expect(page.getByText('Paws held today')).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1500); // late blocks have had their chance
      await expect(page.locator('button.mr-pad')).toHaveCount(0);
      await expect(page.getByRole('button', { name: "That's me for today" })).toHaveCount(1);
    }
    await shot('home', { fullPage: true });
  });

  await step('ending the day on Home lasts over a reload, and Settings offers tapping', async () => {
    await a.getByRole('button', { name: "That's me for today" }).click();
    await a.getByRole('button', { name: 'Keep it to myself' }).click(); // Home asks once whether the nap shows
    await expect(a.getByTestId('tucked-strip')).toBeVisible();
    await a.waitForTimeout(1500);
    await goto(a, '/');
    await expect(a.getByTestId('tucked-strip')).toBeVisible({ timeout: 30_000 });
    await goto(b, '/settings');
    await expect(b.getByText('Tap instead of hold')).toBeVisible({ timeout: 30_000 });
    await shot('tucked-and-settings', { fullPage: true });
  });
}
