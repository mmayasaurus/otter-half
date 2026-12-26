// Two phones, one rack: an apart start with a preview, a free take-back and Catch-up, then live to a line, the same card on
// both, a reload, a rematch, a full column, the Back Shelf, practice without a connection, and the rules.
// The notice is opened from meta-notify's inbox. A full rack is in e2e.draw.play.mjs.
import { aim, button, caption, disc, discs, docsOf, headline, matchId, moves, rack, status, wins } from './e2e.helpers.mjs';

export const timeout = 600;

/** node scripts/play.mjs table-four-in-a-row --unpaired */
async function alone(kit) {
  const { a, shot, step, expect, allowErrors, log } = kit;
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
  await step('alone: practice is there, and the partner part says what it needs', async () => {
    await expect(a.getByRole('radio', { name: 'Surge' })).toBeVisible();
    await shot('lobby');
  });
  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`alone, in flight mode: ${level} answers three drops`, async () => {
      if (await button(a, 'Start fresh').isVisible()) {
        await button(a, 'Start fresh').click();
        await a.getByRole('dialog').getByRole('button', { name: 'Start fresh' }).click();
      }
      await a.getByRole('radio', { name: level }).click();
      await button(a, 'Start').click();
      await moves(kit).myGo(a);
      await a.context().setOffline(true);
      for (const col of [3, 2, 5]) {
        const before = await discs(a).count(); // 1 at the start if the Tide began
        const t = Date.now();
        await aim(a, col).click();
        await expect(discs(a)).toHaveCount(before + 2);
        log(`${level}: both discs down after ${Date.now() - t} ms`);
        await moves(kit).myGo(a);
      }
      await shot(level.toLowerCase());
      await a.context().setOffline(false);
      await a.getByRole('button', { name: 'Back' }).first().click();
      await expect(button(a, 'Carry on')).toBeVisible();
    });
  }
}

export default async function (kit) {
  if (!kit.b) return alone(kit);
  await together(kit);
}

async function together(kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  const { myGo, drop } = moves(kit);
  const only = (p) => ({ only: p === a ? 'a' : 'b' });
  const nameOf = (p) => (p === a ? pair.a.name : pair.b.name);
  let one;
  let two;

  await step('A sets the table while B is elsewhere', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await button(a, 'New game').click();
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await shot('new-match', { only: 'a' });
    await button(a, 'Set the table').click();
    await expect(a.getByTestId('rack')).toBeVisible();
    await expect(status(a)).not.toHaveText('');
    const mine = (await status(a).innerText()).includes('Your go');
    [one, two] = mine ? [a, b] : [b, a];
    if (!mine) {
      const id = matchId(a);
      await goto(a, '/');
      await open(b, `/?m=${id}`);
    }
    await myGo(one);
    await expect(discs(one)).toHaveCount(0);
    await expect(one.getByRole('button', { name: /^Column \d, 0 of 6 filled$/ })).toHaveCount(7);
  });

  await step('the aim row, the holes and the numerals line up', async () => {
    const off = await one.evaluate(() => {
      const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
      const aims = [...document.querySelectorAll('[aria-label="Pick a column"] button')].map(mid);
      const holes = Array.from({ length: 7 }, (_, c) => mid(document.querySelector(`button[data-tb-cell="${c * 6}"]`)));
      return { worst: Math.max(...aims.map((x, i) => Math.abs(x - holes[i]))), wide: document.documentElement.scrollWidth - innerWidth, aimW: document.querySelector('[aria-label="Pick a column"] button').getBoundingClientRect().width };
    });
    log(JSON.stringify(off));
    expect(off.worst).toBeLessThan(1);
    expect(off.wide).toBeLessThanOrEqual(0);
    expect(off.aimW).toBeGreaterThanOrEqual(44);
  });

  await step('away: a tap is a ghost until Play, and another column moves it', async () => {
    await aim(one, 5).click();
    await expect(one.locator('[data-tb-mark="ghost"]')).toHaveAttribute('data-tb-mark-cell', '30');
    await expect(one.locator('[data-aim="mine"]')).toHaveAttribute('data-aim-col', '5');
    await expect(aim(one, 5)).toHaveAttribute('aria-pressed', 'true');
    // a tap on the rack itself, high up in the column, means the column
    await one.locator('button[data-tb-cell="21"]').click();
    await expect(one.locator('[data-tb-mark="ghost"]')).toHaveCount(1);
    await expect(one.locator('[data-tb-mark="ghost"]')).toHaveAttribute('data-tb-mark-cell', '18');
    await expect(discs(one)).toHaveCount(0);
    await shot('ghost', only(one));
  });

  await step('slide to aim: the disc follows the finger, and leaving the rack means never mind', async () => {
    const at = async (col, dy = 0) => {
      const r = await one.locator(`button[data-tb-cell="${col * 6 + 3}"]`).boundingBox();
      return [r.x + r.width / 2, r.y + r.height / 2 + dy];
    };
    await one.mouse.move(...(await at(1)));
    await one.mouse.down();
    await one.mouse.move(...(await at(2)), { steps: 3 });
    await one.mouse.move(...(await at(6)), { steps: 6 });
    await expect(one.locator('[data-aim="mine"]')).toHaveAttribute('data-aim-col', '6');
    await one.mouse.up();
    await expect(one.locator('[data-tb-mark="ghost"]')).toHaveAttribute('data-tb-mark-cell', '36');
    await expect(discs(one)).toHaveCount(0);
    await one.mouse.move(...(await at(1)));
    await one.mouse.down();
    await one.mouse.move(...(await at(2)), { steps: 3 });
    await one.mouse.move(...(await at(2, 400)), { steps: 3 });
    await one.mouse.up();
    await expect(one.locator('[data-tb-mark="ghost"]')).toHaveAttribute('data-tb-mark-cell', '36');
  });

  await step('Play counts, and a disc nobody has seen comes back out for free', async () => {
    await button(one, 'Play').click();
    await expect(disc(one, '6.0')).toHaveCount(1);
    await button(one, 'Take it back').click();
    await expect(discs(one)).toHaveCount(0);
    await myGo(one);
    await aim(one, 0).click();
    await button(one, 'Play').click();
    await expect(disc(one, '0.0')).toHaveCount(1);
    await expect(status(one)).not.toContainText('Your go');
  });

  await step('the other phone has one notice, watches that one disc fall, and has the go', async () => {
    const seat = await disc(one, '0.0').getAttribute('data-side');
    await two.addInitScript(() => {
      const seen = (window.__seen = []);
      new MutationObserver(() => {
        const rack = document.querySelector('[data-testid="rack"]');
        if (!rack) return;
        const now = `${[...rack.querySelectorAll('[data-disc]')].map((el) => el.getAttribute('data-disc')).join(' ')}|${document.querySelector('[data-aim="hover"]')?.getAttribute('data-aim-col') ?? ''}`;
        if (seen.at(-1) !== now) seen.push(now);
      }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Four in a Row');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await expect(disc(two, '0.0')).toHaveAttribute('data-side', seat);
    await myGo(two);
    const seen = await two.evaluate(() => window.__seen);
    log('catch-up frames', JSON.stringify(seen));
    expect(seen.join()).not.toContain('6.0'); // the disc that was taken back is nobody's business
    const still = await two.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (still) expect(seen).not.toContain('|0'); // it is simply there
    else if (seen[0].startsWith('|')) expect(seen).toContain('|0'); // hovered over column 1 before it fell
    await shot('caught-up', only(two));
  });

  await step('a reload keeps the rack and the turn', async () => {
    await reload(two);
    await expect(discs(two)).toHaveCount(1);
    await myGo(two);
    await expect(two.locator('[data-tb-mark="last-to"]')).toHaveCount(1);
  });

  await step('both here: they play on, and tapping out of turn gets a kind word', async () => {
    let who = two;
    let n = 1;
    for (const col of [1, 0, 1, 0, 1]) {
      const other = who === one ? two : one;
      const landed = other.locator('[data-testid="rack"] [data-disc]').nth(n).waitFor({ state: 'attached' }).then(() => Date.now(), () => NaN);
      const tapped = Date.now();
      await drop(who, col, (n += 1));
      log(`disc ${n} reached the other phone after ${(await landed) - tapped} ms, the wait for the go included`);
      who = who === one ? two : one;
    }
    await two.locator('button[data-tb-cell="0"]').click();
    await expect(caption(two)).toContainText(`It's ${nameOf(one)}'s drop.`);
    await shot('live');
  });

  const id = matchId(one);
  await step('column 2 lines up: the marks, the stroke and the card on both phones', async () => {
    await drop(one, 6, 7);
    await myGo(two);
    await aim(two, 1).click();
    if (await button(two, 'Play').isVisible()) await button(two, 'Play').click();
    for (const p of [a, b]) {
      await expect(wins(p)).toHaveCount(4);
      expect(await wins(p).evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-tb-mark-cell'))).sort((x, y) => x - y))).toEqual([6, 7, 8, 9]);
      await expect(p.locator('[data-win-stroke="1"]')).toHaveCount(1);
    }
    for (const p of [a, b]) await expect(headline(p)).toBeVisible();
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    for (const p of [a, b]) await expect(p.locator('[data-feats]')).toContainText('Swift four: done in 4 drops');
    await a.waitForTimeout(1500);
    await shot('result');
    await button(one, 'Look at the board').click();
    await expect(headline(one)).toHaveCount(0);
    await one.waitForTimeout(600);
    await shot('win-line', only(one));
  });

  await step('one record, the same shells for both, once', async () => {
    const results = async (p, who) => (await docsOf(p, who.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await results(a, pair.a)).length).toBe(1);
    const [record] = await results(a, pair.a);
    expect(record.data).toMatchObject({ mode: 'partner', outcome: { kind: 'win', reason: 'line' }, feats: ['quick-win'] });
    // Shells per partner for this game, from the ledger; the wallet itself is one for both
    const ledger = `core.ledger.${new Date(record.data.finishedAt).toISOString().slice(0, 7)}`;
    const shells = async () => {
      const lines = (await docsOf(a, pair.a.token, ledger)).map((d) => d.data).filter((l) => l.feature === 'table-four-in-a-row');
      return record.data.seats.map((who) => lines.filter((l) => l.by === who).reduce((sum, l) => sum + l.shells, 0));
    };
    await expect.poll(shells).toEqual([14, 14]); // 4 for the match and 10 for the first stamp, each
    for (const p of [one, two]) {
      await reload(p);
      await expect(wins(p)).toHaveCount(4);
      await expect(p.locator('[data-win-stroke="1"]')).toHaveCount(1);
      await expect(headline(p)).toBeVisible();
    }
    expect(await shells()).toEqual([14, 14]);
    expect(await results(a, pair.a)).toHaveLength(1);
  });

  await step('the rematch: whoever lost drops first', async () => {
    await button(two, 'Rematch').click();
    await expect.poll(() => matchId(two) !== id).toBe(true);
    await one.getByRole('button', { name: /Rematch|Join the rematch/ }).click();
    await expect.poll(() => matchId(a) === matchId(b)).toBe(true);
    for (const p of [a, b]) await expect(discs(p)).toHaveCount(0);
    await myGo(one);
    await shot('rematch');
  });

  await step('a full column closes, and says so', async () => {
    let who = one;
    for (let n = 1; n <= 6; n++) {
      await drop(who, 3, n);
      who = who === one ? two : one;
    }
    await myGo(one);
    await expect(aim(one, 3)).toHaveAttribute('aria-label', 'Column 4, full');
    await expect(aim(one, 3)).toHaveAttribute('aria-disabled', 'true');
    await aim(one, 3).click({ force: true });
    await expect(caption(one)).toContainText('Column 4 is full, six discs high. Pick another.');
    await expect(discs(one)).toHaveCount(6);
    await shot('full-column', only(one));
  });

  await step('on the Back Shelf the rack rests', async () => {
    await button(one, 'Game menu').click();
    await one.getByRole('menuitem', { name: 'Put it on the Back Shelf' }).click();
    await button(one, 'Put it there').click();
    await expect(button(two, 'Bring it back')).toBeVisible();
    await expect(discs(two)).toHaveCount(6);
    await expect(two.locator('button[data-tb-cell]')).toHaveCount(0);
    await shot('shelved', only(two));
  });

  await step('practice on Ripple works in flight mode: drop, reply, hint, undo', async () => {
    await open(a, '/');
    await a.getByRole('radio', { name: 'Ripple' }).click();
    await button(a, 'Start').click();
    await myGo(a);
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await a.context().setOffline(true);
    const before = await discs(a).count(); // 1 if the Tide started
    await aim(a, 3).click();
    await expect(discs(a)).toHaveCount(before + 2);
    await myGo(a);
    await button(a, 'What would the Tide do?').click();
    await expect(a.locator('[data-tb-mark="hint"]')).toHaveCount(1);
    await expect(discs(a)).toHaveCount(before + 2);
    await shot('solo', { only: 'a' });
    await a.getByRole('button', { name: /^(Undo|Take it back)$/ }).click();
    await expect(discs(a)).toHaveCount(before);
    await a.context().setOffline(false);
  });

  await step('by keyboard: Tab, Enter, and the column is kept', async () => {
    await myGo(a);
    const before = await discs(a).count();
    await aim(a, 2).focus();
    await a.keyboard.press('Enter');
    await expect(discs(a)).toHaveCount(before + 2);
    await myGo(a);
    await expect(aim(a, 2)).toBeFocused();
  });

  await step('how to play: five pages with small racks', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (const title of ['The rack', 'Four in a line', 'A full rack', 'Who drops first', 'The Tide']) {
      await expect(sheet.getByRole('heading', { name: title, exact: true })).toBeVisible();
      if (title === 'Four in a line') await expect(sheet.locator('[data-win-stroke]')).toHaveCount(1, { timeout: 15_000 });
      if (title === 'A full rack') await expect(sheet.locator('[data-disc]')).toHaveCount(42);
      await shot(`rules-${title.toLowerCase().replaceAll(' ', '-')}`, { only: 'b' });
      if (title !== 'The Tide') await sheet.getByRole('button', { name: 'Next' }).click();
    }
  });
}
