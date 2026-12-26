// One partner, nobody on the other side yet (spec section 2).
//   node scripts/play.mjs us-tide-question --unpaired --file src/features/us-tide-question/solo.play.mjs
export const timeout = 240;
export default async function ({ a, shot, step, expect, open }) {
  const btn = (n) => a.getByRole('button', { name: n, exact: true });
  await step('solo: answer and seal with nobody to send it to', async () => {
    await expect(btn('Swap this question')).toBeVisible();
    await shot('solo-1-fresh', a);
    await btn('More for this question').click();
    await a.getByRole('menuitem', { name: 'Save for in person' }).click();
    await expect(a.getByText('Waiting on the dock until your partner joins the Raft.')).toBeVisible();
    await expect(btn('Send mine now')).toHaveCount(0);
    await expect(btn('Wave')).toHaveCount(0);
    await a.waitForTimeout(700);
    await shot('solo-2-waiting', a);
    await btn('Take it back').click();
    await expect(btn('Tuck it in')).toBeVisible();
    await open(a, '/history');
    await expect(a.getByText('Your first pair will land here')).toBeVisible();
    await shot('solo-3-history', a);
    await open(a, '/shore');
    await expect(a.getByText("The shore's clear")).toBeVisible();
    await shot('solo-4-shore', a);
  });
}
