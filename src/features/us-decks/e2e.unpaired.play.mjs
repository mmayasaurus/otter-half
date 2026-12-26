// One phone, nobody else on the Raft (spec section 10, item 18).
//   node scripts/play.mjs us-decks --file src/features/us-decks/e2e.unpaired.play.mjs
export const unpaired = true;

export default async function ({ a, pair, shot, step, expect, open }) {
  const btn = (name) => a.getByRole('button', { name, exact: true });
  await a.setViewportSize({ width: 360, height: 780 });
  await step('the shelf opens for one', async () => {
    await expect(a.getByText('Fancy a question?')).toBeVisible();
    await expect(a.getByText('On your own tonight?')).toBeVisible();
  });
  await shot('unpaired-shelf');
  await step('a session runs with one heart and "your partner", and ends without a sheet', async () => {
    await btn('Surprise us').click();
    await a.getByRole('radio', { name: /^5 min/ }).click();
    await expect(a.getByText(`${pair.a.name} holds the flame first tonight.`)).toBeVisible();
    await btn('Light the lantern').click();
    await btn('Got it').click();
    await expect(a.locator('.pk-text')).toBeVisible();
    await expect(a.getByRole('button', { name: /hearts this/ })).toHaveCount(1);
    await btn('Next card').click();
    await expect(a.getByText('2 of 3', { exact: true })).toBeVisible();
    await expect(a.locator('button.dk-flamerow')).toContainText(/your partner/i);
    for (const name of ["We're talking", 'Next card']) {
      const { height } = await btn(name).boundingBox();
      expect(height).toBeLessThan(60); // on one line each, on the smallest phone
    }
    await shot('unpaired-card');
    await btn('Next card').click();
    await btn('Blow out the lantern').click();
    await expect(a.getByText('Talked by lantern light')).toBeVisible();
    await expect(a.getByText('Both here? Hold your otters.')).toHaveCount(0);
  });
  await shot('unpaired-recap');
  await step('hearts wait for a first one', async () => {
    await open(a, '/hearts');
    await expect(a.getByText(/No hearts yet/)).toBeVisible();
  });
  await shot('unpaired-hearts');
}
