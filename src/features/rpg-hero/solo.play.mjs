// Acceptance 20: one phone, and nobody else for the whole run. Also the edges that one phone can show: an address past the first open step,
// a reload in the middle of signing, every edit on the sheet, a Path, a Rethink that is put back, and what works out of range.
//   node scripts/play.mjs rpg-hero --unpaired --file src/features/rpg-hero/solo.play.mjs
export const timeout = 600;
export default async function ({ a, shot, step, expect, goto, reload, allowErrors }) {
  const next = a.getByRole('button', { name: 'Next', exact: true });
  await step('make a Tender alone', async () => {
    await goto(a, '/f/rpg-hero/new/traits');
    await expect(a.getByText('2 of 6: Name')).toBeVisible();
    await shot('solo-name');
    await a.getByLabel('Name', { exact: true }).fill('Pepperwort Longname');
    await expect(a.getByText('This is Pepperwort L.')).toBeVisible();
    await next.click();
    await a.getByRole('radio', { name: /Second Career/ }).click();
    await a.waitForTimeout(300);
    await shot('solo-origin');
    await next.click();
    await a.getByRole('button', { name: /^Bold/ }).click();
    await a.getByRole('button', { name: /^Curious/ }).click();
    await next.click();
    await a.getByRole('radio', { name: /^Lightkeeper/ }).click();
    await expect(a.getByText('Every pair works.')).toBeVisible();
    await next.click();
    await next.click();
    await a.getByRole('button', { name: 'Sign the register' }).click();
    await a.waitForTimeout(120);
    await reload(a);
    const sign = a.getByRole('button', { name: 'Sign the register' });
    const home = a.getByTestId('hero-name').or(a.getByRole('heading', { name: 'One end tied.' }));
    await expect(sign.or(home).first()).toBeVisible();
    if (await sign.count()) await sign.click();
    await expect(home.first()).toBeVisible({ timeout: 20000 });
    await goto(a, '/f/rpg-hero/welcome');
    await expect(a.getByText(/Fray has the other end/)).toBeVisible();
    await shot('solo-welcome');
  });
  await step('one Tender, one Memento, one line', async () => {
    const n = await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const out = {};
      for (const c of ['rpg-save.heroes', 'rpg-save.items', 'rpg-save.orders', 'rpg-hero.drafts']) { await db.load(c); out[c] = db.list(c).filter((d) => d.data).length; }
      return out;
    });
    expect(n['rpg-save.heroes']).toBe(1);
    expect(n['rpg-save.items']).toBe(1);
    expect(n['rpg-hero.drafts']).toBe(0);
  });
  await step('edit everything, alone', async () => {
    await goto(a, '/f/rpg-hero');
    await a.getByTestId('edit-row').getByText('Name', { exact: true }).click();
    await a.getByRole('textbox', { name: 'Name' }).fill('Pip');
    await shot('solo-edit-name');
    await a.getByRole('button', { name: 'Save' }).click();
    await expect(a.getByTestId('hero-name')).toHaveText('Pip');
    await a.getByTestId('edit-row').getByText('Colors', { exact: true }).click();
    await a.getByRole('radio', { name: /^Trim: Plum/ }).click();
    await shot('solo-colors');
    await a.getByRole('button', { name: 'Save' }).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await a.locator('[data-stat="poise"]').click();
    await a.waitForTimeout(400);
    await shot('solo-stat');
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await a.getByRole('button', { name: /Memento/ }).click();
    await a.waitForTimeout(400);
    await shot('solo-memento');
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await a.getByRole('button', { name: 'How I play' }).click();
    await a.waitForTimeout(400);
    await shot('solo-how');
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await a.getByRole('navigation', { name: 'Whose Tender' }).getByRole('button').last().click();
    await expect(a.getByText('Your other half can join from Home whenever you are ready.')).toBeVisible();
    await shot('solo-other');
  });
  await step('level 12: a Path, points, and the Knack keeps', async () => {
    await goto(a, '/f/rpg-hero/dev');
    for (let i = 0; i < 4; i += 1) await a.getByRole('button', { name: /more|increase|plus/i }).first().click();
    await a.getByRole('button', { name: 'Grant XP to level 12' }).click();
    await expect(a.getByText('Level 12', { exact: true })).toBeVisible();
    await goto(a, '/f/rpg-hero');
    await expect(a.getByTestId('pending')).toBeVisible();
    await a.getByRole('tab', { name: /Growth/ }).click();
    await a.getByRole('button', { name: /^Take up/ }).first().click();
    await shot('solo-path-ask');
    await a.getByRole('alertdialog').or(a.getByRole('dialog')).getByRole('button', { name: /^Take up/ }).click();
    await expect(a.getByRole('button', { name: /in the loadout\?/ })).toBeVisible();
    await a.waitForTimeout(500);
    await shot('solo-path');
    await a.getByRole('button', { name: 'Rethink' }).click();
    await a.waitForTimeout(200);
    await a.locator('[data-trait="heart"]').scrollIntoViewIfNeeded();
    await shot('solo-rethink');
    await a.getByRole('button', { name: 'Put it back' }).click();
    await a.getByRole('button', { name: /in the loadout\?/ }).click();
    await expect(a.getByTestId('loadout').getByRole('button')).toHaveCount(4);
    await a.waitForTimeout(400);
    await expect(a.getByRole('heading', { name: 'Loadout' })).toBeInViewport();
    await shot('solo-skills');
    await a.getByRole('tab', { name: /Knacks/ }).click();
    await expect(a.getByText('A Pair Knack takes a pair. This one keeps.').first()).toBeVisible();
    await shot('solo-knacks');
  });
  await step('offline: orders keep, a swap goes back', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch|WebSocket|net::|Failed to load/i);
    await a.getByRole('tab', { name: 'Orders' }).click();
    await a.getByRole('tab', { name: 'Skills' }).click();
    await a.getByRole('tab', { name: 'Orders' }).click();
    await a.context().setOffline(true);
    await a.waitForTimeout(1500);
    await a.getByRole('button', { name: 'Clear order 1' }).click();
    await expect(a.getByText('Orders saved')).toBeVisible();
    await shot('solo-offline-orders');
    await a.getByRole('tab', { name: 'Skills' }).click();
    const before = await a.getByTestId('loadout').innerText();
    await a.getByTestId('loadout').getByRole('button').nth(0).click();
    await a.getByTestId('loadout').getByRole('button').nth(1).click();
    await expect(a.getByText(/The lines need a connection for this one/).first()).toBeVisible({ timeout: 15000 });
    await expect.poll(() => a.getByTestId('loadout').innerText()).toBe(before);
    await shot('solo-offline-swap');
    await a.context().setOffline(false);
  });
}
