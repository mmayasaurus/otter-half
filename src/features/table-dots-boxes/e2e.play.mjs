// Two phones and one small pool: the whole of golden game G2, first apart (notice, Catch-up, a scooped run taken back and
// played again), then together, with a dropped connection in the middle of a run. After that every line of Classic at
// 360 px, a game against the Tide in flight mode, and the rules pages.
export const timeout = 480;

const button = (p, name) => p.getByRole('button', { name, exact: true });
const edge = (p, id) => p.locator(`button[data-tb-edge="${id}"]`);
const status = (p) => p.locator('[data-status]');
const caption = (p) => p.locator('[data-caption]');
const scoop = (p) => p.locator('[data-scoop]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** What a phone draws: who owns each pool ('--0-1…'), and every drawn line with its side. */
const dots = (p) => p.locator('[data-dots]');
const board = (p) => dots(p).evaluate((el) =>
  [el.getAttribute('data-dots'), ...[...el.querySelectorAll('[data-tb-line]')].map((l) => `${l.getAttribute('data-tb-line')}=${l.getAttribute('data-tb-side')}`).sort(),
    ...[...el.querySelectorAll('[data-resident]')].map((r) => r.getAttribute('data-resident'))].join(' '));

// The first twelve lines of G2 change seats every time; nobody claims anything.
const OPENING = 'h:2:1 h:1:2 h:0:2 h:3:2 h:0:1 v:0:1 h:2:2 v:2:1 h:3:0 h:1:0 h:2:0 v:1:0'.split(' ');

export default async function ({ a, b, pair, shot, step, expect, reload, goto, open, allowErrors }) {
  const nameOf = (p) => (p === a ? pair.a.name : pair.b.name);
  const which = (p) => ({ only: p === a ? 'a' : 'b' });
  const pools = (p, text) => expect(dots(p)).toHaveAttribute('data-dots', text);
  const left = (p, n) => expect(p.locator('[data-lines-left]')).toHaveAttribute('data-lines-left', String(n));
  /** My go, and the last line has been drawn to its end: until then the shell lets taps go by. */
  const myGo = async (p) => {
    await expect(status(p)).toContainText('Your go');
    await expect(dots(p)).toHaveAttribute('data-go', 'true');
  };
  const agree = () => expect.poll(async () => (await board(a)) === (await board(b))).toBe(true);
  const play = async (p) => {
    if (await button(p, 'Play').isVisible()) await button(p, 'Play').click();
  };
  /** Draws a line, however this phone wants it confirmed, and waits until both phones show the same sand. */
  const draw = async (p, id, n) => {
    await myGo(p);
    await edge(p, id).click();
    await play(p);
    for (const phone of [a, b]) await left(phone, n);
    await agree();
  };
  const newMatch = async (p, preset) => {
    await button(p, 'New game').click();
    await p.getByRole('radio', { name: new RegExp(`^${preset}`) }).click();
    await shot(`new-${preset.split(' ')[0].toLowerCase()}`, which(p));
    await button(p, 'Set the table').click();
    await expect(dots(p)).toBeVisible();
  };

  let one;
  let two;
  let id;
  await step('A starts Small pool while B is elsewhere', async () => {
    await goto(b, '/');
    await shot('lobby', { only: 'a' });
    await newMatch(a, 'Small pool');
    id = matchId(a);
    await expect(status(a)).not.toHaveText('');
    const mine = (await status(a).innerText()).includes('Your go');
    [one, two] = mine ? [a, b] : [b, a];
    if (!mine) {
      await goto(a, '/');
      await open(b, `/?m=${id}`);
    }
    await myGo(one);
    await left(one, 24);
    await pools(one, '---------');
  });

  await step('apart: a tap only previews, a second look costs nothing, Play sends it', async () => {
    await edge(one, 'v:1:1').click();
    await expect(one.locator('[data-tb-ghost-edge="v:1:1"]')).toHaveCount(1);
    await edge(one, OPENING[0]).click();
    await expect(one.locator('[data-tb-ghost-edge]')).toHaveAttribute('data-tb-ghost-edge', OPENING[0]);
    await left(one, 24);
    await shot('ghost', which(one));
    await button(one, 'Undo').click();
    await expect(one.locator('[data-tb-ghost-edge]')).toHaveCount(0);
    await edge(one, OPENING[0]).click();
    await button(one, 'Play').click();
    await left(one, 23);
  });

  await step('the other phone has one notice, opens the match from it and keeps it over a reload', async () => {
    await goto(two, '/inbox');
    const notice = two.getByText('Your turn in Dots and Boxes');
    await expect(notice).toHaveCount(1);
    await notice.click();
    await left(two, 23);
    await myGo(two);
    await reload(two);
    await left(two, 23);
    await myGo(two);
    await agree();
    await edge(two, OPENING[0]).click();
    await expect(caption(two)).toContainText('That line is already drawn.');
    await left(two, 23);
  });

  await step('both here: eleven lines, each seen by the other at once', async () => {
    let n = 23;
    for (const [i, line] of OPENING.slice(1).entries()) await draw(i % 2 ? one : two, line, (n -= 1));
    await expect(scoop(one)).toHaveText('Scoop 2 pools');
    await expect(scoop(two)).toHaveCount(0);
  });

  await step('a scooped run: preview, take it back, scoop again, go again', async () => {
    await goto(two, '/');
    await expect(one.locator('[data-side="other"] button')).not.toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
    const grid = () => one.locator('[data-tb-edges]').boundingBox();
    const before = await grid();
    await scoop(one).click();
    await expect(one.locator('[data-plan]')).toHaveCount(2);
    await shot('scoop-preview', which(one));
    await button(one, 'Play').click();
    await left(one, 10);
    const after = await board(one);
    expect(after.split(' ')[0].replaceAll('-', '')).toHaveLength(2);
    expect(await grid()).toEqual(before); // the Scoop button came and went; the sand stayed where it was
    await expect(caption(one)).toContainText('Yours! Go again.');
    await button(one, 'Take it back').click();
    await left(one, 12);
    await pools(one, '---------');
    await scoop(one).click();
    await button(one, 'Play').click();
    await left(one, 10);
    expect(await board(one)).toBe(after);
    await reload(one); // the go stays with the seat that claimed
    await myGo(one);
    await left(one, 10);
    await edge(one, 'v:0:0').click();
    await button(one, 'Play').click();
    await left(one, 9);
  });

  await step('the other phone replays the whole run and ends on the same sand', async () => {
    await two.addInitScript(() => {
      const seen = (window.__left = []);
      new MutationObserver(() => {
        const n = document.querySelector('[data-lines-left]')?.getAttribute('data-lines-left');
        if (n && seen.at(-1) !== n) seen.push(n);
      }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    await open(two, `/?m=${id}`);
    await myGo(two);
    await left(two, 9);
    await agree();
    // with reduced motion a Scoop appears whole
    const reduced = await two.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    const steps = reduced ? ['12', '10', '9'] : ['12', '11', '10', '9'];
    const seen = await two.evaluate(() => window.__left);
    console.log(`        lines left, as they came in: ${seen.join(' ')}`);
    // on a crowded machine the moves can arrive too late for Catch-up; then the shell says it in words instead
    if (seen.join() !== steps.join()) await expect(caption(two)).toContainText('While you were away');
    await two.evaluate(() => (window.__left.length = 0));
    await button(two, 'Watch that again').click();
    await expect.poll(async () => (await two.evaluate(() => window.__left.join())).endsWith(steps.join())).toBe(true);
    await myGo(two);
    await agree();
    await shot('mid-game');
  });

  await step('a connection lost in the middle of a run: one held line, then it goes on', async () => {
    await draw(two, 'h:0:0', 8);
    await myGo(two);
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await two.context().setOffline(true);
    await two.waitForTimeout(500);
    await edge(two, 'v:2:2').click();
    await play(two);
    await expect(two.locator('[data-banner]')).toContainText('offline');
    const held = (line) => expect(two.locator('[data-tb-ghost-edge]')).toHaveAttribute('data-tb-ghost-edge', line);
    await held('v:2:2');
    await shot('held', which(two));
    // another line is a change of mind, never a second line
    await edge(two, 'v:1:3').click();
    await held('v:1:3');
    await expect(two.locator('[data-tb-ghost-edge]')).toHaveCount(1);
    await left(two, 8);
    await edge(two, 'v:2:2').click();
    await button(two, 'Play').click();
    await expect(status(two)).toHaveText('Waiting for signal');
    await held('v:2:2');
    await two.context().setOffline(false);
    for (const p of [a, b]) await left(p, 7);
    await agree();
  });

  await step('the last pools, and the same card on both phones', async () => {
    await myGo(one);
    await scoop(one).click();
    await play(one);
    for (const p of [a, b]) await left(p, 5);
    await draw(one, 'v:1:2', 4);
    await draw(two, 'v:1:3', 3);
    await draw(two, 'h:1:1', 2);
    await myGo(two);
    await expect(scoop(two)).toHaveText('Scoop 2 pools');
    await scoop(two).click();
    await play(two);
    const headline = (p) => p.locator('[data-headline]');
    for (const p of [a, b]) await expect(headline(p)).toBeVisible();
    const words = await headline(a).innerText();
    expect(words).toContain(nameOf(two));
    await expect(headline(b)).toHaveText(words);
    await agree();
    const seat = await one.locator(`[data-tb-line="${OPENING[0]}"]`).getAttribute('data-tb-side'); // either seat may start
    for (const p of [a, b]) {
      await expect(p.locator('[data-feats]')).toContainText('Won by a single pool.');
      expect((await dots(p).getAttribute('data-dots')).split('').map((owner) => (owner === seat ? 'one' : 'two')).filter((x) => x === 'one')).toHaveLength(4);
      await expect(p.locator('[data-lines-left]')).toHaveText('All drawn.');
    }
    await a.waitForTimeout(1500);
    await shot('result');
    await reload(two);
    await expect(headline(two)).toHaveText(words);
  });

  await step('Classic at 360 px: every one of the sixty lines answers at its middle', async () => {
    for (const p of [a, b]) {
      await p.setViewportSize({ width: 360, height: 740 });
      await open(p, '/');
    }
    await newMatch(a, 'Classic');
    const classic = matchId(a);
    let mover = a;
    if (!(await status(a).innerText()).includes('Your go')) {
      mover = b;
      await goto(a, '/');
      await open(b, `/?m=${classic}`);
    } else await goto(b, '/');
    await myGo(mover);
    await expect(mover.locator('[data-side="other"] button')).not.toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
    const box = await mover.locator('[data-tb-edges]').boundingBox();
    const unit = box.width / 540;
    const side = 100 * unit * Math.SQRT1_2;
    console.log(`        the grid is ${Math.round(box.width)} px wide, a diamond ${side.toFixed(1)} px`);
    expect(side).toBeGreaterThanOrEqual(42);
    const ids = await mover.locator('button[data-tb-edge]').evaluateAll((els) => els.map((el) => el.getAttribute('data-tb-edge')));
    expect(ids).toHaveLength(60);
    for (const line of ids) {
      const [dir, r, c] = line.split(':');
      await mover.mouse.click(box.x + unit * (20 + 100 * Number(c) + (dir === 'h' ? 50 : 0)), box.y + unit * (20 + 100 * Number(r) + (dir === 'v' ? 50 : 0)));
      await expect(mover.locator('[data-tb-ghost-edge]')).toHaveAttribute('data-tb-ghost-edge', line);
    }
    await left(mover, 60);
    expect(await mover.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shot('classic-360', which(mover));
    await button(mover, 'Undo').click();
    // the keyboard: arrows walk the lines, Enter chooses, Enter again draws
    await edge(mover, 'h:0:0').focus();
    await mover.keyboard.press('ArrowRight');
    await mover.keyboard.press('Enter');
    const chosen = await mover.locator('[data-tb-ghost-edge]').getAttribute('data-tb-ghost-edge');
    expect(chosen).not.toBe('h:0:0');
    await mover.waitForTimeout(500);
    await mover.keyboard.press('Enter');
    await left(mover, 59);
  });

  await step('against the Tide, in flight mode', async () => {
    await open(a, '/');
    await a.getByRole('radio', { name: 'Ripple' }).click();
    await button(a, 'Start').click();
    await expect(dots(a)).toBeVisible();
    await a.context().setOffline(true);
    for (let i = 0; i < 3; i++) {
      await myGo(a);
      const before = Number(await a.locator('[data-lines-left]').getAttribute('data-lines-left'));
      await a.locator('button[data-tb-edge][aria-label*="open"]').nth(i * 9).click();
      await expect.poll(async () => Number(await a.locator('[data-lines-left]').getAttribute('data-lines-left'))).toBeLessThanOrEqual(before - 2);
    }
    await myGo(a);
    await button(a, 'What would the Tide do?').click();
    await expect(a.locator('[data-hint]')).toHaveCount(1);
    await shot('solo', { only: 'a' });
    await a.context().setOffline(false);
  });

  await step('four rules pages, each with a small board that plays itself once', async () => {
    await open(b, '/?rules=1');
    const sheet = b.getByRole('dialog');
    for (let page = 1; page <= 4; page++) {
      await expect(sheet.locator('[data-tb-edges]').first()).toBeVisible();
      await b.waitForTimeout(4200);
      await shot(`rules-${page}`, { only: 'b' });
      if (page < 4) await button(sheet, 'Next').click();
    }
  });
}
