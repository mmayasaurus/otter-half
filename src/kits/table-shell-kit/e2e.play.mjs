// Two real phones through <TableGameScreen> on the kit's own bench: a match from an empty lobby to a rematch, Catch-up,
// the undo ladder, the offline hold, the Back Shelf, a hidden hand, both setting up at once, and practice.
const BENCH = '/src/kits/table-shell-kit/dev/demo.html';
export const route = `${BENCH}?game=pebbles`;
export const timeout = 600;

const button = (p, name) => p.getByRole('button', { name, exact: true });
const tap = (p, name) => button(p, name).click();
const view = (p) => p.locator('[data-view-pile]');
const status = (p) => p.locator('[data-status]');
const caption = (p) => p.locator('[data-caption]');
const lobby = (p) => p.locator('[data-lobby]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors }) {
  const pile = (p, n) => expect(view(p)).toHaveAttribute('data-view-pile', String(n));
  const myGo = (p) => expect(view(p)).toHaveAttribute('data-interactive', 'true');
  const nameOf = (p) => p.locator('[data-side="me"] .truncate').first().innerText();
  const bench = (p, game, extra = '') => goto(p, `${BENCH}?game=${game}${extra}`);

  await step('A sets the table with two taps and B finds it', async () => {
    await expect(lobby(a)).toContainText("The table's set");
    await tap(a, 'New game');
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await pile(a, 14);
    await expect(lobby(b).getByText(/^With /).first()).toBeVisible();
    await shot('lobby-and-match');
    await tap(a, 'Back');
    await expect(lobby(a)).toBeVisible();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    expect(matchId(a)).toBe(null);
  });

  const row = (p) => lobby(p).getByRole('button', { name: /With / }).first();
  await row(a).click();
  await pile(a, 14);
  const id = matchId(a);
  const first = (await view(a).getAttribute('data-interactive')) === 'true';
  const [one, two] = first ? [a, b] : [b, a];
  if (!first) {
    await row(b).click();
    await pile(b, 14);
    await tap(a, 'Back');
    await expect(lobby(a)).toBeVisible();
  }
  const oneName = await nameOf(one);

  await step('away: a tap is only a preview until Play', async () => {
    await myGo(one);
    // the other phone has just left the table: a tap only previews once this one has heard
    await expect(one.locator('[data-side="other"] button')).not.toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
    const before = await one.locator('[data-table-view]').evaluate((el) => el.clientHeight);
    // header 56, caption 28, status 44, buttons 52: everything else is the board's
    expect(before).toBeGreaterThanOrEqual(one.viewportSize().height - 180);
    await tap(one, 'Take 2');
    await expect(status(one)).toHaveText('Happy with that?');
    await expect(view(one)).toHaveAttribute('data-proposed', '2');
    expect(await one.locator('[data-table-view]').evaluate((el) => el.clientHeight)).toBe(before);
    await shot('preview', one);
    await tap(one, 'Undo');
    await expect(view(one)).toHaveAttribute('data-proposed', '');
    await tap(one, 'Take 4');
    await expect(caption(one)).toContainText('3 is the most you can carry.');
    expect(await one.locator('[data-table-view]').evaluate((el) => el.clientHeight)).toBe(before);
    await pile(one, 14);
    await tap(one, 'Take 2');
    await tap(one, 'Play');
    await pile(one, 12);
    await expect(two.locator('[data-lobby]')).toContainText('Your go');
  });

  await step('a take-back nobody has seen is simply done', async () => {
    await tap(one, 'Take it back');
    await pile(one, 14);
    await expect(caption(one)).toContainText('Taken back.');
    await expect(lobby(two)).toContainText(`${oneName}'s go`);
    await tap(one, 'Take 1');
    await tap(one, 'Play');
    await pile(one, 13);
  });

  await step('B sees the old position first, then the step, then the go is theirs', async () => {
    // written down inside the page, change by change: a poll from outside could miss a step of 600 ms
    await two.addInitScript(() => {
      const seen = (window.__seen = []);
      new MutationObserver(() => {
        const text = (selector) => document.querySelector(selector)?.textContent ?? '';
        const now = { board: document.querySelector('[data-view-pile]')?.getAttribute('data-view-pile') ?? null, step: text('[data-catchup] p'), caption: text('[data-caption]') };
        const last = seen.at(-1);
        if (!last || last.board !== now.board || last.step !== now.step || last.caption !== now.caption) seen.push({ ...now, at: performance.now() });
      }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    await goto(two, `${BENCH}?game=pebbles&m=${id}`);
    await pile(two, 13);
    await myGo(two);
    const seen = await two.evaluate(() => window.__seen);
    const boards = seen.filter((x) => x.board !== null);
    if (boards[0].board === '14') {
      expect([...new Set(boards.map((x) => x.board))]).toEqual(['14', '13']);
      expect(boards.some((x) => x.board === '14' && x.step.includes('takes a pebble'))).toBe(true);
      console.log('        replayed from the old position');
    } else {
      // the one way past the replay: the moves took longer than 1.2 s to arrive, and then the line says what happened
      const waited = boards[0].at - seen.find((x) => /made a move/.test(x.caption + x.step)).at;
      console.log(`        no replay: the moves were not there after ${Math.round(waited)} ms`);
      expect(waited).toBeGreaterThan(1150);
      await expect(caption(two)).toContainText('While you were away');
    }
    await expect(status(two)).toHaveText('Your go');
  });

  await step('seen: a take-back becomes a question', async () => {
    await tap(one, 'Oops…');
    await expect(two.locator('[data-banner]')).toBeVisible();
    await shot('question');
    await tap(two, 'Play on');
    await expect(one.locator('[data-banner]')).toHaveCount(0);
    await pile(one, 13);
  });

  await step('"Sure" gives it back, and what was lined up meanwhile is gone', async () => {
    await tap(one, 'Oops…');
    await expect(two.locator('[data-banner]')).toBeVisible();
    await tap(one, 'Back'); // alone at the table, a tap is a preview again
    await expect(lobby(one)).toBeVisible();
    await expect(two.locator('[data-side="other"] button')).not.toHaveAttribute('aria-label', /here now/, { timeout: 45_000 });
    await tap(two, 'Take 1');
    await expect(status(two)).toHaveText('Happy with that?');
    await tap(two, 'Sure');
    await pile(two, 14);
    await expect(caption(two)).toContainText(`${oneName} has that one back.`);
    await expect(view(two)).toHaveAttribute('data-proposed', '');
    await expect(status(two)).toContainText(`${oneName}'s go`);
    await expect(button(two, 'Undo')).toHaveCount(0);
    await shot('given-back', two);
    await expect(lobby(one)).toContainText('Your go');
    await row(one).click();
    await pile(one, 14);
    await myGo(one);
    await tap(one, 'Take 1');
    if (await button(one, 'Play').isVisible()) await tap(one, 'Play');
    await pile(one, 13);
    await pile(two, 13);
    await myGo(two);
    await expect(status(two)).toHaveText('Your go');
    await expect(button(two, 'Play')).toHaveCount(0);
  });

  await step('both here: one tap plays, and the chip takes it back', async () => {
    // the chip lives for three seconds: a watcher inside the page presses it, so a busy machine cannot miss it
    await two.evaluate(() => {
      window.__chip = 0;
      const press = () => {
        const chip = [...document.querySelectorAll('button')].find((el) => el.textContent.trim() === 'Undo');
        if (!chip || window.__chip) return;
        window.__chip += 1;
        chip.click();
      };
      new MutationObserver(press).observe(document.body, { subtree: true, childList: true });
    });
    await tap(two, 'Take 3');
    await two.waitForFunction(() => window.__chip === 1);
    await expect(caption(two)).toContainText('Taken back.');
    await pile(two, 13);
    await pile(one, 13);
    await tap(two, 'Take 3');
    await pile(one, 10);
    await myGo(one);
    await shot('live');
  });

  await step('without a connection the move waits, and goes out once', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await one.context().setOffline(true);
    await one.waitForTimeout(500);
    await tap(one, 'Take 1');
    if (await button(one, 'Play').isVisible()) await tap(one, 'Play');
    await expect(one.locator('[data-banner]')).toContainText('offline');
    await expect(status(one)).toHaveText('Waiting for signal');
    await expect(view(one)).toHaveAttribute('data-proposed', '1');
    await shot('offline', one);
    await one.context().setOffline(false);
    await pile(one, 9);
    await pile(two, 9);
    await expect(one.locator('[data-banner]')).toHaveCount(0);
  });

  await step('the Back Shelf keeps its place, and either can bring it back', async () => {
    await myGo(two);
    await tap(one, 'Game menu');
    await shot('menu', one);
    await one.getByRole('menuitem', { name: 'Put it on the Back Shelf' }).click();
    await tap(one, 'Put it there');
    await expect(lobby(one)).toContainText('1 on the Back Shelf');
    await expect(button(two, 'Bring it back')).toBeVisible();
    await expect(view(two)).toHaveAttribute('data-interactive', 'false');
    await tap(two, 'Bring it back');
    await myGo(two);
    await row(one).click();
    await pile(one, 9);
  });

  await step('the end reads the same on both phones, and after a reload', async () => {
    const send = async (p, n, left) => {
      await myGo(p);
      await tap(p, `Take ${n}`);
      if (await button(p, 'Play').isVisible()) await tap(p, 'Play');
      if (left === null) return;
      await pile(p, left);
      await pile(p === one ? two : one, left);
    };
    await send(two, 3, 6);
    await send(one, 1, 5);
    await send(two, 1, 4);
    await send(one, 1, 3);
    await send(two, 3, null);
    const headline = (p) => p.locator('[data-headline]');
    await expect(headline(a)).toBeVisible();
    await expect(headline(b)).toBeVisible();
    const words = await headline(a).innerText();
    const sub = await a.locator('[data-sub]').innerText();
    await expect(headline(b)).toHaveText(words);
    await expect(b.locator('[data-sub]')).toHaveText(sub);
    for (const p of [a, b]) {
      // the card scrolls as a whole: nothing in it may be squeezed to fit
      const cut = await p.locator('[data-result-body] > *').evaluateAll((els) => els.filter((el) => el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== 'visible').length);
      expect(cut).toBe(0);
      await expect(p.locator('[data-result-body] table').first()).toContainText('Pebbles taken');
    }
    await one.waitForTimeout(1500);
    for (const p of [a, b]) await expect(button(p, 'Rematch')).toBeInViewport({ ratio: 1 });
    await shot('result');
    await reload(two);
    await expect(headline(two)).toHaveText(words);
  });

  await step('Rematch on both phones opens the same match', async () => {
    await Promise.all([tap(a, 'Rematch'), tap(b, 'Rematch').catch(() => undefined)]);
    await pile(a, 14);
    await pile(b, 14);
    await expect.poll(() => matchId(a) !== id && matchId(a) === matchId(b)).toBe(true);
    await tap(a, 'Back');
    await expect(lobby(a)).toContainText('Went to');
    await shot('lobby-later', a);
  });

  await step('a match opened from outside still leads back to the lobby', async () => {
    await row(a).click();
    await pile(a, 14);
    const next = matchId(a);
    // what an inbox item or a toast does: core pushes the address while another match is on screen
    await a.evaluate((m) => history.pushState({ ohDepth: (history.state?.ohDepth ?? 0) + 1 }, '', `?game=pebbles&m=${m}`), id);
    await expect(a.locator('[data-headline]')).toBeVisible();
    await tap(a, 'Back to the games');
    await expect(lobby(a)).toBeVisible();
    expect(matchId(a)).toBe(null);
    await a.goBack();
    await expect.poll(() => matchId(a)).toBe(next);
    await tap(a, 'Back');
    await expect(lobby(a)).toBeVisible();
  });

  await step('comfort changes the table under the sheet', async () => {
    await tap(b, 'Game menu');
    await b.getByRole('menuitem', { name: 'Comfort' }).click();
    await expect(b.getByRole('dialog')).toBeVisible();
    await shot('comfort', b);
    const swapped = b.locator('[data-caption] .flex-row-reverse');
    await expect(swapped).toHaveCount(0);
    await b.getByRole('switch', { name: 'Left-handed layout' }).click();
    await expect(swapped).toHaveCount(1); // the match is still there, under the open sheet
    await b.getByRole('switch', { name: 'Left-handed layout' }).click();
    await expect(swapped).toHaveCount(0);
    await b.keyboard.press('Escape');
    await tap(b, 'Game menu');
    await b.getByRole('menuitem', { name: 'Move log' }).click();
    await expect(b.getByRole('dialog')).toBeVisible();
    await b.keyboard.press('Escape');
  });

  await step('a borrowed stake, and a hidden hand that stays hidden', async () => {
    await bench(a, 'shells', '&new=1&mode=partner');
    await tap(a, 'Add a friendly stake');
    await tap(a, 'Another idea');
    const idea = a.getByRole('button', { name: /^Use this idea: / });
    const stake = (await idea.getAttribute('aria-label')).replace('Use this idea: ', '');
    await idea.click();
    await expect(a.getByLabel('Friendly stake')).toHaveValue(stake);
    await shot('stake', a);
    await tap(a, 'Set the table');
    await expect(a.locator('[data-hands]')).toBeVisible();
    await expect(a.locator('[data-chips]')).toContainText(stake.slice(0, 15));
    // header 56, chips 24, caption 28, status 44, buttons 52
    expect(await a.locator('[data-table-view]').evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(a.viewportSize().height - 204);
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'Rules and stake' }).click();
    await expect(a.getByRole('dialog')).toContainText(stake);
    await shot('rules-and-stake', a);
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
    const hand = matchId(a);
    await goto(b, `${BENCH}?game=shells&m=${hand}`);
    await expect(b.locator('[data-hands]')).toBeVisible();
    const mover = (await a.locator('[data-hands]').getAttribute('data-interactive')) === 'true' ? a : b;
    const watcher = mover === a ? b : a;
    await tap(mover, 'Draw a shell');
    await expect(mover.getByRole('button', { name: /Can't be taken back/ })).toBeVisible();
    await shot('reveal', mover);
    await mover.getByRole('button', { name: /^Play/ }).click();
    await expect(mover.locator('[data-hands]')).toHaveAttribute('data-hands', '1/0');
    await expect(watcher.locator('[data-hands]')).toHaveAttribute('data-hands', '0/1');
    expect(await mover.locator('[data-shell]').count()).toBe(1);
    expect(await watcher.locator('[data-shell]').count()).toBe(0);
    const secret = await mover.locator('[data-shell]').getAttribute('data-shell');
    expect(await watcher.content()).not.toContain(`"${secret}"`);
  });

  await step('both set up at once and neither loses a thing', async () => {
    await bench(a, 'duo', '&new=1&mode=partner');
    await tap(a, 'Set the table');
    await expect(a.locator('[data-picks]')).toBeVisible();
    const pair = matchId(a);
    await goto(b, `${BENCH}?game=duo&m=${pair}`);
    await expect(b.locator('[data-picks]')).toHaveAttribute('data-interactive', 'true');
    for (const p of [a, b]) {
      await tap(p, 'Pick 1');
      await tap(p, 'Pick 3');
    }
    await Promise.all([tap(a, 'Lock them in'), tap(b, 'Lock them in')]);
    await expect(a.locator('[data-picks]')).toHaveAttribute('data-sides', '1 + 3|1 + 3');
    await expect(b.locator('[data-picks]')).toHaveAttribute('data-sides', '1 + 3|1 + 3');
    await shot('both');
  });

  await step('practice works without a connection and after a reload', async () => {
    await bench(a, 'pebbles');
    await tap(a, 'Start');
    await pile(a, 14);
    await a.context().setOffline(true);
    await a.waitForTimeout(500);
    if ((await view(a).getAttribute('data-interactive')) !== 'true') await myGo(a);
    const before = Number(await view(a).getAttribute('data-view-pile'));
    await tap(a, 'Take 1');
    await expect.poll(async () => Number(await view(a).getAttribute('data-view-pile'))).toBeLessThan(before - 1);
    await myGo(a);
    await tap(a, 'What would the Tide do?');
    await expect(view(a)).not.toHaveAttribute('data-hint', '');
    await shot('practice', a);
    const now = await view(a).getAttribute('data-view-pile');
    await a.context().setOffline(false);
    await a.waitForTimeout(2500);
    await reload(a);
    await expect(view(a)).toHaveAttribute('data-view-pile', now);
    await tap(a, 'Back');
    await expect(lobby(a)).toContainText('Carry on');
  });
}
