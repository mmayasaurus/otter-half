// Nobody has joined yet (spec section 10, item 19): notes work, starting shows the gate, nothing throws.
//   node scripts/play.mjs us-raft-check --unpaired --file src/features/us-raft-check/solo.play.mjs
export const timeout = 400;

export default async function ({ a, shot, step, expect, open }) {
  const btn = (name) => a.getByRole('button', { name, exact: true });
  const slow = { timeout: 30_000 };
  await step('Home, with a pocket that works alone', async () => {
    await expect(a.getByRole('heading', { name: 'Five minutes?' })).toBeVisible(slow);
    await a.getByRole('textbox', { name: 'Tuck something away for the next one' }).fill('The long way home');
    await btn('Save note').click();
    await expect(a.getByText('note, only you can see it')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('solo-home');
  });
  await step('starting shows the gate, and leads to the notes', async () => {
    await btn('Start').click();
    await expect(a.getByText("Your notes will keep until they're aboard.", { exact: false })).toBeVisible(slow);
    await a.waitForTimeout(500);
    await shot('solo-start');
    await btn('Notes for next time').click();
    await expect(a.getByRole('list', { name: 'My notes' }).getByText('The long way home')).toBeVisible();
  });
  await step('every address holds up', async () => {
    for (const path of ['/half/thanks', '/room/2026-W01-r1', '/check/2026-W01-1', '/topic/2026-W01-1.someone', '/log', '/settings', '/parked/x', '/nowhere']) {
      await open(a, path);
      await expect(a.getByRole('heading').first()).toBeVisible(slow);
    }
  });
}
