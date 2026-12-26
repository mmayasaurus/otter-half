// Before the partner has joined, on a small dark phone: every screen fits, and nothing needs a second person.
//   node scripts/play.mjs party-same-wave --w 360 --theme dark --file src/features/party-same-wave/dev/alone.play.mjs --keep
export const timeout = 420;
export const unpaired = true;

export default async function ({ a, shot, step, expect, open, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /net::ERR/);
  const button = (name) => a.getByRole('button', { name, exact: true });
  const fits = async (where) => {
    const over = await a.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  await step('the lobby', async () => { await expect(button('Start a run')).toBeVisible(); await fits('the lobby'); });
  await shot('alone-lobby', { fullPage: true });
  await step('the sheet does not offer a live run', async () => {
    await button('Start a run').click();
    await expect(a.getByRole('radio', { name: 'Three each' })).toBeVisible();
    await expect(a.getByRole('radio', { name: 'Right now' })).toHaveCount(0);
    await a.getByRole('switch', { name: /Clues from our life/ }).click();
    await shot('alone-sheet');
    await button('Start').click();
  });
  await step('three clues can be sealed alone', async () => {
    const words = ['grandma asleep upright', 'a tent in rain', 'late trains'];
    for (let i = 0; i < 3; i++) {
      await expect(a.getByRole('img', { name: `Step ${i + 1} of 3` })).toBeVisible();
      await expect(a.getByText('House rule: from your shared life')).toBeVisible();
      await fits('the clue view');
      await a.getByLabel('Your clue').fill(words[i]);
      if (i === 0) await shot('alone-clue', { fullPage: true });
      await button(i < 2 ? 'Next line' : 'Seal my clues').click();
    }
    await expect(a.getByText('Clues sealed and floating.')).toBeVisible();
    await fits('the waiting view');
  });
  await shot('alone-waiting', { fullPage: true });
  await step('five seeds can be sealed alone, and one can be let go', async () => {
    await open(a, '/');
    await button('Five seeds').click();
    for (let i = 0; i < 5; i++) {
      await expect(a.getByRole('img', { name: `Step ${i + 1} of 5` })).toBeVisible();
      if (i === 2) { await button('Skip').click(); continue; }
      await a.getByLabel('First', { exact: true }).fill('wave');
      if (i === 0) { await fits('the seed view'); await shot('alone-echo', { fullPage: true }); }
      await button('Seal it').click();
    }
    await expect(a.getByText("Sealed and floating. The echoes come back when you're both in.")).toBeVisible();
  });
  await step('bottles and history', async () => {
    await open(a, '/bottles');
    await fits('the bottles');
    await shot('alone-bottles', { fullPage: true });
    await open(a, '/history');
    await expect(a.getByText('No runs yet.')).toBeVisible();
    await shot('alone-history');
  });
  await step('a warm-up, with the network off', async () => {
    await open(a, '/');
    await expect(a.getByText('2 sealed and floating')).toBeVisible();
    await a.context().setOffline(true);
    await a.getByText('Warm up with Barnacle').click();
    for (let i = 0; i < 3; i++) {
      await fits('the warm-up');
      await a.getByRole('slider').press('PageUp');
      await button('Lock in').click();
      await expect(a.locator('[data-band]')).toBeVisible();
      if (i === 0) await shot('alone-warmup', { fullPage: true, settle: 900 });
      await button(i < 2 ? 'Next line' : 'Add it up').click();
    }
    await expect(a.getByText(/of 12$/).first()).toBeVisible();
    await shot('alone-warmup-total');
    await a.context().setOffline(false);
  });
  await step('a link to nowhere', async () => {
    await open(a, '/s/nothing-here');
    await expect(a.getByText('This one drifted off.')).toBeVisible({ timeout: 30000 });
  });
  await shot('alone-drifted');
}
