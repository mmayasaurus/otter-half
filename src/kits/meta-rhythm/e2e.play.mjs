// Two phones on the kit's demo page: a Together Day, a Paw Hold saved offline and joined later, going ashore,
// tucking in, and a reload that must change nothing.
export const route = '/src/kits/meta-rhythm/dev/demo.html?section=live';
export const timeout = 300;

/** Press the pad for `ms` like a thumb would. */
export async function hold(page, ms) {
  const pad = page.getByRole('button', { name: /^Paw Hold/ });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
/** Today's entry in the screen-reader list of the large chart. */
export const today = (page) => page.getByRole('list', { name: 'Tide Chart, the last seven days' }).first().getByRole('listitem').last();

export default async function ({ a, b, shot, step, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch/i); // the offline step

  await step('one visit half-lights the day on both phones', async () => {
    await expect(today(a)).toHaveText(/a quiet day, today/);
    await a.getByRole('button', { name: 'Be in today' }).click();
    await expect(today(a)).toHaveText(/one visit, today/);
    await expect(today(b)).toHaveText(/one visit, today/);
  });

  await step('the second visit lights it and counts one Together Day', async () => {
    await b.getByRole('button', { name: 'Be in today' }).click();
    for (const page of [a, b]) {
      await expect(today(page)).toHaveText(/both of you were in, today/);
      await expect(page.getByRole('img', { name: 'Together Days: 1' })).toBeVisible();
    }
    await shot('together-day');
  });

  await step('a hold made offline is saved, then floats over', async () => {
    await a.context().setOffline(true);
    await hold(a, 2300);
    await expect(a.getByText('Saved on this phone.', { exact: false })).toBeVisible();
    await a.context().setOffline(false);
    await expect(b.getByText(/left a print here\. Hold to join it\./)).toBeVisible({ timeout: 45_000 });
    await expect(a.getByText("Your print is glowing. It'll keep.")).toBeVisible();
    await shot('print-waiting');
  });

  await step('letting go early costs nothing', async () => {
    await hold(b, 700);
    await expect(b.getByText('Almost. Hold a moment longer.')).toBeVisible();
    await hold(b, 700);
    await expect(b.getByRole('button', { name: 'Tap instead' })).toBeVisible();
    await shot('tap-instead');
  });

  await step('the join is seen on both phones', async () => {
    await hold(b, 2300);
    for (const page of [a, b]) await expect(page.getByText(/^Paws held/)).toBeVisible();
    await shot('paws-held');
  });

  await step('ashore shows on the other phone with its date', async () => {
    await a.getByRole('button', { name: 'Going ashore' }).click();
    await a.getByRole('dialog').getByText('A week').click();
    await shot('ashore-sheet');
    await a.getByRole('button', { name: 'Go ashore' }).click();
    for (const page of [a, b]) await expect(page.getByRole('button', { name: /^ashore until/ })).toBeVisible();
  });

  await step('tucking in is an end, not a lock', async () => {
    await b.getByRole('button', { name: "That's me for today" }).click();
    await expect(b.getByText('Tucked in', { exact: true })).toBeVisible();
    await expect(b.getByRole('button', { name: 'Be in today' })).toBeEnabled();
  });

  await step('a reload brings the same state back, with no second count', async () => {
    await reload(a);
    await expect(today(a)).toHaveText(/both of you were in, today/);
    await expect(a.getByRole('img', { name: 'Together Days: 1' })).toBeVisible();
    await expect(a.getByText(/^Paws held/)).toBeVisible();
    await expect(a.getByRole('button', { name: /^ashore until/ })).toBeVisible();
    await shot('after-reload');
  });
}
