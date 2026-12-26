// Two phones: hide a fleet, throw in turns, come back later, see it live, find both fleets in the same round; then a second
// match where both anchor at once, a volley waits for signal, and somebody calls it; then practice with the network off.
export const timeout = 420;

const SIZE = 8;
const MARKED = ':is([data-tb-mark="hit"], [data-tb-mark="miss"])';
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).click();
const lobby = (p) => p.locator('[data-lobby]');
const status = (p) => p.locator('[data-status]');
const caption = (p) => p.locator('[data-caption]');
const face = (p, name) => p.locator(`[data-face="${name}"][data-live="true"]`);
const chart = (p, whose) => p.locator(`[data-waters="${whose}"]`);
const marks = (p, whose, kind) => chart(p, whose).locator(`[data-tb-mark="${kind}"]`);
const matchId = (p) => new URL(p.url()).searchParams.get('m');
const nameOf = (p) => p.locator('[data-side="me"] .truncate').first().innerText();
const cellsOf = ([len, at, dir]) => Array.from({ length: len }, (_, k) => at + k * (dir ? SIZE : 1));
const boats = (p, whose = 'mine') =>
  chart(p, whose).locator('[data-boat]').evaluateAll((els) => els.map((el) => el.getAttribute('data-boat').split(',').map(Number)));

/** Documents of one collection as the server gives them to this partner. */
const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

/** A finger on a cell, wherever a boat or a pebble may lie over it. */
async function touch(p, cell) {
  const box = await p.locator(`[data-tb-cell="${cell}"]`).boundingBox();
  await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

/** node scripts/play.mjs table-sea-battle --unpaired */
async function alone({ a, shot, step, expect, allowErrors, log }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
  const thrown = chart(a, 'theirs').locator(MARKED);
  await step('alone: practice is there, and the partner part says what it needs', async () => {
    await expect(a.getByRole('radio', { name: 'Surge' })).toBeVisible();
    await shot('alone');
  });
  for (const level of ['Ripple', 'Swell', 'Surge']) {
    await step(`alone, in flight mode: ${level} answers two volleys`, async () => {
      if (await button(a, 'Start fresh').isVisible()) {
        await tap(a, 'Start fresh');
        await a.getByRole('dialog').getByRole('button', { name: 'Start fresh' }).click();
      }
      await a.getByRole('radio', { name: level }).click();
      await tap(a, 'Start');
      await expect(face(a, 'anchor')).toBeVisible();
      await a.context().setOffline(true);
      await tap(a, 'Drop anchor');
      await expect(face(a, 'aim')).toBeVisible();
      for (const [i, cells] of [[18, 28, 38], [9, 27, 45]].entries()) {
        await a.waitForTimeout(260);
        for (const cell of cells) await touch(a, cell);
        const t = Date.now();
        await button(a, /^Fire/).click();
        await expect(thrown).toHaveCount(3 * (i + 1));
        await expect(face(a, 'aim')).toBeVisible();
        log(`${level}: my go again after ${Date.now() - t} ms`);
      }
      await shot(level.toLowerCase());
      await a.context().setOffline(false);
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
      const inside = view.firstElementChild.getBoundingClientRect();
      const box = view.getBoundingClientRect();
      return { x: el.scrollWidth - innerWidth, y: el.scrollHeight - innerHeight, top: box.top - inside.top, bottom: inside.bottom - box.bottom };
    });
    for (const [side, px] of Object.entries(over)) expect(px, `the screen is cut or scrolls: ${side}`).toBeLessThanOrEqual(1);
  };
  const row = (p) => lobby(p).getByRole('button', { name: /With / }).first();
  const aim = async (p, cells) => {
    await expect(face(p, 'aim')).toBeVisible();
    await p.waitForTimeout(260); // the chart slides in
    for (const [i, cell] of cells.entries()) {
      await touch(p, cell);
      await expect(marks(p, 'theirs', 'ghost')).toHaveCount(i + 1);
    }
  };
  const fire = async (p) => {
    await expect(button(p, /^Fire/)).toBeEnabled();
    await button(p, /^Fire/).click();
  };
  /** Writes down every frame that differs: which chart, how many hits on it, and what the caption says. */
  const record = (p) => p.evaluate(() => {
    const seen = (window.__seen = []);
    const told = (window.__told = []);
    const note = () => {
      const el = document.querySelector('[data-waters]');
      const now = el ? `${el.dataset.waters}:${el.querySelectorAll('[data-tb-mark="hit"]').length}` : '';
      if (now && seen.at(-1) !== now) seen.push(now);
      const line = document.querySelector('[data-caption]')?.textContent ?? '';
      if (line && told.at(-1) !== line) told.push(line);
      requestAnimationFrame(note);
    };
    note();
  });
  const recorded = (p) => p.evaluate(() => ({ seen: window.__seen, told: window.__told }));
  const hitsShown = (seen) => seen.filter((x) => x.startsWith('mine:')).map((x) => Number(x.slice(5)));
  /** What has landed on this phone's own waters, once the show is over and it is its go. */
  const landed = async (p, count) => {
    await expect(face(p, 'aim')).toBeVisible();
    await p.getByRole('radio', { name: 'My waters' }).click();
    await expect(chart(p, 'mine').locator(MARKED)).toHaveCount(count);
    await p.getByRole('radio', { name: /waters/ }).first().click();
    await expect(face(p, 'aim')).toBeVisible();
  };
  const settled = (p) => expect(p.locator('[data-fx]')).toHaveCount(0);

  await step('A gets a fleet that is ready, and rearranges it by taps', async () => {
    await tap(a, 'New game');
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await expect(face(a, 'anchor')).toBeVisible();
    await expect(button(a, 'Drop anchor')).toBeEnabled();
    const dealt = await boats(a);
    expect(dealt.map(([len]) => len)).toEqual([4, 3, 3, 2, 2]);
    await tap(a, 'Shuffle');
    await expect.poll(async () => JSON.stringify(await boats(a))).not.toBe(JSON.stringify(dealt));
    // the last skiff goes to the first free pair of cells along a row, then turns if it can
    const before = await boats(a);
    const taken = new Set(before.slice(0, 4).flatMap(cellsOf));
    const skiff = before[4];
    const steps = skiff[2] ? SIZE : 1;
    const spot = Array.from({ length: 48 }, (_, c) => c).find((c) => c % SIZE < 7 && ![c, c + steps].some((x) => taken.has(x)) && !cellsOf(skiff).includes(c));
    await touch(a, skiff[1]);
    await expect(a.locator('[data-selected-boat]')).toHaveCount(1);
    await touch(a, spot);
    await expect.poll(async () => (await boats(a))[4]).toEqual([2, spot, skiff[2]]);
    await fits(a);
    await shot('anchor', a);
  });

  await step('A drags a boat; dropping it on another sends it home', async () => {
    const before = await boats(a);
    const drag = async (from, to) => {
      const [x, y] = await Promise.all([from, to].map(async (c) => {
        const box = await a.locator(`[data-tb-cell="${c}"]`).boundingBox();
        return [box.x + box.width / 2, box.y + box.height / 2];
      }));
      await a.mouse.move(...x);
      await a.mouse.down();
      await a.mouse.move((x[0] + y[0]) / 2, (x[1] + y[1]) / 2, { steps: 4 });
      await a.mouse.move(...y, { steps: 4 });
    };
    await drag(before[4][1], before[0][1]);
    await expect(a.locator('[data-landing]')).toHaveCount(1);
    await shot('dragging', a);
    await a.mouse.up();
    await expect(a.locator('[data-landing]')).toHaveCount(0);
    const after = await boats(a);
    const all = after.flatMap(cellsOf);
    expect(new Set(all).size).toBe(14); // home again, or slid to a free place: never on top of another
    const taken = new Set(after.slice(0, 4).flatMap(cellsOf));
    const stepSize = after[4][2] ? SIZE : 1;
    const free = Array.from({ length: 48 }, (_, c) => 47 - c).find((c) => c % SIZE < 7 && ![c, c + stepSize].some((x) => taken.has(x)) && !cellsOf(after[4]).includes(c));
    await drag(after[4][1], free);
    await a.mouse.up();
    await expect.poll(async () => (await boats(a))[4]).toEqual([2, free, after[4][2]]);
    // moving about commits nothing
    await expect(button(a, 'Drop anchor')).toBeEnabled();
    await expect(face(a, 'anchor')).toBeVisible();
  });

  let fleetA;
  let namesA;
  await step('A drops anchor; B is told, and sees nothing of the fleet', async () => {
    fleetA = await boats(a);
    await tap(a, 'Drop anchor');
    await expect(a.locator('[data-face="waiting"]')).toBeVisible();
    expect(await boats(a)).toEqual(fleetA);
    namesA = await a.locator('[data-names] span').allInnerTexts();
    expect(new Set(namesA).size).toBe(5);
    await shot('waiting', a);
    await expect(lobby(b)).toContainText('Your go');
    await row(b).click();
    await expect(face(b, 'anchor')).toBeVisible();
    await expect(b.locator('[data-top]')).toContainText('fleet is anchored. Take your time.');
    expect(await boats(b)).not.toEqual(fleetA);
    const html = await b.content();
    for (const name of namesA) expect(html).not.toContain(name.replace(/'/g, '&#39;'));
  });

  await step('B anchors by keyboard', async () => {
    const [first] = await boats(b);
    const cell = b.locator(`[data-tb-cell="${first[1]}"]`);
    await cell.focus();
    await b.keyboard.press('Enter');
    await expect(b.locator('[data-selected-boat]')).toHaveCount(1);
    await b.keyboard.press('r');
    const turned = (await boats(b))[0];
    if (turned[2] === first[2]) await expect(caption(b)).toContainText('No room to turn here');
    await tap(b, 'Drop anchor');
    await expect(b.locator('[data-face]')).not.toHaveAttribute('data-face', 'anchor');
  });

  const fleets = new Map([[a, fleetA], [b, null]]);
  const id = matchId(a);
  // whoever starts is `one`
  await expect(a.locator('[data-face="aim"], [data-face="watch"]')).toBeVisible();
  await a.waitForTimeout(1500);
  const one = (await face(a, 'aim').count()) ? a : b;
  const two = one === a ? b : a;
  await b.getByRole('radio', { name: /My waters/ }).click();
  fleets.set(b, await boats(b));
  await b.getByRole('radio', { name: /waters/ }).first().click();
  const plan = (p) => {
    const cells = fleets.get(p === a ? b : a).flatMap(cellsOf);
    const spare = Array.from({ length: 64 }, (_, c) => c).find((c) => !cells.includes(c));
    return [0, 3, 6, 9, 12].map((i) => cells.slice(i, i + 3)).map((v) => (v.length < 3 ? [...v, spare] : v));
  };
  const plans = new Map([[one, plan(one)], [two, plan(two)]]);

  await step('three pebbles or nothing: picking one up leaves the others', async () => {
    await tap(two, 'Back'); // the other phone is put away
    await expect(lobby(two)).toBeVisible();
    const [x, y, z] = plans.get(one)[0];
    await aim(one, [x, y]);
    await expect(button(one, /^Fire/)).toBeDisabled();
    await touch(one, z);
    await expect(button(one, /^Fire/)).toBeEnabled();
    await expect(button(one, /^Fire/)).toContainText("Can't be taken back");
    await touch(one, y);
    await expect(marks(one, 'theirs', 'ghost')).toHaveCount(2);
    await expect(button(one, /^Fire/)).toBeDisabled();
    await touch(one, y);
    await fits(one);
    await shot('aim', one);
    await tap(one, 'Undo');
    await expect(marks(one, 'theirs', 'ghost')).toHaveCount(0);
  });

  await step('the results come at once, although nobody is there', async () => {
    await aim(one, plans.get(one)[0]);
    await fire(one);
    await expect(marks(one, 'theirs', 'hit')).toHaveCount(3);
    await expect(caption(one)).not.toHaveText('');
    await expect(button(one, 'Undo')).toHaveCount(0);
    await expect(button(one, 'Take it back')).toHaveCount(0);
    await settled(one);
    await shot('three-results', one);
    // only the ketch's first three spaces so far: no boat is drawn, no name is said
    expect(await boats(one, 'theirs')).toEqual([]);
    for (const text of await one.locator('[data-waters="theirs"] [data-tb-cell]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))) {
      expect(text).toMatch(/^[a-h][1-8](, (fog|splash|miss|hit|clear water))+$/);
    }
  });

  await step('later: the pebbles land one by one on My waters, then it is my go', async () => {
    await record(two);
    await row(two).click();
    await expect(chart(two, 'mine').or(face(two, 'aim'))).toBeVisible();
    await shot('incoming', two);
    await expect(face(two, 'aim')).toBeVisible();
    const { seen, told } = await recorded(two);
    log(seen.join('  '));
    const steps = hitsShown(seen);
    if (steps.length) {
      expect(steps).toEqual([0, 1, 2, 3].slice(4 - steps.length)); // nothing skipped, nothing twice
      expect(steps.at(-1)).toBe(3);
    } else {
      // the shell waits a little over a second for the history, then tells the volley in words instead of showing it
      log('NOT SHOWN: the history was too slow, so the shell told it in words');
      expect(told.join(' ')).toContain('While you were away');
    }
    expect(seen.at(-1)).toBe('theirs:0');
    await landed(two, 3);
  });

  await step('a volley appears on the other phone while both are here', async () => {
    await record(one);
    await aim(two, plans.get(two)[0]);
    await fire(two);
    await expect(face(one, 'aim')).toBeVisible();
    const { seen } = await recorded(one);
    log(seen.join('  '));
    expect(hitsShown(seen)).toEqual([0, 1, 2, 3]); // live needs no history: always one pebble after the other
    await landed(one, 3);
    await expect(marks(one, 'theirs', 'hit')).toHaveCount(3);
  });

  await step('the first boat is found, and both learn its name', async () => {
    await aim(one, plans.get(one)[1]);
    await fire(one);
    await expect(one.locator('[data-banner-note]')).toContainText('a ketch');
    const said = (await one.locator('[data-banner-note]').innerText()).replace(/^The |, a ketch$/g, '');
    await shot('found');
    await expect(face(two, 'aim')).toBeVisible();
    expect(await boats(one, 'theirs')).toHaveLength(1);
    await two.getByRole('radio', { name: 'My waters' }).click();
    await two.locator('[data-strip] button').first().click();
    await expect(caption(two)).toContainText(said);
    await expect(caption(two)).toContainText('Found, and resting on the sand.');
    await shot('my-waters', two);
    await two.getByRole('radio', { name: /waters/ }).first().click();
  });

  await step('a reload keeps the match and the marks', async () => {
    await reload(two);
    await expect(face(two, 'aim')).toBeVisible();
    await expect(marks(two, 'theirs', 'hit')).toHaveCount(3);
    await aim(two, plans.get(two)[1]);
    await fire(two);
    await expect(face(one, 'aim')).toBeVisible();
  });

  await step('the starter finds the fleet, and the other one has a last reply', async () => {
    for (const i of [2, 3]) {
      for (const p of [one, two]) {
        await aim(p, plans.get(p)[i]);
        await fire(p);
        await expect(face(p === one ? two : one, 'aim')).toBeVisible();
      }
    }
    await aim(one, plans.get(one)[4]);
    await fire(one);
    await expect(face(two, 'aim')).toBeVisible();
    await expect(caption(one)).toContainText('has one last reply');
    await expect(two.locator('[data-pebbles]')).toContainText('One last reply');
    await settled(one);
    await shot('last-reply');
    await aim(two, plans.get(two)[4]);
    await fire(two);
  });

  await step('both fleets found: a draw on both phones, 8 Shells each, still so after a reload', async () => {
    const headline = (p) => p.locator('[data-headline]');
    for (const p of [a, b]) {
      await expect(headline(p)).toBeVisible();
      const body = p.locator('[data-result-body]');
      await expect(body.locator('table').first()).toContainText('Boats found');
      await expect(body).toContainText('14 of 15');
      await expect(body).toContainText('Both fleets found in the very same round');
    }
    const words = await headline(a).innerText();
    await expect(headline(b)).toHaveText(words);
    await a.waitForTimeout(1500);
    await shot('result');
    const wallet = async () => JSON.stringify((await docsOf(a, pair.a.token, 'core.wallet')).map((d) => [d.id, d.data]));
    const records = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await records()).length).toBe(1);
    // the payout itself: one paid grant a head for this match, 8 Shells each
    const paid = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes(id) && d.data.shells).map((d) => d.data.shells);
    await expect.poll(paid).toEqual([8, 8]);
    const before = await wallet();
    log(JSON.stringify((await records())[0].data));
    log(before);
    await reload(b);
    await expect(headline(b)).toHaveText(words);
    expect(await wallet()).toBe(before);
    expect(await paid()).toEqual([8, 8]);
    await tap(b, 'Look at the board');
    await expect(b.locator('[data-names] span')).toHaveCount(5);
    await b.getByRole('radio', { name: /waters/ }).first().click();
    expect((await boats(b, 'theirs')).length).toBe(5);
    await shot('over', b);
  });

  await step('a second match: both drop anchor at the same moment', async () => {
    await goto(a, '/f/table-sea-battle?new=1&mode=partner');
    await tap(a, 'Set the table');
    await expect(face(a, 'anchor')).toBeVisible();
    const next = matchId(a);
    expect(next).not.toBe(id);
    await goto(b, `/f/table-sea-battle?m=${next}`);
    await expect(face(b, 'anchor')).toBeVisible();
    const own = await Promise.all([boats(a), boats(b)]);
    await Promise.all([tap(a, 'Drop anchor'), tap(b, 'Drop anchor')]);
    for (const [i, p] of [a, b].entries()) {
      await expect(p.locator('[data-face="aim"], [data-face="watch"]')).toBeVisible();
      await p.getByRole('radio', { name: 'My waters' }).click();
      expect(await boats(p)).toEqual(own[i]);
      await p.getByRole('radio', { name: /waters/ }).first().click();
    }
  });

  await step('a volley without signal waits, shows no result, and goes out once', async () => {
    const now = await expect.poll(async () => (await face(a, 'aim').count()) + (await face(b, 'aim').count())).toBeGreaterThan(0).then(async () => ((await face(a, 'aim').count()) ? a : b));
    const rest = now === a ? b : a;
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await now.context().setOffline(true);
    await now.waitForTimeout(500);
    await aim(now, [27, 36, 45]);
    await fire(now);
    await expect(now.locator('[data-banner]')).toContainText('offline');
    await expect(marks(now, 'theirs', 'ghost')).toHaveCount(3);
    await expect(now.locator('[data-tb-mark="hit"], [data-tb-mark="miss"]')).toHaveCount(0);
    await shot('offline', now);
    await now.context().setOffline(false);
    await expect(now.locator('[data-waters="theirs"] :is([data-tb-mark="hit"], [data-tb-mark="miss"])')).toHaveCount(3);
    await landed(rest, 3);
  });

  await step('Call it: both charts can be opened, boats and names and all', async () => {
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'Call it' }).click();
    await tap(a, 'Call it');
    for (const p of [a, b]) {
      await expect(p.locator('[data-headline]')).toBeVisible();
      await tap(p, 'Look at the board');
      await p.getByRole('radio', { name: /waters/ }).first().click();
      await expect(chart(p, 'theirs').locator('[data-boat]')).toHaveCount(5);
      await expect(p.locator('[data-names] span')).toHaveCount(5);
    }
    await shot('called');
  });

  await step('how to play, with its pictures', async () => {
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'How to play' }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet).toContainText('Two coves, one fog');
    await a.waitForTimeout(500);
    await shot('rules-1', a);
    await sheet.getByRole('button', { name: /next/i }).click();
    await sheet.getByRole('button', { name: /next/i }).click();
    await expect(sheet).toContainText('Finding a boat');
    await a.waitForTimeout(400);
    await shot('rules-3', a);
    await a.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await a.waitForTimeout(500); // the sheet takes its own step back in the history
  });

  await step('practice at Ripple with the network off, and after a reload', async () => {
    await goto(a, '/f/table-sea-battle?new=1&mode=solo');
    await a.getByRole('radio', { name: /Ripple/ }).click();
    await shot('practice-new', a);
    await tap(a, 'Start practice');
    await expect(face(a, 'anchor')).toBeVisible();
    await a.context().setOffline(true);
    await a.waitForTimeout(500);
    await tap(a, 'Drop anchor');
    await expect(face(a, 'aim')).toBeVisible();
    await tap(a, 'What would the Tide do?');
    await expect(marks(a, 'theirs', 'hint')).toHaveCount(3);
    await aim(a, [18, 28, 38]);
    await shot('practice', a);
    // the Tide may have started
    await a.getByRole('radio', { name: 'My waters' }).click();
    const had = await chart(a, 'mine').locator(MARKED).count();
    await a.getByRole('radio', { name: /waters/ }).first().click();
    await expect(marks(a, 'theirs', 'ghost')).toHaveCount(3);
    await fire(a);
    await expect(chart(a, 'theirs').locator(MARKED)).toHaveCount(3);
    await landed(a, had + 3);
    await a.context().setOffline(false);
    await a.waitForTimeout(2500);
    await reload(a);
    await expect(face(a, 'aim')).toBeVisible();
    await expect(chart(a, 'theirs').locator(MARKED)).toHaveCount(3);
  });
}
