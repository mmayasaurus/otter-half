// Two phones on the kit's demo page, which keeps a real shared list: twin adds, chips, a pasted block, adding
// offline, removing and restoring, and a title both edited at once. Checklist items 13, 14 and 18 of the spec.
export const route = '/src/kits/us-plan-kit/dev/demo.html?only=list';
export const timeout = 240;

const box = (p) => p.getByRole('textbox', { name: 'Add to the list' });
const names = (p) => p.locator('[data-name]').allTextContents();
const chip = (p, name) => p.getByRole('button', { name });
const paste = (p, text) =>
  box(p).evaluate((el, t) => {
    const data = new DataTransfer();
    data.setData('text/plain', t);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);

export default async function ({ a, b, shot, step, expect, reload, pair, allowErrors }) {
  const partnerOfA = await step('both phones open the list', async () => {
    for (const p of [a, b]) await expect(box(p)).toBeVisible();
    await box(a).focus();
    await chip(a, 'Whose is it?').click();
    const labels = await a.getByRole('dialog').getByRole('button').allInnerTexts();
    await shot('who-editor');
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
    return labels.map((l) => l.trim()).find((l) => l && !['me', 'us', 'Done', 'Close'].includes(l));
  });

  await step('both add milk at the same moment: one row, both names on it', async () => {
    await Promise.all([box(a).fill('milk'), box(b).fill('Milk ')]);
    await Promise.all([box(a).press('Enter'), box(b).press('Enter')]);
    for (const p of [a, b]) {
      await expect(p.getByText('great minds')).toBeVisible();
      expect((await names(p)).length).toBe(1);
      await expect(box(p)).toHaveValue('');
      await expect(box(p)).toBeFocused();
    }
  });

  await step('chips show what was understood before adding; the partner gets the quantity', async () => {
    const first = (partnerOfA ?? 'them').split(/\s/)[0];
    await box(a).fill(`2 lemons @${first.toLowerCase()}`);
    await expect(chip(a, 'Quantity 2. Change')).toHaveText('×2');
    await expect(chip(a, `For ${partnerOfA}. Change`)).toBeVisible();
    await shot('chips');
    await a.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(b.locator('[data-row]', { hasText: 'lemons' })).toContainText('2×');
  });

  await step('a pasted block arrives in the pasted order', async () => {
    await paste(a, '- oats\n- eggs\n- [ ] bread\n4) tea\nsoap');
    await expect.poll(() => names(b)).toEqual([expect.stringMatching(/^milk$/i), 'lemons', 'oats', 'eggs', 'bread', 'tea', 'soap']);
    expect(await names(a)).toEqual(await names(b));
    await shot('pasted');
  });

  await step('a pasted block leaves the half-typed line and its chip alone', async () => {
    await box(b).fill('cheese');
    await chip(b, 'Whose is it?').click();
    await b.getByRole('dialog').getByRole('button', { name: 'us', exact: true }).click();
    await expect(chip(b, 'For both of you. Change')).toBeVisible();
    await paste(b, 'rope\ntape');
    await expect.poll(async () => (await names(a)).slice(-2)).toEqual(['rope', 'tape']);
    await expect(box(b)).toHaveValue('cheese');
    await expect(chip(b, 'For both of you. Change')).toBeVisible();
    await box(b).press('Enter');
    await expect.poll(async () => (await names(a)).at(-1)).toBe('cheese');
    await expect(chip(b, 'For both of you. Change')).toHaveCount(0);
  });

  await step('adding a name that is already waiting leaves the row where it is', async () => {
    const before = await names(a);
    await box(b).fill('Oats, honey');
    await box(b).press('Enter');
    await expect.poll(async () => (await names(a)).map((n) => n.toLowerCase())).toEqual([...before.map((n) => n.toLowerCase()), 'honey']);
  });

  await step('offline the bar adds as always, and the row arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch|WebSocket|net::/);
    await a.context().setOffline(true);
    await box(a).fill('coffee beans (the good ones)');
    await box(a).press('Enter');
    await expect(a.locator('[data-row]', { hasText: 'coffee beans' })).toContainText('the good ones');
    await expect(box(a)).toHaveValue('');
    expect(await names(b)).not.toContain('coffee beans');
    await a.context().setOffline(false);
    await expect(b.locator('[data-row]', { hasText: 'coffee beans' })).toBeVisible({ timeout: 30_000 });
  });

  await step('a removed row waits in the drawer and either phone brings it back', async () => {
    await a.getByRole('button', { name: 'Remove eggs' }).click();
    await expect(b.getByRole('button', { name: 'Bring back eggs' })).toBeVisible();
    expect(await names(b)).not.toContain('eggs');
    await b.getByRole('button', { name: 'Bring back eggs' }).click();
    await expect.poll(() => names(a)).toContain('eggs');
    expect(await names(a)).toEqual(await names(b));
  });

  await step('both change the title offline: the text that lost can be brought back', async () => {
    for (const p of [a, b]) await p.context().setOffline(true);
    for (const [p, text] of [[a, 'Oat milk'], [b, 'Milk (2 L)']]) {
      await p.getByLabel('Shared title').fill(text);
      await p.getByRole('button', { name: 'Save' }).click();
    }
    for (const p of [a, b]) await p.context().setOffline(false);
    const restore = (p) => p.getByRole('button', { name: /· Restore$/ });
    await expect(restore(a)).toBeVisible({ timeout: 30_000 });
    await expect(restore(b)).toBeVisible({ timeout: 30_000 });
    const won = await a.locator('[data-title]').innerText();
    await expect(b.locator('[data-title]')).toHaveText(won);
    await shot('losing-edit');
    await restore(a).click();
    for (const p of [a, b]) {
      await expect(p.locator('[data-title]')).toHaveText(won === 'Oat milk' ? 'Milk (2 L)' : 'Oat milk');
      await expect(restore(p)).toHaveCount(0);
    }
  });

  await step('touching up your own title twice is no clash', async () => {
    for (const text of ['Oat milk 1 L', 'Oat milk 2 L']) {
      await a.getByLabel('Shared title').fill(text);
      await a.getByRole('button', { name: 'Save' }).click();
      await expect(b.locator('[data-title]')).toHaveText(text);
    }
    for (const p of [a, b]) await expect(p.getByRole('button', { name: /· Restore$/ })).toHaveCount(0);
  });

  await step('after a reload everything is still there, in order', async () => {
    const before = await names(b);
    await reload(b);
    await expect.poll(() => names(b)).toEqual(before);
  });
}
