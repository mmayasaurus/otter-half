// Two phones play a whole match of Chess: a first move with a postcard, Catch-up, sixteen moves together, a mate that both
// see. Then a second match for promotion and a called draw, and practice against the Tide without a connection.
export const timeout = 540;

const ROUTE = '/f/table-chess';
const MATE = 'a7a6 b2b3 b7b6 c2c3 c7c5 h2h3 h7h6 a3a4 a6a5 e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7'.split(' ');
const NOTE = 'The seahorse sends regards';

const button = (p, name) => p.getByRole('button', { name, exact: true });
const tap = (p, name) => button(p, name).click();
const status = (p) => p.locator('[data-status]');
const at = (square) => (8 - Number(square[1])) * 8 + 'abcdefgh'.indexOf(square[0]);
const cell = (p, square) => p.locator(`button[data-tb-cell="${at(square)}"]`);
const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** What stands on every square, as a screen reader would hear it; marks and names left out. */
const board = (p) => p.locator('button[data-tb-cell]').evaluateAll((els) => els.map((el) => /^\w\d: (\w+( \w+)?)/.exec(el.getAttribute('aria-label') ?? '')?.[1] ?? '?').join('|'));
const lying = (p) => p.locator('[data-lying-king]');

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors }) {
  const myGo = (p) => expect(status(p)).toHaveText('Your go', { timeout: 30_000 });
  const holds = (p, square, what) => expect(cell(p, square)).toHaveAttribute('aria-label', new RegExp(`^${square}: ${what}`), { timeout: 20_000 });
  const same = async () => {
    await expect.poll(async () => (await board(a)) === (await board(b)), { timeout: 20_000 }).toBe(true);
  };
  const alone = (p) => expect(p.locator('[data-side="other"] button')).not.toHaveAttribute('aria-label', /here now/, { timeout: 40_000 });
  /** Taps a move and presses Play when this phone wants that. */
  const move = async (p, code) => {
    const [from, to] = [code.slice(0, 2), code.slice(2, 4)];
    await myGo(p);
    await cell(p, from).click();
    await expect(cell(p, from)).toHaveAttribute('aria-pressed', 'true');
    await cell(p, to).click();
    await expect(async () => {
      if (await button(p, 'Play').isVisible()) await tap(p, 'Play');
      await expect(cell(p, from)).toHaveAttribute('aria-label', new RegExp(`^${from}: empty`), { timeout: 700 });
    }).toPass({ timeout: 20_000 });
  };
  /** A new partner match; returns [light phone, dark phone] with only the light one at the table. */
  const deal = async () => {
    await goto(a, `${ROUTE}?new=1&mode=partner`);
    await tap(a, 'Set the table');
    await expect(status(a)).toHaveText(/./, { timeout: 30_000 });
    const id = matchId(a);
    if ((await status(a).innerText()) === 'Your go') return [a, b, id];
    await goto(b, `${ROUTE}?m=${id}`);
    await myGo(b);
    await goto(a, ROUTE);
    return [b, a, id];
  };

  await step('the lobby, the rules and the levels', async () => {
    await goto(a, ROUTE);
    await expect(a.locator('[data-lobby]')).toBeVisible();
    await shot('lobby', a);
  });

  const [light, dark, id] = await deal();

  await step('the light player sees light below, and a tap commits nothing yet', async () => {
    await alone(light);
    const [mine, theirs] = await Promise.all(['e1', 'e8'].map((s) => cell(light, s).boundingBox()));
    expect(mine.y).toBeGreaterThan(theirs.y);
    await cell(light, 'b1').click();
    await expect(cell(light, 'c3')).toHaveAttribute('aria-label', /you can go here/);
    await shot('selected', light);
    await cell(light, 'c3').click();
    await expect(status(light)).toHaveText('Happy with that?');
    await cell(light, 'a3').click(); // another target of the same piece moves the ghost
    await expect(button(light, 'Play')).toBeVisible();
    await shot('ghost', light);
    await cell(light, 'e2').click(); // another piece drops the proposal and is picked up
    await expect(button(light, 'Play')).toHaveCount(0);
    await expect(cell(light, 'e2')).toHaveAttribute('aria-pressed', 'true');
    await cell(light, 'e2').click();
    await holds(light, 'b1', 'light knight');
  });

  await step('a move taken back before anyone saw it, and then the real one with a postcard', async () => {
    await move(light, 'h2h4');
    await tap(light, 'Take it back');
    await holds(light, 'h2', 'light pawn');
    await myGo(light);
    await cell(light, 'a2').click();
    await cell(light, 'a3').click();
    await tap(light, 'Add a postcard');
    await light.getByRole('dialog').getByRole('textbox').fill(NOTE);
    await tap(light, 'Tuck it in');
    await tap(light, 'Play');
    await holds(light, 'a3', 'light pawn');
    await expect(light.locator('[data-catchup]')).toHaveCount(0);
  });

  await step('the other phone opens Catch-up, reads the postcard and sees dark below', async () => {
    await dark.addInitScript(() => {
      window.__read = [];
      new MutationObserver(() => {
        const text = document.body?.innerText ?? '';
        if (window.__read.at(-1) !== text) window.__read.push(text);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await goto(dark, `${ROUTE}?m=${id}`);
    await myGo(dark);
    await holds(dark, 'a3', 'light pawn');
    await holds(dark, 'h2', 'light pawn');
    const read = await dark.evaluate(() => window.__read.join('\n'));
    expect(read).toContain(NOTE);
    expect(read).toContain('pawn to a3 (a3)');
    expect(read).not.toContain('pawn to h4');
    const [mine, theirs] = await Promise.all(['e8', 'e1'].map((s) => cell(dark, s).boundingBox()));
    expect(mine.y).toBeGreaterThan(theirs.y);
    await same();
    await shot('both-at-the-table');
  });

  await step('friendly words when a tap does nothing', async () => {
    await cell(dark, 'a8').click();
    await expect(dark.locator('[data-caption]')).toContainText('No way out for that one yet.');
    await cell(dark, 'a1').click();
    await expect(dark.locator('[data-caption]')).toContainText('That one belongs to');
    await cell(light, 'e2').click();
    await expect(light.locator('[data-caption]')).not.toHaveText('');
  });

  await step('sixteen more moves, the same position on both phones after each', async () => {
    for (const [i, code] of MATE.entries()) {
      await move(i % 2 ? light : dark, code);
      if (code !== 'h5f7') await holds(i % 2 ? dark : light, code.slice(2, 4), /\w+ \w+/.source);
      if (code !== 'h5f7') await same();
      if (i === 7) {
        await reload(dark);
        await myGo(light);
        await same();
      }
    }
  });

  await step('checkmate on both phones: the king lies down, then the same result', async () => {
    for (const p of [light, dark]) {
      await expect(lying(p)).toHaveCount(1, { timeout: 20_000 });
      await expect(p.locator('[data-headline]')).toBeVisible({ timeout: 20_000 });
      await expect(p.locator('[data-reason]')).toHaveText('Checkmate, move 9.');
    }
    await same();
    await expect(dark.locator('[data-headline]')).toHaveText(await light.locator('[data-headline]').innerText());
    await expect(light.locator('[data-result-body]')).toContainText('Pieces taken');
    await expect(light.locator('[data-result-body]')).toContainText('Checkmate on move 9');
    await light.waitForTimeout(1200);
    await shot('result');
  });

  await step('a finished match opens with the king still lying there', async () => {
    await reload(dark);
    await expect(dark.locator('[data-headline]')).toBeVisible({ timeout: 30_000 });
    await expect(lying(dark)).toHaveCount(1);
    await dark.keyboard.press('Escape');
    await dark.waitForTimeout(800);
    await shot('after-the-mate', dark);
  });

  const [one, two, second] = await deal();

  await step('a second match: a pawn on the far side, first as a proposal', async () => {
    await goto(two, `${ROUTE}?m=${second}`);
    for (const [i, code] of 'a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 b8c6'.split(' ').entries()) await move(i % 2 ? two : one, code);
    await myGo(one);
    await goto(two, ROUTE);
    await alone(one);
    await cell(one, 'b7').click();
    await cell(one, 'a8').click();
    await expect(one.getByRole('radio', { name: 'Queen' })).toHaveAttribute('aria-checked', 'true');
    await one.getByRole('radio', { name: 'Queen' }).click(); // the pressed one does nothing, it must not commit
    await one.getByRole('radio', { name: 'Knight' }).click();
    await expect(one.getByRole('radio', { name: 'Knight' })).toHaveAttribute('aria-checked', 'true');
    await expect(button(one, 'Play')).toBeVisible();
    await shot('promotion-strip', one);
    await tap(one, 'Undo');
    await holds(one, 'b7', 'light pawn');
  });

  await step('then with both here: the picker, Not yet, and a knight', async () => {
    await goto(two, `${ROUTE}?m=${second}`);
    await expect(one.locator('[data-side="other"] button')).toHaveAttribute('aria-label', /here now/, { timeout: 30_000 });
    await cell(one, 'b7').click();
    await cell(one, 'a8').click();
    const picker = one.getByRole('dialog', { name: 'Your pawn made it' });
    await expect(picker).toBeVisible();
    await expect(picker.getByRole('button', { name: 'Queen' })).toBeFocused();
    await one.waitForTimeout(400);
    await shot('promotion-picker', one);
    await picker.getByRole('button', { name: 'Not yet' }).click();
    await expect(picker).toHaveCount(0);
    await holds(one, 'b7', 'light pawn');
    await expect(cell(one, 'b7')).toHaveAttribute('aria-pressed', 'true');
    await cell(one, 'a8').click();
    await picker.getByRole('button', { name: 'Knight' }).click();
    for (const p of [one, two]) await holds(p, 'a8', 'light knight');
    await same();
  });

  await step('the same position three times: a draw may be called, and may be left alone', async () => {
    const dance = 'g8f6 g1f3 f6g8 f3g1'.split(' ');
    for (const code of [...dance, ...dance]) await move(code[0] === 'g' && code[1] === '8' ? two : code === 'f6g8' ? two : one, code);
    await expect(button(two, 'Call it a draw')).toBeVisible({ timeout: 20_000 });
    await expect(two.locator('[data-caption]')).toContainText('three times');
    await expect(button(one, 'Call it a draw')).toHaveCount(0);
    await shot('claim', two);
    await tap(two, 'Call it a draw');
    await two.getByRole('dialog').getByRole('button', { name: 'Play on' }).click();
    await myGo(two);
    await tap(two, 'Call it a draw');
    await two.getByRole('dialog').getByRole('button', { name: 'Call it a draw' }).click();
    for (const p of [one, two]) {
      await expect(p.locator('[data-reason]')).toHaveText('The same position three times. Called a draw.', { timeout: 20_000 });
      await expect(lying(p)).toHaveCount(0);
    }
    await expect(one.locator('[data-headline]')).toBeVisible();
    await shot('draw');
  });

  await step('practice without a connection: the Tide answers', async () => {
    await goto(a, `${ROUTE}?m=practice`);
    const start = a.getByRole('button', { name: 'Start', exact: true });
    await start.click();
    await myGo(a);
    await a.waitForTimeout(1500); // the worker is loaded by now
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    await a.context().setOffline(true);
    const before = await board(a);
    await move(a, 'e2e4');
    await expect(async () => {
      await myGo(a);
      expect((await board(a)).split('|').filter((x) => x !== 'empty')).toHaveLength(32);
      expect(await board(a)).not.toBe(before);
    }).toPass({ timeout: 20_000 });
    await a.waitForTimeout(500);
    await shot('practice', a);
    await a.context().setOffline(false);
  });
}
