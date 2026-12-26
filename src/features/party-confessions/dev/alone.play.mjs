// Before the partner has joined (acceptance 19), with the 700 ms auto-seal left on (2, 3):
//   node scripts/play.mjs party-confessions --w 360 --theme dark --file src/features/party-confessions/dev/alone.play.mjs --keep
export const timeout = 420;
export const unpaired = true;

export default async function ({ a, shot, step, expect, open }) {
  // Runs queue for a long time, so a missed detail is collected and the rest still plays; the last step reports them all.
  const missed = [];
  const text = (page, words) => page.getByText(words, { exact: true }).last();
  const says = async (page, words) => {
    await expect(text(page, words)).toBeVisible({ timeout: 12000 }).catch(async () => {
      const seen = (await page.locator('.oh-screen__body').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
      missed.push(`"${words}" not on ${new URL(page.url()).pathname}; it shows: ${seen}`);
    });
  };
  const nothingMissed = () => step('every line of copy was where it belongs', () => { expect(missed.join('\n\n')).toBe(''); });
  const button = (name) => a.getByRole('button', { name, exact: true });
  const deck = (id) => a.locator(`[data-deck="${id}"]`);
  const choices = (nth) => a.getByRole('radiogroup').nth(nth).getByRole('radio');
  const at = (i, of) => expect(a.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const noSideways = async (where) => {
    const over = await a.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };

  await step('live is not offered; ten cards are dealt', async () => {
    await noSideways('the lobby');
    await shot('alone-lobby-first', { fullPage: true });
    await button('Deal 10').click();
    await expect(a.getByRole('radio', { name: 'Ten' })).toBeVisible();
    await expect(a.getByRole('radio', { name: 'Right now' })).toHaveCount(0);
    await shot('alone-new-sheet');
    await button('Deal').click();
    await at(1, 10);
    await expect(a.getByRole('radio', { name: 'My partner' })).toBeVisible();
  });
  await step('a second tap inside the hold changes the pick; then it seals itself', async () => {
    await noSideways('the answer view');
    await choices(0).nth(0).click();
    await expect(a.locator('[data-sealing="true"]')).toBeVisible();
    await choices(0).nth(1).click();
    await shot('alone-sealing', { settle: 0 });
    await at(2, 10);
    await button('Back one card').click();
    await at(1, 10);
    await expect(a.getByRole('radio', { name: 'My partner' })).toHaveAttribute('aria-checked', 'true');
    await expect(button('Change my answer')).toBeVisible();
    await shot('alone-back-one', { fullPage: true });
    await button('Change my answer').click();
    await expect(a.getByRole('radio', { checked: true })).toHaveCount(0);
    await choices(0).nth(1).click();
    await at(2, 10);
  });
  await step('a skip, then the rest', async () => {
    await button('Skip').click();
    await at(3, 10);
    await shot('alone-after-skip', { settle: 900 });
    for (let i = 3; i <= 10; i++) { await at(i, 10); await choices(0).nth(i % 4).click(); }
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    await noSideways('the waiting view');
  });
  await shot('alone-waiting', { fullPage: true });
  await step('the other deck: no seal without a guess; wrap it up early', async () => {
    await open(a, '/');
    await button('Deal 8').click();
    await expect(a.getByRole('radio', { name: 'Eight' })).toBeVisible();
    await button('Deal').click();
    await at(1, 8);
    await choices(0).nth(0).click();
    await a.waitForTimeout(1200);
    await at(1, 8);
    await noSideways('the never view');
    await shot('alone-never', { fullPage: true });
    await choices(1).nth(1).click();
    await at(2, 8);
    await button('Stack options').click();
    await a.getByRole('menuitem', { name: 'Wrap it up here' }).click();
    await shot('alone-wrap-up');
    await button('Wrap it up').click();
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
  });
  await step('bottles work, and the lobby knows about everything', async () => {
    await open(a, '/bottles?deck=never');
    await a.getByLabel('Never have I otter…').fill('kept a pebble because it looked at me kindly');
    await button('Seal it in a bottle').click();
    await expect(a.getByRole('listitem').filter({ hasText: 'kept a pebble' })).toBeVisible();
    await shot('alone-bottles', { fullPage: true });
    await noSideways('bottles');
    await button('Edit').click();
    await a.getByLabel('Never have I otter…').fill('kept a pebble out of politeness');
    await button('Cork it again').click();
    await expect(a.getByRole('listitem').filter({ hasText: 'out of politeness' })).toBeVisible();
    await open(a, '/');
    await says(a, '2 stacks sealed and floating');
    await says(a, '1 of yours adrift');
    await open(a, '/new'); // no deck named: back to the lobby
    await expect(a.getByRole('dialog')).toHaveCount(0);
    for (const name of ['Packs', 'Comfort', 'How it works']) {
      await button('More').click();
      await a.getByRole('menuitem', { name }).click();
      await expect(a.getByRole('dialog', { name })).toBeVisible();
      await shot(`alone-${name.toLowerCase().replaceAll(' ', '-')}`);
      await a.keyboard.press('Escape');
      await expect(a.getByRole('dialog')).toHaveCount(0);
    }
    await noSideways('the lobby');
  });
  await shot('alone-lobby', { fullPage: true });
  await nothingMissed();
}
