// Acceptance 16 (two phones that are rarely online together), then the bank limit, live play with "Keep going", a card
// both phones stop seeing, and a Moonpath stage in each deck (4, 5, 8, 14, 17, 18). Auto-seal stays on throughout.
//   node scripts/play.mjs party-confessions --file src/features/party-confessions/dev/apart.play.mjs --keep
export const timeout = 840;

export default async function ({ a, b, pair, shot, step, expect, reload, open, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /net::ERR/); // phones are switched off on purpose
  // Runs queue for a long time, so a missed detail is collected and the rest still plays; the last step reports them all.
  const missed = [];
  const text = (page, words) => page.getByText(words, { exact: true }).last();
  const says = async (page, words) => {
    await expect(text(page, words)).toBeVisible({ timeout: 12000 }).catch(async () => {
      const seen = (await page.locator('.oh-screen__body').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
      missed.push(`"${words}" not on ${new URL(page.url()).pathname}; it shows: ${seen}`);
    });
  };
  const nothingMissed = () => step('every line of copy was where it belongs', () => { expect(missed.join('\n\n')).toBe(''); });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const deck = (page, id) => page.locator(`[data-deck="${id}"]`);
  const choices = (page, nth) => page.getByRole('radiogroup').nth(nth).getByRole('radio');
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const revealed = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-confessions', '');
  const online = async (page, on) => { await page.context().setOffline(!on); };
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const tap = (page, tile) => choices(page, 0).nth(tile).click();
  const own = async (page, mine, guess) => { await tap(page, mine); await choices(page, 1).nth(guess).click(); };
  const floating = (page) => expect(page.getByText('Sealed and floating.', { exact: true })).toBeVisible();
  const raft = async (page) => (await docs(page, 'party-confessions.tallies')).find((d) => d.id === 'raft')?.data ?? {};
  const prompt = (page) => page.locator('[data-stage="PromptCard"] h2').textContent();

  let ten;
  let three;
  const dealt = [];
  await step('(a) B is away; A seals ten prompts and banks three statements', async () => {
    await online(b, false);
    await button(a, 'Deal 10').click();
    await button(a, 'Deal').click();
    for (let i = 1; i <= 10; i++) { await at(a, i, 10); dealt.push(await prompt(a)); await tap(a, i <= 6 ? 0 : 1); }
    await floating(a);
    ten = route(a);
    await a.getByRole('button', { name: 'Deal the other deck' }).click();
    await a.getByRole('radio', { name: 'Three' }).click();
    await button(a, 'Deal').click();
    for (let i = 1; i <= 3; i++) { await at(a, i, 3); await own(a, 0, 0); }
    await floating(a);
    three = route(a);
    await open(a, '/');
    await says(a, '2 stacks sealed and floating');
  });
  await step('a third fills the bank; taking it back frees a place', async () => {
    await button(deck(a, 'which'), 'Quick three').click();
    for (let i = 1; i <= 3; i++) { await at(a, i, 3); await tap(a, 2); }
    await floating(a);
    await open(a, '/');
    await says(a, 'Three are already floating.');
    await expect(a.locator('[data-deck]')).toHaveCount(0);
    await shot('bank-full', { only: 'a', fullPage: true });
    await a.getByRole('button', { name: 'Take one back' }).click();
    const sheet = a.getByRole('dialog', { name: 'Sealed and floating' });
    await sheet.getByRole('button', { name: 'Take it back' }).last().click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog', { name: 'Take this one back?' })).getByRole('button', { name: 'Take it back' }).click();
    await expect(sheet.getByRole('button', { name: 'Take it back' })).toHaveCount(2);
    await a.keyboard.press('Escape');
    await expect(button(a, 'Deal 10')).toBeVisible();
  });
  await step('(b) B comes back to two rows and one notice', async () => {
    await online(b, true);
    await expect(b.getByText('10 bubbles waiting for you')).toBeVisible({ timeout: 60000 });
    await says(b, '3 bubbles waiting for you');
    const mine = (await docs(b, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('party-confessions'));
    expect(mine.length).toBe(1);
  });
  await shot('back-to-two', { only: 'b', fullPage: true });
  await step('(c) A goes offline; the tenth seal pops the first reveal; B pins one split', async () => {
    await online(a, false);
    await b.getByText('10 bubbles waiting for you').click();
    for (let i = 1; i <= 10; i++) {
      await at(b, i, 10);
      await expect(b.locator('[data-stage="RevealStage"]')).toHaveCount(0);
      expect(await prompt(b)).toBe(dealt[i - 1]);
      await tap(b, i <= 4 ? 1 : 0); // 1-4 both say A, 5-6 both claim, 7-10 both say B
    }
    for (let i = 1; i <= 10; i++) {
      await expect(revealed(b)).toBeVisible();
      const split = i === 5 || i === 6;
      await expect(b.locator('[data-title-card="card"]')).toHaveCount(split ? 0 : 1);
      await expect(b.locator('[data-case]')).toHaveCount(split ? 1 : 0);
      if (i === 5) { await b.getByRole('button', { name: 'Tell me later' }).click(); await expect(button(b, 'On the list')).toBeVisible(); }
      await button(b, i < 10 ? 'Next' : 'See the summary').click();
    }
    await expect(title(b)).toHaveText('You matched on 8 of 10.');
    await says(b, '8 new titles for the shelf.');
    await shot('ten-summary', { only: 'b', fullPage: true, settle: 2200 });
  });
  await step('(d) B answers the three and pins one story', async () => {
    await open(b, three);
    for (let i = 1; i <= 3; i++) { await at(b, i, 3); await own(b, i === 1 ? 0 : 1, 0); }
    await expect(revealed(b)).toBeVisible();
    await says(b, 'Twin Tide. You both have, and you called it.');
    await button(b, 'Tell me later').click();
    await button(b, 'Skip to the summary').click();
    await expect(title(b)).toHaveText('You matched on 1 of 3.');
  });
  await step('(e) A returns to the same reveals, titles, lines and pins', async () => {
    await online(a, true);
    await expect(a.getByText('A reveal is ready to pop')).toHaveCount(2, { timeout: 60000 });
    await open(a, ten);
    await expect(revealed(a)).toBeVisible();
    await says(a, 'New for the shelf.');
    await button(a, 'Skip to the summary').click();
    await expect(title(a)).toHaveText('You matched on 8 of 10.');
    await says(a, '8 new titles for the shelf.');
    await says(a, '1 on the story list.');
    await button(a, 'See every card').click();
    await shot('every-card', { only: 'a', fullPage: true });
    await open(a, three);
    await expect(revealed(a)).toBeVisible();
    await expect(button(a, 'On the list')).toBeVisible();
    await button(a, 'Skip to the summary').click();
    await expect(title(a)).toHaveText('You matched on 1 of 3.');
  });
  await step('(f, g) each is paid once; the totals rose by two sessions, eight titles and two stories', async () => {
    await expect.poll(async () => (await docs(a, 'party-play-kit.finishes')).map((d) => Object.keys(d.data.members).length)).toEqual([2, 2]);
    await expect.poll(async () => (await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.data?.kind === 'title').length).toBe(8);
    const wallet = JSON.stringify(await docs(a, 'core.wallet'));
    for (const p of [a, b]) { await open(p, ten); await expect(title(p)).toHaveText('You matched on 8 of 10.'); await reload(p); await expect(title(p)).toBeVisible(); }
    expect(JSON.stringify(await docs(a, 'core.wallet'))).toBe(wallet);
    expect(await raft(a)).toMatchObject({ sessions: 2, whichAnswered: 10, whichAgreed: 8, titles: 8, stories: 2, neverAnswered: 3, neverSame: 1 });
    expect((await docs(a, 'party-confessions.titles')).length).toBe(8);
  });

  // ---- live ------------------------------------------------------------------------------------------------
  await step('live: each card pops on both phones; "Keep going" queues reveals in order', async () => {
    await open(b, '/');
    await open(a, '/');
    await button(a, 'Deal 8').click();
    await a.getByRole('radio', { name: 'Right now' }).click();
    await shot('new-sheet-live', { only: 'a' });
    await button(a, 'Deal').click();
    await at(a, 1, 8);
    await open(b, route(a));
    await at(b, 1, 8);
    await own(a, 0, 1);
    await says(a, "Sealed. Popping when you're both in.");
    await shot('live-waiting', { settle: 900 });
    await a.getByRole('button', { name: 'Keep going' }).click();
    await at(a, 2, 8);
    await own(b, 1, 0);
    await expect(revealed(b)).toBeVisible();
    await says(a, 'A bubble is ready to pop');
    await own(a, 1, 1);
    await expect(revealed(a)).toBeVisible(); // the queued one, after my own seal
    await button(a, 'Next').click();
    await button(b, 'Next').click();
    await at(b, 2, 8);
    await own(b, 1, 1);
    for (const p of [a, b]) { await expect(revealed(p)).toBeVisible(); await says(p, 'Twin Tide. Neither of you. Yet.'); await expect(p.locator('[data-stage="FollowUp"]')).toHaveCount(0); }
    for (const p of [a, b]) await button(p, 'Next').click();
  });
  await step('wrapping up early keeps what both answered', async () => {
    for (const p of [a, b]) {
      await at(p, 3, 8);
      await button(p, 'Stack options').click();
      await p.getByRole('menuitem', { name: 'Wrap it up here' }).click();
      await button(p, 'Wrap it up').click();
    }
    for (const p of [a, b]) await expect(title(p)).toHaveText('You matched on 1 of 2.', { timeout: 30000 });
  });

  // ---- Moonpath ---------------------------------------------------------------------------------------------
  const launch = (page, opts) => page.evaluate(async (o) => {
    const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
    return partyLink('party-confessions', { playlistId: 'night1', returnTo: '/f/party-confessions/history', ...o });
  }, opts);
  await step('a Moonpath stage lands both in one session, live, without a lobby', async () => {
    const href = await launch(a, { stepIndex: 0, mode: 'which', rounds: 5, filter: { packs: ['everyday'] } });
    await Promise.all([goto(a, href), goto(b, href)]);
    for (const p of [a, b]) await at(p, 1, 5);
    expect(route(a)).toMatch(/^\/s\/ho\./);
    expect(route(a)).toBe(route(b));
  });
  await step('A retires the second card: it vanishes from both phones, and the count shrinks', async () => {
    await tap(a, 0);
    await tap(b, 1);
    for (const p of [a, b]) { await expect(revealed(p)).toBeVisible(); await expect(p.locator('[data-title-card="card"]')).toBeVisible(); }
    await shot('moonpath-title', { settle: 900 });
    await button(a, 'Next').click();
    await at(a, 2, 5);
    const gone = await prompt(a);
    const id = await a.evaluate(async (sid) => {
      const { db } = await import('/src/core/sdk/index.ts');
      return db.get('party-play-kit.sessions', sid).data.steps[1].cardId;
    }, route(a).slice(3));
    expect(id).toMatch(/^wch-/);
    await button(a, 'Card options').click();
    await shot('card-menu', { only: 'a' });
    await a.getByRole('menuitem', { name: /Not for us/ }).click();
    await button(a, 'Retire it').click();
    await at(a, 2, 4);
    expect(await prompt(a)).not.toBe(gone);
    await button(b, 'Next').click();
    await at(b, 2, 4);
    expect(await prompt(b)).not.toBe(gone);
  });
  await step('the rest plays on; both go back to Moonpath with a result written', async () => {
    for (let i = 2; i <= 4; i++) {
      for (const p of [a, b]) await at(p, i, 4);
      await tap(a, 2);
      await tap(b, 2);
      for (const p of [a, b]) { await expect(revealed(p)).toBeVisible(); await button(p, i < 4 ? 'Next' : 'See the summary').click(); }
    }
    for (const p of [a, b]) await expect(title(p)).toHaveText('Full Twin Tide: 4 of 4.');
    await shot('full-twin', { fullPage: true, settle: 1800 });
    for (const p of [a, b]) { await button(p, 'Back to Moonpath').click(); await expect(p.getByRole('heading', { name: 'Past tides' })).toBeVisible(); }
    await expect.poll(async () => JSON.stringify(await docs(a, 'party-play-kit.handoffs'))).toContain('Matched on 4 of 4 in Which Otter?');
  });
  await step('the other deck launches too', async () => {
    const href = await launch(b, { stepIndex: 1, mode: 'never', rounds: 4 });
    await Promise.all([goto(a, href), goto(b, href)]);
    for (const p of [a, b]) await at(p, 1, 4);
    expect(route(a)).toBe(route(b));
  });
  await step('offline alone: dealing and sealing work, and sync later', async () => {
    await open(a, '/');
    await expect(button(deck(a, 'which'), 'Quick three')).toBeVisible();
    await online(a, false);
    await button(deck(a, 'which'), 'Quick three').click();
    for (let i = 1; i <= 3; i++) { await at(a, i, 3); await tap(a, 0); }
    await floating(a);
    await open(b, '/');
    await online(a, true);
    await expect(b.getByText('3 bubbles waiting for you')).toBeVisible({ timeout: 60000 });
  });
  void pair;
  await nothingMissed();
}
