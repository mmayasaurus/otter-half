// Two phones in Driftwood Tales: a tale read apart (one phone offline), a split scene, a reload, a lantern, an ending on
// both sides that pays once, the book with both halves, the same tale again with the seats swapped, and back on the shelf.
export const timeout = 900;

export default async function ({ a, b, shot, step, expect, reload, open, pair, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  const A = pair.a.name;
  const B = pair.b.name;
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const article = (page) => page.locator('article[data-page]');
  const at = async (page) => Number(await article(page).getAttribute('data-page'));
  const phase = (page) => article(page).getAttribute('data-phase');
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-tales', '');
  const noSideways = async (page, where) => {
    const over = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  const data = (page, coll) => page.evaluate(async (name) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(name);
    return db.list(name).map((d) => ({ id: d.id, data: d.data ?? null, locked: Boolean(d.locked) }));
  }, coll);
  const tale = await a.evaluate(async () => {
    const { TALE } = await import('/src/features/party-tales/content/tales/midnight-marmalade.ts');
    return { labels: TALE.nodes.flatMap((n) => (n.choices ?? []).map((c) => c.label)), splits: TALE.nodes.filter((n) => n.split).map((n) => ({ id: n.id, a: n.split.a.text, b: n.split.b.text })) };
  });
  const plain = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"'); // the pages are set with curly quotes
  const start = (text) => text.split(/[{}]/)[0].slice(0, 36);

  /** One tap on the way forward, and the next page. */
  const turn = async (page, name = 'Turn the page') => {
    const p = await at(page);
    await button(page, name).click();
    await expect(article(page)).toHaveAttribute('data-page', String(p + 1));
  };
  /** Reads until something is asked of the reader. */
  const readOn = async (page) => {
    for (let i = 0; i < 20; i++) {
      const now = await phase(page);
      if (now === 'page') await turn(page);
      else if (now === 'reveal') await expect(article(page)).toHaveAttribute('data-phase', 'after', { timeout: 10_000 });
      else if (now === 'after') await turn(page, 'Read on');
      else return now;
    }
    throw new Error('the tale does not get anywhere');
  };
  const vote = async (page, pick) => {
    await article(page).getByRole('radio').nth(pick).click();
    await button(page, 'Seal my vote').click();
  };
  /** Whatever this stop asks for: a vote, or a way to tell it. */
  const answer = async (page, pick) => {
    if (await page.locator('[data-half]').count()) {
      await page.getByRole('radio', { name: 'I told them' }).click();
      await button(page, 'Pass it on').click();
    } else await vote(page, pick);
  };

  await step('the lobby has a tale for tonight', async () => {
    await expect(a.getByText('Pick this one tonight')).toBeVisible();
    await expect(a.getByText('No endings yet. Every tale has a few.')).toBeVisible();
    await noSideways(a, 'the lobby');
  });
  await shot('lobby', { only: 'a', fullPage: true });

  let session;
  await step('with B offline, A starts a tale and seals the first vote', async () => {
    await b.context().setOffline(true);
    await open(a, '/tale/tale-0001');
    await expect(button(a, 'Read together')).toBeEnabled();
    await shot('tale-page', { only: 'a', fullPage: true });
    await button(a, 'Read together').click();
    await expect(article(a)).toHaveAttribute('data-page', '0');
    session = route(a);
    await shot('first-page', { only: 'a' });
    expect(await readOn(a)).toBe('vote');
    await expect(a.getByText(/^If you split, the tide is with/)).toBeVisible();
    await noSideways(a, 'a fork');
    await shot('fork', { only: 'a', fullPage: true });
    await vote(a, 0);
    await expect(a.getByText('Sealed. The next page turns when both votes are in.')).toBeVisible();
    expect(await a.locator('[data-stage="WaitingPanel"] li').count()).toBeGreaterThanOrEqual(2);
    expect(await a.locator('[data-sealed]').innerText()).not.toContain(B);
    await expect(button(a, 'Change my vote')).toBeVisible();
    await shot('waiting', { only: 'a', fullPage: true });
  });
  await step('A changes the vote while it is still alone, and then puts the phone away', async () => {
    await button(a, 'Change my vote').click();
    await expect(article(a)).toHaveAttribute('data-phase', 'vote');
    await vote(a, 1);
    await expect(article(a)).toHaveAttribute('data-phase', 'sealed');
    await open(a, '/endings');
    await expect(a.getByText('No endings yet', { exact: true })).toBeVisible();
  });

  let firstPick;
  await step('B comes back, sees that a vote floats and nothing about it, votes, and sees both at once', async () => {
    await b.context().setOffline(false);
    await expect(b.getByText('A sealed vote is floating. Add yours.', { exact: true })).toBeVisible({ timeout: 40_000 });
    await shot('b-lobby', { only: 'b' });
    await b.getByText('A sealed vote is floating. Add yours.', { exact: true }).click();
    await expect(article(b)).toHaveAttribute('data-page', '0');
    expect(route(b)).toBe(session);
    expect(await readOn(b)).toBe('vote');
    const entries = (await data(b, 'party-play-kit.entries')).filter((e) => e.id.startsWith(session.split('/')[2]));
    expect(entries.length).toBe(1);
    expect(entries[0].locked).toBe(true);
    expect(JSON.stringify(entries[0].data)).not.toContain('"v"');
    await vote(b, 0);
    await expect(article(b)).toHaveAttribute('data-phase', 'after', { timeout: 10_000 });
    firstPick = await b.locator('[data-stage="RevealStage"]').innerText();
    await expect(b.locator('[data-outcome]')).toBeVisible();
    await noSideways(b, 'a reveal');
  });
  await shot('reveal', { only: 'b', settle: 900, fullPage: true });

  let myHalf;
  await step('B reads straight on to a split scene, sees one half of it, and passes it on in own words', async () => {
    let now = await readOn(b);
    while (!(await b.locator('[data-half]').count())) { // a fork first: leave a vote there and come back with A
      await vote(b, 0);
      await open(a, session);
      await readOn(a);
      await answer(a, 0);
      await open(a, '/endings');
      await expect(article(b)).toHaveAttribute('data-phase', 'after', { timeout: 15_000 });
      now = await readOn(b);
    }
    expect(now).toBe('vote');
    myHalf = await b.locator('[data-half]').getAttribute('data-half');
    const text = plain(await b.evaluate(() => document.body.innerText));
    const here = tale.splits.find((s) => text.includes(start(s[myHalf])));
    expect(here, 'my own half is on the page').toBeTruthy();
    const other = here[myHalf === 'a' ? 'b' : 'a'];
    expect(plain(await b.content())).not.toContain(start(other));
    await noSideways(b, 'a split scene');
    await shot('split', { only: 'b', fullPage: true });
    await expect(button(b, 'Pass it on')).toHaveCount(0);
    await b.getByRole('radio', { name: 'Write your own' }).click();
    await b.getByLabel('What you saw, in your words').fill('Something small and guilty went that way');
    await button(b, 'Pass it on').click();
    await expect(article(b)).toHaveAttribute('data-phase', 'sealed');
  });

  await step('A finds new pages, sees the same first reveal, and reads on', async () => {
    await open(a, '/');
    await a.getByText('New pages for you.', { exact: true }).click();
    if (await phase(a) === 'sealed') await expect(article(a)).not.toHaveAttribute('data-phase', 'sealed');
    if (await phase(a) === 'reveal' || await phase(a) === 'after') {
      await expect(article(a)).toHaveAttribute('data-phase', 'after', { timeout: 10_000 });
      const seen = await a.locator('[data-stage="RevealStage"]').innerText();
      expect(tale.labels.filter((l) => firstPick.includes(l)).length).toBeGreaterThanOrEqual(1);
      expect(tale.labels.filter((l) => seen.includes(l))).toEqual(tale.labels.filter((l) => firstPick.includes(l)));
    }
    expect(await readOn(a)).toBe('vote');
    await expect(a.locator('[data-half]')).toHaveAttribute('data-half', myHalf === 'a' ? 'b' : 'a');
    expect(await a.content()).not.toContain('Something small and guilty');
    await a.locator('[role="radiogroup"] [role="radio"]').nth(2).click(); // the dramatic line
    await button(a, 'Pass it on').click();
    await expect(a.locator('[data-stage="RevealStage"]')).toContainText('Something small and guilty', { timeout: 10_000 });
    await expect(article(a)).toHaveAttribute('data-phase', 'after', { timeout: 10_000 });
  });
  await shot('split-told', { settle: 700, fullPage: true });

  await step('a reload keeps the page, and the story so far shows no other half', async () => {
    const p = await at(a);
    await reload(a);
    await expect(article(a)).toHaveAttribute('data-page', String(p));
    await expect(article(a)).toHaveAttribute('data-phase', 'after');
    await button(a, 'Book options').click();
    await a.getByRole('menuitem', { name: 'Story so far' }).click();
    await expect(a.getByRole('dialog', { name: 'Story so far' })).toBeVisible();
    await shot('so-far', { only: 'a' });
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  await step('with both here, the lantern is offered and lit', async () => {
    await expect(article(b)).toHaveAttribute('data-phase', 'after', { timeout: 10_000 });
    await expect(a.getByText(`${B} has this tale open too. Read it by lantern?`)).toBeVisible();
    await shot('lantern-offer', { only: 'a' });
    await button(a, 'Light it').click();
    await expect(b.getByText(`${A} lit a lantern. Read this one together?`)).toBeVisible();
    await button(b, 'Read together').click();
    for (const p of [a, b]) await expect(p.locator('[data-lantern="lit"]')).toBeVisible();
    expect(await at(a)).toBe(await at(b));
  });
  const tapOn = async (page) => (await phase(page) === 'after' ? button(page, 'Read on') : button(page, 'Turn the page')).click();
  /** Both turn, one after the other: nothing moves on the first tap. */
  const turnTogether = async (first, second) => {
    const p = await at(first);
    await tapOn(first);
    await expect(second.getByText(/is ready to turn$/)).toBeVisible();
    expect(await at(first)).toBe(p);
    expect(await at(second)).toBe(p);
    await tapOn(second);
    for (const page of [first, second]) await expect(article(page)).toHaveAttribute('data-page', String(p + 1), { timeout: 2000 });
  };
  await step('by lantern a page turns only when both have tapped', async () => {
    await turnTogether(a, b);
    if (await phase(a) === 'page') await turnTogether(b, a);
    await shot('lantern-lit');
    while (await phase(a) === 'page') await turnTogether(a, b);
    await expect(article(a)).toHaveAttribute('data-phase', 'vote');
    await answer(a, 0);
    await expect(article(b)).toHaveAttribute('data-phase', 'vote');
    await answer(b, 0);
    for (const page of [a, b]) await expect(page.locator('[data-stage="RevealStage"][data-phase="popped"], [data-stage="RevealStage"][data-phase="settled"]')).toBeVisible();
    await expect(a.locator('[data-outcome="sync"]')).toBeVisible({ timeout: 10_000 });
  });
  await shot('in-sync', { settle: 900 });
  await step('one leaves: the lantern goes out on the other, who keeps the page and reads on', async () => {
    const p = await at(a);
    await open(b, '/');
    await expect(a.getByText('Reading at your own pace now.')).toBeVisible({ timeout: 13_000 });
    await expect(a.locator('[data-lantern="lit"]')).toHaveCount(0);
    expect(await at(a)).toBe(p);
    await turn(a, 'Read on');
  });

  await step('apart again, both reach the same ending', async () => {
    await open(b, session);
    for (let i = 0; i < 9; i++) {
      const [one, two] = [await readOn(a), await readOn(b)];
      if (one === 'ending' && two === 'ending') break;
      if (one === 'vote') await answer(a, 1);
      if (two === 'vote') await answer(b, i % 2);
      for (const p of [a, b]) await expect(article(p)).toHaveAttribute('data-phase', /^(after|ending)$/, { timeout: 15_000 });
    }
    for (const p of [a, b]) {
      await expect(p.locator('[data-rewards]')).toBeVisible({ timeout: 10_000 });
      await expect(p.getByText('A new one for the shelf')).toBeVisible();
      await expect(p.getByText('Ending 1 of 4 in The Midnight Marmalade')).toBeVisible();
      await noSideways(p, 'an ending');
    }
    expect(await a.locator('[data-ending]').first().getAttribute('data-ending')).toBe(await b.locator('[data-ending]').first().getAttribute('data-ending'));
  });
  await shot('ending', { settle: 1500, fullPage: true });

  const wallet = async (page) => JSON.stringify((await data(page, 'core.wallet')).map((d) => d.data));
  await step('one run, one keepsake, one line in the feed, and nothing more for coming back', async () => {
    const id = session.split('/')[2];
    const kept = (await data(a, 'party-play-kit.keepsakes')).filter((k) => k.id.startsWith('tale.'));
    expect(kept.length).toBe(1);
    expect((await data(b, 'party-tales.runs')).map((r) => r.id)).toEqual([id]);
    const before = await wallet(a);
    for (const p of [a, b]) {
      await reload(p);
      await expect(p.locator('[data-rewards]')).toBeVisible({ timeout: 10_000 });
    }
    expect(await wallet(a)).toBe(before);
    const lines = (await data(a, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes('found the ending'));
    expect(lines.length).toBe(1);
  });

  await step('the book shows both halves, each with a name', async () => {
    await button(a, `Read what ${B} saw`).click();
    const book = a.locator('[data-stage="ReadAloudBook"]');
    await expect(book).toBeVisible();
    await shot('book-cover', { only: 'a' });
    const read = [];
    for (let i = 0; i < 40 && await book.getAttribute('data-book-page') !== 'end'; i++) {
      const before = await book.getAttribute('data-book-page');
      await button(a, 'Next page').click();
      await expect(book).not.toHaveAttribute('data-book-page', before);
      await a.waitForTimeout(350); // the page slides in
      read.push(plain(await book.innerText()));
      if (read.at(-1).includes(start(tale.splits[0].a))) await shot('book-half', { only: 'a' });
    }
    const all = read.join('\n');
    const mine = tale.splits.filter((s) => all.includes(start(s.a)));
    expect(mine.length).toBeGreaterThanOrEqual(1);
    for (const s of mine) expect(all).toContain(start(s.b));
    expect(all).toContain('So you two');
  });

  await step('the shelf and the tale page know what was found', async () => {
    await open(b, '/endings');
    await expect(b.locator('[data-stage="KeepsakeTile"]')).toHaveCount(1);
    await shot('endings', { only: 'b' });
    await b.locator('[data-stage="KeepsakeTile"]').click();
    await expect(b.getByText(/^First found/)).toBeVisible();
    await shot('ending-page', { only: 'b' });
    await open(b, '/tale/tale-0001');
    await expect(b.locator('[data-map]')).toBeVisible();
    await expect(b.locator('[data-ending="found"]')).toHaveCount(1);
    await noSideways(b, 'the tale page');
    await shot('tale-page-found', { only: 'b', fullPage: true });
  });

  await step('the same tale again: the seats are swapped, and there is a bit we know', async () => {
    const before = (await data(b, 'party-play-kit.sessions')).find((s) => s.id === session.split('/')[2]).data;
    await button(b, 'Read together').click();
    await expect(article(b)).toHaveAttribute('data-page', '0');
    const id = route(b).split('/')[2];
    const after = (await data(b, 'party-play-kit.sessions')).find((s) => s.id === id).data;
    const seatOfB = (s) => (s.createdBy === pair.b.memberId ? s.config.creatorSeat : s.config.creatorSeat === 'a' ? 'b' : 'a');
    expect(seatOfB(after)).not.toBe(seatOfB(before));
  });
  await step('put back on the shelf, it leaves both lobbies', async () => {
    await open(a, '/');
    await expect(a.getByText('Carry on reading.', { exact: true })).toBeVisible();
    await button(a, 'Options for The Midnight Marmalade').click();
    await a.getByRole('menuitem', { name: 'Put it back on the shelf' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Put it back', exact: true }).click();
    await expect(a.getByText('Carry on reading.', { exact: true })).toHaveCount(0);
    await expect(b.getByText('That tale is back on the shelf.')).toBeVisible({ timeout: 10_000 });
    await expect(b.getByText('Carry on reading.', { exact: true })).toHaveCount(0);
  });
  await shot('lobby-after', { only: 'a', fullPage: true });
}
