// Two phones: a whole Hyper match with stepping back, Undo, a reload in the middle of a turn and a roll without a connection;
// the same card on both; a Classic match apart with one notice, a take-back and Catch-up; the rules; and the Tide offline.
// The dice are random, so everything branches on what the table shows and compares the phones with each other.
export const timeout = 800;

const APP = '/f/table-backgammon';
const WAIT = 30_000;

const button = (p, name) => p.getByRole('button', { name, exact: true });
const press = (p, name) => button(p, name).click();
const text = (p, name) => p.locator(`[data-${name}]`);
const lobby = (p) => p.locator('[data-lobby]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');
const table = (p) => p.getByTestId('bg');
const rollButton = (p) => p.getByRole('button', { name: /^Roll\. / });
/** What this phone shows, in the numbering of the seats, so that both can be compared as they are. */
const stateOf = (p) => table(p).evaluate((el) => {
  const { phase, turn, pips, off } = el.dataset;
  return { phase, turn, pips, off };
});
const movable = (p) => p.locator('button[data-tb-cell][aria-label$="can move"], button[data-tb-cell][aria-label$="comes in first"]');
/** Every place by its own drawing position: "left,top" → label. */
const places = (p) => p.locator('button[data-tb-cell]').evaluateAll((all) => Object.fromEntries(all.map((el) => [`${el.style.left},${el.style.top}`, el.getAttribute('aria-label')])));

export default async function ({ a, b, step, shot, expect, goto, reload, allowErrors, log }) {
  const both = [a, b];
  const myGo = (p) => expect(text(p, 'status')).toHaveText('Your go', { timeout: WAIT });
  const pips = async (p) => (await stateOf(p)).pips;
  const agree = async () => {
    await expect.poll(async () => JSON.stringify(await stateOf(a)) === JSON.stringify(await stateOf(b)), { timeout: WAIT }).toBe(true);
    return stateOf(a);
  };
  const over = (p) => text(p, 'headline').isVisible();
  /** The phone that has the go, or null when the match is over. */
  const mover = async () => {
    let found = null;
    await expect.poll(async () => {
      for (const p of both) {
        if (await over(p)) return true;
        const go = /^Your go$/.test((await text(p, 'status').innerText().catch(() => '')).trim());
        if (go && ((await rollButton(p).isVisible()) || (await movable(p).count()) || (await button(p, 'End turn').isEnabled().catch(() => false)))) {
          found = p;
          return true;
        }
      }
      return false;
    }, { timeout: 60_000 }).toBe(true);
    return found;
  };
  const seen = new Set();
  const once = async (name, p) => {
    if (seen.has(name)) return;
    seen.add(name);
    await shot(name, p);
  };
  /** Taps the first checker that can move until End turn lights up, and ends the turn. */
  const spend = async (p) => {
    const before = await stateOf(p);
    for (let i = 0; i < 12; i++) {
      if (await button(p, 'End turn').isEnabled()) break;
      if (await p.locator('button[aria-label$="comes in first"]').count()) await once('bar', p);
      const was = await pips(p);
      await movable(p).first().click();
      await expect.poll(() => pips(p), { timeout: WAIT }).not.toBe(was);
      await once('mid-turn', p);
    }
    await expect(button(p, 'End turn')).toBeEnabled();
    await press(p, 'End turn');
    await expect.poll(async () => (await over(p)) || (await stateOf(p)).turn !== before.turn, { timeout: WAIT }).toBe(true);
  };
  /** Rolls if that is what is asked for. True when there is something left for me to play. */
  const roll = async (p) => {
    if (!(await rollButton(p).isVisible())) return true;
    const { turn } = await stateOf(p);
    await rollButton(p).click();
    await expect.poll(async () => {
      const now = await stateOf(p);
      return now.phase !== 'roll' || now.turn !== turn || (await over(p));
    }, { timeout: WAIT }).toBe(true);
    // a roll with a single play is played by the table: give that commit the time to arrive
    await p.waitForTimeout(900);
    const now = await stateOf(p);
    return now.turn === turn && now.phase === 'move' && (await movable(p).count()) > 0;
  };

  let id;

  await step('A sets up a Hyper match, and both phones tell the same opening', async () => {
    await press(a, 'New game');
    await a.getByRole('radio', { name: /^Hyper/ }).click();
    await expect(a.getByText('Who starts')).toHaveCount(0);
    await shot('new-game', a);
    await press(a, 'Set the table');
    await expect(table(a)).toBeVisible({ timeout: WAIT });
    id = matchId(a);
    await goto(b, `${APP}?m=${id}`);
    await expect(table(b)).toBeVisible({ timeout: WAIT });
    for (const p of both) expect(await pips(p)).toBe('69,69');
    const line = await a.locator('[data-bg-opening]').innerText();
    expect(line).toMatch(/Opening roll: .+ \d, .+ \d\. .+ starts with both\.$/);
    await expect(b.locator('[data-bg-opening]')).toHaveText(line);
    for (const p of both) await expect(rollButton(p)).toHaveCount(0);
    await shot('opening');
    // everyone sees their own home at the bottom right: the same picture from both chairs, before anybody has moved
    const strip = (all) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.replace(/, can move$/, '').replace(/\d of (?!yours).*?'s/, 'theirs').replace(/^(?!Your).*shelf/, 'their shelf')]));
    expect(strip(await places(a))).toEqual(strip(await places(b)));
  });

  await step('a used die steps back one, Undo takes everything back, End turn waits for a finished turn', async () => {
    const p = await mover();
    const start = await pips(p);
    await expect(button(p, 'End turn')).toBeDisabled();
    await movable(p).first().click();
    await expect.poll(() => pips(p)).not.toBe(start);
    const one = await pips(p);
    await once('mid-turn', p);
    if (await button(p, 'End turn').isDisabled()) {
      await movable(p).first().click();
      await expect.poll(() => pips(p)).not.toBe(one);
      await expect(button(p, 'End turn')).toBeEnabled();
      await p.locator('[data-bg-die="used"]').last().click();
      await expect.poll(() => pips(p)).not.toBe(start);
      await expect(button(p, 'End turn')).toBeDisabled();
      while (await button(p, 'End turn').isDisabled()) {
        const was = await pips(p);
        await movable(p).first().click();
        await expect.poll(() => pips(p)).not.toBe(was);
      }
    }
    await press(p, 'Undo');
    await expect.poll(() => pips(p)).toBe(start);
    await expect(button(p, 'End turn')).toBeDisabled();
    const q = p === a ? b : a;
    expect(await pips(q)).toBe(start); // none of that left this phone
    await spend(p);
    await agree();
  });

  await step('they play to the end, with a reload in the middle of a turn and a roll without signal', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    let offline = false;
    let reloaded = false;
    for (let n = 0; n < 200; n++) {
      const p = await mover();
      if (!p) break;
      if (!offline && (await rollButton(p).isVisible())) {
        offline = true;
        const before = await stateOf(p);
        await p.context().setOffline(true);
        await expect(async () => {
          await rollButton(p).click();
          await expect(text(p, 'caption')).toContainText('The dice will wait right here', { timeout: 800 });
        }).toPass({ timeout: WAIT });
        await shot('no-signal', p);
        expect(await stateOf(p)).toEqual(before);
        await p.context().setOffline(false);
        await expect(async () => {
          await rollButton(p).click({ timeout: 2000 });
          await expect(rollButton(p)).toHaveCount(0, { timeout: 2000 });
        }).toPass({ timeout: WAIT });
        await p.waitForTimeout(1500);
        continue;
      }
      if (!(await roll(p))) continue;
      if (!reloaded && n > 1) {
        reloaded = true;
        const dice = await p.locator('[data-bg-dice]').getAttribute('data-bg-dice');
        const before = await stateOf(p);
        await movable(p).first().click();
        await reload(p);
        await myGo(p);
        await expect(text(p, 'caption')).toContainText('Your roll is still here', { timeout: WAIT });
        await expect(p.locator('[data-bg-dice]')).toHaveAttribute('data-bg-dice', dice);
        expect(await stateOf(p)).toEqual(before);
        await shot('still-here', p);
      }
      await spend(p);
      if (!(await over(p))) await agree();
      if (n === 5) await shot('later');
    }
    log(`offline roll tried: ${offline}, reload tried: ${reloaded}`);
    for (const p of both) await expect(text(p, 'headline')).toBeVisible({ timeout: WAIT });
  });

  await step('the same card on both phones', async () => {
    const words = await text(a, 'headline').innerText();
    await expect(text(b, 'headline')).toHaveText(words);
    const [one, two] = await Promise.all(both.map((p) => text(p, 'result-body').innerText()));
    for (const label of ['Checkers home', 'Pips left', 'Checkers sent back', 'Size of the win', 'Turns with no move']) {
      expect(one).toContain(label);
      expect(two).toContain(label);
    }
    // every row says the same on both phones, each with its own column first
    const rows = (p) => text(p, 'result-body').locator('tr').evaluateAll((all) => all.map((tr) => [...tr.children].map((c) => c.textContent.trim())).filter((r) => r.length === 3));
    const [mine, theirs] = [await rows(a), await rows(b)];
    expect(mine.length).toBeGreaterThan(5);
    expect(theirs.map(([label, x, y]) => [label, y, x])).toEqual(mine);
    log(mine.map((r) => r.join(' | ')).join(' / '));
    await a.waitForTimeout(1500);
    await shot('result');
    for (const p of both) await p.getByText('Turns with no move').scrollIntoViewIfNeeded();
    await a.waitForTimeout(400);
    await shot('luck');
  });

  await step('a Classic match apart: one notice, a take-back with the same dice, and Catch-up', async () => {
    await goto(b, '/');
    await goto(a, `${APP}?new=1&mode=partner`);
    await a.getByRole('radio', { name: /^Classic/ }).click();
    await press(a, 'Set the table');
    await expect(table(a)).toBeVisible({ timeout: WAIT });
    await expect.poll(() => matchId(a)).not.toBe(id);
    id = matchId(a);
    expect(await pips(a)).toBe('167,167');
    let [one, two] = both;
    if (!(await movable(a).count())) {
      await goto(b, `${APP}?m=${id}`);
      await myGo(b);
      await goto(a, '/');
      [one, two] = [b, a];
    }
    await expect(one.locator('[data-side="other"] button')).not.toHaveAttribute('aria-label', /here now/, { timeout: 60_000 });
    const start = await stateOf(one);
    const dice = await one.locator('[data-bg-dice]').getAttribute('data-bg-dice');
    await spend(one);
    await press(one, 'Take it back');
    await expect.poll(() => stateOf(one), { timeout: WAIT }).toEqual(start);
    await expect(one.locator('[data-bg-dice]')).toHaveAttribute('data-bg-dice', dice);
    await spend(one);
    const after = await pips(one);
    await goto(two, '/inbox');
    await expect(two.getByText('Your turn in Backgammon')).toHaveCount(1, { timeout: WAIT });
    await goto(two, APP);
    await expect(lobby(two)).toContainText('Your go', { timeout: WAIT });
    await shot('lobby', two);
    await lobby(two).getByRole('button', { name: /With / }).first().click();
    await expect(text(two, 'catchup')).toBeVisible({ timeout: WAIT }).then(() => shot('catch-up', two), () => log('the catch-up was over before it could be seen'));
    await myGo(two);
    expect(await pips(two)).toBe(after);
    await expect(rollButton(two)).toBeVisible();
    await shot('roll', two);
    await rollButton(two).click();
    await two.waitForTimeout(1600);
    await shot('rolled', two);
  });

  await step('how to play', async () => {
    await press(b, 'Game menu');
    await b.getByRole('menuitem', { name: 'How to play' }).click();
    for (let i = 1; i <= 5; i++) {
      await b.waitForTimeout(400);
      await shot(`rules-${i}`, b);
      if (i < 5) await press(b, 'Next');
    }
    await press(b, 'Got it');
  });

  await step('the Tide without a connection, by keyboard alone', async () => {
    await goto(a, APP);
    await press(a, 'Start');
    await expect(table(a)).toBeVisible({ timeout: WAIT });
    await a.context().setOffline(true);
    const key = async (target) => {
      await target.focus();
      await a.keyboard.press('Enter');
    };
    let asked = false;
    for (let turns = 0; turns < 3 || (!asked && turns < 8); turns++) {
      await myGo(a);
      const { turn } = await stateOf(a);
      if (await rollButton(a).isVisible()) await key(rollButton(a));
      await a.waitForTimeout(1500);
      if ((await stateOf(a)).turn === turn && (await movable(a).count())) {
        if (!asked) {
          asked = true;
          await press(a, 'What would the Tide do?');
          await expect(text(a, 'caption')).toContainText('The Tide would play', { timeout: WAIT });
          await shot('hint', a);
        }
        for (let i = 0; i < 4 && (await button(a, 'End turn').isDisabled()); i++) {
          const was = await pips(a);
          await key(movable(a).first());
          await expect.poll(() => pips(a)).not.toBe(was);
        }
        await key(button(a, 'End turn'));
      }
      // the Tide may answer before this looks
      await expect(text(a, 'status')).not.toHaveText('Your go', { timeout: 3000 }).catch(() => undefined);
    }
    await myGo(a);
    await shot('solo', a);
    await a.context().setOffline(false);
  });
}
