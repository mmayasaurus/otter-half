// Moonpath, "Skip ahead", a partner who leaves, a topic fenced after the deal (acceptance 10, 11, 17, 18).
//   node scripts/play.mjs party-same-wave --file src/features/party-same-wave/dev/live.play.mjs --keep
export const timeout = 840;

export default async function ({ a, b, pair, shot, step, expect, open, goto }) {
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const settled = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-same-wave', '');
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const launch = (page, opts) => page.evaluate(async (o) => {
    const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
    return partyLink('party-same-wave', { playlistId: 'night1', returnTo: '/f/party-same-wave/history', ...o });
  }, opts);
  const clues = async (page, words) => {
    for (let i = 0; i < words.length; i++) {
      await at(page, i + 1, words.length);
      await page.getByLabel('Your clue').fill(words[i]);
      await button(page, i === words.length - 1 ? 'Seal my clues' : 'Next line').click();
      if (await button(page, 'Keep it anyway').count()) await button(page, 'Keep it anyway').click();
    }
  };
  const back = async (page) => { await button(page, 'Back to Moonpath').click(); await expect(page.getByRole('heading', { name: 'Past runs' })).toBeVisible(); };

  await step('a Moonpath stage puts both phones in the same live run', async () => {
    const href = await launch(a, { stepIndex: 0, mode: 'buoy', rounds: 3 });
    await Promise.all([goto(a, href), goto(b, href)]);
    for (const p of [a, b]) await at(p, 1, 3);
    expect(route(a)).toBe(route(b));
    const lines = (await docs(a, 'party-play-kit.sessions'))[0].data.steps[0].lines;
    expect(lines.map((l) => l.giver)).toEqual([0, 1, 0, 1, 0, 1]);
    await clues(a, ['fog with manners', 'a borrowed umbrella', 'late trains']);
    await clues(b, ['burnt toast', 'karaoke with neighbours', 'a goose with opinions']);
  });
  let first;
  let second;
  await step('the giver of line one watches the marker move', async () => {
    const watching = async (p) => (await p.getByText('Straight face.', { exact: false }).count()) > 0;
    await expect.poll(async () => (await watching(a)) || (await watching(b))).toBe(true);
    [first, second] = (await watching(a)) ? [a, b] : [b, a];
    await expect(second.getByRole('slider')).toBeVisible();
    const from = Date.now();
    await button(second, '5 to the right').click();
    await expect(first.getByTestId('marker')).toHaveAttribute('data-pos', '55');
    expect(Date.now() - from).toBeLessThan(2500); // generous: a busy machine, two browsers and a step button
    await button(second, 'Lock in').click();
    for (const p of [a, b]) await expect(settled(p)).toBeVisible();
  });
  await step('one of them leaves; the other skips ahead to every marker', async () => {
    await open(second, '/warmup');
    await button(first, 'Next line').click();
    for (let i = 0; i < 3; i++) {
      const guess = first.getByRole('slider');
      const skip = button(first, 'Skip ahead to my next marker');
      await expect(guess.or(skip)).toBeVisible({ timeout: 40000 });
      if (await skip.count()) { if (i === 1) await shot('skip-ahead', { only: first === a ? 'a' : 'b' }); await skip.click(); }
      await expect(guess).toBeVisible();
      await button(first, 'Lock in').click();
      await expect(settled(first)).toBeVisible();
      await button(first, 'Next line').click();
    }
    await expect(first.getByText('Nothing left for you to place.', { exact: false })).toBeVisible({ timeout: 40000 });
  });
  await shot('nothing-left', { settle: 600 });
  await step('the other one finishes later; both see the same summary and go back to Moonpath', async () => {
    await open(second, '/');
    await second.getByTestId('waiting-stack').getByRole('button').first().click();
    for (let i = 0; i < 12 && (await title(second).count()) === 0; i++) {
      const slider = second.getByRole('slider');
      await expect(slider.or(settled(second)).or(title(second)).first()).toBeVisible();
      if (await title(second).count()) break;
      if (await slider.count()) await button(second, 'Lock in').click();
      else await second.getByRole('button', { name: /^(Next line|See the summary)$/ }).click();
    }
    await expect(title(second)).toContainText('of 24 on the same wave.');
    for (let i = 0; i < 6 && (await title(first).count()) === 0; i++) {
      const next = first.getByRole('button', { name: /^(Next line|See the summary)$/ });
      await expect(next.or(title(first)).first()).toBeVisible();
      if (await next.count()) await next.click();
    }
    await expect(title(first)).toHaveText(await title(second).textContent());
    for (const p of [a, b]) await back(p);
    await expect.poll(async () => JSON.stringify(await docs(a, 'party-play-kit.handoffs'))).toContain('on the same wave in Buoy');
  });

  await step('a Moonpath Echo: each seed pops as soon as both have sealed it', async () => {
    const href = await launch(a, { stepIndex: 1, mode: 'echo' });
    await Promise.all([goto(a, href), goto(b, href)]);
    for (let i = 0; i < 3; i++) {
      for (const p of [a, b]) {
        await at(p, i + 1, 3);
        await p.getByLabel('First', { exact: true }).fill(i === 1 ? 'zeppelin' : 'ice cream');
        await p.getByLabel('Second', { exact: true }).fill(p === a ? 'umbrella' : 'umberela');
        await p.getByLabel('Third', { exact: true }).fill('brass band');
        await button(p, 'Seal it').click();
        if (i === 0 && p === a) {
          await expect(a.getByText("Sealed. Popping when you're both in.")).toBeVisible();
          await expect(button(a, 'Keep going')).toBeVisible();
          await shot('echo-live-waiting', { only: 'a' });
        }
      }
      for (const p of [a, b]) { await expect(settled(p)).toBeVisible(); await expect(p.locator('[data-echoes]')).toHaveAttribute('data-echoes', '3'); }
      if (i === 0) await shot('echo-triple', { settle: 900, fullPage: true });
      for (const p of [a, b]) await button(p, i < 2 ? 'Next seed' : 'See the summary').click();
    }
    for (const p of [a, b]) { await expect(title(p)).toHaveText('9 echoes out of 9.'); await back(p); }
  });

  await step('a topic fenced after the deal hides its lines on both phones and leaves every total', async () => {
    const id = await a.evaluate(async () => {
      const kit = await import('/src/kits/party-play-kit/index.ts');
      const { pairDeck } = await import('/src/features/party-same-wave/deck.ts');
      const cards = (await Promise.all(pairDeck.def.packs.map((p) => p.load()))).flat();
      const money = cards.filter((c) => c.topics?.includes('money'));
      const free = cards.filter((c) => !c.topics?.length);
      if (!money.length || free.length < 3) throw new Error(`no cards to test with: ${money.length}/${free.length}`);
      const pick = [money[0], free[0], free[1], free[2]];
      const lines = pick.map((c, i) => ({ cardId: c.id, source: 'pack', left: c.left, right: c.right, giver: i % 2, ...(c.topics ? { topics: c.topics } : {}) }));
      return (await kit.createSession({ moduleId: 'party-same-wave', mode: 'buoy', pace: 'async', reveal: 'per-step', config: { v: 1, perGiver: 2, ours: false }, steps: [{ phase: 'clues', lines }, { phase: 'marks' }] })).id;
    });
    await open(a, `/s/${id}`);
    await clues(a, ['soup on a train', 'free samples']);
    await open(b, '/');
    await button(b, 'More').click();
    await b.getByRole('menuitem', { name: 'Comfort' }).click();
    await b.getByRole('button', { name: /^Topics to leave out/ }).click();
    await button(b, 'Money').click();
    await b.keyboard.press('Escape');
    await open(b, `/s/${id}`);
    await clues(b, ['a very old cat', 'burnt toast']);
    await at(b, 1, 1);
    await expect(b.getByText('“free samples”')).toBeVisible();
    await button(b, 'Lock in and seal').click();
    await open(a, `/s/${id}`);
    for (let i = 0; i < 2; i++) { await at(a, i + 1, 2); await button(a, i ? 'Lock in and seal' : 'Lock in').click(); }
    for (const p of [a, b]) {
      for (let i = 0; i < 3; i++) { await at(p, i + 1, 3); await expect(settled(p)).toBeVisible(); await button(p, i < 2 ? 'Next line' : 'See the summary').click(); }
      await expect(title(p)).toContainText('of 12 on the same wave.');
      await expect(p.getByText('soup on a train')).toHaveCount(0);
    }
  });
  void pair;
}
