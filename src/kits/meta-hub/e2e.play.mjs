// node scripts/play.mjs meta-hub
// The Compass on two phones, over the example features of the demo page: invites, shelves, private opens, at sea.
export const route = '/src/kits/meta-hub/dev/demo.html';
export const timeout = 420;

const LADDER = 'word-fixture-ladder';
const SKETCH = 'party-fixture-sketch';
/** An in-app navigation, as a link in the app would do it. */
const nav = (page, to) => page.evaluate((path) => {
  history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
}, to);
const here = (page) => page.evaluate(() => location.pathname);

export default async function ({ a, b, pair, shot, step, expect, allowErrors, baseUrl }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const sheet = (page) => page.getByRole('dialog');
  const openSheet = async (page, id, title) => {
    await nav(page, `/hub?sheet=${id}`);
    await expect(sheet(page).getByText(title).first()).toBeVisible();
  };
  const closeSheet = async (page) => {
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
  };

  await step('both phones open the Compass, and see each other aboard', async () => {
    for (const page of [a, b]) {
      await expect(page.getByRole('heading', { name: 'The Compass' })).toBeVisible();
      await expect(page.getByText('Both aboard')).toBeVisible();
    }
  });

  await step('a sheet link opens the sheet once and leaves a clean address', async () => {
    await openSheet(a, LADDER, 'Kelp Ladder');
    expect(await a.evaluate(() => location.search)).toBe('');
  });

  await step('A invites B; B gets a toast, opens the sheet from it and joins', async () => {
    await sheet(a).getByRole('button', { name: `Invite ${B}` }).tap();
    await sheet(a).getByRole('button', { name: 'Now', exact: true }).tap();
    await expect(sheet(a).getByText('Invite sent')).toBeVisible();
    const toast = b.getByTestId('otter-toast');
    await expect(toast).toContainText('Kelp Ladder');
    await shot('invite toast');
    await closeSheet(a);
    await toast.getByRole('button').first().tap();
    await expect(sheet(b).getByText('Kelp Ladder').first()).toBeVisible();
    await expect(sheet(b).getByText(`${A} saved you a seat`)).toBeVisible();
    await shot('invited');
    await sheet(b).getByRole('button', { name: /^(Play|Open|Start)/ }).last().tap();
    await expect.poll(() => here(b)).toBe(`/f/${LADDER}`);
    await expect(a.getByText(`${B} is heading to Kelp Ladder`)).toBeVisible();
    await shot('joined');
  });

  await step('the notice is settled once it is answered', async () => {
    await nav(b, '/inbox');
    await expect(b.getByRole('heading', { name: 'Bottle Post' })).toBeVisible();
    await shot('inbox after joining');
    await nav(b, `/f/${LADDER}`);
  });

  await step('five seconds in a feature put it in B\'s own recents, and nowhere on A', async () => {
    await b.waitForTimeout(6500);
    await nav(b, '/hub');
    await expect(b.getByRole('list', { name: 'Jump back in' }).getByRole('button', { name: /^Kelp Ladder/ })).toBeVisible();
    await expect(a.getByRole('list', { name: 'Jump back in' })).toHaveCount(0);
  });

  await step('"Not now" changes nothing on A', async () => {
    await openSheet(a, SKETCH, 'Squiggle Relay');
    await sheet(a).getByRole('button', { name: `Invite ${B}` }).tap();
    await sheet(a).getByRole('button', { name: 'Tonight' }).tap();
    await expect(sheet(a).getByText('Invite sent')).toBeVisible();
    await openSheet(b, SKETCH, 'Squiggle Relay');
    await sheet(b).getByRole('button', { name: 'Not now' }).tap();
    await expect(sheet(b)).toHaveCount(0);
    await a.waitForTimeout(1500);
    await expect(sheet(a).getByText('Invite sent')).toBeVisible();
    await expect(a.getByText(`${B} is heading to Squiggle Relay`)).toHaveCount(0);
    await openSheet(b, SKETCH, 'Squiggle Relay');
    await expect(sheet(b).getByText(`${A} saved you a seat`)).toHaveCount(0);
  });

  await step('a game both pin moves to Our shelf on both phones', async () => {
    await sheet(a).getByRole('button', { name: 'Pin to your shelf' }).tap();
    await expect(sheet(b).getByText(`On ${A}'s shelf`)).toBeVisible();
    await sheet(b).getByRole('button', { name: 'Pin to your shelf' }).tap();
    await expect(a.getByText(/Squiggle Relay.*is on our shelf now/)).toBeVisible();
    await closeSheet(a);
    await closeSheet(b);
    for (const page of [a, b]) await expect(page.getByRole('region', { name: 'Our shelf' }).getByRole('button', { name: /^Squiggle Relay/ })).toBeVisible();
    await shot('our shelf');
  });

  await step('a partner on a quiet tide counts as not here, and nothing says so', async () => {
    const veil = async (on) => {
      const res = await fetch(`${baseUrl}/api/docs/batch`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${pair.b.token}` },
        body: JSON.stringify({ id: `veil${on ? 1 : 0}${Date.now()}`, ops: [{ op: 'merge', coll: 'meta-home.float', id: pair.b.memberId, patch: { veil: on } }] }),
      });
      expect(res.ok).toBe(true);
    };
    await expect(a.getByRole('heading', { name: 'Both aboard' })).toBeVisible();
    await veil(true);
    await expect(a.getByRole('heading', { name: 'For a quiet paddle' })).toBeVisible();
    await shot('quiet tide');
    await veil(null);
    await expect(a.getByRole('heading', { name: 'Both aboard' })).toBeVisible();
  });

  await step('Surprise us never repeats itself', async () => {
    await nav(a, '/hub?q=kelp');
    await expect(a.getByText(/fits?$/)).toBeVisible();
    await a.getByRole('button', { name: /^Clear/ }).first().tap();
    await expect(a.getByText('Where to?')).toBeVisible();
    await a.getByRole('button', { name: /^Surprise us/ }).tap();
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
      const again = sheet(a).getByRole('button', { name: 'Not that one' });
      await again.waitFor();
      const words = await sheet(a).locator('[aria-live] .text-ink-2').first().innerText();
      expect(seen.has(words)).toBe(false);
      seen.add(words);
      if (i === 1) await shot('surprise');
      await again.tap();
      await a.waitForTimeout(700);
    }
    await closeSheet(a);
  });

  await step('at sea the hub still works, and an answer given there arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource|Failed to fetch/);
    await openSheet(b, SKETCH, 'Squiggle Relay');
    await sheet(b).getByRole('button', { name: `Invite ${A}` }).tap();
    await sheet(b).getByRole('button', { name: 'Whenever' }).tap();
    await expect(sheet(b).getByText('Invite sent')).toBeVisible();
    await closeSheet(b);
    await openSheet(a, SKETCH, 'Squiggle Relay');
    await expect(sheet(a).getByText(`${B} saved you a seat`)).toBeVisible();
    await a.context().setOffline(true);
    await expect(sheet(a).getByText(/Needs signal to start/i).first()).toBeVisible({ timeout: 60_000 });
    await sheet(a).getByRole('button', { name: /^(Play|Open|Answer|Start)/ }).last().tap();
    await expect.poll(() => here(a)).toBe('/f/party-fixture-sketch');
    await nav(a, '/hub');
    await expect(a.getByRole('button', { name: 'Show only those' })).toBeVisible();
    await shot('at sea');
    await a.context().setOffline(false);
    await expect(b.getByText(`${A} is heading to Squiggle Relay`)).toBeVisible({ timeout: 60_000 });
  });
}
