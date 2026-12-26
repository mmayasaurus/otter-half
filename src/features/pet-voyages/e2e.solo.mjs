// One phone, nobody else on the Raft yet: every state a person alone can meet, down to the postcard and the widget.
//   node scripts/play.mjs pet-voyages --keep --unpaired --w 360 --theme dark --file src/features/pet-voyages/e2e.solo.mjs
export const timeout = 600;

const root = '/f/pet-voyages';

export default async function ({ a, shot, step, expect, reload, goto }) {
  const id = (name) => a.getByTestId(name);
  const tap = (name) => a.getByRole('button', { name }).first().click();
  const partnerUi = /Hop aboard|Ride along|sealed|ride along/i;

  await step('empty places have something to say', async () => {
    await goto(a, `${root}/log`);
    await expect(a.getByText('No voyages yet')).toBeVisible({ timeout: 20_000 });
    await shot('solo-empty-log');
    await goto(a, `${root}/v/2026-01.nothing`);
    await expect(a.getByText("That trip isn't in the log.")).toBeVisible({ timeout: 20_000 });
    await goto(a, `${root}/plan/nowhere`);
    await expect(a.getByRole('button', { name: 'Up to the Lookout' })).toBeVisible({ timeout: 20_000 });
  });

  await step('warm up; the widget offers a trip', async () => {
    await a.evaluate(() => localStorage.setItem('pet-voyages.fast', '135')); // a Paddle takes 40 seconds
    await goto(a, root);
    await reload(a);
    await shot('solo-cold');
    await tap('Dev: warm up');
    await expect(id('warmth-line')).toContainText('Warmth 30', { timeout: 90_000 });
    await shot('solo-lookout');
    await tap('Voyage settings');
    await expect(a.getByRole('dialog')).toBeVisible();
    await shot('solo-settings');
    await a.keyboard.press('Escape');
    // closing the sheet steps back over its history entry; a page load started before that is done gets cancelled
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => a.evaluate(() => Boolean(window.history.state?.ohOverlay))).toBe(false);
    await goto(a, `${root}/dev-widget`);
    await expect(id('voyages-widget')).toBeVisible({ timeout: 20_000 });
    await expect(id('voyages-widget')).toContainText('Warm enough for a Paddle');
    await shot('solo-widget');
  });

  await step('out and back without a word about anybody else', async () => {
    await goto(a, root);
    await id('place-cove-edge').getByRole('button').click();
    await shot('solo-plan');
    await a.getByRole('radio', { name: /Reed Whistle/ }).click();
    await a.getByRole('radio', { name: /Reed Whistle/ }).scrollIntoViewIfNeeded();
    await shot('solo-satchel');
    // pictures jump to the end of an animation, where the boat has already left: keep it in view
    await a.addStyleTag({ content: '.pvy-sail { animation: none !important }' });
    // the scene lasts 2.3 seconds, less than a picture takes on a busy machine: hold it a little longer
    await a.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = (fn, ms, ...rest) => real(fn, ms === 2300 ? 9000 : ms, ...rest);
    });
    await tap(/^Send .* off · 10 Warmth$/);
    await id('send-off').waitFor();
    await shot('solo-send-off');
    await expect(id('away')).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText(partnerUi)).toHaveCount(0);
    await shot('solo-away');
    await expect(id('homecoming')).toBeVisible({ timeout: 60_000 });
    await shot('solo-homecoming');
    await a.getByRole('button', { name: 'Unpack' }).click({ timeout: 30_000 });
    const more = a.getByRole('button', { name: 'And then?' });
    while (await more.isVisible()) await more.click();
    await shot('solo-story');
    await tap('Next');
    await shot('solo-find');
    await tap('Next');
    await expect(id('loot')).toBeVisible({ timeout: 30_000 });
    await expect(id('loot')).not.toContainText('Pearl');
    await shot('solo-loot');
    await tap('Next');
    await shot('solo-question');
  });

  await step('the question waits, and one answer opens at once', async () => {
    await tap('Later');
    await expect(id('question-card')).toBeVisible();
    await expect(id('question-card')).not.toContainText('sealed');
    await shot('solo-question-card');
    await goto(a, `${root}/dev-widget`);
    await expect(id('voyages-widget')).toContainText('left you a question', { timeout: 20_000 });
    await shot('solo-widget-question');
    await id('voyages-widget').click();
    await id('reply-c').click();
    await tap('Send it');
    await expect(id('replies-open')).toBeVisible({ timeout: 20_000 });
    await expect(id('postcard')).toBeVisible({ timeout: 20_000 });
    await expect(a.getByText(partnerUi)).toHaveCount(0);
    await id('replies').scrollIntoViewIfNeeded();
    await shot('solo-replies');
    await id('postcard').scrollIntoViewIfNeeded();
    await shot('solo-postcard');
  });
}
