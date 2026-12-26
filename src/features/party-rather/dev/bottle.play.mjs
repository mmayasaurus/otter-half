// A bottle from cork to signature, "Keep going" with queued reveals, a set nobody answered, and a three-card Moonpath
// stage (acceptance 5, 8, 11, 15). The deck deals a waiting bottle after five to nine cards, so two sets always hold one.
//   node scripts/play.mjs party-rather --file src/features/party-rather/dev/bottle.play.mjs --keep
export const timeout = 480;

export default async function ({ a, b, pair, shot, step, expect, open, goto }) {
  const LEFT = 'A raft with a bakery on it';
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const choices = (page, nth) => page.getByRole('radiogroup').nth(nth).getByRole('radio');
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const revealed = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-rather', '');
  const wallet = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('core.wallet');
    return JSON.stringify(db.list('core.wallet').map((d) => d.data));
  });
  const answer = async (page, pick, guess) => {
    await choices(page, 0).nth(pick).click();
    await choices(page, 1).nth(guess).click();
    await button(page, 'Seal it').click();
  };
  /** Skips every card but the bottle, and says at which card it lay (0: not in this set). */
  const fish = async (page) => {
    let found = 0;
    for (let i = 1; i <= 7; i++) {
      await at(page, i, 7);
      await expect(choices(page, 0)).toHaveCount(2);
      if ((await choices(page, 0).allTextContents()).some((t) => t.includes(LEFT))) {
        found = i;
        await expect(page.getByText('RATHER…', { exact: false })).toBeVisible();
        await expect(page.getByText(/From (Avery|Blake)|bottle/i)).toHaveCount(0); // unsigned until it pops
        if (page === b) await shot('bottle-unsigned', { only: 'b' });
        await answer(page, 0, 0);
      } else await button(page, 'Skip').click();
    }
    await expect(page.getByRole('img', { name: /^Step/ })).toHaveCount(0);
    return found;
  };

  await step('A corks a bottle', async () => {
    await open(a, '/bottles');
    await a.getByLabel('This…').fill(LEFT);
    await a.getByLabel('…or this').fill('A bakery with a raft in it');
    await button(a, 'Cork it').click();
    await expect(a.getByRole('listitem').filter({ hasText: LEFT })).toBeVisible();
    await open(b, '/');
    await expect(b.getByText(`Some from ${pair.a.name} are out there too`, { exact: false })).toBeVisible();
  });

  const sets = [];
  await step('B deals two sets and finds it unsigned in one of them', async () => {
    for (let k = 0; k < 2; k++) {
      await open(b, '/');
      await button(b, 'Deal 7').click();
      const whenever = b.getByRole('radio', { name: 'Whenever' });
      if (await whenever.count()) await whenever.click();
      await button(b, 'Deal').click();
      await at(b, 1, 7);
      sets.push({ route: route(b), card: await fish(b) });
    }
    const cards = sets.map((s) => s.card);
    expect(cards.filter((c) => c > 0).length).toBe(1);
    for (const c of cards) expect([1, 7]).not.toContain(c); // a bottle never opens or closes a set
  });

  await step('a set nobody answered pays nothing', async () => {
    const before = await wallet(a);
    const empty = sets.find((s) => s.card === 0);
    await open(a, empty.route);
    expect(await fish(a)).toBe(0);
    // A loads the page again within moments of the last seal: it must not get stuck on a card that is sealed.
    for (const p of [a, b]) {
      await open(p, empty.route);
      await expect(title(p)).toHaveText('All skipped. Plenty more in the sea.');
    }
    expect(await wallet(a)).toBe(before);
    await open(a, '/');
    await expect(a.getByText('Your first tide is still coming in.')).toBeVisible();
  });
  await shot('all-skipped', { only: 'b', fullPage: true });

  await step('the bottle pops signed, and is the only card that counts', async () => {
    const full = sets.find((s) => s.card > 0);
    await open(a, full.route);
    expect(await fish(a)).toBe(full.card);
    await expect(revealed(a)).toBeVisible();
    await expect(a.getByText(new RegExp(`from ${pair.a.name}`, 'i'))).toBeVisible();
    await open(b, full.route);
    await expect(revealed(b)).toBeVisible();
    await expect(b.getByText(new RegExp(`from ${pair.a.name}`, 'i'))).toBeVisible();
    await shot('bottle-signed', { settle: 700 });
    await button(a, 'See the summary').click();
    await expect(title(a)).toBeVisible();
  });

  const launch = (page) => page.evaluate(async () => {
    const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
    return partyLink('party-rather', { mode: 'dilemmas', rounds: 3, playlistId: 'night2', stepIndex: 0, returnTo: '/f/party-rather/history' });
  });
  await step('a three-card Moonpath stage puts both phones in the same live round', async () => {
    const href = await launch(a);
    await Promise.all([goto(a, href), goto(b, href)]);
    for (const p of [a, b]) await at(p, 1, 3);
    expect(route(a)).toBe(route(b));
    expect(await choices(a, 0).allTextContents()).toEqual(await choices(b, 0).allTextContents());
    await expect(a.locator('[data-partner-state]')).toHaveAttribute('data-partner-state', 'thinking');
  });
  await step('"Keep going": A answers ahead, and the queued reveals play in order', async () => {
    await answer(a, 0, 0);
    for (let i = 2; i <= 3; i++) { await button(a, 'Keep going').click(); await at(a, i, 3); await answer(a, 0, 0); }
    for (let i = 1; i <= 3; i++) {
      await at(b, i, 3);
      await answer(b, 0, 0);
      await expect(revealed(b)).toBeVisible();
      await button(b, i < 3 ? 'Next' : 'See the summary').click();
    }
    for (let i = 1; i <= 3; i++) { await at(a, i, 3); await expect(revealed(a)).toBeVisible(); await button(a, i < 3 ? 'Next' : 'See the summary').click(); }
    for (const p of [a, b]) {
      await expect(title(p)).toHaveText('Full Twin Tide: 3 of 3.');
      await button(p, 'Back to Moonpath').click();
      await expect(p.getByRole('heading', { name: 'Past tides' })).toBeVisible();
    }
  });
}
