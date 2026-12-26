// Two phones on one raft: a normal Versus opening with a vouch, drafts that survive, a late Versus game to its result,
// recap and rematch, a called-off and a resigned game, a late Build game, the limit of three, and a visiting otter.
export const timeout = 900;

export default async function ({ a, b, pair, shot, step, expect, open, reload }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const tid = (page, id) => page.getByTestId(id);
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
  const see = (page, text, o = {}) => expect(page.getByText(text).first()).toBeVisible({ timeout: 15000, ...o });
  const path = (page) => new URL(page.url()).pathname.replace('/f/word-raft-tiles', '') || '/';
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const idOf = (page) => (page === a ? pair.a.memberId : pair.b.memberId);
  /** What waits for whoever holds this phone. */
  const inbox = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => d.data.to === idOf(page) && !d.data.readAt && JSON.stringify(d.data).includes(text));
  const moves = (page) => tid(page, 'play-area').getAttribute('data-moves').then(Number);
  /** What stands on the raft, without who is looking. */
  const raft = (page) => page.locator('[data-testid="raft-board"] [data-cell]').evaluateAll((l) => l.map((c) => (/(letter \w|blank as \w)/.exec(c.getAttribute('aria-label')) ?? ['.'])[0]).join('|'));
  const rack = (page) => page.locator('[data-testid="rack"] [data-rack]').evaluateAll((l) => l.map((t) => `${t.dataset.rack}${t.querySelector('.wpk-letter')?.textContent ?? '?'}`));
  const cell = (page, n) => page.locator(`[data-testid="raft-board"] [data-cell="${n}"]`);
  const slot = (page, n) => page.locator(`[data-testid="rack"] [data-rack="${n}"] button`);
  const arrange = async (page, n = 0) => {
    await page.waitForFunction(() => window.__raftTiles !== undefined);
    let laid = null;
    await expect.poll(async () => (laid = await page.evaluate((k) => window.__raftTiles?.arrange(k) ?? null, n)), { timeout: 30000 }).not.toBeNull();
    return laid;
  };
  const menu = async (page, item) => {
    await press(page, 'Game menu');
    await page.getByRole('menuitem', { name: item }).click();
  };
  const closeSheet = async (page) => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  /** One best play (or a pass) by whoever holds this phone; resolves when the other phone has it too. */
  const turn = async (page, others) => {
    const before = await moves(page);
    await expect(tid(page, 'actions')).toBeVisible({ timeout: 20000 });
    if (await arrange(page)) {
      await expect(tid(page, 'play')).toBeEnabled({ timeout: 20000 });
      await tid(page, 'play').click();
    } else {
      await menu(page, 'Pass this turn');
      await page.getByRole('dialog').getByRole('button', { name: 'Pass', exact: true }).click();
    }
    for (const p of [page, ...others]) await expect.poll(() => moves(p), { timeout: 45000 }).toBe(before + 1);
  };
  const launch = async (page, route) => {
    await open(page, route);
    await press(page, 'Launch');
    await expect(tid(page, 'play-area')).toBeVisible({ timeout: 20000 });
    return path(page);
  };
  const over = async (page) => (await tid(page, 'actions').count()) + (await tid(page, 'waiting').count()) === 0;

  await step('the first visit explains the game, then the lobby has two things to do', async () => {
    for (const page of [a, b]) {
      await see(page, 'Lay a word with tiles from your rack');
      if (page === a) await shot('how-to', { only: 'a' });
      await page.getByRole('dialog').getByRole('button').last().click();
      await see(page, 'No raft on the water yet.');
    }
  });
  await shot('lobby-empty');

  let first;
  await step('A launches a Versus game; the raft fits the phone', async () => {
    await press(a, 'New game');
    await shot('new-game', { only: 'a' });
    await press(a, 'Launch');
    await expect(tid(a, 'raft-board')).toBeVisible({ timeout: 20000 });
    first = path(a);
    const fit = await a.evaluate(() => {
      const c = document.querySelector('[data-cell="0"]').getBoundingClientRect();
      const body = document.querySelector('main');
      return { cell: c.width, wide: body.scrollWidth - body.clientWidth, tall: body.scrollHeight - body.clientHeight, w: innerWidth };
    });
    const cells = { 360: 31, 390: 33, 430: 37 };
    if (cells[fit.w]) expect(fit.cell).toBe(cells[fit.w]);
    expect(fit.wide).toBe(0);
    expect(fit.tall).toBe(0);
    await expect(tid(b, 'waiting-on')).toBeVisible({ timeout: 10000 });
  });
  await shot('empty-board');

  let word;
  await step('taps, cursor, drag, recall and shuffle', async () => {
    await slot(a, 0).click();
    await cell(a, 60).click();
    await expect(cell(a, 60)).toHaveAttribute('aria-label', /your tile/);
    await cell(a, 60).click();
    await expect(cell(a, 60)).toHaveAttribute('aria-label', /empty/);
    const from = await slot(a, 1).boundingBox();
    const to = await cell(a, 38).boundingBox();
    await a.mouse.move(from.x + 22, from.y + 22);
    await a.mouse.down();
    await a.mouse.move(to.x + 40, to.y + 60, { steps: 6 });
    await a.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 4 });
    await shot('dragging', { only: 'a' });
    await a.mouse.up();
    await expect(cell(a, 38)).toHaveAttribute('aria-label', /your tile/);
    await press(a, 'Recall');
    await expect(cell(a, 38)).toHaveAttribute('aria-label', /empty/);
    const before = (await rack(a)).join();
    await press(a, 'Shuffle');
    expect((await rack(a)).join()).not.toBe(before);
    expect((await rack(a)).sort()).toEqual(before.split(',').sort());
  });

  await step('an unknown word writes nothing and offers a vouch', async () => {
    const letters = (await rack(a)).filter((t) => !t.endsWith('?'));
    const index = (t) => Number(t[0]);
    search: for (let i = 0; i < letters.length; i++) {
      for (let j = 0; j < letters.length; j++) {
        for (let k = 0; k < letters.length; k++) {
          if (i === j || j === k || i === k) continue;
          await cell(a, 59).click();
          for (const t of [letters[i], letters[j], letters[k]]) await slot(a, index(t)).click();
          await expect(tid(a, 'chip').first()).toBeVisible();
          await expect(a.getByText('Unpacking the dictionary')).toHaveCount(0, { timeout: 20000 });
          word = letters[i].slice(1) + letters[j].slice(1) + letters[k].slice(1);
          if ((await tid(a, 'chip').first().getAttribute('data-unknown')) === 'true') break search;
          await press(a, 'Recall');
        }
      }
    }
    await tid(a, 'play').click();
    await see(a, `${word} isn't in our dictionary.`);
    expect(await moves(a)).toBe(0);
    await shot('unknown-word', { only: 'a' });
    await press(a, "That's a word!");
    await press(a, `Ask ${B} to vouch`);
  });

  await step('B vouches from the lobby and the same tiles become playable', async () => {
    const mine = await raft(a);
    await press(a, 'Done');
    await b.getByRole('button', { name: `${A} thinks this is a word` }).click({ timeout: 15000 });
    await shot('vouch', { only: 'b' });
    await b.getByRole('button', { name: `Vouch for ${word.toLowerCase()}`, exact: true }).click();
    await expect(tid(a, 'chip').first()).not.toHaveAttribute('data-unknown', 'true', { timeout: 30000 });
    expect(await raft(a)).toBe(mine);
    await expect(cell(a, 60)).toHaveAttribute('aria-label', /your tile/);
  });

  await step('a note travels with the move; B is told once and sees the same raft', async () => {
    await press(a, 'Note');
    await a.getByRole('textbox').fill('for your collection');
    await press(a, 'Done');
    const score = (await tid(a, 'total').textContent()).trim();
    await tid(a, 'play').click();
    await expect(tid(a, 'waiting')).toBeVisible({ timeout: 20000 });
    await expect(b.getByTestId('your-turn').getByTestId('game-card')).toContainText(`${A} played ${word} for ${score}`, { timeout: 10000 });
    const [note, ...more] = await inbox(b, 'Your turn in Raft Tiles');
    expect(more).toHaveLength(0);
    expect(JSON.stringify(note.data)).toContain(`${word} for ${score}`);
    expect(JSON.stringify(note.data)).toContain('for your collection');
    await shot('lobby-your-turn', { only: 'b' });
    await tid(b, 'your-turn').getByTestId('game-card').click();
    await expect(tid(b, 'play-area')).toBeVisible();
    await expect.poll(() => tid(b, 'said').textContent()).toContain(`${A} played ${word} across from row 6`);
    await expect(b.locator('[data-testid="raft-board"] .wpk-ownerbar')).toHaveCount(3);
    expect(await raft(b)).toBe(await raft(a));
    await expect(b.locator('[data-score="them"]')).toHaveText(score);
    await expect(tid(b, 'partner-rack')).toHaveCount(0);
    await expect(tid(a, 'here-now')).toBeVisible({ timeout: 10000 });
  });
  await shot('after-the-first-word');

  await step("what's left, the turn log, and a reload that does not play the move again", async () => {
    await tid(b, 'bag').click();
    const sum = await tid(b, 'left-grid').locator('[data-count]').evaluateAll((l) => l.reduce((n, x) => n + Number(x.dataset.count), 0));
    await expect(b.getByRole('dialog')).toContainText(`${sum} tiles you can't see: ${sum - 7} in the bag, 7 on ${A}'s rack`);
    await shot('whats-left', { only: 'b' });
    await closeSheet(b);
    await menu(b, 'Turn log');
    await expect(tid(b, 'turn-log')).toContainText('for your collection');
    await tid(b, 'turn-log').getByRole('button').first().click();
    await expect(b.locator('[data-pulse="true"]')).toHaveCount(3);
    await reload(b);
    await expect(tid(b, 'play-area')).toBeVisible();
    await b.waitForTimeout(800);
    expect(await tid(b, 'said').textContent()).toBe('');
  });

  await step('offline, an arrangement previews, explains itself, survives a reload and is played later', async () => {
    await arrange(b);
    await expect(tid(b, 'play')).toBeEnabled({ timeout: 20000 });
    await shot('draft', { only: 'b' });
    const label = await tid(b, 'play').textContent();
    await b.context().setOffline(true);
    await b.waitForTimeout(1500);
    await tid(b, 'play').click();
    await see(b, 'Your tiles will stay right here.');
    await b.waitForTimeout(500);
    await b.context().setOffline(false);
    await reload(b);
    await expect(tid(b, 'play')).toHaveText(label, { timeout: 20000 });
    await expect(tid(b, 'play')).toBeEnabled({ timeout: 20000 });
    await b.waitForTimeout(1500);
    await tid(b, 'play').click();
    for (const p of [a, b]) await expect.poll(() => moves(p), { timeout: 20000 }).toBe(2);
    expect(await raft(b)).toBe(await raft(a));
    await expect.poll(async () => (await inbox(a, 'Your turn in Raft Tiles')).length).toBe(1);
    await expect.poll(async () => (await inbox(b, 'Your turn in Raft Tiles')).length).toBe(0);
  });

  await step('a swap costs the turn; a game called off early has no result', async () => {
    await press(a, 'Swap');
    await tid(a, 'swap-rack').getByRole('button').first().click();
    await tid(a, 'swap-rack').getByRole('button').nth(1).click();
    await shot('swap', { only: 'a' });
    await press(a, 'Swap 2 tiles');
    await expect(tid(b, 'strip')).toContainText(`${A} swapped 2 tiles.`, { timeout: 15000 });
    await menu(b, 'Resign');
    await see(b, "It won't count.");
    await press(b, 'Call it off');
    for (const p of [a, b]) await see(p, 'This raft was put away.');
  });
  await shot('called-off', { only: 'a' });

  await step('from six moves on, resigning gives the other the win', async () => {
    const game = await launch(a, '/new/versus/late');
    await open(b, game);
    // The kit counts the moves made in this match, not the ones the late start came with.
    for (let n = 0; n < 6; n++) await turn(n % 2 === 0 ? a : b, [n % 2 === 0 ? b : a]);
    await open(b, '/');
    await menu(a, 'Resign');
    await see(a, `${B} takes the win.`);
    await a.getByRole('dialog').getByRole('button', { name: 'Resign' }).or(a.getByRole('alertdialog').getByRole('button', { name: 'Resign' })).click();
    await expect(tid(a, 'result')).toBeVisible({ timeout: 15000 });
    await expect.poll(async () => (await inbox(b, `${A} bowed out`)).length, { timeout: 15000 }).toBe(1);
    await open(b, game);
    await expect(tid(b, 'headline')).toContainText(A, { timeout: 15000 });
  });
  await shot('resigned');

  let late;
  await step('a late Versus game runs to its last turn', async () => {
    late = await launch(a, '/new/versus/late');
    await open(b, late);
    let n = 0;
    while (!(await over(a))) {
      if (n === 1) await shot('late-versus');
      await turn(n % 2 === 0 ? a : b, [n % 2 === 0 ? b : a]);
      if (n % 2 === 0 && (await tid(b, 'strip').textContent()).includes('Final turn')) {
        await expect(tid(b, 'strip')).toContainText('One last turn for you.');
        await expect(tid(a, 'strip')).toContainText(`Final turn: ${B} gets one more.`);
        await shot('final-turn');
      }
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(6);
    expect(n % 2).toBe(0);
    for (const p of [a, b]) await expect(tid(p, 'result')).toBeVisible({ timeout: 20000 });
    await a.waitForTimeout(2500);
  });
  await shot('versus-result');

  await step('one feed line, paid once, also after a reload', async () => {
    const id = late.split('/').pop();
    const month = new Date().toISOString().slice(0, 7);
    const lines = async () => (await docs(a, `core.activity.${month}`)).filter((d) => JSON.stringify(d).includes(id) && JSON.stringify(d).includes('result'));
    await expect.poll(async () => (await lines()).map((d) => d.data.text)).toEqual([expect.stringMatching(/Raft Tiles .*\d+–\d+.* · best word \w+ for \d+$/)]);
    const purse = async () => JSON.stringify((await docs(b, 'core.wallet')).map((d) => d.data));
    const paid = await purse();
    await reload(b);
    await expect(tid(b, 'result')).toBeVisible({ timeout: 20000 });
    await expect(tid(b, 'headline')).toBeVisible();
    await b.waitForTimeout(1500);
    expect(await purse()).toBe(paid);
    expect(await lines()).toHaveLength(1);
  });

  await step('the recap is worked out once and opens on both phones', async () => {
    await press(a, 'See the recap');
    await press(a, 'Work it out');
    await expect(tid(a, 'recap-progress')).toBeVisible();
    await shot('recap-progress', { only: 'a' });
    await expect(tid(a, 'story')).toBeVisible({ timeout: 120000 });
    await open(b, `${late}/recap`);
    await expect(tid(b, 'story')).toBeVisible({ timeout: 15000 });
    expect(await tid(b, 'turns').locator('li').count()).toBe(await tid(a, 'turns').locator('li').count());
  });
  await shot('recap', { fullPage: true });

  await step('Rematch on both phones is one game with the seats swapped', async () => {
    for (const p of [a, b]) await open(p, late);
    for (const p of [a, b]) await expect(tid(p, 'result')).toBeVisible({ timeout: 20000 });
    await Promise.all([a, b].map((p) => tid(p, 'result').getByRole('button', { name: /rematch/i }).click()));
    for (const p of [a, b]) await expect.poll(() => path(p), { timeout: 20000 }).not.toBe(late);
    expect(path(a)).toBe(path(b));
    await expect(tid(b, 'actions')).toBeVisible({ timeout: 15000 });
    await expect(tid(a, 'waiting')).toBeVisible({ timeout: 15000 });
    await see(a, /game 2/i);
  });

  await step('a late Build game: both racks, one score, one par, one rating', async () => {
    const game = await launch(a, '/new/coop/late');
    await open(b, game);
    for (const p of [a, b]) await expect(tid(p, 'partner-rack')).toBeVisible();
    let n = 0;
    while (!(await over(a))) {
      await turn(n % 2 === 0 ? a : b, [n % 2 === 0 ? b : a]);
      expect(await tid(b, 'shared-score').textContent()).toBeTruthy();
      if (n === 3) await shot('build');
      n++;
    }
    for (const p of [a, b]) {
      await expect(tid(p, 'result')).toBeVisible({ timeout: 30000 });
      await expect(tid(p, 'rating')).toContainText(/Par \d+/);
    }
    expect(await tid(a, 'rating').textContent()).toBe(await tid(b, 'rating').textContent());
    expect(await tid(a, 'shared-final').textContent()).toBe(await tid(b, 'shared-final').textContent());
    await a.waitForTimeout(2000);
  });
  await shot('build-result');

  await step('three rafts block a fourth; Solo still starts', async () => {
    await launch(a, '/new/versus');
    await launch(a, '/new/coop');
    await open(a, '/new');
    await expect(tid(a, 'why-not')).toContainText('Three rafts are already on the water.');
    await expect(tid(a, 'mode-versus')).toBeDisabled();
    await shot('limit', { only: 'a' });
    await a.getByRole('radio', { name: 'Diver' }).or(a.getByRole('tab', { name: 'Diver' })).click();
    await press(a, 'Launch');
    await expect(tid(a, 'play-area')).toBeVisible({ timeout: 15000 });
  });

  await step('the visiting otter answers, also with the network off', async () => {
    await arrange(a);
    await a.context().setOffline(true);
    await expect(tid(a, 'play')).toBeEnabled({ timeout: 20000 });
    await tid(a, 'play').click();
    await expect.poll(() => moves(a), { timeout: 10000 }).toBe(2);
    await expect(tid(a, 'actions')).toBeVisible();
    await a.waitForTimeout(700);
    await shot('solo', { only: 'a' });
    await a.context().setOffline(false);
  });

  await step('the lobby remembers it all', async () => {
    for (const p of [a, b]) {
      await open(p, '/');
      await expect(tid(p, 'finished')).toBeVisible({ timeout: 15000 });
      await expect(tid(p, 'records')).toBeVisible();
    }
    await expect(tid(a, 'solo-card')).toBeVisible();
    await expect(tid(b, 'solo-card')).toHaveCount(0);
    await a.waitForTimeout(800);
  });
  await shot('lobby-full', { fullPage: true });
}
