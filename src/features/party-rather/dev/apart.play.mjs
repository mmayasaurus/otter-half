// Two phones that are rarely online together (acceptance 12, 13, 17), then a Moonpath stage with a topic fenced after
// the deal (14, 15), then a storm started on the same beat. Run it with:
//   node scripts/play.mjs party-rather --file src/features/party-rather/dev/apart.play.mjs --keep
export const timeout = 840;

export default async function ({ a, b, pair, shot, step, expect, reload, open, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /net::ERR/); // phones are switched off on purpose
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const choices = (page, nth) => page.getByRole('radiogroup').nth(nth).getByRole('radio');
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const revealed = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-rather', '');
  const online = async (page, on) => { await page.context().setOffline(!on); };
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const answer = async (page, pick, guess) => {
    await choices(page, 0).nth(pick).click();
    await choices(page, 1).nth(guess).click();
    await button(page, 'Seal it').click();
  };
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const lobby = async (page) => {
    if (await page.getByRole('heading', { name: 'Dilemmas' }).count() === 0) await button(page, 'Back').first().click();
    await expect(page.getByRole('heading', { name: 'Dilemmas' }).or(page.getByText('Three are already floating.'))).toBeVisible();
  };
  const untimed = async (page) => {
    await button(page, 'More').click();
    await page.getByRole('menuitem', { name: 'Split Second pace' }).click();
    await page.getByRole('radio', { name: 'Untimed' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  const storm = async (page, side) => {
    for (let i = 0; i < 20; i++) {
      await expect(page.getByRole('img', { name: `Pair ${i + 1} of 20` })).toBeVisible();
      await page.waitForTimeout(160);
      await page.locator('[data-side]').nth(side(i)).click();
    }
  };

  let stack;
  await step('B is away; A deals seven, seals them all and banks a storm', async () => {
    await untimed(a);
    await untimed(b);
    await online(b, false);
    await open(a, '/');
    await button(a, 'Deal 7').click();
    await button(a, 'Deal').click();
    for (let i = 0; i < 7; i++) { await at(a, i + 1, 7); await answer(a, i % 2, 0); }
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    stack = route(a);
    await a.getByRole('button', { name: 'Play Split Second' }).click();
    await button(a, 'Start').click();
    await storm(a, () => 0);
    await expect(a.getByText("Sealed and floating. The meter shows when you've both swiped.")).toBeVisible();
    await open(a, '/');
    await expect(a.getByText('2 stacks sealed and floating')).toBeVisible();
  });

  await step('a third one fills the bank; taking it back frees a place', async () => {
    await button(a, 'Just one').click();
    await expect(choices(a, 0)).toHaveCount(2);
    await answer(a, 0, 0);
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    await open(a, '/');
    await expect(a.getByText('Three are already floating.')).toBeVisible();
    for (const name of ['Deal 7', 'Just one', 'Start a storm']) await expect(button(a, name)).toHaveCount(0);
    await shot('bank-full', { only: 'a', fullPage: true });
    await a.getByRole('button', { name: 'Take one back' }).click();
    const sheet = a.getByRole('dialog', { name: 'Sealed and floating' });
    await shot('take-one-back', { only: 'a' });
    await sheet.getByRole('button', { name: 'Take it back' }).last().click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog', { name: 'Take this one back?' })).getByRole('button', { name: 'Take it back' }).click();
    await expect(sheet.getByRole('button', { name: 'Take it back' })).toHaveCount(2);
    await a.keyboard.press('Escape');
    await expect(button(a, 'Deal 7')).toBeVisible();
    await expect(a.getByText('2 stacks sealed and floating')).toBeVisible();
  });

  await step('B comes back to two entries and one notice', async () => {
    await online(b, true);
    await expect(b.getByText('7 bubbles waiting for you')).toBeVisible({ timeout: 60000 });
    await expect(b.getByText('A 60-second storm is waiting')).toBeVisible();
    const mine = (await docs(b, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('party-rather'));
    expect(mine.length).toBe(1);
  });
  await shot('back-to-two', { only: 'b', fullPage: true });

  await step('A goes offline; B seals the seventh and sees the reveal at once, then the meter', async () => {
    await online(a, false);
    await b.getByText('7 bubbles waiting for you').click();
    for (let i = 0; i < 7; i++) {
      await at(b, i + 1, 7);
      await expect(b.locator('[data-stage="RevealStage"]')).toHaveCount(0);
      await answer(b, 0, 0);
    }
    await expect(revealed(b)).toBeVisible();
    for (let i = 0; i < 6; i++) { await button(b, 'Next').click(); await expect(revealed(b)).toBeVisible(); }
    await button(b, 'See the summary').click();
    await expect(title(b)).toHaveText('You matched on 4 of 7.');
    await shot('seven-summary', { only: 'b', fullPage: true, settle: 1500 });
    await open(b, '/');
    await b.getByText('A 60-second storm is waiting').click();
    await button(b, 'Start').click();
    await storm(b, (i) => (i < 11 ? 0 : 1));
    await expect(title(b)).toHaveText('In sync on 11 of 20.');
  });

  await step('A returns to the same reveals, the same line and the same meter', async () => {
    await online(a, true);
    await expect(a.getByText('A reveal is ready to pop')).toHaveCount(2, { timeout: 60000 });
    await open(a, stack);
    await expect(revealed(a)).toBeVisible();
    await button(a, 'Skip to the summary').click();
    await expect(title(a)).toHaveText('You matched on 4 of 7.');
    await button(a, 'See every card').click();
    await expect(a.getByText('Twin Tide', { exact: true })).toHaveCount(4);
    await shot('every-card', { only: 'a', fullPage: true });
    await open(a, '/');
    await a.getByText('A reveal is ready to pop').click();
    await expect(title(a)).toHaveText('In sync on 11 of 20.');
  });

  await step('each is paid once, and the totals grew by one set and one storm', async () => {
    const paid = async () => (await docs(a, 'party-play-kit.finishes')).map((d) => Object.keys(d.data.members).length);
    await expect.poll(paid).toEqual([2, 2]);
    const wallet = JSON.stringify(await docs(a, 'core.wallet'));
    for (const p of [a, b]) { await open(p, stack); await expect(title(p)).toHaveText('You matched on 4 of 7.'); await reload(p); await expect(title(p)).toBeVisible(); }
    expect(JSON.stringify(await docs(a, 'core.wallet'))).toBe(wallet);
    const raft = (await docs(a, 'party-rather.tallies')).find((d) => d.id === 'raft').data;
    expect(raft).toMatchObject({ sessions: 1, cards: 7, twins: 4, storms: 1, stormPairs: 20, stormSynced: 11, bestSync: 11 });
  });

  await step('offline alone: dealing and sealing work, and sync later', async () => {
    await open(a, '/');
    await expect(button(a, 'Just one')).toBeVisible();
    await online(a, false);
    await button(a, 'Just one').click();
    await expect(choices(a, 0)).toHaveCount(2);
    await answer(a, 0, 0);
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    await open(b, '/');
    await online(a, true);
    await expect(b.getByText('A bubble is waiting for you')).toBeVisible({ timeout: 60000 });
  });

  // ---- Moonpath ------------------------------------------------------------------------------------------
  const launch = (page, opts) => page.evaluate(async (o) => {
    const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
    return partyLink('party-rather', { playlistId: 'night1', returnTo: '/f/party-rather/history', ...o });
  }, opts);
  await step('a Moonpath stage: A lands in the round without a lobby and plays ahead', async () => {
    const href = await launch(a, { stepIndex: 0, mode: 'dilemmas', rounds: 7, filter: { packs: ['thorny'], categories: ['us'] } });
    await goto(a, href);
    await at(a, 1, 7);
    expect(route(a)).toMatch(/^\/s\/ho\./);
    for (let i = 0; i < 7; i++) { await at(a, i + 1, 7); await answer(a, 0, 0); }
    await expect(a.getByText("Sealed and floating.", { exact: true }).or(a.getByText("Sealed. Popping when you're both in."))).toBeVisible();
  });
  await step('B fences a topic afterwards: that card never shows on B, and the rest pops card by card', async () => {
    await open(b, '/');
    await button(b, 'More').click();
    await b.getByRole('menuitem', { name: 'Comfort' }).click();
    await b.getByRole('button', { name: /^Topics to leave out/ }).click();
    await button(b, 'Money').click();
    await b.keyboard.press('Escape');
    await goto(b, await launch(b, { stepIndex: 0, mode: 'dilemmas', rounds: 7 }));
    for (let i = 0; i < 6; i++) {
      await at(b, i + 1, 6);
      expect(await choices(b, 0).allTextContents()).not.toContain('One shared pot for all our money');
      await answer(b, 0, 0);
      await expect(revealed(b)).toBeVisible();
      if (i === 0) await shot('moonpath-both', { settle: 700 });
      await button(b, i < 5 ? 'Next' : 'See the summary').click();
    }
    await expect(title(b)).toHaveText('Full Twin Tide: 6 of 6.');
  });
  await shot('full-twin', { only: 'b', fullPage: true });
  await step('A sees six cards and an ordinary skip; both go back to Moonpath with a result written', async () => {
    await expect(revealed(a)).toBeVisible();
    await button(a, 'Skip to the summary').click();
    await expect(title(a)).toHaveText('Full Twin Tide: 6 of 6.');
    for (const p of [a, b]) { await button(p, 'Back to Moonpath').click(); await expect(p.getByRole('heading', { name: 'Past tides' })).toBeVisible(); }
    await expect.poll(async () => JSON.stringify(await docs(a, 'party-play-kit.handoffs'))).toContain('Matched on 6 of 6 in Rather Otter');
  });
  await step('a Moonpath storm: both phones land together and start on the same beat', async () => {
    const href = await launch(a, { stepIndex: 1, mode: 'split-second' });
    await Promise.all([goto(a, href), goto(b, href)]);
    for (const p of [a, b]) await expect(button(p, 'Start together')).toBeVisible();
    expect(route(a)).toBe(route(b));
    await button(a, 'Start together').click();
    for (const p of [a, b]) await expect(p.getByRole('img', { name: 'Pair 1 of 20' })).toBeVisible();
    await shot('storm-together');
    await Promise.all([storm(a, () => 0), storm(b, () => 0)]);
    for (const p of [a, b]) await expect(button(p, 'Back to Moonpath')).toBeVisible();
    // the fenced pool was never shown to B, so at most one pair slipped by
    const [x, y] = await Promise.all([title(a).textContent(), title(b).textContent()]);
    expect(x).toBe(y);
  });
  await shot('storm-together-result', { settle: 2000 });
  void pair;
}
