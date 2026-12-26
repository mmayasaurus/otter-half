// Before the partner has joined (acceptance 16): dealing, sealing, bottles and a storm all work on one phone.
//   node scripts/play.mjs party-rather --w 360 --theme dark --file src/features/party-rather/dev/alone.play.mjs --keep
export const timeout = 420;
export const unpaired = true;

export default async function ({ a, shot, step, expect, open }) {
  const button = (name) => a.getByRole('button', { name, exact: true });
  const choices = (nth) => a.getByRole('radiogroup').nth(nth).getByRole('radio');
  const noSideways = async (where) => {
    const over = await a.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };

  await step('the live choice is not offered yet', async () => {
    await button('Deal 7').click();
    await expect(a.getByRole('radio', { name: 'Seven' })).toBeVisible();
    await expect(a.getByRole('radio', { name: 'Right now' })).toHaveCount(0);
    await button('Deal').click();
    await expect(choices(0)).toHaveCount(2);
  });
  await step('a set can be sealed alone, card by card, with a way back', async () => {
    for (let i = 0; i < 7; i++) {
      await expect(a.getByRole('img', { name: `Step ${i + 1} of 7` })).toBeVisible();
      await choices(0).nth(0).click();
      await choices(1).nth(1).click();
      if (i === 0) await a.getByLabel('Because (optional)').fill('It is the sort of thing I would do anyway, honestly, and you know it');
      if (i === 0) { await noSideways('the answer view'); await shot('alone-answer', { fullPage: true }); }
      await button('Seal it').click();
      if (i === 0) {
        await expect(a.getByRole('img', { name: 'Step 2 of 7' })).toBeVisible();
        await button('Back one card').click();
        await expect(a.getByRole('img', { name: 'Step 1 of 7' })).toBeVisible();
        await expect(a.getByText('It is the sort of thing I would do anyway', { exact: false })).toBeVisible();
        await shot('alone-back-one', { fullPage: true });
        await button('Forward').click();
      }
    }
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    await noSideways('the waiting view');
  });
  await shot('alone-waiting', { fullPage: true });
  await step('bottles work', async () => {
    await open(a, '/bottles');
    await shot('alone-bottles-empty', { fullPage: true });
    await a.getByLabel('This…').fill('A pillow that remembers every dream');
    await a.getByLabel('…or this').fill('A blanket that tells one back');
    await button('Cork it').click();
    await expect(a.getByRole('listitem').filter({ hasText: 'A pillow that remembers every dream' })).toBeVisible();
    await noSideways('bottles');
  });
  await step('a storm at full speed: letting the clock run out is a skip', async () => {
    await open(a, '/');
    await button('Start a storm').click();
    await noSideways('the ready view');
    await shot('alone-ready');
    await button('Start').click();
    await expect(a.getByRole('img', { name: 'Pair 1 of 20' })).toBeVisible();
    await shot('alone-storm', { settle: 0 });
    await noSideways('the storm');
    await expect(a.getByText("Sealed and floating. The meter shows when you've both swiped.")).toBeVisible({ timeout: 150000 });
  });
  await step('the lobby knows about both', async () => {
    await open(a, '/');
    await expect(a.getByText('2 stacks sealed and floating')).toBeVisible();
    await expect(a.getByText('1 of yours adrift')).toBeVisible();
    await noSideways('the lobby');
  });
  await shot('alone-lobby', { fullPage: true });
}
