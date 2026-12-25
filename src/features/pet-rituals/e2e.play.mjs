// Two phones, one evening: an echo left and breathed along with later, a private Lantern Hour, and a raft that
// completes whenever the other one arrives. `fast=1` (development builds only) shortens the waits.
export const route = '/f/pet-rituals?fast=1';
export const timeout = 420; // seconds

const HOME = '/f/pet-rituals?fast=1';
const slow = { timeout: 30_000 };

export default async function play({ a, b, shot, step, expect, goto, reload }) {
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const press = (page, name) => button(page, name).first().click(slow);
  const view = (page, name, value) => expect(page.locator(`[data-${name}]`)).toHaveAttribute(`data-${name}`, value, slow);

  await step('Tandem opens on both phones', async () => {
    for (const page of [a, b]) await expect(page.locator('[data-ritual="Tide Breath"]')).toBeVisible(slow);
    await shot('home');
  });

  await step('A leaves a breath echo', async () => {
    await a.locator('[data-ritual="Tide Breath"]').click();
    await expect(button(a, 'Record')).toBeVisible(slow);
    await shot('breath-menu');
    await press(a, 'Record');
    await expect(button(a, 'Begin')).toBeVisible(slow);
    await shot('record-intro', { only: 'a' });
    await press(a, 'Begin');
    const pad = a.locator('[data-pad]');
    await expect(pad).toBeVisible(slow);
    const box = await pad.boundingBox();
    await a.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 3; i++) {
      await a.mouse.down();
      await a.waitForTimeout(2600);
      if (i === 1) await shot('recording', { only: 'a' });
      await a.mouse.up();
      await a.waitForTimeout(3400);
    }
    await press(a, 'Finish and keep');
    await expect(a.locator('[data-review]')).toBeVisible(slow);
    await a.getByRole('button', { name: 'My slow one. Borrow it.' }).click();
    await shot('review', { only: 'a' });
    await press(a, /^Leave it for /);
    await expect(a.getByText('Your echoes')).toBeVisible(slow);
    await shot('echo-left', { only: 'a' });
  });

  await step('B finds it later and breathes along', async () => {
    await goto(b, HOME);
    await expect(b.getByText(/^An echo from .+ is here\.$/).first()).toBeVisible(slow);
    await b.locator('[data-ritual="Tide Breath"]').click();
    await expect(b.getByText('new', { exact: true })).toBeVisible(slow);
    await shot('echo-waiting', { only: 'b' });
    await b.getByText('My slow one. Borrow it.').click();
    await expect(b.locator('[data-note]')).toBeVisible(slow);
    await shot('echo-ready', { only: 'b' });
    await press(b, 'Begin');
    await view(b, 'echo-view', 'breathe');
    await shot('breathing-along', { only: 'b' });
    await press(b, 'Pause');
    await view(b, 'echo-view', 'paused');
    await shot('paused', { only: 'b' });
    await press(b, 'Resume');
    await view(b, 'echo-view', 'done');
    await shot('breathed', { only: 'b' });
    await press(b, 'Send a ripple back');
    await expect(button(b, 'Ripple sent.')).toBeDisabled(slow);
    await shot('ripple', { only: 'b', settle: 0 });
    await press(b, 'Done');
    await expect(b.locator('[data-ritual="Raft Up"]')).toBeVisible(slow);
  });

  await step('the ripple reaches A, with no word about when', async () => {
    await expect(a.getByText(/breathed along/)).toBeVisible(slow);
    await shot('rippled', { only: 'a' });
  });

  await step('A keeps a Lantern Hour that stays on this phone', async () => {
    await goto(a, '/f/pet-rituals/lantern?fast=1');
    await expect(a.getByRole('dialog')).toBeVisible(slow);
    await shot('lantern-setup', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
    await expect(a.getByRole('dialog')).toBeHidden(slow);
    await shot('lantern-unlit', { only: 'a' });
    await press(a, 'Light the lantern');
    await view(a, 'lantern', 'lit');
    await a.locator('[data-row="lights-low"] > button').click();
    await shot('lantern-lit', { only: 'a' });
    await a.locator('[data-row="tomorrow-line"] > button').click();
    await a.getByLabel('For tomorrow-you').fill('  Ring the   plumber ');
    await shot('lantern-line', { only: 'a' });
    await press(a, 'Park it');
    await expect(a.getByText('Parked for tomorrow: Ring the plumber')).toBeVisible(slow);
  });

  await step('the lantern keeps burning through a reload', async () => {
    await reload(a);
    await view(a, 'lantern', 'lit');
    await expect(a.getByText('Parked for tomorrow: Ring the plumber')).toBeVisible(slow);
    await expect(a.locator('[data-row="lights-low"] > button')).toHaveAttribute('aria-pressed', 'true');
    await expect(a.locator('[data-stage="ember"]')).toBeVisible({ timeout: 60_000 });
    await shot('lantern-ember', { only: 'a' });
    await press(a, 'Lanterns out');
    await view(a, 'lantern', 'out');
    await shot('lantern-out', { only: 'a' });
  });

  await step('B hears nothing of it', async () => {
    await goto(b, HOME);
    await expect(b.locator('[data-ritual="Lantern Hour"]')).toBeVisible(slow);
    await expect(b.getByText(/plumber|Lit\.|Lanterns out/)).toHaveCount(0);
  });

  const hold = async (page) => {
    const pad = button(page, 'Hold paws');
    await expect(pad).toBeVisible(slow);
    await pad.focus();
    await page.keyboard.down('Enter');
    await page.waitForTimeout(3400);
    await page.keyboard.up('Enter');
  };
  await step('A holds first and is wrapped in kelp', async () => {
    await press(a, 'Raft up');
    await view(a, 'raft', 'open');
    await shot('raft-open', { only: 'a' });
    await hold(a);
    await view(a, 'raft', 'mine');
    await shot('raft-wrap', { only: 'a', settle: 0 });
    await a.waitForTimeout(1800);
    await shot('raft-mine', { only: 'a' });
  });

  await step('B arrives later and completes the raft', async () => {
    await expect(b.getByText(/left a paw out\.$/).first()).toBeVisible(slow);
    await b.locator('[data-ritual="Raft Up"]').click();
    await view(b, 'raft', 'theirs');
    await shot('raft-theirs', { only: 'b' });
    await hold(b);
    await view(b, 'raft', 'rafted');
    await view(a, 'raft', 'rafted');
    await shot('raft-arrival', { settle: 0 });
    for (const page of [a, b]) await view(page, 'moment', 'still');
    await shot('raft-rafted');
  });

  await step('it is still so after a reload, and Goodnight leads home', async () => {
    await reload(a);
    await view(a, 'raft', 'rafted');
    await press(a, 'Goodnight');
    await expect(a.getByText('Rafted up.')).toBeVisible(slow);
    await expect(a.getByText('Lanterns out. Sleep well.')).toBeVisible(slow);
    await expect(b.getByText(/plumber/)).toHaveCount(0);
    await shot('home-after');
  });
}
