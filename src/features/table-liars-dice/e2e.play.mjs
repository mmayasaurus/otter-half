// Two phones, three dice each. Every round is opened with "one" of a face the opener holds. That is always true, so whoever
// lifts always pays, and the match goes 3-2, 2-2, 2-1, 1-1, 1-0 whatever the dice are. On the way: a line of table talk, a
// bid taken back, a lift while the other phone is away, reloads, no signal; then practice with the network off.
export const timeout = 600;

const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tap = (p, name) => button(p, name).click();
const lobby = (p) => p.locator('[data-lobby]');
const row = (p) => lobby(p).getByRole('button', { name: /With / }).first();
const status = (p) => p.locator('[data-status]');
const caption = (p) => p.locator('[data-caption]');
const shaker = (p) => p.locator('[data-shake]');
const recap = (p, round) => p.locator(`[data-recap="${round}"]`);
const bubble = (p) => p.locator('[data-bubble]');
const lift = (p) => p.locator('[data-lift]');
const table = (p) => p.locator('[data-liars-table]');
const mine = (p) => p.locator('[data-mine] [role="group"]').first();
const theirs = (p) => p.locator('[data-theirs] [role="group"]').first();
const matchId = (p) => new URL(p.url()).searchParams.get('m');

/** My own dice, from what a screen reader is told. */
const ownDice = async (p) => (await mine(p).getAttribute('aria-label')).match(/\d/g).map(Number);
/** Every value the other cup shows. -1 is a die face down. */
const theirValues = (p) => p.locator('[data-theirs] [data-value]').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-value'))));

/** Documents of one collection as the server gives them to this partner. */
const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

const shake = async (p, n, expect) => {
  await shaker(p).click();
  await expect(mine(p)).toHaveAttribute('aria-label', /^Your dice: /);
  await expect(p.locator('[data-mine] [data-slot]')).toHaveCount(n);
  await expect(bubble(p)).not.toContainText('Shaking');
};
/** Nothing is cut off and nothing scrolls. */
const fits = async (p, expect, what) => {
  const over = await p.evaluate(() => {
    const page = document.scrollingElement;
    const inner = document.querySelector('[data-liars-table]');
    return { x: page.scrollWidth - innerWidth, y: page.scrollHeight - innerHeight, tableX: inner.scrollWidth - inner.clientWidth, tableY: inner.scrollHeight - inner.clientHeight };
  });
  for (const [side, px] of Object.entries(over)) expect(px, `${what}: cut or scrolling, ${side}`).toBeLessThanOrEqual(1);
};

/** Alone against the Tide: works the same with and without a partner. */
async function practice({ a, shot, step, expect, goto, allowErrors, log }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
  await step('five dice each fit the smallest phone', async () => {
    const size = a.viewportSize();
    await goto(a, '/f/table-liars-dice?new=1&mode=solo');
    await a.getByRole('radio', { name: /Ripple/ }).click();
    await tap(a, 'Start practice');
    const fresh = button(a, 'Start fresh'); // asked only when a practice game is still on the table
    await expect(shaker(a).or(fresh)).toBeVisible();
    if (await fresh.isVisible()) await fresh.click();
    await shake(a, 5, expect);
    await a.setViewportSize({ width: 360, height: 640 });
    await expect(a.locator('[data-picker]')).toBeVisible();
    await expect(a.locator('[data-talk]')).toHaveCount(0);
    await a.waitForTimeout(400);
    await fits(a, expect, 'practice at 360 × 640');
    await shot('small', a);
    await a.setViewportSize(size);
  });

  await step('practice with the network off: the Tide answers, all the way to the end', async () => {
    await a.context().setOffline(true);
    let bids = 0;
    let lifts = 0;
    await expect(async () => {
      // one small decision after another, until the result card
      if (await a.locator('[data-headline]').isVisible()) return;
      if (await shaker(a).isVisible()) await shaker(a).click({ timeout: 1000 });
      else if (await lift(a).isVisible()) {
        await lift(a).click({ timeout: 1000 });
        await lift(a).click({ timeout: 1000 });
        lifts += 1;
      } else if (await a.locator('[data-picker]').isVisible()) {
        const face = Math.max(...(await ownDice(a)));
        await a.locator(`[data-face="${face}"]`).click({ timeout: 1000 });
        await button(a, 'Make this bid').click({ timeout: 1000 });
        bids += 1;
      }
      throw new Error('still playing');
    }).toPass({ intervals: [250], timeout: 150_000 });
    log(`${bids} openings, ${lifts} lifts`);
    expect(lifts).toBeGreaterThan(0);
    await shot('practice-over', a);
    await a.context().setOffline(false);
  });

  await step('how to play, with its pictures', async () => {
    await tap(a, 'Look at the board');
    await tap(a, 'Game menu');
    await a.getByRole('menuitem', { name: 'How to play' }).click();
    const sheet = a.getByRole('dialog');
    for (const [i, title] of ['Shake and peek', 'Say how many', 'Lift the cups', 'Ones are wild'].entries()) {
      if (i) await sheet.getByRole('button', { name: /next/i }).click();
      await expect(sheet).toContainText(title);
      if (i === 0 || i === 3) {
        await a.waitForTimeout(1800);
        await shot(`rules-${i + 1}`, a);
      }
    }
  });
}

/** node scripts/play.mjs table-liars-dice --unpaired */
async function alone(kit) {
  const { a, shot, step, expect } = kit;
  await step('alone: the game says what it needs, and practice works', async () => {
    await expect(lobby(a)).toBeVisible();
    await shot('alone');
    await a.getByRole('radio', { name: 'Surge' }).click();
    await tap(a, 'Start');
    await shaker(a).click();
    await expect(mine(a)).toHaveAttribute('aria-label', /^Your dice: /);
    await shot('alone-practice');
  });
  await practice(kit);
}

export default async function (kit) {
  const { a, b, pair, shot, step, expect, reload, goto, allowErrors, log } = kit;
  if (!b) {
    await alone(kit);
    return;
  }

  const calm = await a.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pickHeld = async (p) => {
    const face = Math.max(...(await ownDice(p)));
    await p.locator(`[data-face="${face}"]`).click();
    await expect(button(p, 'Make this bid')).toBeEnabled();
    return `one ${face}`;
  };
  const open = async (p) => {
    const words = await pickHeld(p);
    await tap(p, 'Make this bid');
    await expect(bubble(p)).toContainText('You say:');
    await expect(bubble(p)).toContainText(words);
    return words;
  };
  const liftNow = async (p) => {
    await lift(p).click();
    await expect(lift(p)).toContainText('No taking it back');
    await lift(p).click();
  };
  const hiddenOn = async (p, n) => {
    await expect(p.locator('[data-theirs] [data-value]')).toHaveCount(n);
    expect(await theirValues(p)).toEqual(Array(n).fill(-1));
    await expect(theirs(p)).toHaveAttribute('aria-label', new RegExp(`cup: ${n} hidden (die|dice)$`));
  };

  await step('A sets a quick table; both shake and see three dice of their own', async () => {
    await tap(a, 'New game');
    await a.getByRole('radio', { name: /^Three dice each/ }).click();
    await shot('new-game', a);
    await tap(a, 'Set the table');
    await expect(shaker(a)).toBeVisible();
    await expect(lobby(b)).toContainText('Three dice each');
    await row(b).click();
    await expect(shaker(b)).toBeVisible();
    await shot('gate');
    for (const p of [a, b]) {
      await expect(p.locator('[data-mine]')).toHaveCount(0);
      await shake(p, 3, expect);
      await hiddenOn(p, 3);
    }
    await shot('shaken');
  });
  const id = matchId(a);
  const one = (await a.locator('[data-picker]').count()) ? a : b;
  const two = one === a ? b : a;
  log(`${one === a ? 'A' : 'B'} starts`);

  await step('the starter bids what they hold, with a straight face', async () => {
    await expect(button(one, 'Make this bid')).toBeDisabled();
    await expect(lift(one)).toHaveCount(0);
    const words = await pickHeld(one);
    await expect(one.locator('[data-talk] button')).toHaveCount(3);
    const line = one.locator('[data-talk] button').nth(1);
    const said = await line.innerText();
    await line.click();
    await expect(line).toHaveAttribute('aria-pressed', 'true');
    await fits(one, expect, 'a bid being built');
    await shot('building', one);
    await tap(one, 'Undo');
    await expect(button(one, 'Make this bid')).toBeDisabled();
    await pickHeld(one);
    await one.locator('[data-talk] button').nth(1).click();
    await tap(one, 'Make this bid');
    await expect(bubble(two)).toContainText(words);
    await expect(bubble(two)).toContainText('Do you believe it?');
    await expect(two.locator('[data-postcard]')).toContainText(said);
    await shot('bid');
  });

  await step('one tap only arms the lift; the second turns both cups up on both phones', async () => {
    const cups = new Map([[one, await ownDice(one)], [two, await ownDice(two)]]);
    await lift(two).click();
    await expect(lift(two)).toContainText('No taking it back');
    await shot('armed', two);
    await hiddenOn(one, 3);
    await hiddenOn(two, 3);
    await expect(lift(two)).toHaveAttribute('data-lift', 'resting', { timeout: 6000 }); // it lapses by itself
    await liftNow(two);
    await expect(one.locator('[data-count]').first()).toBeVisible();
    await shot('counting');
    for (const p of [one, two]) {
      await expect(recap(p, 1)).toBeVisible();
      await expect(recap(p, 1)).toContainText('The bid holds.');
      const other = p === one ? two : one;
      expect((await recap(p, 1).locator('[data-cup="mine"]').getAttribute('aria-label')).match(/\d/g).map(Number)).toEqual(cups.get(p));
      expect((await recap(p, 1).locator('[data-cup="theirs"]').getAttribute('aria-label')).match(/\d/g).map(Number)).toEqual(cups.get(other));
    }
    const verdict = await recap(one, 1).locator('[data-verdict]').innerText();
    await expect(recap(two, 1).locator('[data-verdict]')).toHaveText(verdict);
    await expect(recap(two, 1)).toContainText('You set a die aside');
    await fits(one, expect, 'the recap');
    await shot('recap');
  });

  await step('3-2: the loser opens, takes it back, and opens again while the other phone is away', async () => {
    await tap(one, 'Back');
    await expect(lobby(one)).toBeVisible();
    await shake(two, 2, expect);
    await hiddenOn(two, 3);
    await open(two);
    await tap(two, 'Take it back');
    await expect(two.locator('[data-picker]')).toBeVisible();
    await expect(bubble(two)).toContainText('Nothing said yet.');
    await open(two);
    await expect(two.locator('[data-waiting]')).toBeVisible();
    await shot('waiting', two);
  });

  await step('the recap stays although the next round is open; the bid comes after the shake', async () => {
    await expect(lobby(one)).toContainText('Your go');
    await row(one).click();
    await expect(recap(one, 1)).toBeVisible();
    await expect(shaker(one)).toBeVisible();
    await one.waitForTimeout(1500);
    await expect(recap(one, 1)).toBeVisible();
    await expect(bubble(one)).toHaveCount(0);
    await shake(one, 3, expect);
    await expect(bubble(one)).toContainText('one ');
    await hiddenOn(one, 2);
    await one.locator('[data-bubble] button').first().click();
    await expect(one.getByRole('region', { name: 'This round so far' })).toBeVisible();
    await one.keyboard.press('Escape');
    await button(one, 'What counts as higher?').click();
    await expect(one.locator('[data-steps] li')).toHaveCount(6);
    await shot('peek', one);
    await one.keyboard.press('Escape');
    await liftNow(one);
    for (const p of [one, two]) await expect(recap(p, 2)).toContainText('The bid holds.');
  });

  await step('2-2: a lift while the other one is away is told from the start when they come back', async () => {
    await shake(one, 2, expect);
    await hiddenOn(one, 2);
    await open(one);
    await tap(one, 'Back');
    await expect(lobby(one)).toBeVisible();
    await shake(two, 2, expect);
    await liftNow(two);
    await expect(recap(two, 3)).toBeVisible();
    await one.evaluate(() => {
      const seen = (window.__seen = []);
      const note = () => {
        const now = document.querySelector('[data-recap]')?.dataset.recap ?? document.querySelector('[data-stage]')?.dataset.stage ?? '';
        if (now && seen.at(-1) !== now) seen.push(now);
        requestAnimationFrame(note);
      };
      note();
    });
    await row(one).click();
    await expect(one.locator('[data-stage]')).toBeVisible();
    await shot('catch-up', one);
    await expect(recap(one, 3)).toBeVisible();
    const seen = await one.evaluate(() => window.__seen);
    log(seen.join(' '));
    expect(seen.filter((x) => /[a-z]/.test(x)).at(0)).toBe(calm ? 'verdict' : 'lift');
    expect(seen).toContain('verdict');
    expect(seen.at(-1)).toBe('3');
  });

  await step('2-1: a reload shows the recap again, and never after my bid', async () => {
    await reload(two);
    await expect(recap(two, 3)).toBeVisible();
    await shake(two, 1, expect);
    await open(two);
    await reload(two);
    await expect(two.locator('[data-mine]')).toBeVisible();
    await expect(recap(two, 3)).toHaveCount(0);
    await expect(bubble(two)).toContainText('You say:');
    await shake(one, 2, expect);
    await hiddenOn(one, 1);
  });

  await step('without signal the lift waits and the cups stay down', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await one.context().setOffline(true);
    await one.waitForTimeout(500);
    await liftNow(one);
    await expect(one.locator('[data-banner]')).toContainText('offline');
    await hiddenOn(one, 1);
    await shot('offline', one);
    await one.context().setOffline(false);
    for (const p of [one, two]) await expect(recap(p, 4)).toContainText('The bid holds.');
  });

  await step('1-1: the last die', async () => {
    await shake(one, 1, expect);
    await shake(two, 1, expect);
    await open(one);
    await expect(bubble(two)).toContainText('one ');
    await liftNow(two);
    for (const p of [one, two]) {
      await expect(p.locator('[data-headline]')).toBeVisible();
      const body = p.locator('[data-result-body]');
      for (const text of ['Dice left', 'Good lifts', 'Not one tall bid. Suspicious.', 'Tall bids', 'Wild ones rolled']) await expect(body).toContainText(text);
      expect(await body.innerText()).not.toMatch(/you lost|\bliar\b(?!.s Dice)/i);
    }
    await a.waitForTimeout(1500);
    await shot('result');
  });

  await step('one record, 8 Shells each, once', async () => {
    const paid = async () => (await docsOf(a, pair.a.token, 'core.grants')).filter((d) => JSON.stringify(d).includes(id) && d.data.shells).map((d) => d.data.shells);
    await expect.poll(async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id).length).toBe(1);
    await expect.poll(paid).toEqual([8, 8]);
    await reload(two);
    await expect(two.locator('[data-headline]')).toBeVisible();
    expect(await paid()).toEqual([8, 8]);
    await tap(two, 'Look at the board');
    await expect(recap(two, 5)).toContainText('That was your last die.');
    await expect(shaker(two)).toHaveCount(0);
    await shot('over', two);
  });

  await practice(kit);
}
