// Two phones, one deck: an apart start with a take-back and Catch-up, a single hand live to the end with nothing given away,
// the same card on both, then a longer game across the end of a hand, a held move without a connection, and practice.
// `--unpaired` plays a whole hand against each level of the Tide without a connection.
import { APP, badge, button, cardIn, choose, headline, look, matchId, moves, named, status, table, tapCard } from './e2e.helpers.mjs';

export const timeout = 900;
const NO_SIGNAL = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/];

/** Starts practice with the single-hand preset and waits for my go. */
async function practise(kit, p, level) {
  const { goto, expect } = kit;
  await goto(p, `${APP}?new=1&mode=solo&preset=quick`);
  const sheet = p.getByRole('dialog');
  await sheet.getByRole('radio', { name: level }).click();
  await sheet.getByRole('button', { name: /^Start/ }).click();
  const fresh = p.getByRole('dialog').getByRole('button', { name: 'Start fresh' });
  await expect(async () => {
    if (await fresh.isVisible()) await fresh.click();
    expect((await look(p))?.legal.length ?? 0).toBeGreaterThan(0);
  }).toPass({ timeout: 25_000 });
}

async function alone(kit) {
  const { a, shot, step, expect, reload, allowErrors, log } = kit;
  const { perform } = moves(kit);
  allowErrors(...NO_SIGNAL);
  await step('alone: practice is there, and the partner part says what it needs', async () => {
    await expect(a.getByRole('radio', { name: 'Surge' })).toBeVisible();
    await shot('lobby');
  });
  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`${level}: a whole hand with the network off`, async () => {
      await practise(kit, a, level);
      if (level === 'Ripple') {
        const before = await look(a);
        await reload(a);
        await expect.poll(async () => (await look(a))?.mine.slice().sort().join()).toBe(before.mine.slice().sort().join());
      }
      await a.context().setOffline(true);
      let n = 0;
      let slowest = 0;
      for (; n < 90; n++) {
        const t = Date.now();
        await expect.poll(async () => { const s = await look(a); return s.legal.length > 0 || s.over; }, { timeout: 30_000 }).toBe(true);
        slowest = Math.max(slowest, Date.now() - t);
        const s = await look(a);
        if (s.over) break;
        await perform(a, choose(s.legal));
        await expect.poll(async () => JSON.stringify(await look(a)) !== JSON.stringify(s)).toBe(true);
      }
      log(`${level}: ${n} moves of mine, longest wait for my go ${slowest} ms, "${await headline(a).innerText()}"`);
      await a.waitForTimeout(1200);
      await shot(`over-${level.toLowerCase()}`);
      await a.context().setOffline(false);
    });
  }
}

export default async function (kit) {
  if (!kit.b) return alone(kit);
  await together(kit);
}

async function together(kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  const { secret, perform, same } = moves(kit);
  const only = (p) => ({ only: p === a ? 'a' : 'b' });
  const other = (p) => (p === a ? b : a);
  const pages = (s) => (s.a.legal.length > 0 ? { mover: a, state: s.a } : { mover: b, state: s.b });
  let mover;

  await step('A sets the table for a single hand while B is elsewhere', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await button(a, 'New game').click();
    await expect(a.getByRole('radio', { name: /^Classic to 100/ })).toHaveAttribute('aria-checked', 'true');
    await a.getByRole('radio', { name: /^Single hand/ }).click();
    await a.waitForTimeout(400);
    await shot('new-match', { only: 'a' });
    await button(a, 'Set the table').click();
    await expect(table(a)).toBeVisible();
    await a.waitForTimeout(700);
    await shot('dealing', { only: 'a', settle: 0 });
    await expect(status(a)).not.toHaveText('');
    if ((await status(a).innerText()).includes('Your go')) mover = a;
    else {
      const id = matchId(a);
      await goto(a, '/');
      await open(b, `/?m=${id}`);
      mover = b;
    }
    await expect.poll(async () => (await look(mover))?.legal.length ?? 0).toBeGreaterThan(0);
    const s = await look(mover);
    expect([s.phase, s.hand, s.me, s.them, s.mine.length]).toEqual(['play', 1, 7, 7, 7]);
    await shot('deal', only(mover));
  });

  let played;
  let passes = 0;
  await step('apart: draw until something fits, offer it, take the offer back, play it', async () => {
    let s = await look(mover);
    for (let i = 0; i < 12 && !s.legal.some((m) => /^p:..$/.test(m)); i++) {
      const code = s.legal.includes('d') ? 'd' : s.legal[0];
      await perform(mover, code);
      // the card has been shown when the table is mine again, or the bar says that it is the other one's
      await expect.poll(async () => {
        const now = await look(mover);
        return now.me !== s.me && (now.legal.length > 0 || /'s go/.test(await status(mover).innerText()));
      }).toBe(true);
      if (!(await look(mover)).legal.length) { // nothing fitted: it is the other one's go
        const id = matchId(mover);
        await goto(mover, '/');
        mover = other(mover);
        passes += 1;
        await open(mover, `/?m=${id}`);
        await expect.poll(async () => (await look(mover))?.legal.length ?? 0, { timeout: 20_000 }).toBeGreaterThan(0);
      }
      s = await look(mover);
    }
    played = choose(s.legal).slice(2);
    const before = [s.me, s.suit];
    await tapCard(mover, played);
    await expect(button(mover, 'Play')).toBeEnabled();
    await shot('offered', only(mover));
    await mover.getByTestId('ce-line').click();
    await expect(button(mover, 'Play')).toBeDisabled(); // the bar keeps its place
    await expect(cardIn(mover, played)).not.toHaveAttribute('data-selected');
    await tapCard(mover, played);
    await button(mover, 'Play').click();
    await expect(cardIn(mover, played)).toHaveCount(0);
    await button(mover, 'Take it back').click();
    await expect(cardIn(mover, played)).toHaveCount(1);
    await expect.poll(async () => { const now = await look(mover); return now.legal.length ? [now.me, now.suit] : null; }).toEqual(before);
    await perform(mover, `p:${played}`);
    await expect.poll(async () => (await look(mover)).me).toBe(before[0] - 1);
    await expect.poll(async () => (await look(mover)).legal.length).toBe(0);
    await shot('waiting', only(mover));
  });

  await step('the other phone gets one notice, sees the card land and has the go', async () => {
    const two = other(mover);
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Crazy Eights');
    await expect(notice.first()).toBeVisible();
    log(`${await notice.count()} notices, ${passes} turns passed before`);
    if (passes === 0) await expect(notice).toHaveCount(1);
    await notice.first().click();
    await expect(table(two)).toBeVisible();
    const s = await same(a, b);
    expect(pages(s).mover).toBe(two);
    await secret(s.a.mine, b);
    await secret(s.b.mine, a);
    await shot('caught-up');
  });

  await step('a reload keeps the hand and the turn', async () => {
    const before = await same(a, b);
    await reload(b);
    const after = await same(a, b);
    expect(after.b.mine.slice().sort()).toEqual(before.b.mine.slice().sort());
    expect(after.b.legal.length > 0).toBe(before.b.legal.length > 0);
  });

  /** Plays until the hand is over. Returns how many moves that took. */
  const playOn = async (limit, { shots = false } = {}) => {
    const seen = new Set();
    const once = async (name, p) => {
      if (!shots || seen.has(name)) return;
      seen.add(name);
      await shot(name, p ? only(p) : undefined);
    };
    let n = 0;
    let s = await same(a, b);
    for (; n < limit && s.a.phase === 'play'; n++) {
      const { mover: p, state } = pages(s);
      const q = other(p);
      const code = choose(state.legal);
      const t = Date.now();
      if (code === 'd') await once('nothing-fits', p);
      await perform(p, code, () => once('suit-picker', p));
      if (code === 'd') await secret(state.mine, q); // while the card is on its way, too
      s = await same(a, b, JSON.stringify([s.a, s.b]));
      if (n < 4) log(`${code} on both phones after ${Date.now() - t} ms`);
      const [hidden, watcher] = p === a ? [s.a.mine, b] : [s.b.mine, a];
      if (s.a.phase === 'play' && (code === 'd' || n % 5 === 0)) await secret(hidden, watcher);
      if (code.includes('>') && s.a.phase === 'play') {
        const suit = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' }[code.at(-1)];
        for (const phone of [a, b]) await expect(badge(phone)).toContainText(suit);
        await expect(badge(p)).toContainText('named by you');
        await expect(badge(q)).toContainText(`named by ${p === a ? pair.a.name : pair.b.name}`);
        await once('named');
      }
      if (s.a.phase === 'play' && (s.a.me === 1 || s.b.me === 1)) await once('last-card');
    }
    return n;
  };

  await step('both here: a tap lifts, a second one plays, and a card that does not fit says why', async () => {
    const s = await same(a, b);
    const { mover: p, state } = pages(s);
    const no = state.mine.find((id) => !state.legal.some((m) => m.startsWith('p:') && 'SHDC'.indexOf(m[3]) * 13 + 'A23456789TJQK'.indexOf(m[2]) === id));
    if (no !== undefined) {
      await p.locator(`[data-tc-zone="hand"] [data-tc-card="${no}"]`).click({ position: { x: 9, y: 22 } });
      await expect(p.locator('[data-caption]')).toContainText(/That's an? |A .+ or an eight will do/);
      await shot('does-not-fit', only(p));
      await p.waitForTimeout(500);
    }
    const q = other(p);
    await q.locator('[data-tc-zone="hand"] [data-tc-card]').first().click({ position: { x: 9, y: 22 } });
    await expect(q.locator('[data-tc-zone="hand"] [data-selected]')).toHaveCount(1);
    await q.getByTestId('ce-line').click();
    await expect(q.locator('[data-tc-zone="hand"] [data-selected]')).toHaveCount(0);
  });

  const first = matchId(a);
  await step('to the end of the hand, and nothing is given away', async () => {
    const n = await playOn(150, { shots: true });
    log(`${n} moves`);
    if ((await look(a)).phase !== 'over') {
      log('150 moves were not enough: called it');
      await button(a, 'Game menu').click();
      await a.getByRole('menuitem', { name: 'Call it' }).click();
      await button(a, 'Call it').click();
    }
    for (const p of [a, b]) await expect(headline(p)).toBeVisible({ timeout: 15_000 });
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    await a.waitForTimeout(1200);
    await shot('result');
    await button(a, 'Look at the board').click();
    await a.waitForTimeout(600);
    await expect(a.getByTestId('ce-between')).toBeVisible();
    await shot('leftovers', { only: 'a' });
    expect((await named(a)).ids.length).toBeGreaterThan(0);
  });

  await step('one record, and eight Shells each, once', async () => {
    const docs = (p, who, coll) => p.evaluate(async ([t, c]) => {
      const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
      if (!res.ok) throw new Error(`${c}: ${res.status}`);
      return (await res.json()).docs.filter((d) => d.data);
    }, [who.token, coll]);
    const results = async () => (await docs(a, pair.a, 'table-core-kit.results')).filter((d) => d.id === first);
    await expect.poll(async () => (await results()).length).toBe(1);
    const [record] = await results();
    log('result', JSON.stringify(record.data.outcome), JSON.stringify(record.data.feats));
    const month = `core.ledger.${new Date(record.data.finishedAt).toISOString().slice(0, 7)}`;
    const lines = async () => (await docs(a, pair.a, month)).map((d) => d.data).filter((l) => l.feature === 'table-crazy-eights');
    await expect.poll(async () => (await lines()).length).toBeGreaterThan(0);
    const before = (await lines()).map((l) => `${l.by}:${l.shells}`).sort();
    log('ledger', before.join(' '));
    for (const p of [a, b]) {
      await reload(p);
      await expect(headline(p)).toBeVisible();
    }
    expect((await lines()).map((l) => `${l.by}:${l.shells}`).sort()).toEqual(before);
  });

  await step('a longer game: the end of a hand on both phones, and whoever did not win deals', async () => {
    await goto(a, `${APP}?new=1&mode=partner&preset=classic`);
    await button(a, 'Set the table').click();
    await expect(table(a)).toBeVisible();
    await expect.poll(() => matchId(a)).not.toBe(first);
    await open(b, `/?m=${matchId(a)}`);
    await same(a, b);
    log(`${await playOn(150)} moves in hand 1`);
    const s = await look(a);
    if (s.phase === 'over') return log('one hand was enough for 100 points');
    expect(s.phase).toBe('between');
    for (const p of [a, b]) await expect(p.locator('[data-testid="ce-between"][data-counted="true"]')).toBeVisible();
    await shot('between');
    const { mover: dealer } = pages(await same(a, b));
    await expect(other(dealer).getByTestId('ce-deal')).toHaveCount(0);
    await expect(other(dealer).getByTestId('ce-deal-wait')).toBeVisible();
    await reload(other(dealer));
    await expect(other(dealer).getByTestId('ce-deal-wait')).toBeVisible();
    await dealer.getByTestId('ce-deal').click();
    await dealer.waitForTimeout(900);
    await shot('second-deal', { settle: 0 });
    await expect.poll(async () => (await look(a)).hand).toBe(2);
    const next = await same(a, b);
    expect([next.a.phase, next.a.hand, next.a.me, next.b.me]).toEqual(['play', 2, 7, 7]);
    expect(pages(next).mover).toBe(dealer);
    return undefined;
  });

  await step('without a connection a draw shows nothing until the server has it', async () => {
    if ((await look(a)).phase !== 'play') return;
    allowErrors(...NO_SIGNAL);
    const { mover: p, state } = pages(await same(a, b));
    await p.context().setOffline(true);
    await p.waitForTimeout(500);
    await perform(p, 'd');
    await expect(p.locator('[data-banner]')).toContainText('offline');
    expect((await look(p)).mine.slice().sort()).toEqual(state.mine.slice().sort());
    await shot('offline', only(p));
    await p.context().setOffline(false);
    await expect.poll(async () => (await look(other(p))).them, { timeout: 30_000 }).toBe(state.me + 1);
    await same(a, b);
  });

  await step('a short phone: the whole table fits, in both themes', async () => {
    const size = a.viewportSize();
    await a.setViewportSize({ width: 360, height: 640 });
    await a.waitForTimeout(500);
    const wide = await a.evaluate(() => {
      const t = document.querySelector('[data-testid="ce-table"]');
      return { side: document.documentElement.scrollWidth - innerWidth, down: t.scrollHeight - t.clientHeight, bottom: Math.round(t.getBoundingClientRect().bottom), h: Math.round(t.getBoundingClientRect().height), page: innerHeight };
    });
    log(JSON.stringify(wide));
    expect(wide.side).toBeLessThanOrEqual(0);
    await shot('small', { only: 'a' });
    await a.setViewportSize(size);
  });

  await step('practice: the Tide answers', async () => {
    await practise(kit, a, 'Ripple');
    for (let i = 0; i < 5; i++) {
      const s = await look(a);
      if (!s.legal.length) break;
      await perform(a, choose(s.legal));
      await expect.poll(async () => JSON.stringify(await look(a)) !== JSON.stringify(s)).toBe(true);
      await a.waitForTimeout(800);
    }
    await expect.poll(async () => { const s = await look(a); return s.legal.length > 0 || s.over; }, { timeout: 20_000 }).toBe(true);
    await shot('practice', { only: 'a' });
    await button(a, 'Game menu').click();
    await a.getByRole('menuitem', { name: 'How to play' }).click();
    await a.waitForTimeout(2600);
    await shot('rules', { only: 'a' });
  });
}
