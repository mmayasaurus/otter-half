// Two phones, one basket: a turn played while the other phone is elsewhere, a bank taken back and banked again, the
// notice and Catch-up, the same dice live on both, a slow and a dead connection, a reload in mid-turn, the last turn,
// the same card on both, practice and the rules. Practice from start to finish is in e2e.solo.play.mjs.
import { button, caption, dice, docsOf, headline, line, matchId, moves, overflow, rollButton, scores, status, table } from './e2e.helpers.mjs';

export const timeout = 900;

export default async function (kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  const { myGo, roll, pickAll, mayBank, turn } = moves(kit);
  const only = (p) => ({ only: p === a ? 'a' : 'b' });
  const nameOf = (p) => (p === a ? pair.a.name : pair.b.name);
  const otherOf = (p) => (p === a ? b : a);
  const actor = async () => ((await table(a)).go ? a : b);
  let one;
  let two;

  await step('A sets the table to 2,500 while B is elsewhere', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await button(a, 'New game').click();
    await a.getByRole('radio', { name: /^To 2,500/ }).click();
    await shot('new-match', { only: 'a' });
    await button(a, 'Set the table').click();
    await expect(a.locator('[data-ten]')).toBeVisible();
    await expect(status(a)).not.toHaveText('');
    const mine = (await status(a).innerText()).includes('Your go');
    [one, two] = mine ? [a, b] : [b, a];
    if (!mine) {
      const id = matchId(a);
      await goto(a, '/');
      await open(b, `/?m=${id}`);
    }
    await myGo(one);
    await expect(button(one, "Roll 6 dice. A roll can't be taken back.")).toBeVisible();
    await expect(one.getByRole('img', { name: /^Race to 2500/ })).toBeVisible();
    await shot('first-turn', only(one));
  });

  await step('a slow connection: no new value is drawn or named before the roll is accepted', async () => {
    await one.evaluate(() => {
      const { send } = WebSocket.prototype;
      window.__late = { send, count: 0 };
      WebSocket.prototype.send = function late(message) {
        window.__late.count += 1;
        setTimeout(() => send.call(this, message), 3000);
      };
    });
    await rollButton(one).click();
    await one.waitForTimeout(1500);
    expect(await one.evaluate(() => window.__late.count)).toBeGreaterThan(0);
    expect(await dice(one)).toBe('000000');
    expect(await one.locator('[data-ten]').innerHTML()).not.toContain('showing');
    await expect(rollButton(one)).toHaveAttribute('aria-busy', 'true');
    await expect(one.locator('[data-ten]')).toHaveAttribute('data-ten', '1', { timeout: 30_000 });
    expect(await dice(one)).toMatch(/^[1-6]{6}$/);
    await one.evaluate(() => { WebSocket.prototype.send = window.__late.send; });
    await shot('first-roll', only(one));
  });

  await step('away: a turn, a bank, second thoughts, and the bank again', async () => {
    // a first throw that scores nothing passes the turn on; then the two phones simply change parts
    for (;;) {
      let t = await table(one);
      if (t.phase === 'pick' && t.go) {
        const thrown = await dice(one);
        const lone = await one.getByRole('group', { name: 'Dice' }).getByRole('button').evaluateAll((all) =>
          all.findIndex((el) => el.getAttribute('aria-disabled') === 'true'));
        if (lone >= 0) {
          await one.locator(`[data-slot="${lone}"] button`).click({ force: true });
          await expect(caption(one)).toContainText(/doesn't score|don't score yet/);
          await shot('why-not', only(one));
        }
        await pickAll(one);
        await expect(button(one, 'Bank')).toBeEnabled();
        const total = Number(await one.locator('[data-basket]').getAttribute('data-basket'));
        await shot('pick', only(one));
        expect(await overflow(one)).toEqual({ sideways: 0, cut: 0 });
        await one.waitForTimeout(1200); // waiting on a chosen pick never banks by itself
        expect((await table(one)).phase).toBe('pick');
        await button(one, 'Bank').click();
        await expect.poll(async () => (await scores(one)).includes(total)).toBe(true);
        await shot('banked', only(one));
        await button(one, 'Take it back').click();
        await myGo(one);
        t = await table(one);
        expect(t.phase).toBe('pick');
        expect(await dice(one)).toBe(thrown);
        await expect(button(one, 'Clear pick')).toHaveCount(0);
        await pickAll(one);
        await button(one, 'Bank').click();
        await expect(status(one)).not.toContainText('Your go');
        log(`banked ${total} from ${thrown}`);
        return;
      }
      log('a wave on the very first throw');
      await expect(button(one, 'Take it back')).toHaveCount(0); // nothing to undo after a roll
      const id = matchId(one);
      await goto(one, '/');
      [one, two] = [two, one];
      await open(one, `/?m=${id}`);
      await roll(one);
    }
  });

  await step('the other phone has one notice, watches that turn, and has the go', async () => {
    const landed = await dice(one);
    await two.addInitScript(() => {
      const seen = (window.__seen = []);
      new MutationObserver(() => {
        const el = document.querySelector('[data-ten]');
        if (!el) return;
        const now = `${[...el.querySelectorAll('[data-slot]')].map((x) => x.getAttribute('data-value')).join('')} ${el.querySelector('[data-basket]')?.getAttribute('data-basket')}`;
        if (seen.at(-1) !== now) seen.push(now);
      }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Ten Thousand');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await myGo(two);
    log('catch-up frames', JSON.stringify(await two.evaluate(() => window.__seen)));
    expect(await dice(two)).toBe(landed);
    expect(await scores(two)).toEqual(await scores(one));
    await expect(button(two, "Roll 6 dice. A roll can't be taken back.")).toBeVisible();
    await shot('caught-up', only(two));
  });

  await step('both here: the same dice fall on both phones, and a pick shows as dashed rings', async () => {
    let who = two;
    for (let n = 0; n < 12; n++) {
      const watcher = otherOf(who);
      const r = await roll(who);
      await expect.poll(() => dice(watcher), { timeout: 20_000 }).toBe(r.dice);
      if (!r.bust) {
        await pickAll(who);
        await expect(watcher.locator('[data-ghost]').first()).toBeVisible({ timeout: 15_000 });
        await expect(line(watcher)).toContainText('mid-turn');
        await shot('live');
        two = who;
        one = watcher;
        return;
      }
      await myGo(watcher);
      who = watcher;
    }
    throw new Error('twelve waves in a row');
  });

  await step('a reload in mid-turn keeps the dice, the kept ones and the basket', async () => {
    // one more throw with the pick inside, so that something is locked
    const r = await roll(two);
    if (r.bust) {
      log('that throw was a wave; the reload is checked on the turn that follows');
      await myGo(one);
      [one, two] = [two, one];
      if ((await roll(two)).bust) return log('and another one');
    }
    const before = { ...(await table(two)), dice: await dice(two), kept: await two.getByRole('button', { name: /, kept$/ }).count() };
    await reload(two);
    await myGo(two);
    expect({ ...(await table(two)), dice: await dice(two), kept: await two.getByRole('button', { name: /, kept$/ }).count() }).toEqual(before);
    await reload(one);
    await expect.poll(() => dice(one)).toBe(before.dice);
    log(JSON.stringify(before));
    await shot('reloaded');
  });

  await step('no signal: the dice wait, and nothing was thrown when it returns', async () => {
    const who = await actor();
    await myGo(who);
    const before = { ...(await table(who)), dice: await dice(who) };
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/);
    await who.context().setOffline(true);
    await expect(rollButton(who)).toBeDisabled({ timeout: 30_000 });
    await expect(line(who)).toHaveText('No signal just now. The dice will wait right here.');
    await shot('no-signal', only(who));
    await who.context().setOffline(false);
    await expect(rollButton(who)).toBeEnabled({ timeout: 60_000 });
    await who.waitForTimeout(1500);
    expect({ ...(await table(who)), dice: await dice(who) }).toEqual({ ...before, go: true });
  });

  await step('they play to the end: one last turn, and the same card on both', async () => {
    let shotLast = false;
    for (const until = Date.now() + 420_000; Date.now() < until; ) {
      const [x, y] = [await table(a), await table(b)];
      if (x.turn === 'over' || y.turn === 'over') break;
      const who = x.go ? a : y.go ? b : null;
      if (!who) {
        await a.waitForTimeout(250);
        continue;
      }
      if (!shotLast && (await who.locator('[data-last-turn]').count())) {
        shotLast = true;
        await expect(line(who)).toContainText('You need more than');
        await expect(otherOf(who).locator('[data-last-turn]')).toBeVisible();
        await shot('last-turn');
      }
      if (x.phase === 'pick' || y.phase === 'pick') {
        await pickAll(who);
        if (await mayBank(who)) {
          await button(who, 'Bank').click();
          await expect(who.locator('[data-ten]')).toHaveAttribute('data-go', 'false');
        } else await roll(who);
      } else log(`${nameOf(who)}: ${await turn(who)}`, (await scores(who)).join(' – '));
    }
    expect(shotLast).toBe(true);
    for (const p of [a, b]) await expect(headline(p)).toBeVisible({ timeout: 30_000 });
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    await a.waitForTimeout(1500);
    await shot('result');
    // a match of a handful of throws has no luck to speak of
    const odds = (await a.getByRole('rowheader', { name: 'Rolls' }).count()) ? ['Rolls', 'Busts by the odds'] : [];
    for (const p of [a, b]) {
      for (const label of ['Turns taken', 'Best turn', 'Hot dice', ...odds]) await expect(p.getByRole('rowheader', { name: label })).toBeVisible();
      await expect(p.locator('[data-result]')).not.toContainText(/lucky|unlucky/i);
    }
    await a.locator('[data-result-body]').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await b.locator('[data-result-body]').evaluate((el) => el.scrollTo(0, el.scrollHeight / 2));
    await shot('result-more');
  });

  await step('one record and the same shells for both', async () => {
    const id = matchId(a);
    const mine = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await mine()).length).toBe(1);
    const [{ data }] = await mine();
    log(JSON.stringify({ outcome: data.outcome, scores: data.scores, commits: data.commits, feats: data.feats, rewarded: data.rewarded }));
    expect(data.scores).toEqual(await scores(a));
    const ledger = (await docsOf(a, pair.a.token, `core.ledger.${new Date(data.finishedAt).toISOString().slice(0, 7)}`)).map((d) => d.data).filter((l) => l.feature === 'table-ten-thousand');
    const [mineShells, theirs] = data.seats.map((who) => ledger.filter((l) => l.by === who).reduce((sum, l) => sum + l.shells, 0));
    expect(mineShells).toBe(theirs);
    expect(mineShells).toBe(data.rewarded ? 18 : 0);
  });

  await step('practice on Ripple: a turn of mine, a turn of the Tide, and its hint', async () => {
    await open(a, '/');
    await a.getByRole('radio', { name: 'Ripple' }).click();
    await button(a, 'Start').click();
    await myGo(a);
    if ((await table(a)).phase === 'pick' || !(await roll(a)).bust) {
      await button(a, 'What would the Tide do?').click();
      await expect(a.locator('[data-ghost]').first()).toBeVisible({ timeout: 15_000 });
      await shot('solo-hint', { only: 'a' });
      await pickAll(a);
      await button(a, 'Bank').click();
    }
    const started = Date.now();
    await myGo(a);
    log(`the Tide's turn took ${Date.now() - started} ms`);
    await shot('solo', { only: 'a' });
  });

  await step('how to play: five pages', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (const title of ['Fill the basket', 'How scoring works', 'When a wave comes', 'Hot dice', 'The last turn']) {
      await expect(sheet.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await shot(`rules-${title.toLowerCase().replaceAll(' ', '-')}`, { only: 'b' });
      if (title !== 'The last turn') await sheet.getByRole('button', { name: 'Next' }).click();
    }
  });
}
