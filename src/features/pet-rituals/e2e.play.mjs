// Two phones, one evening: an echo left and breathed along with later, a private Lantern Hour, and a raft that
// completes whenever the other one arrives. `fast=1` (development builds only) shortens the waits.
// With --unpaired one phone walks every screen before a partner has joined, at the usual text size and at twice that.
export const route = '/f/pet-rituals?fast=1';
export const timeout = 420; // seconds

const HOME = '/f/pet-rituals?fast=1';
const slow = { timeout: 30_000 };

export default async function play({ a, b, pair, baseUrl, shot, step, expect, goto, reload, allowErrors }) {
  /** Everything the server would hand this phone: what B can read is what counts, not what B is shown. */
  const readable = async (who) => {
    const res = await fetch(`${baseUrl}/api/export`, { headers: { Authorization: `Bearer ${pair[who].token}` } });
    expect(res.status).toBe(200);
    return (await res.json()).docs;
  };
  const about = (docs, prefix, text = '') => docs.filter((d) => d.coll.startsWith(prefix) && JSON.stringify(d).includes(text));
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const press = (page, name) => button(page, name).first().click(slow);
  async function alone() {
    /** Nothing may stick out sideways; with large text the page only grows downwards. */
    const sideways = () => a.evaluate(() => Math.max(...[...document.querySelectorAll('body, .oh-screen__body, [role="dialog"], .oh-sheet__body')].map((el) => el.scrollWidth - el.clientWidth)));
    const fits = async (name, seen) => {
      // Polled: right after a change of text size the sizes are still on their way.
      await expect.poll(sideways, { message: `${name} fits the width`, ...slow }).toBeLessThanOrEqual(1);
      await a.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await a.waitForTimeout(300);
      await expect.poll(sideways, { message: `${name} fits the width in large text`, ...slow }).toBeLessThanOrEqual(1);
      if (seen?.scroll) await a.locator(seen.scroll).scrollIntoViewIfNeeded();
      if (seen?.now) await expect(a.locator(seen.now), `${name}: ${seen.now} is in view in large text`).toBeInViewport({ ratio: 0.95 });
      await shot(`${name}-large`);
      await a.evaluate(() => { document.documentElement.style.fontSize = ''; });
    };
    await step('home, with nobody else on the raft', async () => {
      await expect(a.locator('[data-ritual]')).toHaveCount(3, slow);
      await shot('alone-home');
      await fits('alone-home');
      await press(a, 'Tandem settings');
      await expect(a.getByRole('dialog')).toBeVisible(slow);
      await shot('alone-settings');
      await fits('alone-settings');
    });
    await step('an echo is kept for later', async () => {
      await goto(a, '/f/pet-rituals/breath?fast=1');
      await expect(a.getByText(/once they join the Raft/)).toBeVisible(slow);
      await fits('alone-breath');
      await goto(a, '/f/pet-rituals/breath/record?fast=1');
      await a.getByRole('radio', { name: 'Tap' }).click(slow);
      await fits('alone-intro');
      await press(a, 'Begin');
      for (let i = 0; i < 4; i++) {
        await a.locator('[data-pad]').click(slow);
        await a.waitForTimeout(i % 2 ? 3300 : 2700);
      }
      await shot('alone-recording');
      await fits('alone-recording', { now: '[data-pad]' });
      await press(a, 'Finish and keep');
      await expect(a.locator('[data-review]')).toBeVisible(slow);
      await fits('alone-review');
      await press(a, 'Keep the echo');
      await expect(a.getByText('Your echoes')).toBeVisible(slow);
      await shot('alone-kept');
      await button(a, /^Your echo: /).click(slow);
      await a.getByText('Breathe with it').click(slow);
      await expect(button(a, 'Begin')).toBeVisible(slow);
      await fits('alone-echo');
      await press(a, 'Begin');
      await view(a, 'echo-view', 'breathe');
      await fits('alone-following', { now: '[data-words]' });
    });
    await step('one too short is let go gently, and one let go on purpose without a word', async () => {
      const kept = async () => (await readable('a')).filter((d) => d.coll === 'pet-rituals.echoes').length;
      await expect.poll(kept, slow).toBe(1);
      await goto(a, '/f/pet-rituals/breath/record?fast=1');
      await press(a, 'Begin');
      await a.locator('[data-pad]').click(slow);
      await press(a, 'Finish here');
      await expect(button(a, 'Try again')).toBeVisible(slow);
      await shot('alone-sigh');
      await press(a, 'Try again');
      await press(a, 'Begin');
      await a.locator('[data-pad]').click(slow);
      await press(a, 'Let it go');
      await expect(button(a, 'Begin')).toBeVisible(slow);
      expect(await kept()).toBe(1);
    });
    await step('breathing alone', async () => {
      await goto(a, '/f/pet-rituals/breath/solo');
      await press(a, 'Begin');
      await expect(button(a, 'Pause')).toBeVisible(slow);
      await expect(a.getByText(/dozes beside you/)).toHaveCount(0);
      await shot('alone-solo');
      await fits('alone-solo');
    });
    await step('a Lantern Hour and a lullaby', async () => {
      await goto(a, '/f/pet-rituals/lantern?fast=1');
      await expect(a.getByRole('dialog')).toBeVisible(slow);
      await fits('alone-setup');
      await fits('alone-setup-order', { scroll: '[role="dialog"] ol' });
      await a.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click(slow);
      await press(a, 'Light the lantern');
      await view(a, 'lantern', 'lit');
      await a.locator('[data-row="tomorrow-line"] > button').click(slow);
      await a.getByLabel('For tomorrow-you').fill('Ring the plumber');
      await press(a, 'Park it');
      await expect(a.getByText('Parked for tomorrow: Ring the plumber')).toBeVisible(slow);
      await fits('alone-lantern');
      await fits('alone-lantern-rows', { scroll: '[data-row="tomorrow-line"]' });
      await press(a, 'Lullaby Count');
      await expect(a.locator('.rt-lullaby')).toBeVisible(slow);
      await a.waitForTimeout(1500);
      await shot('alone-lullaby');
      await fits('alone-lullaby');
    });
    await step('a raft of one', async () => {
      await goto(a, '/f/pet-rituals/raft?fast=1');
      await view(a, 'raft', 'open');
      await fits('alone-raft', { scroll: '.ck-pad' });
      await press(a, 'Use a tap instead');
      await button(a, 'Hold paws').click(slow);
      await press(a, 'Raft up');
      await view(a, 'raft', 'mine');
      await shot('alone-wrapped');
      await expect(a.getByText(/left a paw out|for the two of you/)).toHaveCount(0);
    });
  }
  const view = (page, name, value) => expect(page.locator(`[data-${name}]`)).toHaveAttribute(`data-${name}`, value, slow);

  if (!b) return alone();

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
    const echoes = async () => (await readable('b')).filter((d) => d.coll === 'pet-rituals.echoes');
    await expect.poll(async () => (await echoes()).length, slow).toBe(1);
    const [{ data: { beats } }] = await echoes();
    expect(beats.length % 2).toBe(0);
    for (let i = 0; i < beats.length; i += 2) expect(beats[i] + beats[i + 1]).toBeGreaterThanOrEqual(6000);
    await expect.poll(async () => about(await readable('b'), 'core.inbox', 'left you a breath echo').length, slow).toBe(1);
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
    // The line did reach the server, as A's own; B's phone could not read it, nor the hour, if it tried.
    await expect.poll(async () => about(await readable('a'), 'pet-cove-kit.items', 'Ring the plumber').length, slow).toBe(1);
    await expect.poll(async () => about(await readable('a'), 'pet-cove-kit.care', 'winddown').length, slow).toBe(1);
    const theirs = JSON.stringify(await readable('b'));
    for (const secret of ['plumber', 'winddown', 'Lantern Hour', 'lightAt', 'litAt']) expect(theirs).not.toContain(secret);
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
    const pearls = async () => about(await readable('a'), 'core.grants', 'pet-cove-kit:raft:').reduce((n, d) => n + (d.data.pearls ?? 0), 0);
    await expect.poll(pearls, slow).toBe(1);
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

  await step('offline, by tapping: an echo is kept on this phone and sails when the signal is back', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await goto(b, '/f/pet-rituals/breath/record?fast=1');
    await b.getByRole('radio', { name: 'Tap' }).click(slow);
    await b.context().setOffline(true);
    await press(b, 'Begin');
    // Begin has turned into "Finish here" under the thumb: it waits for a first breath.
    await expect(button(b, 'Finish here')).toBeDisabled(slow);
    for (let i = 0; i < 4; i++) {
      await b.locator('[data-pad]').click();
      await b.waitForTimeout(i % 2 ? 3300 : 2700);
    }
    await press(b, 'Finish and keep');
    await press(b, /^Leave it for /);
    await expect(b.getByText('Your echoes')).toBeVisible(slow);
    await expect(b.locator('[data-pending]')).toBeVisible(slow);
    await shot('offline-kept', { only: 'b' });
    expect((await readable('a')).filter((d) => d.coll === 'pet-rituals.echoes')).toHaveLength(1);
    await b.context().setOffline(false);
    await expect.poll(async () => (await readable('a')).filter((d) => d.coll === 'pet-rituals.echoes').length, { timeout: 60_000 }).toBe(2);
    await expect(b.locator('[data-pending]')).toHaveCount(0, slow);
  });
}
