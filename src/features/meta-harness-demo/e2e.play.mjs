// node scripts/play.mjs meta-harness-demo
// a and b are Playwright pages: two phones, signed in as the two partners of a brand-new Raft.
export default async function ({ a, b, pair, shot, step, expect, reload }) {
  await step('both phones start with an empty pile', async () => {
    await expect(a.getByLabel('Pebbles')).toHaveText('0');
    await expect(b.getByLabel('Pebbles')).toHaveText('0');
    await expect(a.getByText('No notes yet')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  });
  await shot('empty');

  await step('A adds a pebble, B sees it live', async () => {
    await a.getByRole('button', { name: 'Add a pebble' }).tap();
    await expect(b.getByLabel('Pebbles')).toHaveText('1');
  });

  await step('both tap at the same moment and both taps count', async () => {
    await Promise.all([a, b].map((page) => page.getByRole('button', { name: 'Add a pebble' }).tap()));
    await expect(a.getByLabel('Pebbles')).toHaveText('3');
    await expect(b.getByLabel('Pebbles')).toHaveText('3');
  });

  await step('B leaves a note, A sees who wrote it', async () => {
    await b.getByLabel('Note', { exact: true }).fill('  Shaped a bit   like a heart ');
    await b.keyboard.press('Enter');
    const row = a.getByRole('list', { name: 'Notes' }).getByRole('listitem');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Shaped a bit like a heart');
    await expect(row).toContainText(`from ${pair.b.name}`);
    await expect(b.getByLabel('Note', { exact: true })).toHaveValue('');
  });
  await shot('pile and note');

  await step('A reloads and everything is still there', async () => {
    await reload(a);
    await expect(a.getByLabel('Pebbles')).toHaveText('3');
    await expect(a.getByText('Shaped a bit like a heart')).toBeVisible();
  });
}
