// Two phones: a single hole played partly apart and partly together, down to the result; then a longer match with both
// turning up at once, the card between two holes, a move without signal and calling it; then practice with the network off.
export const timeout = 900;

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).click();
const lobby = (p) => p.locator('[data-lobby]');
const row = (p) => lobby(p).getByRole('button', { name: /With / }).first();
const caption = (p) => p.locator('[data-caption]');
const strip = (p) => p.locator('[data-strip]');
const table = (p, face) => p.locator(`[data-golf${face ? `="${face}"` : ''}][data-live="true"]`);
const grid = (p, whose) => p.locator(`[data-tc-zone="grid-${whose}"]`);
const cell = (p, n) => grid(p, 'me').locator(`[data-cell="${n}"]`);
const spot = (p, which) => p.locator(`[data-spot="${which}"]`);
const held = (p, whose) => p.locator(`[data-held="${whose}"]`);
const down = (p, whose = 'me') => grid(p, whose).locator('[data-down]').evaluateAll((els) => els.map((el) => Number(el.dataset.cell)));
const holeCard = (p) => p.locator('[data-hole-card]');
const headline = (p) => p.locator('[data-headline]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');
const upWords = (p, whose) => grid(p, whose).locator('[data-cell]:not([data-down])').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label').replace(/^.*?: /, '')));

/** Documents of one collection as the server gives them to this partner. */
const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

/** node scripts/play.mjs table-golf --unpaired */
async function alone({ a, shot, step, expect }) {
  await step('alone: the game says what it needs, and practice works', async () => {
    await expect(lobby(a)).toBeVisible();
    await shot('alone');
    await a.getByRole('radio', { name: 'Surge' }).click();
    await tap(a, 'Start');
    await expect(table(a, 'turn-up')).toBeVisible();
    await shot('alone-practice');
  });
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
      const box = document.querySelector('[data-table-view]').getBoundingClientRect();
      const cards = [...document.querySelectorAll('[data-table-view] [data-cell]')].map((x) => x.getBoundingClientRect());
      return {
        x: el.scrollWidth - innerWidth, y: el.scrollHeight - innerHeight,
        top: box.top - Math.min(...cards.map((r) => r.top)), bottom: Math.max(...cards.map((r) => r.bottom)) - box.bottom,
      };
    });
    for (const [side, px] of Object.entries(over)) expect(px, `the screen is cut or scrolls: ${side}`).toBeLessThanOrEqual(1);
  };
  const press = async (p) => {
    await expect(button(p, /^Play/)).toBeEnabled();
    await button(p, /^Play/).click();
  };
  const turnUp = async (p, x = 0, y = 4) => {
    await expect(table(p, 'turn-up')).toBeVisible();
    await cell(p, x).click();
    await cell(p, y).click();
    await expect(cell(p, x)).toHaveAttribute('aria-pressed', 'true');
    await press(p);
    await expect.poll(async () => (await down(p)).length).toBeLessThanOrEqual(4);
  };
  const draw = async (p) => {
    await expect(table(p, 'choose')).toBeVisible();
    await spot(p, 'stock').click();
    await expect(table(p, 'place')).toBeVisible();
    await expect(held(p, 'mine')).toBeVisible();
  };
  /** Puts the drawn card on the first card that is still face down, or throws it back. */
  const place = async (p) => {
    const [first] = await down(p);
    await cell(p, first).click();
    await press(p);
    await expect(table(p, 'place')).toHaveCount(0);
  };
  const whoseGo = async () => {
    let now = null;
    await expect.poll(async () => {
      now = (await table(a, 'choose').count()) ? a : (await table(b, 'choose').count()) ? b : null;
      return now !== null;
    }).toBe(true);
    return now;
  };
  const other = (p) => (p === a ? b : a);
  /** The other otter's face says whether they are at the table too: moves commit at once then. */
  const here = async (p, yes) => {
    const face = p.locator('[data-side="other"] button').first();
    await (yes ? expect(face) : expect(face).not).toHaveAttribute('aria-label', /here now/, { timeout: 40_000 });
  };
  const settled = (p) => p.waitForTimeout(700);

  await step('A deals a single hole and turns up two while B is away', async () => {
    await tap(a, 'New game');
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await a.getByRole('radio', { name: /^Single hole/ }).click();
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await expect(table(a, 'turn-up')).toBeVisible();
    await expect(strip(a)).toContainText('Turn up any two of your cards.');
    expect(await down(a)).toHaveLength(6);
    await fits(a);
    await settled(a);
    await shot('turn-up', a);
    await cell(a, 1).click();
    await cell(a, 3).click();
    await expect(button(a, /^Play/)).toContainText("Can't be taken back");
    await cell(a, 3).click(); // thinks again
    await cell(a, 5).click();
    await shot('two-chosen', a);
    await press(a);
    await expect.poll(() => down(a)).toEqual([0, 2, 3, 4]);
    await settled(a);
    await cell(a, 0).click();
    await expect(caption(a)).toContainText("You've turned up your two. Waiting on");
    await shot('waiting', a);
  });

  const id = matchId(a);
  await step('B is told, sees the two cards A turned, and turns up two', async () => {
    await expect(lobby(b)).toContainText('Your go');
    await row(b).click();
    await expect(table(b, 'turn-up')).toBeVisible();
    await expect.poll(() => down(b, 'them')).toEqual([0, 2, 3, 4]);
    expect(await upWords(b, 'them')).toEqual(await upWords(a, 'me'));
    await turnUp(b);
  });

  const one = await whoseGo();
  const two = other(one);

  await step('a draw is final: no undo, and the same card is there after a reload', async () => {
    await tap(two, 'Back');
    await expect(lobby(two)).toBeVisible();
    await draw(one);
    const mine = await held(one, 'mine').getByRole('img').first().getAttribute('aria-label');
    log(mine);
    await expect(button(one, 'Undo')).toHaveCount(0);
    await expect(button(one, 'Take it back')).toHaveCount(0);
    await settled(one);
    await shot('drawn', one);
    await reload(one);
    await expect(table(one, 'place')).toBeVisible();
    await expect(held(one, 'mine').getByRole('img').first()).toHaveAttribute('aria-label', mine);
  });

  await step('throwing back can be thought better of; a mystery card needs a second word', async () => {
    await spot(one, 'pile').click();
    await expect(one.locator('[data-strip="throw"]')).toBeVisible();
    await shot('throw-back', one);
    await tap(one, 'Keep it');
    const [first] = await down(one);
    await cell(one, first).click();
    await expect(button(one, /^Play/)).toContainText("Can't be taken back");
    await expect(strip(one)).toContainText(/Swaps a mystery card|makes a matching column/);
    await fits(one);
    await settled(one);
    await shot('proposed', one);
    await press(one);
    await expect.poll(async () => (await down(one)).length).toBe(3);
  });

  await step('later: the other phone sees a card back, then the card land', async () => {
    await two.evaluate(() => {
      const seen = (window.__seen = []);
      const note = () => {
        const el = document.querySelector('[data-golf]');
        const now = el ? `${el.querySelector('[data-held]')?.dataset.held ?? '-'}:${el.querySelectorAll('[data-tc-zone="grid-them"] [data-down]').length}` : '';
        if (now && seen.at(-1) !== now) seen.push(now);
        requestAnimationFrame(note);
      };
      note();
    });
    await row(two).click();
    await expect(table(two, 'choose')).toBeVisible();
    const seen = await two.evaluate(() => window.__seen);
    log(seen.join('  '));
    expect(seen).not.toContain('mine:4');
    expect(seen.at(-1)).toBe('-:3');
    if (!seen.includes('theirs:4')) log('NOT SHOWN: the history was too slow, so the shell told it in words');
    expect(await upWords(two, 'them')).toEqual(await upWords(one, 'me'));
    await settled(two);
    await shot('caught-up', two);
  });

  await step('apart, a card on a face-up one can be undone until it has been seen', async () => {
    await tap(one, 'Back');
    await expect(lobby(one)).toBeVisible();
    await here(two, false);
    const before = await upWords(two, 'me');
    await spot(two, 'pile').click();
    await expect(two.locator('[data-lifted]')).toBeVisible();
    const faceDown = await down(two);
    await cell(two, [0, 1, 2, 3, 4, 5].find((n) => !faceDown.includes(n))).click();
    await expect(strip(two)).toContainText(/would be|stays there/);
    await shot('take-from-pile', two);
    await press(two);
    await expect(button(two, 'Take it back')).toBeVisible();
    await expect.poll(() => upWords(two, 'me')).not.toEqual(before);
    await tap(two, 'Take it back');
    await expect(table(two, 'choose')).toBeVisible();
    expect(await upWords(two, 'me')).toEqual(before);
    await draw(two);
    await place(two);
    await row(one).click();
    await expect(table(one, 'choose')).toBeVisible();
  });

  await step('together: a drawn card is a back on the other phone, and its name is nowhere', async () => {
    await draw(one);
    await expect(held(two, 'theirs')).toBeVisible();
    const name = (await held(one, 'mine').getByRole('img').first().getAttribute('aria-label')).replace('You drew the ', '');
    expect((await two.content()).toLowerCase()).not.toContain(name.toLowerCase());
    await settled(two);
    await shot('both-here');
    await place(one);
    await expect(table(two, 'choose')).toBeVisible();
  });

  let closer;
  await step('they play on until one of them closes, and the other gets one last turn', async () => {
    for (let n = 0; n < 12; n++) {
      const p = await whoseGo();
      if (await strip(p).getByText('Last turn').count()) break;
      await draw(p);
      const closes = (await down(p)).length === 1;
      if (closes) {
        await cell(p, (await down(p))[0]).click();
        await expect(p.locator('[data-strip="warn"]')).toBeVisible();
        await shot('about-to-close', p);
        await press(p);
        closer = p;
        break;
      }
      await place(p);
    }
    expect(closer).toBeTruthy();
    const last = other(closer);
    await expect(last.locator('[data-last-banner]')).toBeVisible();
    await expect(table(last, 'choose')).toBeVisible();
    await expect(strip(closer)).toContainText('one last turn');
    await settled(last);
    await shot('last-turn');
    await draw(last);
    await spot(last, 'pile').click();
    await expect(last.locator('[data-strip="throw"]')).toHaveCount(0);
    await shot('last-throw-back', last);
    await press(last);
  });

  await step('the same result on both phones, 8 Shells each, still so after a reload', async () => {
    const totals = [];
    for (const p of [a, b]) {
      await expect(headline(p)).toBeVisible();
      totals.push(await p.locator('[data-result-body] table').first().innerText());
    }
    log(totals[0]);
    const words = await headline(a).innerText();
    await expect(headline(b)).toHaveText(words);
    await a.waitForTimeout(1500);
    await shot('result');
    const records = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await records()).length).toBe(1);
    const record = (await records())[0].data;
    log(JSON.stringify(record));
    const paid = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes(id) && d.data.shells).map((d) => d.data.shells);
    await expect.poll(paid).toEqual([8, 8]);
    await reload(b);
    await expect(headline(b)).toHaveText(words);
    expect(await paid()).toEqual([8, 8]);
    await tap(b, 'Look at the board');
    await expect(strip(b)).toContainText('Hole 1:');
    expect(await down(b, 'them')).toEqual([]);
    await shot('over', b);
  });

  await step('a three-hole match: both turn up at the same moment', async () => {
    await goto(a, '/f/table-golf?new=1&mode=partner');
    await tap(a, 'Set the table');
    await expect(table(a, 'turn-up')).toBeVisible();
    const next = matchId(a);
    expect(next).not.toBe(id);
    await goto(b, `/f/table-golf?m=${next}`);
    await expect(table(b, 'turn-up')).toBeVisible();
    for (const p of [a, b]) {
      await cell(p, 0).click();
      await cell(p, 4).click();
    }
    await Promise.all([press(a), press(b)]);
    for (const p of [a, b]) {
      await expect.poll(() => down(p)).toEqual([1, 2, 3, 5]);
      await expect.poll(() => down(p, 'them')).toEqual([1, 2, 3, 5]);
    }
  });

  let leads;
  await step('the hole ends: its card is on both phones, and stays until it is put away', async () => {
    let lastBy;
    for (let n = 0; n < 12; n++) {
      const p = await whoseGo();
      lastBy = p;
      const last = await p.locator('[data-last-banner]').count();
      await draw(p);
      await place(p);
      if (last) break;
    }
    leads = other(lastBy);
    for (const p of [a, b]) await expect(holeCard(p)).toBeVisible();
    await a.waitForTimeout(900);
    await shot('hole-card');
    const line = await a.locator('[data-hole-line]').innerText();
    await expect(b.locator('[data-hole-line]')).toHaveText(line);
    await reload(b);
    await expect(holeCard(b)).toBeVisible();
    await tap(a, 'On to hole 2');
    await expect(holeCard(a)).toHaveCount(0);
    await shot('dealing', { only: 'a', settle: 60 });
    await turnUp(a);
    await expect(holeCard(b)).toBeVisible(); // goes on without closing on its own
    await tap(b, 'On to hole 2');
    await expect.poll(() => down(b, 'them')).toEqual([1, 2, 3, 5]);
    await turnUp(b);
    await reload(a);
    await expect(table(a).or(a.locator('[data-golf]'))).toBeVisible();
    await expect(holeCard(a)).toHaveCount(0);
    expect(await whoseGo() === leads, 'whoever did not play the last turn leads').toBe(true);
  });

  await step('a draw without signal waits, shows nothing, and goes out once', async () => {
    const p = leads;
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await p.context().setOffline(true);
    await p.waitForTimeout(500);
    await spot(p, 'stock').click();
    await expect(p.locator('[data-banner]')).toContainText('offline');
    await expect(held(p, 'mine')).toHaveCount(0);
    await shot('offline', p);
    await p.context().setOffline(false);
    await expect(held(p, 'mine')).toBeVisible();
    await expect(held(other(p), 'theirs')).toBeVisible();
  });

  await step('Call it: the table is still there to look at', async () => {
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'Call it' }).click();
    await tap(a, 'Call it');
    for (const p of [a, b]) {
      await expect(headline(p)).toBeVisible();
      await tap(p, 'Look at the board');
      await expect(grid(p, 'me')).toBeVisible();
    }
    await shot('called');
  });

  await step('how to play, with its pictures', async () => {
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'How to play' }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet.locator('[data-demo="turnUp"]')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('rules-1', a);
    for (const demo of ['turn', 'values', 'columns', 'last', 'holes']) {
      await sheet.getByRole('button', { name: /next/i }).click();
      await expect(sheet.locator(`[data-demo="${demo}"]`)).toBeVisible();
    }
    await a.waitForTimeout(400);
    await shot('rules-6', a);
    await a.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await a.waitForTimeout(500);
  });

  await step('practice at Ripple with the network off, and after a reload', async () => {
    await goto(a, '/f/table-golf?new=1&mode=solo');
    await a.getByRole('radio', { name: /Ripple/ }).click();
    await tap(a, 'Start');
    await expect(table(a, 'turn-up')).toBeVisible();
    await a.context().setOffline(true);
    await a.waitForTimeout(500);
    await turnUp(a, 1, 5);
    await expect(table(a, 'choose')).toBeVisible();
    await tap(a, 'What would the Tide do?');
    await expect(a.locator('[data-hinted]').first()).toBeVisible();
    await shot('practice-hint', a);
    await draw(a);
    await place(a);
    await expect(table(a, 'choose')).toBeVisible();
    await expect.poll(async () => (await down(a)).length).toBe(3);
    await a.context().setOffline(false);
    await a.waitForTimeout(2500);
    await reload(a);
    await expect(table(a, 'choose')).toBeVisible();
    expect(await down(a)).toHaveLength(3);
    await shot('practice', a);
  });
}
