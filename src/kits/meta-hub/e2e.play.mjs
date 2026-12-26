// node scripts/play.mjs meta-hub
// The Compass on two phones, over the example features of the demo page: invites, shelves, private opens, at sea.
export const route = '/src/kits/meta-hub/dev/demo.html';
export const timeout = 600;
// '/src/core/services/index.ts' is used on the page below; written out here so that the build includes it.

const LADDER = 'word-fixture-ladder';
const SKETCH = 'party-fixture-sketch';
const FOUR = 'table-fixture-four';
const SPICY = 'party-fixture-spicy';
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
    await toast.getByRole('button').first().tap(); // at once: on a slow machine a screenshot outlasts the toast
    await closeSheet(a);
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

  await step('both invite each other to the same thing; one joins, and nothing is left unread', async () => {
    for (const page of [a, b]) {
      await openSheet(page, FOUR, 'Four in a Row');
      await sheet(page).getByRole('button', { name: /^Invite / }).tap();
    }
    await Promise.all([a, b].map((page) => sheet(page).getByRole('button', { name: 'Tonight' }).tap()));
    await expect(sheet(a).getByText(`${B} saved you a seat`)).toBeVisible();
    await expect(sheet(b).getByText(`${A} saved you a seat`)).toBeVisible();
    await sheet(b).getByRole('button', { name: 'Play', exact: true }).tap();
    await expect(sheet(a).getByText(`${B} saved you a seat`)).toHaveCount(0);
    await expect.poll(async () => {
      const res = await fetch(`${baseUrl}/api/docs?coll=meta-notify.notices`, { headers: { authorization: `Bearer ${pair.a.token}` } });
      const { docs } = await res.json();
      return docs.filter((d) => d.data?.key === `hub.invite:${FOUR}`).map((d) => Boolean(d.data.resolvedAt));
    }).toEqual([true, true]);
    await closeSheet(a);
    await nav(a, '/inbox');
    await expect(a.getByRole('heading', { name: 'Bottle Post' })).toBeVisible();
    await shot('crossed invites settled');
    for (const page of [a, b]) await nav(page, '/hub');
  });

  await step('spicy things need both switches, vanish with either, and never reopen by themselves', async () => {
    const turn = (page, on) => page.evaluate(async (v) => {
      const { settings } = await import('/src/core/services/index.ts');
      await settings.setOptIn('tier.spicy', v);
    }, on);
    const tiles = async () => Promise.all([a, b].map(async (page) => (await page.locator(`[data-feature="${SPICY}"]`).count()) > 0));
    for (const page of [a, b]) await nav(page, '/play');
    await expect(a.getByText('Party Tide')).toBeVisible();
    await turn(a, true);
    await a.waitForTimeout(1500);
    expect(await tiles()).toEqual([false, false]);
    await turn(b, true);
    await expect.poll(tiles).toEqual([true, true]);
    await nav(b, `/play?sheet=${SPICY}`);
    await expect(sheet(b).getByText('Lantern Dares').first()).toBeVisible();
    await turn(a, false);
    await expect.poll(tiles).toEqual([false, false]);
    await expect(sheet(b)).toHaveCount(0);
    await turn(a, true);
    await expect.poll(tiles).toEqual([true, true]);
    await b.waitForTimeout(800);
    await expect(sheet(b)).toHaveCount(0);
    await turn(a, false);
    await expect.poll(tiles).toEqual([false, false]);
    for (const page of [a, b]) await nav(page, '/hub');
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
    // Every opening of the day starts with something else.
    const firsts = await a.evaluate(() => JSON.parse(localStorage.getItem('oh.pref.hub.surprise')).firsts);
    for (let i = 0; i < 2; i++) {
      await a.getByRole('button', { name: /^Surprise us/ }).tap();
      await sheet(a).getByRole('button', { name: 'Not that one' }).waitFor();
      await closeSheet(a);
    }
    const all = await a.evaluate(() => JSON.parse(localStorage.getItem('oh.pref.hub.surprise')).firsts);
    expect(all).toHaveLength(firsts.length + 2);
    expect(new Set(all).size).toBe(all.length);
  });

  await step('a blip in the signal changes nothing on the page', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource|Failed to fetch/);
    await nav(a, '/play');
    await expect(a.getByText('Party Tide')).toBeVisible();
    // Offline and back inside the page, so that a slow machine cannot stretch the blip.
    const looks = await a.evaluate(async () => {
      const seaLook = () => document.querySelector('[data-feature] .lucide-cloud-off') !== null || document.body.innerText.includes('Show only those');
      const seen = [];
      dispatchEvent(new Event('offline'));
      const back = setTimeout(() => dispatchEvent(new Event('online')), 600);
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 50));
        seen.push(seaLook());
      }
      clearTimeout(back);
      return seen;
    });
    expect(looks).not.toContain(true);
    await nav(a, '/hub');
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
    await expect(a.locator(`[data-feature="${SKETCH}"]`).getByRole('button', { name: /Needs signal/ }).first()).toBeVisible();
    await shot('at sea');
    await a.context().setOffline(false);
    await expect(b.getByText(`${A} is heading to Squiggle Relay`)).toBeVisible({ timeout: 60_000 });
  });
}
