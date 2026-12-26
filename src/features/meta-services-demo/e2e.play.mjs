// Two phones against the real data layer: every service does what docs/api/services.md promises.
export const timeout = 180;

export default async function ({ a, b, shot, step, expect, reload, allowErrors, pair }) {
  const phones = [a, b];
  const id = (page, name) => page.getByTestId(name);
  const tap = (page, name) => page.getByRole('button', { name, exact: true }).click();
  const both = (check) => Promise.all(phones.map(check));
  // Other modules pay into the same purse (a welcome gift, a milestone), so exact amounts are read from this page's
  // own ledger lines, which are written in the same all-or-nothing batch as the wallet.
  const own = (shells, pearls) => both((page) => expect(id(page, 'own')).toHaveText(`From this page: ${shells} Shells, ${pearls} Pearls`));
  const purse = async (page, name) => Number(((await id(page, name).textContent()) ?? '').replace(/[^0-9]/g, ''));
  const samePurse = async () => {
    for (const name of ['shells', 'pearls']) {
      await expect.poll(async () => (await purse(a, name)) - (await purse(b, name)), { timeout: 20_000 }).toBe(0);
    }
  };

  await step('a reward on A lands in the shared wallet on B', async () => {
    await own(0, 0);
    await samePurse();
    const before = await purse(b, 'shells');
    await tap(a, 'Collect 5 Shells');
    await expect(id(a, 'receipt')).toHaveText('Collected 5 Shells and 0 Pearls');
    await own(5, 0);
    await expect.poll(() => purse(b, 'shells')).toBeGreaterThanOrEqual(before + 5);
    await samePurse();
    await expect(id(b, 'ledger')).toContainText('Skipped a stone');
    await expect(id(a, 'events')).toHaveText('1');
    await expect(id(b, 'events')).toHaveText('0');
  });

  await step('one key pays once, even when both phones ask at the same moment', async () => {
    await both((page) => tap(page, 'Shared find'));
    const paid = /^Collected 5 Shells and 1 Pearl$/;
    const already = 'Already collected, once is enough';
    await both((page) => expect(id(page, 'receipt')).toHaveText(new RegExp(`${paid.source}|${already}`)));
    const receipts = await both((page) => id(page, 'receipt').textContent());
    expect(receipts.filter((text) => paid.test(text))).toHaveLength(1);
    expect(receipts.filter((text) => text === already)).toHaveLength(1);
    await own(10, 1);
    await samePurse();
  });
  await shot('wallet');

  await step('a key claimed offline is held, then settled fairly', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await b.context().setOffline(true);
    await tap(b, 'Open the bottle');
    await expect(id(b, 'receipt')).toHaveText('Saved for when you are back online');
    await tap(a, 'Open the bottle');
    await expect(id(a, 'receipt')).toHaveText('Collected 0 Shells and 1 Pearl');
    await b.context().setOffline(false);
    await expect(id(b, 'own')).toContainText('2 Pearls', { timeout: 20_000 });
    await reload(b); // whatever was still held is settled at start-up
    await own(10, 2);
  });

  await step('two phones spending the whole purse at once: only one can', async () => {
    await samePurse();
    const price = await purse(a, 'shells');
    await both((page) => tap(page, 'Spend it all on a boat'));
    await both((page) => expect(id(page, 'receipt')).toHaveText(/One very fine boat|Not quite enough/));
    const receipts = await both((page) => id(page, 'receipt').textContent());
    expect(receipts.filter((text) => text.startsWith('One very fine boat'))).toHaveLength(1);
    await own(10 - price, 2);
    await samePurse();
  });

  await step('the purchase can be returned', async () => {
    const buyer = (await a.getByRole('button', { name: 'Return the boat' }).count()) ? a : b;
    await tap(buyer, 'Return the boat');
    await expect(id(buyer, 'receipt')).toHaveText('Boat returned, Shells are back');
    await own(10, 2);
  });

  await step('daily caps hold and say so kindly', async () => {
    await tap(a, 'Collect a bucket');
    await expect(id(a, 'room')).toHaveText('Resting until morning');
    await tap(a, 'Collect 5 Shells');
    await expect(id(a, 'receipt')).toHaveText('Your shells are resting until morning');
  });

  await step('a note reaches the inbox, collapses, and can be taken back', async () => {
    await tap(a, 'Leave a note');
    await expect(id(b, 'inbox')).toContainText(`Note 1 from ${pair.a.name}`);
    await expect(id(b, 'badge')).toContainText('1');
    await tap(a, 'Leave a note');
    await expect(id(b, 'inbox')).toContainText(`Note 2 from ${pair.a.name}`);
    await expect(id(b, 'inbox')).not.toContainText('Note 1');
    await expect(id(b, 'badge')).toContainText('1');
    await expect(id(a, 'inbox')).toContainText('All quiet on the raft');
    await tap(a, 'Take the note back');
    await expect(id(b, 'inbox')).toContainText('All quiet on the raft');
  });

  await step('a wave goes out once an hour, and opening an item reads it', async () => {
    await tap(a, 'Send a wave');
    await expect(a.getByRole('button', { name: 'Wave sent' })).toBeDisabled();
    await expect(id(b, 'inbox')).toContainText(`${pair.a.name} waves hello`);
    await tap(a, 'Leave a note');
    await expect(id(b, 'inbox')).toContainText(`Note 3 from ${pair.a.name}`);
    await expect(id(b, 'badge')).toContainText('2');
    await shot('inbox');
    await id(b, 'inbox').getByText(/^Note 3/).click();
    await expect(b.getByText('You followed the link in a note')).toBeVisible();
    await expect(id(b, 'badge')).toContainText('1');
  });

  await step('stats and head-to-head agree on both phones', async () => {
    await tap(a, 'I won');
    await expect(id(a, 'h2h')).toHaveText(`You 1 – 0 ${pair.b.name}`);
    await expect(id(b, 'h2h')).toHaveText(`You 0 – 1 ${pair.a.name}`); // right before B has recorded its side
    await tap(b, 'They won');
    await expect(id(a, 'plays')).toContainText(`1 played by you, 1 by ${pair.b.name}. Best score 21`);
    await expect(id(a, 'h2h')).toHaveText(`You 1 – 0 ${pair.b.name}`);
    await both((page) => tap(page, 'We drew'));
    await both((page) => expect(id(page, 'h2h')).toContainText('1 drawn'));
  });

  await step('a day marked by both, at once, makes one shared day and one Pearl', async () => {
    await both((page) => tap(page, 'Check the tide'));
    await both((page) => expect(id(page, 'ritual')).toHaveText('You have both looked at the tide today'));
    await both((page) => expect(id(page, 'streak')).toHaveText('1 day for you, 1 together'));
    await both((page) => expect(id(page, 'own')).toContainText('3 Pearls'));
  });

  await step('a reward can be undone from either phone, once even when both ask', async () => {
    await both((page) => tap(page, 'Put the bottle back'));
    await both((page) => expect(id(page, 'receipt')).toHaveText(/The bottle is back in the sea|No bottle to put back/));
    const receipts = await both((page) => id(page, 'receipt').textContent());
    expect(receipts.filter((text) => text === 'The bottle is back in the sea')).toHaveLength(1);
    await both((page) => expect(id(page, 'own')).toContainText('2 Pearls'));
    await samePurse();
  });

  await step('the feed is worded for whoever is looking', async () => {
    await tap(a, 'Post my moment');
    await expect(id(a, 'feed')).toContainText('You built a sandcastle');
    await expect(id(b, 'feed')).toContainText(`${pair.a.name} built a sandcastle`);
    await both((page) => tap(page, 'Post our moment'));
    await both((page) => expect(id(page, 'feed').getByText('You two watched the sunset')).toHaveCount(1));
  });
  await shot('days-and-feed');

  await step('settings: shared, mine, and one that needs both', async () => {
    await tap(a, 'More Minutes per round');
    await a.getByRole('switch', { name: 'Show hints' }).click();
    await expect(a.getByRole('switch', { name: 'Show hints' })).toHaveAttribute('aria-checked', 'false');
    await expect(b.getByText('6', { exact: true })).toBeVisible();
    await expect(b.getByRole('switch', { name: 'Show hints' })).toHaveAttribute('aria-checked', 'true');
    await a.getByRole('switch', { name: 'Late-night questions' }).click();
    await expect(id(b, 'optin')).toHaveText('Late-night questions are closed');
    await b.getByRole('switch', { name: 'Late-night questions' }).click();
    await both((page) => expect(id(page, 'optin')).toHaveText('Late-night questions are open'));
    await a.getByRole('switch', { name: 'Late-night questions' }).click();
    await both((page) => expect(id(page, 'optin')).toHaveText('Late-night questions are closed'));
  });
  await shot('settings');

  await step('everything is still there after a reload', async () => {
    await reload(a);
    await expect(id(a, 'streak')).toHaveText('1 day for you, 1 together');
    await expect(id(a, 'h2h')).toContainText('1 drawn');
    await expect(id(a, 'own')).toContainText('2 Pearls');
    await samePurse();
    await expect(a.getByRole('switch', { name: 'Show hints' })).toHaveAttribute('aria-checked', 'false');
  });
}
