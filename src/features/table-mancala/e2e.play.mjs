// Two real phones: a whole match with both present, the rematch, a visit made while the partner is away (preview, hold,
// a reload in the middle of a chain, undo, one notification), the Catch-up that follows, and practice without a connection.
export const route = '/f/table-mancala';
export const timeout = 420;

const button = (p, name) => p.getByRole('button', { name, exact: true });
const tap = (p, name) => button(p, name).click();
const table = (p) => p.locator('[data-mancala]');
const cell = (p, id) => p.locator(`[data-tb-cell="${id}"]`);
const status = (p) => p.locator('[data-status]');
const lobby = (p) => p.locator('[data-lobby]');
const preview = (p) => p.locator('[data-preview]');
const chip = (p) => p.locator('[data-chip]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');
const score = (p, side) => p.locator(`[data-side="${side}"] [data-score]`);

const countsOf = (p) => p.locator('[data-tb-cell]').evaluateAll((els) => {
  const out = [];
  for (const el of els) {
    const found = /: (\d+|empty)/.exec(el.getAttribute('aria-label'));
    out[Number(el.getAttribute('data-tb-cell'))] = found ? Number(found[1] === 'empty' ? 0 : found[1]) : null;
  }
  return out;
});
const seatOf = async (p) => ((await cell(p, 6).getAttribute('aria-label')).startsWith('Your') ? 0 : 1);

export default async function ({ a, b, pair, shot, step, expect, reload, goto, allowErrors }) {
  const ply = (p, n) => expect(table(p)).toHaveAttribute('data-mancala', String(n), { timeout: 20_000 });
  // the bar says "Your go" while the last sowing still lands; the board answers once it has
  const myGo = async (p) => {
    await expect(status(p)).toHaveText('Your go', { timeout: 20_000 });
    await expect(table(p)).toHaveAttribute('data-go', 'true', { timeout: 20_000 });
  };
  const owner = (p) => (p === a ? pair.a : pair.b);
  /** The "your turn" notes about this match that wait for the owner of phone `p`. */
  const notes = (p, id) => p.evaluate(async ([bearer, me, match]) => {
    const answer = await fetch('/api/docs?coll=core.inbox', { headers: { authorization: `Bearer ${bearer}` } });
    const { docs } = await answer.json();
    return docs.filter((d) => d.data && d.data.to === me && d.data.kind === 'turn' && d.data.readAt === null && d.data.link.endsWith(`m=${match}`)).length;
  }, [owner(p).token, owner(p).memberId, id]);
  /** Taps a house as people count it, and presses Play if this phone asks for it. */
  const sow = async (p, house, after) => {
    await myGo(p);
    await cell(p, 7 * (await seatOf(p)) + house - 1).click();
    await expect.poll(async () => {
      if (await button(p, 'Play').isVisible()) await button(p, 'Play').click({ timeout: 1000 }).catch(() => undefined);
      return table(p).getAttribute('data-mancala');
    }, { timeout: 20_000 }).toBe(String(after));
  };
  const phoneToMove = async () => (Number(await table(a).getAttribute('data-turn')) === (await seatOf(a)) ? a : b);

  let M;
  let O;

  await step('A sets the table, B finds it, and both see the same board from their own side', async () => {
    await expect(lobby(a)).toBeVisible();
    await tap(a, 'New game');
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await expect(a.getByRole('radio', { name: /^Three pebbles/ })).toBeVisible();
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await ply(a, 0);
    await lobby(b).getByRole('button', { name: /With / }).first().click();
    await ply(b, 0);
    for (const p of [a, b]) {
      await expect(p.locator('[data-side="other"] button').first()).toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
      const seat = await seatOf(p);
      const boxes = await Promise.all([7 * seat, 7 * seat + 5, 7 * seat + 6, 7 * (1 - seat) + 6].map((id) => cell(p, id).boundingBox()));
      expect(boxes[0].x).toBeLessThan(boxes[1].x); // house 1 is my leftmost
      expect(boxes[1].x).toBeLessThan(boxes[2].x); // my store is on the right
      expect(boxes[3].x).toBeLessThan(boxes[0].x); // theirs is on the left
    }
    expect(await seatOf(a)).not.toBe(await seatOf(b));
    M = await phoneToMove();
    O = M === a ? b : a;
    await shot('fresh');
  });

  await step('eleven sowings with both present: 33 to 15 on both phones', async () => {
    const moves = '63224126231';
    const movers = 'MOMOOMMOMOM';
    for (let i = 0; i < moves.length; i++) {
      const p = movers[i] === 'M' ? M : O;
      await sow(p, Number(moves[i]), i + 1);
      await ply(p === M ? O : M, i + 1);
      const [one, two] = [await countsOf(M), await countsOf(O)];
      expect(one).toEqual(two);
      expect(one.reduce((sum, n) => sum + n, 0)).toBe(48);
      if (i === 2) expect(one[7 * (await seatOf(M)) + 6]).toBe(7);
      if (i === 3) await shot('live');
      if (i === 9) expect(one[7 * (await seatOf(O)) + 6]).toBe(15);
    }
    for (const p of [M, O]) {
      await expect(p.locator('[data-headline]')).toBeVisible({ timeout: 20_000 });
      await expect(p.locator('[data-result-body] table').first()).toContainText('Swept up at the end');
      await expect(p.locator('[data-feats]')).toContainText('Scooped 11 in one go');
      expect((await countsOf(p)).filter((n) => n > 0).sort((x, y) => x - y)).toEqual([15, 33]);
    }
    expect(await M.locator('[data-headline]').innerText()).toBe(await O.locator('[data-headline]').innerText());
    await M.waitForTimeout(1200);
    await shot('result');
  });

  await step('the rematch gives the first move to the loser', async () => {
    const old = matchId(O);
    await tap(O, 'Rematch');
    await expect.poll(() => matchId(O)).not.toBe(old);
    await ply(O, 0);
    await myGo(O);
    await M.getByRole('button', { name: /^(Join the rematch|Rematch)$/ }).click();
    await expect.poll(() => matchId(M) === matchId(O)).toBe(true);
    await ply(M, 0);
    await expect(status(M)).not.toHaveText('Your go');
  });

  const id = matchId(O);

  await step('away: a tap rings the house and commits nothing until Play', async () => {
    await tap(M, 'Back');
    await expect(lobby(M)).toBeVisible();
    await expect(O.locator('[data-side="other"] button').first()).not.toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
    const mine = 7 * (await seatOf(O));
    await cell(O, mine + 2).click();
    await expect(status(O)).toHaveText('Happy with that?');
    await expect(chip(O)).toHaveText('Again');
    await expect(preview(O)).toHaveText('4 pebbles. The last one lands in your store: go again.');
    await expect(cell(O, mine + 2)).toHaveAttribute('aria-pressed', 'true');
    await shot('preview', O);
    await cell(O, mine + 4).click();
    await expect(chip(O)).toHaveCount(0);
    await expect(preview(O)).toContainText("'s house 2.");
    await ply(O, 0);
    expect(await countsOf(M).then((c) => c.length)).toBe(0);
    await tap(O, 'Play');
    await ply(O, 1);
    await expect.poll(() => notes(M, id)).toBe(1);
  });

  await step('holding a house shows where it ends and plays nothing, on either row and off turn', async () => {
    const hold = async (p, id_, text) => {
      const box = await cell(p, id_).boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await p.mouse.down();
      await expect(preview(p)).toHaveText(text);
      return () => p.mouse.up();
    };
    const seat = await seatOf(O);
    await expect(status(O)).not.toHaveText('Your go');
    const letGo = await hold(O, 7 * (1 - seat) + 2, /^If .+ sows this: lands in their store, and they go again\.$/);
    await shot('peek', O);
    await letGo();
    await expect(preview(O)).toHaveText('');
    await (await hold(O, 7 * seat + 1, /^4 pebbles\. /))();
    await expect(preview(O)).toHaveText('');
    await ply(O, 1);
    await expect(O.locator('[data-tb-cell][aria-pressed]')).toHaveCount(0);
  });

  await step('M answers, and goes away again', async () => {
    await lobby(M).getByRole('button', { name: /With / }).first().click();
    await ply(M, 1);
    await sow(M, 5, 2);
    await expect.poll(() => notes(M, id)).toBe(0);
    await ply(O, 2);
    await tap(M, 'Back');
    await expect(lobby(M)).toBeVisible();
    await expect(O.locator('[data-side="other"] button').first()).not.toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
  });

  await step('a chain survives a reload and an undo, and M hears of it once', async () => {
    await sow(O, 3, 3);
    await myGo(O);
    await expect(preview(O)).toHaveText('Go again.');
    await sow(O, 2, 4);
    await myGo(O);
    const kept = await countsOf(O);
    await reload(O);
    await ply(O, 4);
    await myGo(O);
    expect(await countsOf(O)).toEqual(kept);
    await sow(O, 5, 5);
    await tap(O, 'Take it back');
    await ply(O, 4);
    await myGo(O);
    expect(await countsOf(O)).toEqual(kept);
    await sow(O, 5, 5);
    await myGo(O);
    await shot('chain', O);
    expect(await notes(M, id)).toBe(0); // three extra turns and still O's visit
    await sow(O, 6, 6);
    await expect(status(O)).not.toHaveText('Your go');
    await expect.poll(() => notes(M, id)).toBe(1);
    const seat = await seatOf(O);
    const own = [6, 0, 1, 6, 0, 0, 5];
    const theirs = [6, 6, 5, 5, 1, 6, 1];
    expect(await countsOf(O)).toEqual(seat === 0 ? [...own, ...theirs] : [...theirs, ...own]);
  });

  await step('M watches the four sowings one after the other, then it is their go', async () => {
    // written down inside the page: a poll from outside could miss a position that stands for a second
    await M.addInitScript(() => {
      const seen = (window.__plies = []);
      new MutationObserver(() => {
        const now = document.querySelector('[data-mancala]')?.getAttribute('data-mancala');
        if (now && seen.at(-1) !== now) seen.push(now);
      }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    await goto(M, `/f/table-mancala?m=${id}`);
    await expect(M.locator('[data-catchup]')).toBeVisible();
    await M.waitForTimeout(700);
    await shot('catch-up', M);
    await ply(M, 6);
    await myGo(M);
    expect(await M.evaluate(() => window.__plies)).toEqual(['2', '3', '4', '5', '6']);
    expect(await countsOf(M)).toEqual(await countsOf(O));
    await shot('after');
  });

  await step('without a connection the sowing is held, and goes out once', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await expect(O.locator('[data-side="other"] button').first()).toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
    await M.context().setOffline(true);
    await M.waitForTimeout(500);
    const before = await countsOf(M);
    await cell(M, 7 * (await seatOf(M))).click();
    if (await button(M, 'Play').isVisible()) await tap(M, 'Play');
    await expect(status(M)).toHaveText('Waiting for signal', { timeout: 20_000 });
    expect(await countsOf(M)).toEqual(before);
    await ply(O, 6);
    await shot('offline', M);
    await M.context().setOffline(false);
    await ply(M, 7);
    await ply(O, 7);
    expect(await countsOf(M)).toEqual(await countsOf(O));
  });

  await step('practice: the Tide answers, also without a connection', async () => {
    await goto(a, '/f/table-mancala?new=1&mode=solo');
    await a.getByRole('dialog').getByRole('radio', { name: /Ripple/ }).click();
    await tap(a, 'Start practice');
    await myGo(a);
    const seat = await seatOf(a);
    const start = Number(await table(a).getAttribute('data-mancala'));
    if (start === 0) {
      await cell(a, 7 * seat + 2).click();
      await ply(a, 1);
      await myGo(a);
      await expect(preview(a)).toHaveText('Go again.');
    }
    await a.context().setOffline(true);
    await a.waitForTimeout(500);
    const now = Number(await table(a).getAttribute('data-mancala'));
    await cell(a, 7 * seat + 5).click();
    await expect.poll(async () => Number(await table(a).getAttribute('data-mancala')), { timeout: 20_000 }).toBeGreaterThan(now + 1);
    await myGo(a);
    await shot('solo', a);
    await tap(a, 'What would the Tide do?');
    await expect(a.locator('[data-tb-cell][aria-label*="suggested"]')).toHaveCount(1);
    await shot('hint', a);
    await a.getByRole('button', { name: /^(Take it back|Undo)$/ }).click();
    await ply(a, now);
    await expect(score(a, 'me')).toBeVisible();
    await a.context().setOffline(false);
  });
}
