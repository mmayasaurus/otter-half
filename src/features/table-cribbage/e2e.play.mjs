// Two phones, one crib: a start apart with an undo, the partner's two, the cut, a whole deal, the show and its chips, a reload,
// a deal that ends while the partner is away, then Count it yourself against the Tide without a connection, and the rules.
// A whole match to 61 with its result is in e2e.match.play.mjs. With --unpaired: whole matches against the Tide.
import { button, docsOf, drawn, hand, headline, held, matchId, moves, panel, position, status, table, well } from './e2e.helpers.mjs';

export const timeout = 900;

const OFFLINE = /ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|ERR_NETWORK/;

/** node scripts/play.mjs table-cribbage --unpaired */
async function alone(kit) {
  const { a, shot, step, expect, allowErrors, log } = kit;
  allowErrors(OFFLINE);
  await step('alone: practice is there', async () => {
    await expect(a.getByRole('radio', { name: 'Surge' })).toBeVisible();
    await shot('lobby');
  });
  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`alone, in flight mode: a whole match to 61 against ${level}`, async () => {
      if (await button(a, 'Start fresh').isVisible()) {
        await button(a, 'Start fresh').click();
        await a.getByRole('dialog').getByRole('button', { name: 'Start fresh' }).click();
      }
      await a.getByRole('radio', { name: level }).click();
      await button(a, 'Start').click();
      await expect(table(a)).toBeVisible();
      await a.context().setOffline(true);
      const t = Date.now();
      const did = await moves(kit).until([a], () => headline(a).isVisible());
      log(`${level}: ${did.length} moves in ${Math.round((Date.now() - t) / 1000)} s`);
      await expect(headline(a)).toBeVisible();
      await a.waitForTimeout(800);
      await shot(level.toLowerCase());
      await a.context().setOffline(false);
      await button(a, 'Look at the board').click();
      await a.getByRole('button', { name: 'Back', exact: true }).first().click();
    });
  }
}

export default async function (kit) {
  if (!kit.b) return alone(kit);
  await together(kit);
}

async function together(kit) {
  const { a, b, pair, shot, step, expect, reload, goto, open, allowErrors, log } = kit;
  const { toss, until } = moves(kit);
  const agree = () => expect.poll(async () => (await position(a)) === (await position(b)), { timeout: 20_000 }).toBe(true);
  /** Nothing of the other hand is in the page. */
  const sealed = async () => {
    const [mine, theirs] = [await held(a), await held(b)];
    expect((await drawn(b)).filter((c) => mine.includes(c))).toEqual([]);
    expect((await drawn(a)).filter((c) => theirs.includes(c))).toEqual([]);
  };
  let id;

  await step('A sets the table for a short match while B is elsewhere', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await button(a, 'New game').click();
    await expect(a.getByRole('radio', { name: /^To 61/ })).toHaveAttribute('aria-checked', 'true');
    await expect(a.getByRole('radio', { name: /^Classic/ })).toBeVisible();
    await expect(a.getByRole('radio', { name: /^Count it yourself/ })).toBeVisible();
    await shot('new-match', { only: 'a' });
    await button(a, 'Set the table').click();
    await expect(hand(a)).toHaveCount(6);
    id = matchId(a);
    await shot('deal', { only: 'a' });
  });

  await step('two cards lift, Undo puts them back, and only the button lays them away', async () => {
    await hand(a).nth(0).click();
    await hand(a).nth(1).click();
    await expect(a.getByTestId('crib-discard')).toContainText('Keeping');
    await shot('lifted', { only: 'a' });
    await button(a, 'Undo').click();
    await expect(a.getByTestId('crib-discard')).not.toContainText('Keeping');
    await expect(hand(a)).toHaveCount(6);
    await toss(a);
    await expect(a.getByTestId('crib-discard')).toContainText('Yours are in.');
    await expect(hand(a)).toHaveCount(4);
    await expect(a.getByTestId('crib')).toHaveAttribute('data-count', '2');
    await expect(a.getByTestId('cut')).toHaveAttribute('aria-label', 'Cut card, not turned yet');
    await a.waitForTimeout(500);
    await shot('waiting', { only: 'a' });
  });

  await step('B sees two backs and none of the cards, lays two, and the cut turns on both', async () => {
    await open(b, `/?m=${id}`);
    await expect(hand(b)).toHaveCount(6);
    await expect(b.getByTestId('crib')).toHaveAttribute('data-count', '2');
    await sealed();
    await expect(b.getByTestId('cut')).toHaveAttribute('aria-label', 'Cut card, not turned yet');
    await shot('second', { only: 'b' });
    await toss(b);
    const t = Date.now();
    for (const p of [a, b]) await expect(p.getByTestId('cut')).toHaveAttribute('aria-label', /^Cut card, (?!not)/);
    log(`the cut had turned on both phones after ${Date.now() - t} ms`);
    await agree();
    await sealed();
    await a.waitForTimeout(700);
    await shot('cut');
  });

  await step('a whole deal, card by card: both phones agree after every one', async () => {
    let n = 0;
    const how = ['well', 'twice', 'bar'];
    const both = async () => (await panel(a).isVisible()) && (await panel(b).isVisible());
    const did = await until([a, b], both, {
      stopAtShow: true, get how() { return how[n % 3]; },
      after: async () => {
        n += 1;
        if (await panel(a).isVisible() || await panel(b).isVisible()) return;
        await agree();
        await sealed();
        if (n === 3) await shot('laying');
        if (n === 5) await shot('laying-later');
      },
    });
    log(`${did.length} lays by hand`);
    await a.waitForTimeout(2200);
    await shot('show');
  });

  await step('the show: the same totals, no page scroll, and every chip lifts the cards behind it', async () => {
    const points = (p) => panel(p).getByTestId('show-block').evaluateAll((all) => all.map((el) => el.dataset.points).join(' '));
    expect(await points(a)).toBe(await points(b));
    expect((await points(a)).split(' ')).toHaveLength(3);
    await expect(hand(a)).toHaveCount(0); // the next hand is not behind it
    expect(await a.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0]);
    const chips = panel(a).locator('[data-chip]');
    for (let i = 0; i < await chips.count(); i++) {
      await chips.nth(i).click();
      const nobs = (await chips.nth(i).getAttribute('data-chip')).startsWith('nobs');
      const up = await panel(a).locator('[data-lifted]').count();
      if (nobs) expect(up).toBe(1);
      else expect(up).toBeGreaterThanOrEqual(2);
    }
    await shot('chip', { only: 'a' });
    const tag = await a.getByTestId('crib').getAttribute('aria-label');
    for (const p of [a, b]) {
      await button(p, 'On to the next deal').click();
      await expect(hand(p)).toHaveCount(6);
    }
    await expect(a.getByTestId('crib')).toHaveAttribute('aria-label', /, empty$/);
    log(`crib tag: ${tag}`);
    await expect(table(a)).toHaveAttribute('data-deal', '2');
    await agree();
  });

  await step('a reload keeps the deal, and the show stays put away', async () => {
    await toss(b);
    await expect(hand(b)).toHaveCount(4);
    await reload(b);
    await expect(hand(b)).toHaveCount(4);
    await expect(panel(b)).toHaveCount(0);
    await button(b, 'Last count').click();
    await expect(panel(b)).toBeVisible();
    await button(b, 'Back to the table').click();
    await expect(panel(b)).toHaveCount(0);
    await toss(a);
    await agree();
  });

  await step('B leaves before the end of the deal; A finishes it and lays two away', async () => {
    const last = async () => (await panel(a).isVisible()) || ((await held(b)).length <= 1 && (await well(a).isVisible()));
    await until([a, b], last, { stopAtShow: true });
    await goto(b, '/');
    const did = await until([a], async () => (await table(a).getAttribute('data-deal')) === '3' && (await hand(a).count()) === 4);
    log(`A alone: ${did.join(' ')}`);
  });

  await step('B comes back: catch-up, then the count, then a hand to choose from; it does not return', async () => {
    await open(b, `/?m=${id}`);
    await expect(panel(b)).toBeVisible({ timeout: 40_000 });
    await expect(panel(b)).toContainText('Deal 2');
    await b.waitForTimeout(2200);
    await shot('caught-up', { only: 'b' });
    await button(b, 'On to the next deal').click();
    await expect(hand(b)).toHaveCount(6);
    await reload(b);
    await expect(hand(b)).toHaveCount(6);
    await expect(panel(b)).toHaveCount(0);
    await toss(b);
    await agree();
    // the turn documents either partner could read hold no hidden card
    const turns = (await docsOf(a, pair.a.token, 'table-cribbage.turns')).map((d) => d.data).filter((d) => d.matchId === id);
    const codes = turns.map((d) => d.move);
    log(`${codes.length} turns: ${codes.join(' ')}`);
    expect(codes.filter((c) => /^c:[0-5][0-5]$/.test(c))).toHaveLength(6); // two a deal, by place and never by name
    expect(codes.filter((c) => !/^(c:[0-5][0-5]|p:[A2-9TJQK][SHDC]|g)$/.test(c))).toEqual([]);
  });

  await step('Count it yourself against the Tide, without a connection', async () => {
    await open(a, '/?new=1&mode=solo');
    await a.getByRole('radio', { name: /^Count it yourself/ }).click();
    await a.getByRole('radio', { name: /^Ripple/ }).click();
    await shot('solo-sheet', { only: 'a' });
    await button(a, 'Start practice').click();
    await expect(hand(a)).toHaveCount(6);
    allowErrors(OFFLINE);
    await a.context().setOffline(true);
    const count = a.getByTestId('count-panel');
    await until([a], () => count.isVisible());
    await expect(panel(a)).toHaveCount(0);
    await expect(a.getByTestId('count-found')).toHaveText('0 so far');
    const cards = count.locator('[data-tc-card]');
    // try every pair; whatever is worth something is kept
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        await count.getByRole('group').getByRole('button').nth(i).click();
        await count.getByRole('group').getByRole('button').nth(j).click();
        await button(a, 'Count these').click();
        for (const k of [i, j]) {
          const card = count.getByRole('group').getByRole('button').nth(k);
          if ((await card.getAttribute('aria-label')).endsWith(', lifted')) await card.click();
        }
        if (i === 0 && j === 1) await shot('count', { only: 'a' });
      }
    }
    expect(await cards.count()).toBe(5);
    await shot('counted', { only: 'a' });
    if (await button(a, 'Next: your crib').isVisible()) await button(a, 'Next: your crib').click();
    await button(a, "That's all I see").click();
    await expect(panel(a)).toBeVisible();
    await expect(panel(a)).toContainText(/You found|Nothing to find/);
    const [, got, of] = /You found (\d+) of (\d+)/.exec(await panel(a).innerText()) ?? [];
    if (of) expect(await panel(a).locator('[data-chip^="missed-"]').count()).toBeGreaterThan(0);
    log(`found ${got} of ${of}`);
    await a.waitForTimeout(2200);
    await shot('found', { only: 'a' });
    await a.context().setOffline(false);
  });

  await step('how to play: five pages with small tables', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (const title of ['Race to the end', 'Laying cards', 'Points as you lay', 'Counting the hands', 'Who counts first']) {
      await expect(sheet.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await b.waitForTimeout(2600);
      await shot(`rules-${title.toLowerCase().replaceAll(' ', '-')}`, { only: 'b' });
      if (title !== 'Who counts first') await sheet.getByRole('button', { name: 'Next' }).click();
    }
  });
  await expect(status(a)).not.toHaveText('');
}
