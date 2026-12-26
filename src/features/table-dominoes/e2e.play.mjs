// Two phones: "Just one round" while the other app is closed, by notices; then live to the end, with the pay checked.
// Then a match to 50 over a finished round, a draw without signal, and practice with the network off.
// The notice is opened from meta-notify's inbox. Block rounds are in e2e.block.play.mjs.
import { button, caption, card, chain, docsOf, hands, headline, look, matchId, raised, status, table } from './e2e.helpers.mjs';

export const timeout = 900;

/** node scripts/play.mjs table-dominoes --unpaired */
async function alone({ a, shot, step, expect }) {
  await step('alone: the game says what it needs, and practice works', async () => {
    await expect(a.locator('[data-lobby]')).toBeVisible();
    await shot('alone');
    await a.getByRole('radio', { name: 'Surge' }).click();
    await button(a, 'Start').click();
    await expect(table(a)).toBeVisible();
    await expect.poll(async () => (await look(a)).live, { timeout: 20_000 }).toBe(true);
    await a.waitForTimeout(800);
    await shot('alone-practice');
  });
}

export default async function (kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  if (!b) {
    await alone(kit);
    return;
  }
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/); // the parts without signal
  const seen = {};
  const { lay, draw, mover } = hands({ ...kit, seen });
  const side = (p) => ({ only: p === a ? 'a' : 'b' });
  const other = (p) => (p === a ? b : a);
  const owner = (p) => (p === a ? pair.a : pair.b);
  const fits = async (p) => {
    const over = await p.evaluate(() => {
      const el = document.scrollingElement;
      const view = document.querySelector('[data-table-view]').getBoundingClientRect();
      const inside = document.querySelector('[data-dominoes]').getBoundingClientRect();
      return { x: el.scrollWidth - innerWidth, y: el.scrollHeight - innerHeight, top: view.top - inside.top, bottom: inside.bottom - view.bottom };
    });
    for (const [where, px] of Object.entries(over)) expect(px, `the screen is cut or scrolls: ${where}`).toBeLessThanOrEqual(1);
  };
  /** The "your turn" notes about this match that wait for the owner of phone `p`. */
  const notes = async (p, id) => (await docsOf(p, owner(p).token, 'core.inbox'))
    .filter((d) => d.data.to === owner(p).memberId && d.data.kind === 'turn' && d.data.readAt === null && d.data.link.endsWith(`m=${id}`)).length;

  let one;
  let two;
  let id;
  const commits = new Map([[a, 0], [b, 0]]);
  const count = (p) => commits.set(p, commits.get(p) + 1);

  await step('A sets the table for one round while B is elsewhere', async () => {
    await goto(b, '/');
    await button(a, 'New game').click();
    await expect(a.getByRole('radio', { name: /^Draw to 100/ })).toHaveAttribute('aria-checked', 'true');
    await a.getByRole('radio', { name: /^Just one round/ }).click();
    await shot('new-game', { only: 'a' });
    await button(a, 'Set the table').click();
    await expect(table(a)).toBeVisible();
    id = matchId(a);
    await a.waitForTimeout(1500);
    const s = await look(a);
    expect([s.line, s.bones, s.theirs + s.mine.length]).toEqual([1, 14, 13]);
    await expect(a.locator('[data-line]')).toHaveCount(1);
    await expect(table(a)).toContainText('Boneyard 14');
    // the double overrules the seats: whoever did not open is to move
    expect(s.live).toBe(s.mine.length === 7);
    [one, two] = s.live ? [a, b] : [b, a];
    if (!s.live) {
      await expect.poll(() => notes(b, id)).toBe(1);
      await goto(a, '/');
      await open(b, `/?m=${id}`);
      await expect(table(b)).toBeVisible();
    }
    await expect.poll(async () => (await look(one)).live, { timeout: 20_000 }).toBe(true);
    await fits(one);
    await shot('start', side(one));
  });

  let drew = 0;
  /** A whole turn: draw if I must, then lay unless the draw brought nothing. */
  const turn = async (p) => {
    let n = 0;
    while (n < 3 && (await look(p)).live) {
      const before = await look(p);
      if (await p.locator('[data-draw]').count()) {
        drew += await draw(p);
        count(p);
        n += 1;
        await expect.poll(async () => (await look(p)).live || (await look(p)).over || (await look(p)).card || !(await status(p).innerText()).includes('Your go'), { timeout: 20_000 }).toBe(true);
        await p.waitForTimeout(300);
        continue;
      }
      await lay(p);
      count(p);
      expect((await look(p)).line).toBeGreaterThanOrEqual(before.line);
      return;
    }
  };

  await step('a tile that does not fit says what it needs; one that fits lies there as a proposal', async () => {
    if (!(await raised(one).count())) {
      drew += await draw(one);
      count(one);
      await expect(raised(one).first()).toBeVisible();
    }
    const dull = one.locator('[data-tile][data-fits=""]').first();
    if (await dull.count()) {
      const before = await look(one);
      await dull.click();
      await expect(caption(one)).toContainText(/That one needs a (\d|blank)/);
      expect(await look(one)).toEqual(before);
    }
    await raised(one).first().click();
    if (await button(one, /^Left end · \d/).count()) await button(one, /^Left end · \d/).click();
    await expect(one.locator('[data-ghost]')).toHaveCount(1);
    await expect(button(one, /^Play/)).toBeVisible();
    expect((await look(one)).line).toBe(1);
    await one.waitForTimeout(400);
    await shot('proposal', side(one));
    await button(one, /^Play/).click();
    count(one);
    await expect(chain(one)).toHaveAttribute('data-chain', '2');
    await expect.poll(() => notes(two, id)).toBe(1);
  });

  await step('taken back before it is seen: the notice is withdrawn, and nobody learns of it', async () => {
    await button(one, 'Take it back').click();
    await expect(chain(one)).toHaveAttribute('data-chain', '1');
    await expect.poll(() => notes(two, id)).toBe(0);
    await expect.poll(async () => (await look(one)).live).toBe(true);
    await lay(one);
    await expect(chain(one)).toHaveAttribute('data-chain', '2');
    await expect.poll(() => notes(two, id)).toBe(1);
  });

  await step('one notice; opening it shows the tile arrive, then it is my go', async () => {
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Dominoes');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await expect(chain(two)).toHaveAttribute('data-chain', '2', { timeout: 20_000 });
    await expect.poll(async () => (await look(two)).live, { timeout: 20_000 }).toBe(true);
    expect((await look(two)).theirs).toBe((await look(one)).mine.length);
    await reload(two);
    await expect.poll(async () => (await look(two))?.live, { timeout: 20_000 }).toBe(true);
    await expect(chain(two)).toHaveAttribute('data-chain', '2');
  });

  await step('both here: they play on, and every draw stays a secret', async () => {
    let shown = false;
    for (let n = 0; n < 60; n++) {
      const p = await mover(a, b);
      if (!p) break;
      if ((await look(p)).card) { // a dead level jam: the round is dealt again
        await button(p, /^Deal round/).click();
        count(p);
        await expect(card(p)).toHaveCount(0);
        await button(other(p), /^On to round/).click();
        continue;
      }
      const q = other(p);
      if (await p.locator('[data-draw]').count()) {
        const before = await look(p);
        await shot('draw', side(p));
        const k = await draw(p);
        drew += k;
        count(p);
        const now = await look(q);
        if (!now.over) {
          await expect.poll(async () => (await look(q)).bones, { timeout: 20_000 }).toBe(before.bones - k);
          // how many, and nothing else: no face in the strip, no undo for the one who drew
          await expect(q.locator('[data-opponent] circle[r="8.5"]')).toHaveCount(0);
          await expect(button(p, 'Take it back')).toHaveCount(0);
          await expect(q.locator('[data-void]').first()).toBeVisible({ timeout: 10_000 });
          if (!shown && (await look(p)).live) {
            shown = true;
            const said = await p.locator('[data-tile]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label').split(',')[0]));
            await button(q, 'Game menu').click();
            await q.getByRole('menuitem', { name: 'Move log' }).click();
            await expect(q.getByRole('dialog')).toContainText(new RegExp(`draws ${k}[ .]`));
            await q.waitForTimeout(400);
            await shot('log', side(q));
            const html = (await q.content()).toLowerCase();
            for (const name of said) expect(html, `the other phone names ${name}`).not.toContain(`"${name.toLowerCase()}`);
            await q.keyboard.press('Escape');
            await expect(q.getByRole('dialog')).toHaveCount(0);
            await q.waitForTimeout(400);
          }
        }
        continue;
      }
      const s = await look(p);
      if (s.line === 9 || s.line === 16) {
        await fits(p);
        await shot(`middle-${s.line}`);
      }
      await turn(p);
    }
    log(`drawn: ${drew}, commits: ${commits.get(a)} and ${commits.get(b)}`);
    for (const p of [a, b]) await expect(headline(p)).toBeVisible({ timeout: 20_000 });
  });

  await step('the same result on both phones, both paid once, one line in the feed', async () => {
    const words = await headline(a).innerText();
    await expect(headline(b)).toHaveText(words);
    const body = a.locator('[data-result-body]');
    await expect(body).toContainText('Rounds won by jamming');
    await expect(body).toContainText('Tiles drawn');
    await a.waitForTimeout(1500);
    await shot('result');
    const paid = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes(id) && d.data.shells).map((d) => d.data.shells);
    const lines = async () => (await docsOf(a, pair.a.token, `core.activity.${new Date().toISOString().slice(0, 7)}`))
      .filter((d) => /finished Dominoes|played Dominoes to a draw/.test(JSON.stringify(d))).length;
    if (Math.min(...commits.values()) >= 6) {
      await expect.poll(paid, { timeout: 15_000 }).toEqual([8, 8]);
      await expect.poll(lines).toBe(1);
      await reload(b);
      await expect(headline(b)).toHaveText(words);
      expect(await paid()).toEqual([8, 8]);
      expect(await lines()).toBe(1);
    } else log(`too short to count: ${[...commits.values()].join(' and ')} commits`);
    await button(b, 'Look at the board').click();
    await b.waitForTimeout(500);
    await shot('over', { only: 'b' });
  });

  let dealer;
  await step('to 50: without signal a draw shows nothing, and completes once', async () => {
    await goto(a, '/f/table-dominoes?new=1&mode=partner&preset=quick');
    await button(a, 'Set the table').click();
    await expect(table(a)).toBeVisible();
    await open(b, `/?m=${matchId(a)}`);
    await expect(table(b)).toBeVisible();
    let tried = false;
    for (let n = 0; n < 70; n++) {
      const p = await mover(a, b);
      if ((await look(p)).card) {
        dealer = p;
        break;
      }
      if (!tried && (await p.locator('[data-draw]').count())) {
        tried = true;
        const before = await look(p);
        await p.context().setOffline(true);
        await p.waitForTimeout(500);
        await p.locator('[data-draw]').click();
        await p.waitForTimeout(1500);
        const now = await look(p);
        expect([now.mine, now.bones]).toEqual([before.mine, before.bones]);
        await shot('offline', side(p));
        await p.context().setOffline(false);
        await expect.poll(async () => {
          const again = button(p, 'Try again');
          if (await again.isVisible()) await again.click({ timeout: 1000 }).catch(() => undefined);
          return (await look(p)).bones;
        }, { timeout: 30_000 }).toBeLessThan(before.bones);
        await p.waitForTimeout(2500);
        const after = await look(p);
        if (!after.card) expect(after.mine.length - before.mine.length).toBe(before.bones - after.bones);
        await expect.poll(async () => (await look(other(p))).bones, { timeout: 20_000 }).toBe(after.bones);
        continue;
      }
      await turn(p);
    }
    log(`last tiles confirmed with Play so far: ${seen.lastTile ?? 0}`);
    log(`a draw without signal was ${tried ? '' : 'NOT '}tried`);
    expect(dealer).toBeTruthy();
  });

  await step('the round card: the winner deals and leads, the other phone keeps the card until it is read', async () => {
    const late = other(dealer);
    for (const p of [a, b]) await expect(card(p)).toBeVisible({ timeout: 20_000 });
    await a.waitForTimeout(900);
    await fits(a);
    await shot('round-card');
    const text = await card(late).locator('[data-sum]').innerText();
    await expect(card(dealer).locator('[data-sum]')).toHaveText(text);
    const finished = (await look(late)).line;
    await button(dealer, 'Deal round 2').click();
    await expect(card(dealer)).toHaveCount(0);
    await expect.poll(async () => (await look(dealer)).live, { timeout: 20_000 }).toBe(true);
    await dealer.waitForTimeout(900);
    expect(await raised(dealer).count()).toBe(7);
    await shot('lead', side(dealer));
    await lay(dealer);
    await expect(button(late, 'On to round 2')).toBeVisible({ timeout: 20_000 });
    await late.waitForTimeout(1500);
    await expect(card(late)).toBeVisible();
    expect((await look(late)).line).toBe(finished);
    await button(late, 'On to round 2').click();
    await expect(chain(late)).toHaveAttribute('data-chain', '1');
    await button(late, /^Round 2/).click();
    await expect(late.locator('[data-rounds] li')).toHaveCount(1);
    await late.waitForTimeout(400);
    await shot('rounds', side(late));
    await late.keyboard.press('Escape');
    await expect(late.locator('[data-rounds]')).toHaveCount(0);
  });

  await step('how to play, with its pictures', async () => {
    await a.waitForTimeout(500);
    await button(a, 'Game menu').click();
    await a.getByRole('menuitem', { name: 'How to play' }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet).toContainText('Match the ends');
    await a.waitForTimeout(500);
    await shot('rules-1', { only: 'a' });
    for (let i = 0; i < 4; i++) await sheet.getByRole('button', { name: /next/i }).click();
    await expect(sheet).toContainText('Reading the table');
    await a.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await a.waitForTimeout(500);
  });

  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`practice at ${level} with the network off${level === 'Ripple' ? ', into the second round' : ''}`, async () => {
      await goto(a, '/f/table-dominoes?new=1&mode=solo&preset=quick');
      await a.getByRole('radio', { name: level }).click();
      if (level === 'Surge') await shot('practice-new', { only: 'a' });
      await button(a, 'Start').click();
      await a.waitForTimeout(600);
      const fresh = button(a, 'Start fresh');
      if (await fresh.isVisible().catch(() => false)) await fresh.click();
      await expect(table(a)).toBeVisible();
      await expect.poll(async () => (await look(a)).live, { timeout: 20_000 }).toBe(true);
      await a.waitForTimeout(2500); // the Tide moves in
      await a.context().setOffline(true);
      await a.waitForTimeout(400);
      let rounds = 0;
      for (let n = 0; n < (level === 'Ripple' ? 45 : 4) && rounds < 1; n++) {
        await expect.poll(async () => {
          const s = await look(a);
          return s.live || s.card || s.over;
        }, { timeout: 30_000 }).toBe(true);
        const s = await look(a);
        if (s.over) break;
        if (s.card) {
          rounds += 1;
          await a.waitForTimeout(1500);
          await expect(card(a)).toBeVisible(); // also when the Tide won and has dealt already
          await shot('practice-card', { only: 'a' });
          await button(a, /^(On to|Deal) round 2/).click();
          await expect(card(a)).toHaveCount(0);
          await expect.poll(async () => (await look(a)).round).toBe(2);
          continue;
        }
        if (await a.locator('[data-draw]').count()) await draw(a);
        else await lay(a);
        await a.waitForTimeout(200);
      }
      if (level === 'Ripple') expect(rounds).toBe(1);
      await a.context().setOffline(false);
      await a.waitForTimeout(1500);
    });
  }

  await step('Call it ends the match on both phones', async () => {
    await expect.poll(async () => (await look(b)) !== null).toBe(true);
    await b.waitForTimeout(400);
    await button(b, 'Game menu').click();
    await b.getByRole('menuitem', { name: 'Call it' }).click();
    await button(b, 'Call it').click();
    await expect(headline(b)).toBeVisible();
    await b.waitForTimeout(600);
    await shot('called', { only: 'b' });
  });
}
