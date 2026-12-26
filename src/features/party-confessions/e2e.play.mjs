// Two phones in Otter Confessions: three Which Otter? prompts sealed apart and popped together (a title, a split, a
// shared shrug), three Never Have I Otter statements with a story pinned, a bottle for each deck, and a reload on both sides.
// "Confirm before sealing" is on for both, so nothing here depends on the 700 ms hold (dev/apart.play.mjs tests that).
export const timeout = 600;

export default async function ({ a, b, shot, step, expect, reload, open, pair }) {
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
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const wallet = async (page) => JSON.stringify(await docs(page, 'core.wallet'));
  const raft = async (page) => (await docs(page, 'party-confessions.tallies')).find((d) => d.id === 'raft')?.data;
  const noSideways = async (page, where) => {
    const over = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  const lobby = async (page) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { name: 'Which Otter?' })).toBeVisible();
  };
  const names = { a: pair.a.name, b: pair.b.name };

  await step('the lobby opens with two decks and nothing waiting', async () => {
    await expect(button(a, 'Deal 10')).toBeVisible();
    await expect(button(a, 'Deal 8')).toBeVisible();
    await says(a, 'No titles yet. Deal one?');
    await noSideways(a, 'the lobby');
  });
  await shot('lobby-first-visit', { only: 'a', fullPage: true });

  await step('both choose to confirm before sealing', async () => {
    for (const p of [a, b]) {
      await button(p, 'More').click();
      await p.getByRole('menuitem', { name: 'Settings' }).click();
      await p.getByRole('switch', { name: 'Confirm before sealing' }).click();
      await says(p, 'Nothing seals until you press the seal.');
      if (p === a) await shot('settings', { only: 'a' });
      await p.keyboard.press('Escape');
      await expect(p.getByRole('dialog')).toHaveCount(0);
    }
  });

  let which;
  await step('A gets a prompt in one tap and seals three', async () => {
    await button(deck(a, 'which'), 'Quick three').click();
    await expect(choices(a, 0)).toHaveCount(4);
    which = route(a);
    await choices(a, 0).nth(1).click();
    await a.waitForTimeout(1100);
    await at(a, 1, 3); // nothing sealed by itself
    await choices(a, 0).nth(0).click(); // changed my mind: me
    await noSideways(a, 'the answer view');
    await shot('answer-which', { only: 'a' });
    await button(a, 'Seal it').click();
    await at(a, 2, 3);
    await choices(a, 0).nth(0).click(); // me
    await button(a, 'Seal it').click();
    await at(a, 3, 3);
    await choices(a, 0).nth(3).click(); // neither
    await button(a, 'Seal it').click();
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
    await noSideways(a, 'the waiting view');
  });
  await step('B sees one row, and nothing of A', async () => {
    await says(b, '3 bubbles waiting for you');
    await expect(b.getByTestId('waiting-stack').getByRole('button')).toHaveCount(1);
  });
  await shot('sealed-and-waiting');

  await step('B agrees on the first, differs on the second; the last seal pops at once', async () => {
    await b.getByText('3 bubbles waiting for you').click();
    for (const [i, tile] of [1, 0, 3].entries()) { // the partner, me, neither
      await at(b, i + 1, 3);
      await expect(b.locator('[data-stage="RevealStage"]')).toHaveCount(0);
      await choices(b, 0).nth(tile).click();
      await button(b, 'Seal it').click();
    }
    expect(route(b)).toBe(which);
    await expect(revealed(b)).toBeVisible();
    await says(b, `Twin Tide. ${names.a} takes the title.`);
    await expect(b.locator('[data-title-card="card"]')).toContainText(names.a);
    await says(b, 'New for the shelf.');
    await noSideways(b, 'the title reveal');
  });
  await step('A finds the same reveal waiting', async () => {
    await lobby(a);
    await a.getByText('A reveal is ready to pop').click();
    await expect(revealed(a)).toBeVisible();
    await says(a, 'Twin Tide. That title is yours.');
    await expect(a.locator('[data-title-card="card"]')).toContainText(names.a);
  });
  await shot('reveal-title', { settle: 900 });
  await step('two claims make a case, and the timer starts on both phones', async () => {
    for (const p of [a, b]) {
      await button(p, 'Next').click();
      await expect(revealed(p)).toBeVisible();
      await says(p, 'You both claimed it.');
      await expect(p.locator('[data-case="idle"]')).toBeVisible();
      await expect(p.locator('[data-title-card]')).toHaveCount(0);
    }
    await button(a, 'Start 30 seconds').click();
    await expect(a.locator('[data-case="running"]')).toBeVisible();
    await expect(b.locator('[data-case="running"]')).toBeVisible();
    await noSideways(a, 'the case');
  });
  await shot('reveal-case', { settle: 900 });
  await step('neither: no title and no case', async () => {
    for (const p of [a, b]) {
      await button(p, 'Next').click();
      await says(p, 'Twin Tide. Neither of you. The title drifts on.');
      await expect(p.locator('[data-title-card], [data-case]')).toHaveCount(0);
    }
  });
  await step('both reach the same summary', async () => {
    for (const p of [a, b]) {
      await button(p, 'See the summary').click();
      await expect(title(p)).toHaveText('You matched on 2 of 3.');
      await expect(p.locator('[data-rewards]')).toBeVisible();
      await says(p, '1 new title for the shelf.');
      await says(p, '1 still up for debate.');
      await noSideways(p, 'the summary');
    }
  });
  await shot('summary-which', { fullPage: true, settle: 1500 });

  let titleId;
  await step('one title, one keepsake, one session in the totals', async () => {
    await expect.poll(async () => (await docs(a, 'party-confessions.titles')).map((t) => Boolean(t.data.keepsakeId))).toEqual([true]);
    const [t] = await docs(a, 'party-confessions.titles');
    titleId = t.id;
    expect(t.data.holder).toBe(pair.a.id);
    const keepsakes = (await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.data?.kind === 'title');
    expect(keepsakes.map((k) => k.id)).toEqual([`kt.${titleId}`]);
    expect(await raft(a)).toMatchObject({ sessions: 1, whichAnswered: 3, whichAgreed: 2, titles: 1 });
  });
  await step('B stamps the title; the split goes on the list for both', async () => {
    await b.locator('[data-stamp="funniest"]').click();
    await says(b, 'Stamped. One per stack.');
    await button(b, 'Tell me later').click();
    await expect(button(b, 'On the list')).toBeVisible();
    await expect(button(a, 'On the list')).toBeVisible();
    await says(a, '1 on the story list.');
  });
  await step('the title has a page of its own', async () => {
    await a.locator('[data-title-card="row"]').click();
    await expect(a.locator('[data-title-card="plaque"]')).toContainText(names.a);
    await says(a, 'Agreed on');
    await noSideways(a, 'the plaque');
  });
  await shot('plaque', { only: 'a', settle: 700 });

  let never;
  await step('A has done all three', async () => {
    await lobby(a);
    await button(deck(a, 'never'), 'Quick three').click();
    never = null;
    for (let i = 1; i <= 3; i++) {
      await at(a, i, 3);
      never ??= route(a);
      await choices(a, 0).nth(0).click();
      if (i === 1) await expect(button(a, 'Seal it')).toHaveCount(0); // no guess yet
      await choices(a, 1).nth(i === 1 ? 1 : 0).click();
      if (i === 1) { await noSideways(a, 'the never view'); await shot('answer-never', { only: 'a' }); }
      await button(a, 'Seal it').click();
    }
    await expect(a.getByText('Sealed and floating.', { exact: true })).toBeVisible();
  });
  await step('B has done none; B pins the first story and A sees it on the list', async () => {
    await lobby(b);
    await b.getByText('3 bubbles waiting for you').click();
    for (let i = 1; i <= 3; i++) {
      await at(b, i, 3);
      await choices(b, 0).nth(1).click();
      await choices(b, 1).nth(0).click();
      await button(b, 'Seal it').click();
    }
    await expect(revealed(b)).toBeVisible();
    await says(b, 'You called it.');
    await expect(b.locator('[data-stage="FollowUp"]')).toContainText('Ask them: ');
    await button(b, 'Tell me later').click();
    await expect(button(b, 'On the list')).toBeVisible();
    await open(a, never);
    await expect(revealed(a)).toBeVisible();
    await expect(a.locator('[data-stage="FollowUp"]')).toContainText(`${names.b} gets to ask: `);
    await expect(button(a, 'On the list')).toBeVisible();
    await noSideways(a, 'the never reveal');
  });
  await shot('reveal-never', { settle: 900 });
  await step('a missed guess is a discovery, and both see the same line', async () => {
    await button(a, 'Next').click();
    await expect(a.getByText('New discovery.', { exact: true })).toBeVisible();
    await expect(a.getByRole('button', { name: 'Tell me later' })).toHaveCount(0); // the listener pins
    await shot('reveal-discovery', { only: 'a', settle: 900 });
    for (const p of [a, b]) {
      await button(p, 'Skip to the summary').click();
      await expect(title(p)).toHaveText('You matched on 0 of 3.');
      await says(p, '1 story on the list.');
      await expect(p.locator('[data-rewards]')).toBeVisible();
    }
    await says(b, `You called 3 of ${names.a}'s.`);
    await says(a, `You called 1 of ${names.b}'s.`);
    const queue = (await docs(a, 'party-play-kit.storyQueue')).map((d) => d.data);
    expect(queue.length).toBe(2);
    expect(queue.filter((s) => s.owedBy === pair.a.id && s.text.endsWith('The story, please.')).length).toBe(1);
  });
  await shot('summary-never', { fullPage: true, settle: 1200 });

  await step('A writes a bottle for each deck; B learns only that some exist', async () => {
    await open(a, '/bottles?deck=which');
    await a.getByLabel('Which of us would…').fill('Which of us would hide the good biscuits?');
    await expect(a.getByRole('heading', { name: 'hide the good biscuits?' })).toBeVisible();
    await button(a, 'Seal it in a bottle').click();
    await expect(a.getByRole('listitem').filter({ hasText: '…hide the good biscuits' })).toBeVisible();
    await a.getByRole('radio', { name: 'Never Have I Otter' }).click();
    await a.getByLabel('Never have I otter…').fill('I have never saluted a lighthouse.');
    await button(a, 'Seal it in a bottle').click();
    await expect(a.getByRole('listitem').filter({ hasText: '…saluted a lighthouse' })).toBeVisible();
    await noSideways(a, 'bottles');
    await lobby(b);
    await expect(b.getByText(`Some from ${names.a} are out there too`, { exact: false })).toBeVisible();
    await expect(b.getByText('biscuits')).toHaveCount(0);
  });
  await shot('bottles', { fullPage: true });

  await step('a reload changes nothing: same view, same wallet, same totals', async () => {
    await expect.poll(async () => (await raft(a))?.sessions).toBe(2);
    const before = [await wallet(a), JSON.stringify(await raft(a))];
    for (const p of [a, b]) {
      await open(p, which);
      await expect(title(p)).toHaveText('You matched on 2 of 3.');
      await reload(p);
      await expect(title(p)).toHaveText('You matched on 2 of 3.');
      await says(p, '1 new title for the shelf.');
    }
    expect([await wallet(a), JSON.stringify(await raft(a))]).toEqual(before);
    expect(await raft(b)).toMatchObject({ sessions: 2, titles: 1, stories: 2, neverAnswered: 3, neverSame: 0, called: 4, discoveries: 2 });
    expect((await docs(b, 'party-confessions.titles')).length).toBe(1);
  });
  await step('history holds the title and both stacks', async () => {
    await open(b, '/history');
    await says(b, 'You matched on 2 of 3.');
    await says(b, 'You matched on 0 of 3.');
    await noSideways(b, 'history');
    await lobby(a);
  });
  await shot('history-and-lobby', { fullPage: true });
  await nothingMissed();
}
