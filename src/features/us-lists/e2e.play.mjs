// Two phones, one shop: adding together, the forgiving tick, a Tide Run from last call to landed, a repeating
// to-do with thanks, a claim, a list only one of them knows about, and a stretch with no signal.
export const timeout = 900;

export default async function play({ a, b, open, reload, shot, step, expect }) {
  const slow = { timeout: 30_000 };
  const bar = (page) => page.getByLabel(/^Add to /).first();
  const row = (page, title) => page.locator(`[data-item="${title}"]`);
  const box = (page, title) => row(page, title).getByRole('checkbox');
  const add = async (page, text) => {
    await bar(page).fill(text);
    await bar(page).press('Enter');
    await expect(bar(page)).toHaveValue('');
  };
  /** Put the keyboard away: the shortcuts under the list come back. */
  const rest = (page) => page.evaluate(() => document.activeElement?.blur());
  const button = (page, name) => page.getByRole('button', { name }).first();
  const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const headings = (page) => page.locator('[data-list] h2').allInnerTexts();

  await step('both phones open on the same two lists', async () => {
    for (const page of [a, b]) {
      await expect(page.locator('[data-card]')).toHaveCount(2, slow);
      await expect(page.locator('[data-card="groceries"]')).toContainText('Groceries');
      await expect(page.locator('[data-card="todo"]')).toContainText('To-dos');
      expect(await fits(page)).toBe(true);
    }
    await shot('home-first');
  });

  await step('three things in one go land in their own sections', async () => {
    for (const page of [a, b]) await page.locator('[data-card="groceries"]').click();
    await expect(a.getByText('Nothing to get')).toBeVisible(slow);
    await shot('empty', { only: 'a' });
    await add(a, 'oat milk, 2 lemons, rice');
    for (const page of [a, b]) for (const t of ['oat milk', 'lemons', 'rice']) await expect(row(page, t)).toBeVisible(slow);
    await expect(row(b, 'lemons')).toContainText('×2');
    await expect(bar(a)).toBeFocused();
    const heads = (await headings(b)).join('|');
    for (const s of ['Fruit & veg', 'Dairy', 'Pantry']) expect(heads).toContain(s);
    await expect(box(b, 'oat milk')).toHaveAccessibleName(/added by .+, not ticked/);
    await shot('added');
  });

  await step('the same thing from both is one row and a moment', async () => {
    await add(b, 'lemon');
    for (const page of [a, b]) {
      await expect(page.getByText('You both added Lemons.', { exact: false }).first()).toBeAttached(slow);
      await expect(page.locator('[data-item]')).toHaveCount(3);
    }
    await shot('great-minds', { settle: false });
    await expect(row(a, 'lemons')).toContainText('×2');
  });

  await step('half a kilo and a kilo, and a note on something already there', async () => {
    await add(a, '500 g flour');
    await expect(row(b, 'flour')).toContainText('500 g', slow);
    await add(b, '1 kg flour // the strong one');
    for (const page of [a, b]) {
      await expect(row(page, 'flour')).toContainText('1.5 kg', slow);
      await expect(row(page, 'flour')).toContainText('the strong one');
    }
    await button(a, 'More about Flour').click();
    await a.getByRole('button', { name: 'More How many' }).click();
    await expect(row(b, 'flour')).toContainText('2 kg', slow);
    await shot('amounts', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(row(b, 'flour')).toHaveCount(0, slow);
  });

  await step('a tick settles into the basket and comes back where it was', async () => {
    await box(a, 'oat milk').click();
    await expect(box(a, 'oat milk')).toHaveAttribute('aria-checked', 'true');
    await expect(a.getByText('Oat milk is in the basket', { exact: true })).toBeVisible();
    await shot('struck', { only: 'a', settle: false });
    await expect(button(a, /In the basket · 1/)).toBeVisible(slow);
    await expect(row(a, 'oat milk')).toHaveCount(0);
    await expect(button(b, /In the basket · 1/)).toBeVisible(slow);
    await button(b, /In the basket · 1/).click();
    await box(b, 'oat milk').click();
    await expect(button(a, /In the basket/)).toHaveCount(0, slow);
    await expect(box(a, 'oat milk')).toHaveAttribute('aria-checked', 'false');
  });

  await step('the row sheet: a note, a new section, a staple', async () => {
    await add(a, 'tahini');
    await button(a, 'More about Tahini').click();
    await a.getByLabel('Note').fill('the big jar');
    await a.getByLabel('Section').selectOption('snacks');
    await a.getByRole('switch', { name: /Staple/ }).click();
    await shot('item-sheet', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: /close/i }).first().click();
    await expect(row(b, 'tahini')).toContainText('the big jar', slow);
    expect((await headings(b)).join('|')).toContain('Snacks');
    await rest(b);
    await button(b, 'Staples').click();
    await expect(b.locator('[data-staple="tahini"]')).toContainText('on the list', slow);
    await shot('staples', { only: 'b' });
    await button(b, 'Done').click();
    await expect(bar(b)).toBeVisible(slow);
  });

  await step('heading out: a last call, a late coffee, a race along the wave', async () => {
    await rest(a);
    await button(a, 'Heading out').click();
    await expect(a.getByText('Last call is out', { exact: false })).toBeVisible(slow);
    await expect(b.getByText('Last call!', { exact: false })).toBeVisible(slow);
    await shot('run-start');
    await add(b, 'coffee');
    const coffee = a.locator('[data-tile="coffee"]');
    await expect(coffee).toContainText('last call', slow);
    const place = () => a.locator('[data-tile]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tile')));
    const before = await place();
    await coffee.click();
    await a.locator('[data-tile="rice"]').click();
    await expect(b.getByText('2 of 5', { exact: true })).toBeVisible(slow);
    expect(await place()).toEqual(before);
    await button(b, /Cheer/).click();
    await expect(a.getByRole('status').filter({ hasText: /cheering|splash|waving|paddling|Go on|dance/ })).toBeVisible(slow);
    await shot('run-going', { settle: false });
    await a.locator('[data-tile="lemons"]').click();
    await expect(b.getByText('3 of 5', { exact: true })).toBeVisible(slow);
    // What is in the basket now is the run: nobody empties it from the sofa.
    await expect(button(b, /In the basket · 3/)).toBeVisible(slow);
    await expect(b.getByRole('button', { name: 'Clear basket' })).toHaveCount(0);
  });

  await step('landed: the card, what is left, and a thank-you', async () => {
    await button(a, /Landed/).click();
    await expect(a.getByRole('dialog')).toContainText('3 of 5');
    await expect(b.getByText(/landed · 3 of 5/)).toBeVisible(slow);
    await expect(b.getByText(/Still open: .*Tahini/)).toBeVisible();
    await shot('landed');
    await button(a, 'Clear basket').click();
    await expect(row(a, 'rice')).toHaveCount(0, slow);
    await button(b, /I saw that/).click();
    await expect(a.getByText(/You landed/)).toBeVisible(slow);
    await shot('thanked');
    await bar(a).click();
    await expect(a.locator('[data-recents]')).toContainText('Rice', slow);
    await shot('recents', { only: 'a' });
  });

  await step('a flare names one thing and goes to the top', async () => {
    await button(b, 'List options').click();
    await b.getByRole('menuitem', { name: 'Send a flare' }).click();
    await b.getByLabel('The one thing').fill('batteries, tape');
    await expect(b.getByText('A flare carries one thing.', { exact: false })).toBeVisible();
    await b.getByLabel('The one thing').fill('batteries');
    await shot('flare', { only: 'b' });
    await button(b, /Send flare/).click();
    await expect(row(a, 'batteries')).toBeVisible(slow);
    expect((await headings(a))[0]).toContain('Up top');
  });

  await step('a repeating to-do: assigned, done, thanked, undone', async () => {
    for (const page of [a, b]) await open(page, '/list/todo');
    await add(a, 'bins every thu @them');
    await expect(row(b, 'bins')).toBeVisible(slow);
    const due = await row(b, 'bins').innerText();
    await box(b, 'bins').click();
    await expect(button(a, /Done · last 14 days · 1/)).toBeVisible(slow);
    await expect(button(b, /Done · last 14 days · 1/)).toBeVisible(slow);
    await button(a, /Done · last 14 days/).click();
    await expect(a.locator('[data-done="bins"]')).toBeVisible();
    await expect.poll(async () => (await row(b, 'bins').innerText()) !== due, slow).toBe(true);
    await a.locator('[data-done="bins"]').getByRole('button', { name: /I saw that/ }).click();
    await shot('todo-done');
    await button(b, /Done · last 14 days/).click();
    await button(b, 'Undo Bins').click();
    await expect.poll(async () => row(b, 'bins').innerText(), slow).toBe(due);
    await expect(a.locator('[data-done]')).toHaveCount(0, slow);
  });

  await step('one of them has this', async () => {
    await add(a, 'call the landlord');
    await row(a, 'call the landlord').getByRole('button', { name: 'I’ve got this' }).click();
    await expect(row(b, 'call the landlord').getByRole('img', { name: /has this one/ })).toBeVisible(slow);
    await expect(row(b, 'call the landlord').getByRole('button', { name: 'I’ve got this' })).toHaveCount(0);
    await add(b, 'overripe bananas into bread fri');
    // A small chip with room for a thumb around it.
    const chip = row(b, 'overripe bananas into bread').getByRole('button', { name: 'I’ve got this' });
    await expect(chip).toBeVisible(slow);
    const reachable = await chip.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      let [top, bottom] = [r.top, r.bottom];
      while (document.elementFromPoint(x, top - 1)?.closest('button') === el) top -= 1;
      while (document.elementFromPoint(x, bottom + 1)?.closest('button') === el) bottom += 1;
      return bottom - top;
    });
    expect(reachable).toBeGreaterThanOrEqual(43);
    // Both reach for the same one at once: the first claim holds, and the other phone is told who has it.
    await add(a, 'water the ferns');
    await expect(row(b, 'water the ferns')).toBeVisible(slow);
    const reach = (page) => row(page, 'water the ferns').getByRole('button', { name: 'I’ve got this' }).click({ timeout: 4000 }).catch(() => undefined);
    await Promise.all([reach(a), reach(b)]);
    const mine = (page) => row(page, 'water the ferns').getByRole('button', { name: 'Yours' }).count();
    for (const page of [a, b]) await expect(row(page, 'water the ferns').getByRole('img', { name: /ha(s|ve) this one/ })).toHaveCount(1, slow);
    await expect.poll(async () => (await mine(a)) + (await mine(b)), slow).toBe(1);
    await shot('dibs');
    for (const page of [a, b]) expect(await page.locator('body').innerText()).not.toMatch(/overdue/i);
  });

  await step('a list just for A, then for both', async () => {
    await open(a, '/new');
    await a.getByRole('radio', { name: /Checklist/ }).click();
    await a.getByLabel('Name').fill('Surprise plans');
    await a.getByRole('radio', { name: 'Just me' }).click();
    await shot('new-list', { only: 'a' });
    await button(a, 'Create').click();
    await add(a, 'candles, playlist');
    await expect(row(a, 'candles')).toBeVisible(slow);
    await open(b, '/');
    await expect(b.locator('[data-card]')).toHaveCount(2, slow);
    await expect(b.getByText('Surprise plans')).toHaveCount(0);
    await button(a, 'List options').click();
    await a.getByRole('menuitem', { name: 'List settings' }).click();
    await a.getByRole('button', { name: /^Share with/ }).click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: 'Share it' }).click();
    const card = b.locator('[data-card]').filter({ hasText: 'Surprise plans' });
    await expect(card).toContainText('2 open', slow);
    await shot('shared-now');
  });

  await step('shared only with a signal, and then whole: B finishes what A once undid', async () => {
    await open(a, '/new');
    await a.getByRole('radio', { name: /To-dos/ }).click();
    await a.getByLabel('Name').fill('Party');
    await a.getByRole('radio', { name: 'Just me' }).click();
    await button(a, 'Create').click();
    await add(a, 'order cake');
    await box(a, 'order cake').click();
    await box(a, 'order cake').click();
    await expect(box(a, 'order cake')).toHaveAttribute('aria-checked', 'false');
    await button(a, 'List options').click();
    await a.getByRole('menuitem', { name: 'List settings' }).click();
    const share = async () => {
      await a.getByRole('button', { name: /^Share with/ }).click();
      await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: 'Share it' }).click();
    };
    await open(b, '/');
    await a.context().setOffline(true);
    await a.waitForTimeout(1500);
    await share();
    await expect(a.getByText('Sharing needs a connection.', { exact: false })).toBeVisible(slow);
    await a.context().setOffline(false);
    await a.waitForTimeout(6000);
    const card = b.locator('[data-card]').filter({ hasText: 'Party' });
    await expect(card).toHaveCount(0); // it did not go out on its own
    await expect(a.getByText('🔒 Just you')).toBeVisible();
    await share();
    await expect(card).toContainText('1 open', slow);
    await card.click();
    await box(b, 'order cake').click();
    await expect(button(b, /Done · last 14 days · 1/)).toBeVisible(slow);
    await reload(b);
    await expect(button(b, /Done · last 14 days · 1/)).toBeVisible(slow);
    await expect(row(b, 'order cake')).toHaveCount(0);
  });

  await step('a trip: three panes, a claim, packed, and next time starts from it', async () => {
    await open(a, '/new/packing');
    await a.getByLabel('Where to').fill('Seal Bay');
    await a.getByRole('button', { name: /Beach/ }).or(a.getByRole('checkbox', { name: /Beach/ })).first().click();
    await shot('new-packing', { only: 'a' });
    await a.getByLabel('Start from').selectOption({ label: 'Blank' });
    await button(a, 'Create').click();
    await add(a, 'socks, kite @us');
    await expect(row(a, 'socks')).toContainText('×3', slow);
    await a.getByRole('radio', { name: /Ours/ }).click();
    await row(a, 'kite').getByRole('button', { name: /bring it/ }).click();
    await open(b, '/');
    await b.locator('[data-card]').filter({ hasText: 'Seal Bay' }).click();
    await b.getByRole('radio', { name: /Ours/ }).click();
    await expect(row(b, 'kite').getByRole('img', { name: /has this one/ })).toBeVisible(slow);
    await shot('packing');
    await box(b, 'kite').click();
    await a.getByRole('radio', { name: /Mine/ }).click();
    await box(a, 'socks').click();
    await expect(a.getByText('All packed')).toBeVisible(slow);
    await shot('packed');
    await button(a, 'Archive this trip').click();
    await expect(a.getByText(/Archived · 1/)).toBeVisible(slow);
    await open(a, '/new/packing');
    await a.getByRole('button', { name: /Beach/ }).or(a.getByRole('checkbox', { name: /Beach/ })).first().click();
    await a.getByLabel('Start from').selectOption({ index: 0 });
    await expect(a.getByText('2 things, scaled for 2 nights')).toBeVisible(slow);
  });

  await step('no signal: both keep going, and it all adds up', async () => {
    for (const page of [a, b]) {
      await open(page, '/list/groceries');
      await expect(row(page, 'batteries')).toBeVisible(slow);
    }
    await a.context().setOffline(true);
    await expect(a.getByText('Everything you do here will sync.', { exact: false })).toBeVisible(slow);
    await add(a, 'plums, soap');
    await box(a, 'batteries').click();
    await add(b, 'plum, bread');
    await expect(row(a, 'soap')).toBeVisible();
    await shot('offline', { only: 'a' });
    await expect(row(b, 'soap')).toHaveCount(0);
    await a.context().setOffline(false);
    for (const page of [a, b]) {
      for (const t of ['soap', 'bread']) await expect(row(page, t)).toHaveCount(1, slow);
      await expect(page.locator('[data-item^="plum"]')).toHaveCount(1);
      await expect(button(page, /In the basket · 1/)).toBeVisible(slow);
    }
  });

  await step('both without signal: one row, and one turn of the bins', async () => {
    const away = async (off) => {
      for (const page of [a, b]) await page.context().setOffline(off);
      if (off) for (const page of [a, b]) await expect(page.getByText('Everything you do here will sync.', { exact: false })).toBeVisible(slow);
    };
    await away(true);
    await add(a, 'ginger');
    await add(b, '2 ginger');
    await away(false);
    for (const page of [a, b]) {
      await expect(box(page, 'ginger')).toHaveAccessibleName(/added by .+ and .+, not ticked/, slow);
      await expect(row(page, 'ginger')).toHaveCount(1);
    }
    for (const page of [a, b]) await open(page, '/list/todo');
    await add(a, 'sheets every thu');
    await expect(row(b, 'sheets')).toBeVisible(slow);
    const due = await row(b, 'sheets').innerText();
    await away(true);
    for (const page of [a, b]) await box(page, 'sheets').click();
    await away(false);
    for (const page of [a, b]) {
      await expect(button(page, /Done · last 14 days · 1/)).toBeVisible(slow);
      await expect.poll(async () => (await row(page, 'sheets').innerText()) !== due, slow).toBe(true);
    }
    await expect.poll(async () => (await row(a, 'sheets').getByText(/\d/).allInnerTexts()).join() === (await row(b, 'sheets').getByText(/\d/).allInnerTexts()).join(), slow).toBe(true);
    await shot('one-turn');
    for (const page of [a, b]) {
      await open(page, '/list/groceries');
      await expect(row(page, 'soap')).toBeVisible(slow);
    }
  });

  await step('removed and brought back, and still there after a reload', async () => {
    await button(a, 'More about Soap').click();
    await a.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(row(b, 'soap')).toHaveCount(0, slow);
    await open(b, '/removed');
    await button(b, 'Bring back Soap').click();
    await expect(row(a, 'soap')).toBeVisible(slow);
    await reload(a);
    await expect(row(a, 'soap')).toBeVisible(slow);
    await open(a, '/');
    await open(b, '/');
    for (const page of [a, b]) expect(await fits(page)).toBe(true);
    await shot('home-later');
  });
}
