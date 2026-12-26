// Two phones, two cards: three turns played while the other phone is elsewhere, one notice, Catch-up, both rolling in
// the same second, a slow and a dead connection, a reload in mid-turn, a score taken back, one card finished long before
// the other, the chase, the same result and shells on both, a private best, practice and the rules.
// Whole practice games without a signal are in e2e.solo.play.mjs.
import { button, caption, dice, docsOf, drawer, headline, held, line, matchId, moves, overflow, rollButton, status, table, tray } from './e2e.helpers.mjs';

export const timeout = 900;

export default async function (kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  const { root, myGo, roll, best, choose, score, turn } = moves(kit);
  const strip = (p) => p.locator('[data-strip]');

  await step('A sets the table while B is elsewhere, and can roll at once', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await button(a, 'New game').click();
    await shot('new-match', { only: 'a' });
    await expect(a.getByText('Who starts')).toHaveCount(0);
    await button(a, 'Set the table').click();
    await myGo(a);
    expect(await dice(a)).toBe('00000');
    await expect(rollButton(a)).toHaveText('Roll');
    await expect(line(a)).toHaveText('Turn 1 of 13');
    await shot('empty-chest', { only: 'a' });
    await drawer(a, 8).click();
    await expect(caption(a)).toContainText('Roll first, then choose.');
  });

  await step('a slow connection: no new value is drawn or named before the roll is accepted', async () => {
    await a.evaluate(() => {
      const { send } = WebSocket.prototype;
      window.__late = { send, count: 0 };
      WebSocket.prototype.send = function late(message) {
        window.__late.count += 1;
        setTimeout(() => send.call(this, message), 3000);
      };
    });
    await rollButton(a).click();
    await a.waitForTimeout(1500);
    expect(await a.evaluate(() => window.__late.count)).toBeGreaterThan(0);
    expect(await dice(a)).toBe('00000');
    expect(await root(a).innerHTML()).not.toContain('showing');
    expect((await table(a)).preview).toEqual({});
    await expect(rollButton(a)).toHaveAttribute('aria-busy', 'true');
    await expect(tray(a)).toHaveAttribute('data-rolls', '1', { timeout: 30_000 });
    await myGo(a);
    expect(await dice(a)).toMatch(/^[1-6]{5}$/);
    await a.evaluate(() => { WebSocket.prototype.send = window.__late.send; });
    await shot('first-roll', { only: 'a' });
  });

  await step('A holds two dice, rolls again, chooses, scores, thinks better of it', async () => {
    const before = await dice(a);
    for (const i of [1, 3]) await a.locator(`[data-tray] [data-slot="${i}"] button`).click();
    expect(await held(a)).toBe('01010');
    await shot('holding', { only: 'a' });
    const after = await roll(a);
    expect([after[1], after[3]]).toEqual([before[1], before[3]]);
    expect(await held(a)).toBe('01010');
    const { box } = await best(a);
    await choose(a, box);
    await a.waitForTimeout(600);
    await shot('chosen', { only: 'a' });
    expect(await overflow(a)).toEqual({ sideways: 0, down: 0, cut: [] });
    await a.waitForTimeout(800); // waiting on a chosen drawer never scores by itself
    expect((await table(a)).done).toBe(0);
    await button(a, 'Score it').click();
    await expect(root(a)).toHaveAttribute('data-yacht', '1');
    await shot('scored', { only: 'a' });
    await button(a, 'Take it back').click();
    await expect(tray(a)).toHaveAttribute('data-rolls', '2');
    await myGo(a);
    expect(await dice(a)).toBe(after);
    expect((await table(a)).chosen).toBeNull();
    await expect(rollButton(a)).toContainText('1 left');
    await expect(button(a, 'Take it back')).toHaveCount(0); // what is left to undo is a roll
    await score(a, box);
  });

  await step('two more turns alone, and B has one notice', async () => {
    await turn(a);
    await turn(a);
    await goto(b, '/inbox');
    const notice = b.getByText('Your turn in Yacht Dice');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await expect(root(b)).toBeVisible({ timeout: 30_000 });
    await shot('catch-up', { only: 'b' });
    await myGo(b);
    const [x, y] = [await table(a), await table(b)];
    expect(y.partner).toEqual(x.scores);
    expect(y.done).toBe(0);
    await shot('caught-up', { only: 'b' });
  });

  await step('both roll in the same second, ten times; a choice survives what the other one does', async () => {
    for (let n = 0; n < 10; n++) {
      if ((await table(a)).rolls === 3) await score(a, (await best(a)).box);
      if ((await table(b)).rolls === 3) await score(b, (await best(b)).box);
      const [x, y] = await Promise.all([roll(a), roll(b)]);
      expect(x).toMatch(/^[1-6]{5}$/);
      expect(y).toMatch(/^[1-6]{5}$/);
      if (n === 1) await shot('together');
    }
    for (const p of [a, b]) await expect(p.getByRole('alert')).toHaveCount(0);
    if ((await table(a)).rolls === 3) {
      await score(a, (await best(a)).box);
      await roll(a);
    }
    if ((await table(b)).rolls === 3) await score(b, (await best(b)).box);
    await a.locator('[data-tray] [data-slot="0"] button').click();
    const { box } = await best(a);
    await choose(a, box);
    const before = { dice: await dice(a), held: await held(a) };
    await roll(b);
    await expect(strip(a)).toHaveAttribute('data-strip-rolls', String((await table(b)).rolls));
    expect({ dice: await dice(a), held: await held(a) }).toEqual(before);
    expect((await table(a)).chosen).toBe(box);
    await button(a, 'Score it').click();
    await expect(drawer(b, box)).toHaveAttribute('data-partner', /\d+/, { timeout: 15_000 });
  });

  await step('a reload in mid-turn, and the same table on a fresh page', async () => {
    if ((await table(b)).rolls === 3) await score(b, (await best(b)).box);
    if ((await table(b)).rolls === 0) await roll(b);
    await b.locator('[data-tray] [data-slot="2"] button').click();
    const was = await held(b);
    if ((await table(b)).rolls === 2 || was !== '11111') await roll(b);
    const before = { dice: await dice(b), held: await held(b), rolls: (await table(b)).rolls };
    await reload(b);
    await myGo(b);
    expect({ dice: await dice(b), held: await held(b), rolls: (await table(b)).rolls }).toEqual(before);
  });

  await step('no signal: the dice wait, and nothing was thrown when it returns', async () => {
    if ((await table(b)).rolls === 3) await score(b, (await best(b)).box);
    const before = { dice: await dice(b), held: await held(b) };
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await b.context().setOffline(true);
    await expect(rollButton(b)).toBeDisabled({ timeout: 30_000 });
    await expect(line(b)).toHaveText('No signal just now. The dice will wait right here.');
    await shot('no-signal', { only: 'b' });
    await b.context().setOffline(false);
    await expect(rollButton(b)).toBeEnabled({ timeout: 60_000 });
    await b.waitForTimeout(1000);
    expect({ dice: await dice(b), held: await held(b) }).toEqual(before);
  });

  await step('B fills the whole card; A sees what there is to chase', async () => {
    if ((await table(b)).rolls > 0) await score(b, (await best(b)).box);
    while ((await table(b)).done < 13) await turn(b);
    await expect(b.locator('[data-waiting]')).toBeVisible();
    await expect(status(b)).not.toContainText('Your go');
    if ((await table(a)).rolls > 0) await score(a, (await best(a)).box);
    const theirs = (await table(b)).total;
    await expect(line(a)).toContainText(String(theirs));
    await shot('chase');
    await strip(a).click();
    await expect(a.getByRole('dialog').locator('[data-turn-row]').first()).toBeVisible();
    await shot('side-by-side', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: /^Rolls · / }).scrollIntoViewIfNeeded();
    await shot('ribbon', { only: 'a' });
    await a.keyboard.press('Escape');
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  const totals = {};
  await step('A fills the rest; both phones show the same result', async () => {
    while ((await table(a)).done < 12) await turn(a);
    await roll(a);
    const { box } = await best(a);
    await choose(a, box);
    await shot('last-drawer');
    await button(a, 'Score it').click();
    for (const p of [a, b]) await expect(headline(p)).toBeVisible({ timeout: 30_000 });
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    await a.waitForTimeout(1500);
    await shot('result');
    for (const p of [a, b]) await expect(p.getByRole('rowheader', { name: 'House and runs' })).toBeVisible();
    await a.locator('[data-result-body]').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await shot('result-more', { only: 'a' });
    for (const p of [a, b]) {
      totals[p === a ? 'a' : 'b'] = await p.locator('[data-final]').evaluateAll((all) => Object.fromEntries(all.map((el) => [el.dataset.final, Number(el.textContent)])));
    }
    expect(totals.a).toEqual(totals.b);
  });

  await step('one record, the same shells for both and once only, and a best card that stays private', async () => {
    const id = matchId(a);
    const mine = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await mine()).length).toBe(1);
    const [{ data }] = await mine();
    log(JSON.stringify({ outcome: data.outcome, scores: data.scores, commits: data.commits, feats: data.feats, rewarded: data.rewarded }));
    expect(data.scores).toEqual([totals.a[0], totals.a[1]]);
    expect(data.rewarded).toBe(true);
    const shells = async () => {
      const ledger = (await docsOf(a, pair.a.token, `core.ledger.${new Date(data.finishedAt).toISOString().slice(0, 7)}`)).map((d) => d.data).filter((l) => l.feature === 'table-yacht');
      return data.seats.map((who) => ledger.filter((l) => l.by === who).reduce((sum, l) => sum + l.shells, 0));
    };
    // 8 for the match and 10 for the first one together
    await expect.poll(shells, { timeout: 20_000 }).toEqual([18, 18]);
    await reload(a);
    await reload(b);
    for (const p of [a, b]) await expect(p.locator('[data-finished]')).toBeVisible({ timeout: 30_000 });
    await a.waitForTimeout(1500);
    expect(await shells()).toEqual([18, 18]);
    const own = await docsOf(a, pair.a.token, 'table-yacht.best');
    const other = await docsOf(b, pair.b.token, 'table-yacht.best');
    log('best cards', JSON.stringify([own.map((d) => d.data), other.map((d) => d.data)]));
    expect([own.length, other.length]).toEqual([1, 1]);
    expect(own[0].id).not.toBe(other[0].id);
    for (const p of [a, b]) {
      const close = p.getByRole('button', { name: /See the table|Look at the table|Close/ });
      if (await close.count()) await close.first().click();
      await expect(p.locator('[data-best]')).toContainText('First card on the shelf');
    }
    await a.waitForTimeout(500);
    await shot('finished');
  });

  await step('practice on Ripple: turn about, never two in a row', async () => {
    await open(a, '/');
    await a.getByRole('radio', { name: 'Ripple' }).click();
    await button(a, 'Start').click();
    for (let n = 0; n < 3; n++) {
      await myGo(a);
      const before = await table(a);
      expect(before.tray).toBe('mine');
      expect(Math.abs(before.done - before.theirs)).toBeLessThanOrEqual(1);
      await turn(a);
      const started = Date.now();
      if (n === 0) {
        await expect(tray(a)).toHaveAttribute('data-tray', 'theirs', { timeout: 15_000 });
        await shot('tide-turn', { only: 'a' });
      }
      await myGo(a);
      const after = await table(a);
      if (after.theirs > before.theirs) log(`the Tide's turn took ${Date.now() - started} ms`);
      expect(after.theirs - before.theirs).toBe(1);
    }
    await expect(strip(a)).toContainText('your best');
    await roll(a);
    await button(a, 'What would the Tide do?').click();
    await expect(a.locator('.ty-glow').first()).toBeVisible({ timeout: 15_000 });
    await shot('solo-hint', { only: 'a' });
  });

  await step('how to play: five pages', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (const title of ['Five dice, three rolls', 'Thirteen drawers', 'What goes where', 'The bonus', 'Your own pace']) {
      await expect(sheet.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await shot(`rules-${title.toLowerCase().replaceAll(/[ ,]+/g, '-')}`, { only: 'b' });
      if (title !== 'Your own pace') await sheet.getByRole('button', { name: 'Next' }).click();
    }
  });
}
