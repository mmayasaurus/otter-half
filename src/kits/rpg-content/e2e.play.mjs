// The shipped chunks on two real phones: the same words and offers on both, every chapter arrives, and a lost chunk can be asked for again.
export const route = '/src/kits/rpg-content/dev/demo.html';
export const timeout = 300;

export default async function ({ a, b, step, shot, expect, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket|dynamically imported module|Failed to fetch/);
  const both = [a, b];
  const status = (page) => page.getByTestId('status');
  const chapters = (page) => page.getByLabel('Chapter', { exact: true });
  const ready = (page) => expect(status(page)).toHaveAttribute('data-status', 'ready', { timeout: 30_000 });

  await step('both phones hold the same content', async () => {
    for (const page of both) {
      await ready(page);
      await expect(status(page)).toHaveAttribute('data-print', /^[0-9a-f]{8}$/);
    }
    expect(await status(a).getAttribute('data-print')).toBe(await status(b).getAttribute('data-print'));
  });
  await shot('core');

  await step('the same Knacks are on offer, whoever is named first', async () => {
    await b.getByLabel('Opens', { exact: true }).selectOption('kelpwright');
    await b.getByLabel('Finishes', { exact: true }).selectOption('weatherhand');
    await expect(a.getByTestId('splice')).toHaveText('Fairwind Tonic');
    await expect(b.getByTestId('splice')).not.toHaveText('Fairwind Tonic');
    const offers = (page) => page.getByRole('list', { name: 'Knacks on offer' }).innerText();
    expect(await offers(a)).toBe(await offers(b));
  });

  await step('a rule card says when the whisper comes', async () => {
    await a.getByLabel('Which one', { exact: true }).selectOption('le-overthinker');
    await expect(a.getByRole('list', { name: 'Rule card' })).toContainText('After each commotion');
  });
  await a.getByTestId('splice').scrollIntoViewIfNeeded();
  await shot('rule-card-and-pair');

  await step('A loses the network, is told so, and gets the chapter on a second try', async () => {
    await a.context().setOffline(true);
    await chapters(a).selectOption('ch1');
    await expect(status(a)).toHaveAttribute('data-reason', 'offline', { timeout: 30_000 });
    await expect(a.getByText('The words have not arrived')).toBeVisible();
    await shot('offline');
    await a.context().setOffline(false);
    await expect(async () => {
      const again = a.getByRole('button', { name: 'Try again' });
      if (await again.count()) await again.click();
      await expect(status(a)).toHaveAttribute('data-status', 'ready', { timeout: 4_000 });
    }).toPass({ timeout: 45_000 });
  });

  await step('every chapter of this build arrives on B', async () => {
    const ids = await chapters(b).locator('option:not([disabled])').evaluateAll((all) => all.map((o) => o.value).filter(Boolean));
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      await chapters(b).selectOption(id);
      await expect(chapters(b)).toHaveValue(id);
      await ready(b);
    }
  });
  await shot('chapter');
}
