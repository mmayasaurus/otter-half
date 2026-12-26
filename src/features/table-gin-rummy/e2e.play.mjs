// Two phones: a One hand match by letter (draw, close the app, come back, let go, take it back, catch up) until somebody
// knocks; then a match to 50, for the opening offer and the panel between two hands; then practice with the network off.
export const timeout = 840;

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).click();
const lobby = (p) => p.locator('[data-lobby]');
const zone = (p, name) => p.locator(`[data-table-view] [data-tc-zone="${name}"]`);
const test = (p, id) => p.getByTestId(id);
const pileButton = (p, name) => (name === 'stock' ? button(p, /^Stock,/) : button(p, /^Discard,/));
const matchId = (p) => new URL(p.url()).searchParams.get('m');
const idsIn = (p, name) => zone(p, name).locator('[data-tc-card]').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-tc-card'))));
const hand = async (p) => (await idsIn(p, 'hand')).sort((x, y) => x - y);
const NETWORK = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/];

// ---- a plain player, so that hands end ------------------------------------------------------------------------
const rank = (c) => (c % 13) + 1;
const pips = (c) => Math.min(10, rank(c));
function meldsOf(cards) {
  const all = [];
  for (let r = 1; r <= 13; r++) {
    const set = cards.filter((c) => rank(c) === r);
    if (set.length === 4) all.push(set, ...set.map((x) => set.filter((c) => c !== x)));
    if (set.length === 3) all.push(set);
  }
  for (const c of cards) {
    const run = [c];
    while (rank(run.at(-1)) < 13 && cards.includes(run.at(-1) + 1)) {
      run.push(run.at(-1) + 1);
      if (run.length >= 3) all.push([...run]);
    }
  }
  return all;
}
function left(cards) {
  const melds = meldsOf(cards);
  const from = (rest, at) => {
    let low = rest.reduce((n, c) => n + pips(c), 0);
    for (let i = at; i < melds.length; i++) {
      if (melds[i].every((c) => rest.includes(c))) low = Math.min(low, from(rest.filter((c) => !melds[i].includes(c)), i + 1));
    }
    return low;
  };
  return from(cards, 0);
}
/** What is left after the best card to let go, with a small liking for pairs and neighbours. */
function shedBest(cards, took) {
  const near = (c, rest) => rest.filter((x) => rank(x) === rank(c) || (Math.floor(x / 13) === Math.floor(c / 13) && Math.abs(x - c) <= 2)).length;
  return cards
    .filter((c) => c !== took)
    .map((card) => {
      const rest = cards.filter((c) => c !== card);
      return { card, total: left(rest), score: left(rest) + near(card, rest) * 1.5 };
    })
    .sort((x, y) => x.score - y.score)[0];
}

const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

/** node scripts/play.mjs table-gin-rummy --unpaired */
async function alone({ a, shot, step, expect, reload, allowErrors, log }) {
  allowErrors(...NETWORK);
  const settled = () => expect(a.locator('[data-tc-away], [data-fx]')).toHaveCount(0);
  const mayDraw = () => pileButton(a, 'stock').filter({ hasText: 'Draw' });
  const lay = () => button(a, /^Lay it down/);
  await step('alone: practice is there, and the partner part says what it needs', async () => {
    await expect(a.getByRole('radio', { name: 'Surge' })).toBeVisible();
    await shot('alone');
  });
  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`alone, in flight mode: ${level} answers three goes`, async () => {
      if (await button(a, 'Start fresh').isVisible()) {
        await tap(a, 'Start fresh');
        await a.getByRole('dialog').getByRole('button', { name: 'Start fresh' }).click();
      }
      await a.getByRole('radio', { name: level }).click();
      await tap(a, 'Start');
      await expect.poll(async () => (await hand(a)).length).toBe(10);
      await a.context().setOffline(true);
      for (let go = 0; go < 3; go++) {
        await expect.poll(async () => (await test(a, 'gin-pass').count()) + (await mayDraw().count())).toBeGreaterThan(0);
        if (await test(a, 'gin-pass').count()) {
          await settled();
          await test(a, 'gin-pass').click();
          await expect(test(a, 'gin-pass')).toHaveCount(0);
        }
        await expect(mayDraw()).toBeVisible();
        await settled();
        await pileButton(a, 'stock').click();
        await expect.poll(async () => (await hand(a)).length).toBe(11);
        await settled();
        await zone(a, 'hand').locator(`[data-tc-card="${shedBest(await hand(a), null).card}"]`).click({ position: { x: 12, y: 14 } });
        const t = Date.now();
        await lay().click();
        await expect.poll(async () => (await hand(a)).length).toBe(10);
        await expect(mayDraw()).toBeVisible();
        log(`${level}: my go again after ${Date.now() - t} ms`);
      }
      await shot(level.toLowerCase());
      await a.context().setOffline(false);
      await a.waitForTimeout(2500);
      if (level === 'Surge') {
        const had = await hand(a);
        await reload(a);
        await expect.poll(() => hand(a)).toEqual(had);
      }
      await tap(a, 'Back');
      await expect(button(a, 'Carry on')).toBeVisible();
    });
  }
}

export default async function (kit) {
  const { a, b, pair, shot, step, expect, reload, goto, allowErrors, log } = kit;
  if (!b) {
    await alone(kit);
    return;
  }
  const fits = async (p) => {
    const over = await p.evaluate(() => {
      const el = document.scrollingElement;
      const view = document.querySelector('[data-table-view]');
      const box = view.getBoundingClientRect();
      const table = view.querySelector('[data-gin-table]');
      const inner = [...table.firstElementChild.children].map((x) => x.getBoundingClientRect());
      const overlap = inner.slice(1).map((x, i) => inner[i].bottom - x.top);
      return {
        x: el.scrollWidth - innerWidth, y: el.scrollHeight - innerHeight,
        top: box.top - Math.min(...inner.map((x) => x.top)), bottom: Math.max(...inner.map((x) => x.bottom)) - box.bottom, rows: Math.max(...overlap),
      };
    });
    log(`room: ${JSON.stringify(over)}`);
    for (const [side, px] of Object.entries(over)) expect(px, `the table is cut or scrolls: ${side}`).toBeLessThanOrEqual(1);
  };
  const row = (p) => lobby(p).getByRole('button', { name: /With / }).first();
  const settled = (p) => expect(p.locator('[data-tc-away], [data-fx]')).toHaveCount(0);
  const canDraw = (p) => pileButton(p, 'stock').and(p.locator(':enabled')).filter({ hasText: 'Draw' });
  const canShed = async (p) => (await test(p, 'gin-strip').count()) > 0 && (await hand(p)).length === 11;
  const lay = (p) => button(p, /^Lay it down/);
  const tapCard = async (p, card) => zone(p, 'hand').locator(`[data-tc-card="${card}"]`).click({ position: { x: 12, y: 14 } });

  /** Nothing in this page names a card of the other hand that has not been on the table. */
  const secret = async (p, other, known = []) => {
    const theirs = (await hand(other)).filter((c) => !known.includes(c));
    const seen = await p.locator('[data-tc-card]').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-tc-card'))));
    expect(seen.filter((c) => theirs.includes(c)), 'a hidden card is in the page of the other phone').toEqual([]);
  };
  const picked = new Map([[a, []], [b, []]]);

  const draw = async (p) => {
    await expect(canDraw(p)).toBeVisible();
    await settled(p);
    const mine = await hand(p);
    const [top] = (await idsIn(p, 'discard')).slice(-1);
    const takeable = await pileButton(p, 'discard').filter({ hasText: 'Take' }).count();
    const good = takeable && top !== undefined && meldsOf([...mine, top]).some((m) => m.includes(top)) && shedBest([...mine, top], top).total < left(mine);
    await pileButton(p, good ? 'discard' : 'stock').click();
    await expect.poll(() => canShed(p)).toBe(true);
    if (good) picked.get(p).push(top);
    return good ? top : null;
  };
  /** Lets a card go, or knocks. True: the hand is over. */
  const shedOne = async (p, took, { second = false } = {}) => {
    await settled(p);
    if (await test(p, 'gin-knock').count()) return true;
    const { card } = shedBest(await hand(p), took);
    await tapCard(p, card);
    await expect(test(p, 'gin-total')).toContainText('without the');
    if (second) {
      await p.waitForTimeout(420);
      await tapCard(p, card);
    } else await lay(p).click();
    await expect.poll(async () => (await hand(p)).length).toBe(10);
    return false;
  };
  const passUntilDraw = async () => {
    const passes = [];
    for (let i = 0; i < 2; i++) {
      await expect.poll(async () => (await test(a, 'gin-pass').count()) + (await test(b, 'gin-pass').count())).toBe(1);
      const p = (await test(a, 'gin-pass').count()) ? a : b;
      await settled(p);
      await expect(pileButton(p, 'stock')).not.toContainText('Draw');
      if (i === 0) await shot('offer', p);
      await test(p, 'gin-pass').click();
      passes.push(p);
      await expect(test(p, 'gin-pass')).toHaveCount(0);
    }
    expect(passes[0]).not.toBe(passes[1]);
    return passes[0];
  };
  /** Both play on until a Knock button shows on somebody's go. */
  const untilKnock = async (first) => {
    let p = first;
    for (let n = 0; n < 60; n++) {
      const took = await draw(p);
      await secret(p === a ? b : a, p, picked.get(p));
      if (await shedOne(p, took, { second: n === 1 })) return { p, n };
      p = p === a ? b : a;
    }
    throw new Error('nobody knocked in 60 goes');
  };

  let one;
  let two;
  let id;
  await step('A starts One hand while B is elsewhere: straight in, nobody is asked to pass', async () => {
    await goto(a, '/f/table-gin-rummy?new=1&mode=partner&preset=one-hand');
    await expect(a.getByRole('radio', { name: /^One hand/ })).toHaveAttribute('aria-checked', 'true');
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await expect.poll(async () => (await hand(a)).length).toBe(10);
    id = matchId(a);
    await expect(test(a, 'gin-pass')).toHaveCount(0);
    await goto(b, `/f/table-gin-rummy?m=${id}`);
    await expect.poll(async () => (await hand(b)).length).toBe(10);
    await expect.poll(async () => (await canDraw(a).count()) + (await canDraw(b).count())).toBe(1);
    one = (await canDraw(a).count()) ? a : b;
    two = one === a ? b : a;
    await fits(one);
    await settled(one);
    await shot('first-hand');
    await secret(a, b);
    await secret(b, a);
    await tap(two, 'Back');
    await expect(lobby(two)).toBeVisible();
  });

  const turns = async () => (await docsOf(a, pair.a.token, 'table-gin-rummy.turns')).filter((d) => JSON.stringify(d).includes(id));
  await step('one draws: eleven cards here, nothing to answer there', async () => {
    await pileButton(one, 'stock').click();
    await expect.poll(() => canShed(one)).toBe(true);
    await expect(row(two)).not.toContainText('Your go');
    await expect(button(one, 'Take it back')).toHaveCount(0);
    await expect.poll(async () => (await turns()).map((d) => d.data.move)).toEqual(['d']);
    await fits(one);
    await settled(one);
    await shot('eleven', one);
  });

  await step('closing the app after a draw keeps the drawn card and the go', async () => {
    const had = await hand(one);
    await reload(one);
    await expect.poll(() => hand(one)).toEqual(had);
    await expect(test(one, 'gin-panel')).toHaveCount(0);
  });

  await step('a discard can be taken back while the other phone is closed', async () => {
    const had = await hand(one);
    const { card } = shedBest(had, null);
    await tapCard(one, card);
    await shot('lifted', one);
    await lay(one).click();
    await expect.poll(async () => (await hand(one)).length).toBe(10);
    await button(one, /^Take it back|^Undo/).click();
    await expect.poll(() => hand(one)).toEqual(had);
    expect(await shedOne(one, null)).toBe(false);
    await expect(row(two)).toContainText('Your go');
  });

  await step('later: catch-up shows a card back leave the stock, then the discard', async () => {
    const [shown] = (await idsIn(one, 'discard')).slice(-1);
    await row(two).click();
    await expect(canDraw(two)).toBeVisible();
    expect((await idsIn(two, 'discard')).at(-1)).toBe(shown);
    await secret(two, one);
    await shot('caught-up', two);
  });

  await step('they play on until somebody can knock', async () => {
    const { p, n } = await untilKnock(two);
    log(`knock possible after ${n + 3} goes`);
    await fits(p);
    await expect(lay(p)).toBeDisabled();
    await test(p, 'gin-knock').click();
    await expect(lay(p)).toBeEnabled();
    await expect(lay(p)).toContainText(/Can't be (undone|taken back)/);
    await expect(test(p, 'gin-total')).toHaveText(/^(Knock with \d+|Gin, nothing unmatched)$/);
    await fits(p);
    await shot('knocking', p);
    await tap(p, 'Not yet');
    await expect(lay(p)).toBeDisabled();
    await test(p, 'gin-knock').click();
    await lay(p).click();
    await expect(p.locator('[data-showdown]')).toBeVisible();
    await shot('showdown');
  });

  await step('the same showdown, sum and headline on both phones, one record, one payout each', async () => {
    const headline = (p) => p.locator('[data-headline]');
    for (const p of [a, b]) await expect(headline(p)).toBeVisible();
    await a.waitForTimeout(900);
    await shot('result');
    const sums = await Promise.all([a, b].map((p) => p.locator('[data-result-body] table').first().locator('td, th').allInnerTexts()));
    expect([...sums[0]].sort()).toEqual([...sums[1]].sort());
    const records = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await records()).length).toBe(1);
    log(JSON.stringify((await records())[0].data));
    const paid = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes(id) && d.data.shells).map((d) => d.data.shells);
    await a.waitForTimeout(1500);
    const before = await paid();
    log(`paid: ${JSON.stringify(before)}`);
    expect(before.length === 0 || (before.length === 2 && before[0] === before[1]), 'both are paid the same, once').toBe(true);
    await reload(b);
    await expect(headline(b)).toBeVisible();
    expect(await paid()).toEqual(before);
    for (const p of [a, b]) {
      await tap(p, 'Look at the board');
      await expect(p.locator('[data-showdown] [data-seat]')).toHaveCount(2);
      await expect(p.locator('[data-showdown] [data-points]')).toHaveCount(1);
    }
    const lines = await Promise.all([a, b].map((p) => p.locator('[data-showdown] [data-hand-headline]').innerText()));
    expect(lines[0]).toBe(lines[1]);
    await shot('board');
  });

  await step('a match to 50: the first card is offered to each of us', async () => {
    picked.set(a, []).set(b, []);
    await goto(a, '/f/table-gin-rummy?new=1&mode=partner&preset=quick');
    await tap(a, 'Set the table');
    await expect.poll(async () => (await hand(a)).length).toBe(10);
    id = matchId(a);
    await goto(b, `/f/table-gin-rummy?m=${id}`);
    await expect.poll(async () => (await hand(b)).length).toBe(10);
    const first = await passUntilDraw();
    // after two passes only the stock is left
    await expect(canDraw(first)).toBeVisible();
    await expect(pileButton(first, 'discard')).not.toContainText('Take');
    one = first;
  });

  await step('look back, and an arrangement of my own', async () => {
    await pileButton(one, 'stock').click();
    await expect.poll(() => canShed(one)).toBe(true);
    await settled(one);
    await tap(one, 'Arrange');
    const mine = await hand(one);
    await tapCard(one, mine[0]);
    await tapCard(one, mine[1]);
    await shot('arrange', one);
    await tap(one, 'Done');
    expect(await shedOne(one, null)).toBe(false);
    const other = one === a ? b : a;
    await expect(canDraw(other)).toBeVisible();
    await test(other, 'gin-lookback').click();
    await expect(test(other, 'gin-lookback-list')).toBeVisible();
    await other.waitForTimeout(500);
    await shot('look-back', other);
    await other.keyboard.press('Escape');
    await expect(other.getByRole('dialog')).toHaveCount(0);
    await other.waitForTimeout(500); // the sheet takes its own step back in the history
    one = other;
  });

  await step('a hand ends: the panel comes once on each phone and is dealt away', async () => {
    const { p } = await untilKnock(one);
    await test(p, 'gin-knock').click();
    await lay(p).click();
    for (const q of [a, b]) await expect(test(q, 'gin-panel')).toBeVisible();
    await a.waitForTimeout(600);
    await shot('panel');
    const words = await Promise.all([a, b].map((q) => q.locator('[data-hand-headline]').innerText()));
    expect(words[0]).toBe(words[1]);
    const points = await Promise.all([a, b].map((q) => q.locator('[data-points]').innerText()));
    expect(points[0]).toBe(points[1]);
    if (await test(a, 'gin-deal-in').innerText() !== 'Deal me in') throw new Error('the panel opened by itself, so it should deal');
    for (const q of [a, b]) {
      await test(q, 'gin-deal-in').click();
      await expect(test(q, 'gin-panel')).toHaveCount(0);
      await expect.poll(async () => (await hand(q)).length).toBe(10);
    }
    await secret(a, b);
    await secret(b, a);
    await reload(b);
    await expect.poll(async () => (await hand(b)).length).toBe(10);
    await expect(test(b, 'gin-panel')).toHaveCount(0);
    await tap(b, 'Last hand');
    await expect(test(b, 'gin-panel')).toBeVisible();
    await tap(b, 'Back to the table');
    await expect(test(b, 'gin-panel')).toHaveCount(0);
  });

  await step('Call it in the middle of a hand: no showdown that never happened', async () => {
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'Call it' }).click();
    await tap(a, 'Call it');
    for (const p of [a, b]) {
      await expect(p.locator('[data-headline]')).toBeVisible();
      await tap(p, 'Look at the board');
      await expect(p.locator('[data-showdown]')).toHaveCount(0);
      expect((await idsIn(p, 'opp')).filter((c) => c >= 0)).toEqual([]);
    }
    await shot('called');
  });

  await step('how to play, with its pictures', async () => {
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'How to play' }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet).toContainText("What you're after");
    for (let i = 1; i <= 6; i++) {
      await a.waitForTimeout(700);
      if (i === 1 || i === 4 || i === 6) await shot(`rules-${i}`, a);
      if (i < 6) await sheet.getByRole('button', { name: 'Next' }).click();
    }
    await sheet.getByRole('button', { name: 'Got it' }).click();
    await expect(sheet).toHaveCount(0);
    await a.waitForTimeout(500);
  });

  await step('practice with the network off, by keyboard, and after a reload', async () => {
    allowErrors(...NETWORK);
    await goto(a, '/f/table-gin-rummy?new=1&mode=solo&preset=one-hand');
    const sheet = a.getByRole('dialog');
    await sheet.getByRole('radio', { name: /Ripple/ }).click();
    await sheet.getByRole('button', { name: /^Start/ }).click();
    await expect.poll(async () => (await hand(a)).length).toBe(10);
    await expect(canDraw(a)).toBeVisible();
    await a.context().setOffline(true);
    await a.waitForTimeout(500);
    await settled(a);
    await pileButton(a, 'stock').focus();
    await a.keyboard.press('Enter');
    await expect.poll(() => canShed(a)).toBe(true);
    await settled(a);
    const { card } = shedBest(await hand(a), null);
    await zone(a, 'hand').locator(`[data-tc-card="${card}"]`).focus();
    await a.keyboard.press('Enter');
    await expect(lay(a)).toBeEnabled();
    await lay(a).focus();
    await a.keyboard.press('Enter');
    await expect(canDraw(a)).toBeVisible({ timeout: 15000 });
    await pileButton(a, 'stock').click();
    await expect.poll(() => canShed(a)).toBe(true);
    await settled(a);
    await tap(a, 'What would the Tide do?');
    await expect(a.getByText(/^The Tide would/).first()).toBeVisible();
    await shot('practice', a);
    const had = await hand(a);
    await a.context().setOffline(false);
    await a.waitForTimeout(2500);
    await reload(a);
    await expect.poll(() => hand(a)).toEqual(had);
  });
}
