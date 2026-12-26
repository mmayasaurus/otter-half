// A bottle from cork to signature, a stack nobody answered, a title held again, a timer that is off, and a topic fenced
// after the deal (acceptance 8, 10, 14, 15, 17). The deck deals a waiting bottle after five to nine cards, so two stacks hold one.
//   node scripts/play.mjs party-confessions --file src/features/party-confessions/dev/bottle.play.mjs --keep
export const timeout = 600;

export default async function ({ a, b, pair, shot, step, expect, open }) {
  const TEXT = 'steal the duvet';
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
  const choices = (page, nth) => page.getByRole('radiogroup').nth(nth).getByRole('radio');
  const title = (page) => page.locator('[data-stage="SummaryCard"] h2');
  const revealed = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-confessions', '');
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const prompt = (page) => page.locator('[data-stage="PromptCard"] h2').textContent();
  /** Skips every card but the bottle, and says at which card it lay (0: not in this stack). */
  const fish = async (page, tile) => {
    let found = 0;
    for (let i = 1; i <= 10; i++) {
      await at(page, i, 10);
      if ((await prompt(page)).includes(TEXT)) {
        found = i;
        await expect(page.getByText(new RegExp(`from (${pair.a.name}|${pair.b.name})|a bottle`, 'i'))).toHaveCount(0); // unsigned until it pops
        await expect(button(page, 'Card options')).toHaveCount(0);
        await choices(page, 0).nth(tile).click();
      } else await button(page, 'Skip').click();
    }
    await expect(page.getByRole('img', { name: /^Step/ })).toHaveCount(0);
    return found;
  };

  await step('A corks a bottle, stem and all; the stem comes off', async () => {
    await open(a, '/bottles?deck=which');
    await a.getByLabel('Which of us would…').fill('Which of us would steal the duvet?');
    await button(a, 'Seal it in a bottle').click();
    await expect(a.getByRole('listitem').filter({ hasText: `…${TEXT}` })).toBeVisible();
    expect((await docs(a, 'party-deck-kit.custom')).map((d) => d.data.text)).toEqual([TEXT]);
  });
  const stacks = [];
  await step('B deals two stacks and finds it unsigned in one of them', async () => {
    for (let k = 0; k < 2; k++) {
      await open(b, '/');
      await expect(b.getByText(TEXT)).toHaveCount(0);
      await button(b, 'Deal 10').click();
      await button(b, 'Deal').click();
      await at(b, 1, 10);
      stacks.push({ route: route(b), card: await fish(b, 1) });
    }
    const cards = stacks.map((s) => s.card);
    expect(cards.filter((c) => c > 0).length).toBe(1);
    for (const c of cards) expect([1, 10]).not.toContain(c);
  });
  await step('a stack nobody answered pays, mints and counts nothing', async () => {
    const before = JSON.stringify(await docs(a, 'core.wallet'));
    const empty = stacks.find((s) => s.card === 0);
    await open(a, empty.route);
    expect(await fish(a, 0)).toBe(0);
    for (const p of [a, b]) { await open(p, empty.route); await expect(title(p)).toHaveText('All skipped. Plenty more in the sea.'); }
    expect(JSON.stringify(await docs(a, 'core.wallet'))).toBe(before);
    expect(await docs(a, 'party-confessions.tallies')).toEqual([]);
    expect(await docs(a, 'party-confessions.titles')).toEqual([]);
  });
  await shot('all-skipped', { only: 'b', fullPage: true });
  await step('the bottle pops signed and gives a title of its own', async () => {
    const full = stacks.find((s) => s.card > 0);
    await open(a, full.route);
    expect(await fish(a, 0)).toBe(full.card);
    await open(b, full.route);
    for (const p of [a, b]) {
      await expect(revealed(p)).toBeVisible();
      await expect(p.getByText(new RegExp(`from ${pair.a.name}`, 'i')).first()).toBeVisible();
      await expect(p.locator('[data-title-card="card"]')).toContainText('Most likely to steal the duvet');
    }
    await shot('bottle-signed', { settle: 900 });
    for (const p of [a, b]) { await button(p, 'See the summary').click(); await expect(title(p)).toHaveText('You matched on 1 of 1.'); }
    await expect.poll(async () => (await docs(a, 'party-confessions.titles')).map((t) => Boolean(t.data.keepsakeId))).toEqual([true]);
  });

  /** Two stacks that share a card: the deck itself would need 250 cards to come round again. */
  const make = (page, steps) => page.evaluate(async (list) => {
    const { createSession } = await import('/src/kits/party-play-kit/index.ts');
    const s = await createSession({ moduleId: 'party-confessions', mode: 'which', pace: 'async', reveal: 'per-session', config: { v: 1, deck: 'which', count: list.length }, steps: list });
    return `/s/${s.id}`;
  }, steps);
  const cards = (page) => page.evaluate(async () => {
    const m = await import('/src/features/party-confessions/content/which.everyday.ts');
    const plain = m.cards.find((c) => !c.topics && !c.needs && !c.setting);
    const money = m.cards.find((c) => c.topics?.length === 1 && c.topics[0] === 'money' && !c.needs);
    const step = (c) => ({ cardId: c.id, source: 'pack', pack: 'everyday', text: c.text, depth: 1, ...(c.title ? { title: c.title } : {}), ...(c.topics ? { topics: c.topics } : {}) });
    return { plain: step(plain), money: step(money) };
  });
  const { plain, money } = await cards(a);
  await step('the same card, the same otter, a later stack: still holding it', async () => {
    for (let k = 0; k < 2; k++) {
      const path = await make(a, [plain]);
      for (const p of [a, b]) { await open(p, path); await expect(choices(p, 0)).toHaveCount(4); await choices(p, 0).nth(p === a ? 0 : 1).click(); }
      for (const p of [a, b]) {
        await open(p, path);
        await says(p, k === 0 ? 'New for the shelf.' : 'Still holding it.');
        if (k === 1 && p === b) await shot('still-holding', { settle: 900 });
        await button(p, 'See the summary').click();
        await says(p, k === 0 ? '1 new title for the shelf.' : '1 title held again.');
      }
      const id = `${plain.cardId}.${pair.a.id}`;
      await expect.poll(async () => { const t = (await docs(a, 'party-confessions.titles')).find((d) => d.id === id); return t && t.data.keepsakeId && Object.keys(t.data.sessions).length; }).toBe(k + 1);
    }
    expect((await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.data?.kind === 'title').length).toBe(2);
    await a.locator('[data-title-card="row"]').click();
    await expect(a.locator('.oh-screen__body').getByRole('button', { name: /Today/ })).toHaveCount(2);
    await shot('plaque-twice', { only: 'a', fullPage: true });
  });
  await step('with the timer off, a case is just talk', async () => {
    await open(a, '/');
    await button(a, 'More').click();
    await a.getByRole('menuitem', { name: 'Settings' }).click();
    await a.getByRole('radio', { name: 'Off' }).click();
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });
  await step('a topic fenced after both have dealt hides the card on both phones, sealed or not', async () => {
    const path = await make(a, [plain, money, { ...plain, cardId: 'wch-0099', text: 'wave back at the wrong person' }]);
    await open(a, path);
    for (let i = 1; i <= 3; i++) { await at(a, i, 3); await choices(a, 0).nth(0).click(); }
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    await open(b, '/');
    await button(b, 'More').click();
    await b.getByRole('menuitem', { name: 'Comfort' }).click();
    await b.getByRole('button', { name: /^Topics to leave out/ }).click();
    await button(b, 'Money').click();
    await b.keyboard.press('Escape');
    await open(b, path);
    for (let i = 1; i <= 2; i++) { await at(b, i, 2); expect(await prompt(b)).not.toContain(money.text); await choices(b, 0).nth(0).click(); }
    for (const p of [b, a]) {
      await open(p, path);
      for (let i = 1; i <= 2; i++) {
        await at(p, i, 2);
        await expect(revealed(p)).toBeVisible();
        await expect(p.getByText(money.text, { exact: false })).toHaveCount(0);
        await expect(p.getByRole('button', { name: p === a ? "We're talking" : 'Start 30 seconds', exact: true })).toBeVisible();
        await button(p, i < 2 ? 'Next' : 'See the summary').click();
      }
      await expect(title(p)).toHaveText('You matched on 0 of 2.');
      await expect(p.getByText(money.text, { exact: false })).toHaveCount(0);
    }
  });
  await shot('after-the-fence', { settle: 900, fullPage: true });
  await nothingMissed();
}
