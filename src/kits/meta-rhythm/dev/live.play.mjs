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

  await step('Home shows the chart and the finished hold', async () => {
    await Promise.all([goto(a, '/'), goto(b, '/')]);
    for (const page of [a, b]) await expect(page.getByRole('button', { name: 'Open the Tide Chart' }).first()).toBeVisible({ timeout: 20_000 });
    await expect(a.getByText('Paws held, at the very same moment.')).toBeVisible();
    await shot('home', { fullPage: true });
  });

  await step('ending the day on Home reaches the document, and Settings offers tapping', async () => {
    await a.getByRole('button', { name: "That's me for today" }).click();
    await expect(a.getByText('Tucked in', { exact: true })).toBeVisible();
    await goto(b, '/settings');
    await expect(b.getByText('Tap instead of hold')).toBeVisible({ timeout: 20_000 });
    await shot('tucked-and-settings', { fullPage: true });
  });
}
