// Two phones, one engine: every move travels as { move, packed }, exactly as a shared document would carry it.
// Also plays the board by hand (swipe, tap-tap, keyboard) and checks that it rests at zero frames.
export const timeout = 420;

export const route = '/src/kits/arcade-seaglass-kit/dev/demo.html';

async function open(page, query) {
  await page.evaluate((q) => globalThis.__sgOpen(q), query);
  await page.getByTestId('sg-board').waitFor();
  await page.waitForFunction(() => Boolean(globalThis.__sg));
  await page.waitForTimeout(300);
}
const sg = (page, name, ...args) => page.evaluate(([n, a]) => globalThis.__sg[n](...a), [name, args]);
const still = (page) => page.waitForFunction(() => !globalThis.__sg.animating(), null, { timeout: 30_000 });
const field = (packed, i) => packed.split('.')[i];
const movesMade = (packed) => parseInt(field(packed, 5), 36);
const movesLeft = (packed) => parseInt(field(packed, 4), 36);

/** The middle of a cell in page pixels (the board fits 7 x 8 square cells with 6 px around them). */
async function point(page, cell) {
  const box = await page.getByTestId('sg-board').boundingBox();
  const size = Math.min(76, Math.floor(Math.min((box.width - 12) / 7, (box.height - 12) / 8)));
  const x0 = box.x + Math.round((box.width - 7 * size) / 2);
  const y0 = box.y + Math.round((box.height - 8 * size) / 2);
  return { x: x0 + ((cell % 7) + 0.5) * size, y: y0 + (Math.floor(cell / 7) + 0.5) * size, size };
}
async function swipe(page, move) {
  const from = await point(page, move.a);
  const to = await point(page, move.b);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + (to.x - from.x) * 0.2, from.y + (to.y - from.y) * 0.2);
  await page.mouse.move(from.x + (to.x - from.x) * 0.6, from.y + (to.y - from.y) * 0.6);
  await page.mouse.up();
}
async function tap(page, cell) {
  const p = await point(page, cell);
  await page.mouse.click(p.x, p.y);
}

/** Opens the board on which FIVE chains five times, and starts writing down the chain badges that appear. */
const FIVE = { a: 3, b: 4 };
async function watchBadges(page) {
  await open(page, 'level=free&seed=12&hint=600000');
  await page.evaluate(() => {
    globalThis.__badges = [];
    new MutationObserver((list) => {
      for (const m of list) for (const node of m.addedNodes) {
        const badge = /[\u00d7x](\d+)/.exec(node.textContent ?? '');
        if (badge) globalThis.__badges.push(Number(badge[1]));
      }
    }).observe(document.querySelector('[data-testid="sg-board"]'), { childList: true, subtree: true });
  });
}
async function fiveChain(page) {
  await watchBadges(page);
  expectTrue(await sg(page, 'play', FIVE), 'the five-chain move is legal');
  await still(page);
  return { badges: await page.evaluate(() => globalThis.__badges), beats: await sg(page, 'beats') };
}
function expectTrue(value, what) { if (!value) throw new Error(`expected: ${what}`); }

export default async function ({ a, b, step, shot, expect, allowErrors }) {
  await step('the same seed opens the same board on both phones', async () => {
    await open(a, 'level=free&seed=21&hint=600000');
    await open(b, 'level=free&seed=21&hint=600000');
    expect(await sg(a, 'packed')).toBe(await sg(b, 'packed'));
  });
  await shot('same-seed');

  await step('ten alternating moves: the other phone animates the same cascade and lands on the same board', async () => {
    let shifts = 0;
    for (let n = 0; n < 10; n++) {
      const [from, to] = n % 2 === 0 ? [a, b] : [b, a];
      const before = await sg(from, 'packed');
      const legal = await sg(from, 'legal');
      const move = legal[n % legal.length];
      await swipe(from, move); // a real gesture on the canvas, not a call
      await from.waitForFunction((p) => globalThis.__sg.packed() !== p, before);
      const packed = await sg(from, 'packed');
      expect(movesMade(packed)).toBe(n + 1);
      if (parseInt(field(packed, 7), 36) === 4) shifts++;
      expect(await sg(to, 'receive', move, packed)).toBe('animated');
      if (n === 3) { await to.waitForTimeout(380); await shot('mid-cascade', { settle: 0 }); }
      await still(from);
      await still(to);
      expect(await sg(to, 'packed')).toBe(packed);
      expect(await sg(to, 'score')).toBe(await sg(from, 'score'));
    }
    expect(shifts).toBe(2);
    const shown = async (page) => (await page.getByTestId('sg-status').innerText()).split(' · ').slice(0, 3);
    expect((await shown(a)).join(' · ')).toBe((await shown(b)).join(' · '));
  });
  await shot('after-ten');

  await step('a phone whose board drifted apart adopts the shared one', async () => {
    const legal = await sg(a, 'legal');
    await sg(a, 'play', legal[0]);
    const packed = await sg(a, 'packed');
    const other = await sg(b, 'legal');
    await sg(b, 'play', other[other.length - 1]);
    expect(await sg(b, 'packed') === packed).toBe(false);
    expect(await sg(b, 'receive', legal[0], packed)).toBe('adopted');
    expect(await sg(b, 'packed')).toBe(packed);
    await still(a);
    await still(b);
  });

  await step('a rescue goes to the partner and comes back', async () => {
    await open(a, 'level=22&seed=5&hint=600000');
    for (let guard = 0; guard < 40; guard++) {
      const packed = await sg(a, 'packed');
      if (movesLeft(packed) <= 3) break;
      const legal = await sg(a, 'legal');
      await sg(a, 'play', legal[0]);
    }
    await still(a);
    const stuck = await sg(a, 'packed');
    expect(field(stuck, 9)).toBe('p');
    expect(movesLeft(stuck)).toBe(3);
    await open(b, 'level=1&seed=1&hint=600000');
    await sg(b, 'load', stuck);
    expect(await sg(b, 'packed')).toBe(stuck);
    await expect(b.getByTestId('sg-moves')).toHaveText('3 swaps left');
    await shot('rescue-arrives');
    for (let n = 0; n < 2; n++) { await swipe(b, (await sg(b, 'legal'))[0]); await still(b); }
    const back = await sg(b, 'packed');
    expect(movesLeft(back)).toBe(1);
    await sg(a, 'load', back);
    expect(await sg(a, 'packed')).toBe(back);
    await expect(a.getByTestId('sg-moves')).toHaveText('1 swap left');
  });
  await shot('rescue-returns');

  await step('one seed, two score runs of their own', async () => {
    await open(a, 'level=free&seed=33&hint=600000');
    await open(b, 'level=free&seed=33&hint=600000');
    expect(await sg(a, 'packed')).toBe(await sg(b, 'packed'));
    const legal = await sg(a, 'legal');
    await sg(a, 'play', legal[0]);
    await sg(b, 'play', legal[legal.length - 1]);
    await still(a);
    await still(b);
    expect((await sg(a, 'packed')) === (await sg(b, 'packed'))).toBe(false);
    for (const page of [a, b]) expect(movesMade(await sg(page, 'packed'))).toBe(1);
  });

  await step('tap, tap swaps; an invalid swap costs nothing', async () => {
    const [move] = await sg(a, 'legal');
    await tap(a, move.a);
    await shot('selected', { settle: 100 });
    await tap(a, move.b);
    await a.waitForFunction(() => globalThis.__sg.packed().split('.')[5] === '2');
    await still(a);
    const before = await sg(a, 'packed');
    const legal = await sg(a, 'legal');
    let bad = null;
    for (let cell = 0; cell < 55 && !bad; cell++) {
      if (cell % 7 !== 6 && !legal.some((m) => m.a === cell && m.b === cell + 1)) bad = { a: cell, b: cell + 1 };
    }
    await swipe(a, bad);
    await still(a);
    expect(await sg(a, 'packed')).toBe(before);
    await expect(a.getByTestId('sg-live')).toContainText('Not a match. Nothing spent.');
  });

  await step('keyboard alone can play, and hears where it is', async () => {
    const before = movesMade(await sg(b, 'packed'));
    const move = (await sg(b, 'legal'))[0];
    await b.getByTestId('sg-board').focus();
    const [col, row] = [move.a % 7, Math.floor(move.a / 7)];
    for (let n = 0; n < 7; n++) await b.keyboard.press('ArrowLeft');
    for (let n = 0; n < 8; n++) await b.keyboard.press('ArrowUp');
    for (let n = 0; n < col; n++) await b.keyboard.press('ArrowRight');
    for (let n = 0; n < row; n++) await b.keyboard.press('ArrowDown');
    await expect(b.getByTestId('sg-cell')).toContainText(`Row ${row + 1}, column ${col + 1}`);
    await b.keyboard.press('Enter');
    await b.keyboard.press(move.b === move.a + 1 ? 'ArrowRight' : 'ArrowDown');
    await still(b);
    expect(movesMade(await sg(b, 'packed'))).toBe(before + 1);
    await expect(b.getByTestId('sg-live')).toContainText('points.');
  });

  await step('a swipe during a cascade is accepted at once', async () => {
    const before = movesMade(await sg(a, 'packed'));
    await swipe(a, (await sg(a, 'legal'))[0]);
    await a.waitForTimeout(150);
    expect(await sg(a, 'animating')).toBe(true);
    await swipe(a, (await sg(a, 'legal'))[0]);
    await still(a);
    expect(movesMade(await sg(a, 'packed'))).toBe(before + 2);
  });

  await step('a swipe still counts when the page moves the board under the finger', async () => {
    const before = await sg(a, 'packed');
    const [move] = await sg(a, 'legal');
    const [from, to] = [await point(a, move.a), await point(a, move.b)];
    const along = (t) => a.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    const push = (px) => a.evaluate((y) => { document.querySelector('[data-testid="sg-board"]').style.marginTop = y; }, px);
    await along(0);
    await a.mouse.down();
    await along(0.1);
    await push('43px');
    await along(0.15);
    await along(0.6);
    await a.mouse.up();
    await a.waitForFunction((p) => globalThis.__sg.packed() !== p, before);
    await still(a);
    await push('');
    expect(movesMade(await sg(a, 'packed'))).toBe(movesMade(before) + 1);
  });

  await step('a chain of five shows a badge for every link and cheers at three and five', async () => {
    const seen = await fiveChain(a);
    expect(seen.badges).toEqual([2, 3, 4, 5]);
    expect(seen.beats).toEqual(['chain3', 'chain5']);
  });

  await step('two moves landing in one tick are both acted out, one after the other', async () => {
    const [next] = await sg(a, 'legal'); // A stands where FIVE ended
    await watchBadges(b);
    await b.evaluate(([one, two]) => { globalThis.__sg.play(one); globalThis.__sg.play(two); }, [FIVE, next]);
    await still(b);
    expect((await b.evaluate(() => globalThis.__badges)).slice(0, 4)).toEqual([2, 3, 4, 5]);
    await sg(a, 'play', next);
    await still(a);
    expect(await sg(b, 'packed')).toBe(await sg(a, 'packed'));
  });

  await step('the HUD spends the swap at once and counts the points when the cascade is over', async () => {
    await open(a, 'level=free&seed=12&hint=600000');
    await sg(a, 'play', FIVE);
    await expect(a.getByTestId('sg-moves')).toHaveText('14 swaps');
    expect(await sg(a, 'animating')).toBe(true);
    await expect(a.getByTestId('sg-objectives')).toHaveText(/Score\s*0$/);
    await still(a);
    await expect(a.getByTestId('sg-objectives')).toHaveText(new RegExp(`Score\\s*${(await sg(a, 'score')).toLocaleString('en-US')}$`));
  });

  await step('both endings, small and dark beside large and light; a met goal turns green', async () => {
    const dress = (page, width, height, theme) => page.setViewportSize({ width, height })
      .then(() => page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme));
    await dress(a, 360, 740, 'dark');
    await dress(b, 430, 932, 'light');
    await open(a, 'level=106&seed=3&hint=600000&at=last&bare=1');
    await open(b, 'level=30&seed=3&hint=600000&at=win&bare=1');
    for (const page of [a, b]) {
      await sg(page, 'play', (await sg(page, 'legal'))[0]);
      await still(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await shot('endings');
    const [chip, good] = await b.evaluate(() => {
      const probe = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'bg-good-soft' }));
      const color = (el) => getComputedStyle(el).backgroundColor;
      const seen = [color(document.querySelector('[data-met="true"]')), color(probe)];
      probe.remove();
      return seen;
    });
    expect(chip).toBe(good);
    await dress(a, 390, 844, 'light');
    await dress(b, 390, 844, 'light');
    // The next steps use the switches, which the bare page does not have.
    for (const page of [a, b]) await open(page, 'level=30&seed=3&hint=600000');
  });

  await step('bigger glyphs and calm effects are personal', async () => {
    await b.getByRole('switch', { name: 'Bigger glyphs' }).click();
    await b.getByRole('switch', { name: 'Calm effects' }).click();
    await expect(b.getByRole('switch', { name: 'Bigger glyphs' })).toHaveAttribute('aria-checked', 'true');
    await expect(a.getByRole('switch', { name: 'Bigger glyphs' })).toHaveAttribute('aria-checked', 'false');
    await b.getByTestId('sg-board').scrollIntoViewIfNeeded();
    await a.getByTestId('sg-board').scrollIntoViewIfNeeded();
  });
  await shot('b-bigger-glyphs');

  await step('calm effects keep every badge and beat of the same chain', async () => {
    const seen = await fiveChain(b);
    expect(seen.badges).toEqual([2, 3, 4, 5]);
    expect(seen.beats).toEqual(['chain3', 'chain5']);
  });

  await step('with B offline, A plays a level to the end without an error', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|Failed to load resource/);
    await b.context().setOffline(true);
    await open(a, 'level=2&seed=3&hint=600000');
    for (let guard = 0; guard < 20; guard++) {
      const legal = await sg(a, 'legal');
      if (legal.length === 0) break;
      await sg(a, 'play', legal[legal.length - 1]);
      await still(a);
    }
    expect(['w', 'l'].includes(field(await sg(a, 'packed'), 9))).toBe(true);
    await b.context().setOffline(false);
  });
  await shot('finished');
}
