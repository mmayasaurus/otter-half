// Two phones: a match apart with a preview, a take-back and Catch-up; the same match together with a fork; a whole game of
// twenty-five plies in which the table plays the compulsory replies; the card on both phones; a rematch; and the Tide offline.
export const timeout = 800;

const APP = '/f/table-checkers';
const WAIT = 30_000;

// The boards after every ply of the long game (seat 0 starts). rules.test.ts plays the same game from the same list of moves.
const START = 'aaaaaaaaaaaa........bbbbbbbbbbbb';
const GAME = [
  ['10-14', 'aaaaaaaaa.aa.a......bbbbbbbbbbbb'], ['23-18', 'aaaaaaaaa.aa.a...b..bb.bbbbbbbbb'], ['14x23', 'aaaaaaaaa.aa........bbabbbbbbbbb', 'auto'],
  ['26x19', 'aaaaaaaaa.aa......b.bb.bb.bbbbbb'], ['6-10', 'aaaaa.aaaaaa......b.bb.bb.bbbbbb'], ['30-26', 'aaaaa.aaaaaa......b.bb.bbbbbb.bb'],
  ['11-16', 'aaaaa.aaaa.a...a..b.bb.bbbbbb.bb'], ['21-17', 'aaaaa.aaaa.a...ab.b..b.bbbbbb.bb'], ['16x23x30', 'aaaaa.aaaa.a....b....b.bb.bbbAbb'],
  ['24-20', 'aaaaa.aaaa.a....b..b.b..b.bbbAbb'], ['30x21x14', 'aaaaa.aaaa.a.A.....b.b....bbb.bb'], ['22-17', 'aaaaa.aaaa.a.A..b..b......bbb.bb'],
  ['14x21', 'aaaaa.aaaa.a.......bA.....bbb.bb', 'auto'], ['31-26', 'aaaaa.aaaa.a.......bA....bbbb..b'], ['7-11', 'aaaaa..aaaaa.......bA....bbbb..b'],
  ['29-25', 'aaaaa..aaaaa.......bA...bbbb...b'], ['21x30x23', 'aaaaa..aaaaa.......b..A...bb...b'], ['27x18', 'aaaaa..aaaaa.....b.b.......b...b', 'auto'],
  ['10-14', 'aaaaa..aa.aa.a...b.b.......b...b'], ['32-27', 'aaaaa..aa.aa.a...b.b......bb....'], ['14x23x32', 'aaaaa..aa.aa.......b.......b...A'],
  ['20-16', 'aaaaa..aa.aa...b...........b...A'], ['11x20', 'aaaaa..aa..a.......a.......b...A'], ['28-24', 'aaaaa..aa..a.......a...b.......A', 'auto'],
  ['20x27', 'aaaaa..aa..a..............a....A'],
];

const button = (p, name) => p.getByRole('button', { name, exact: true });
const press = (p, name) => button(p, name).click();
const text = (p, name) => p.locator(`[data-${name}]`);
const lobby = (p) => p.locator('[data-lobby]');
const matchId = (p) => new URL(p.url()).searchParams.get('m');

const fileOf = (s) => 2 * ((s - 1) % 4) + (((s - 1) >> 2) % 2 ? 0 : 1);
const cellOf = (s) => 63 - (8 * ((s - 1) >> 2) + fileOf(s));
const cell = (p, s) => p.locator(`button[data-tb-cell="${cellOf(s)}"]`);
const mark = (p, kind, s) => p.locator(`[data-tb-mark="${kind}"][data-tb-mark-cell="${cellOf(s)}"]`);
/** What stands on the 32 dark squares, in the letters of the engine, read from what a screen reader hears. */
const boardOf = (p) => p.evaluate((ids) => {
  const side = new Map([...document.querySelectorAll('[data-table-view] [data-tb-token]')].map((el) => [el.getAttribute('data-tb-at'), el.getAttribute('data-tb-side')]));
  return ids.map((id) => {
    const said = document.querySelector(`[data-table-view] button[data-tb-cell="${id}"]`)?.getAttribute('aria-label') ?? '?';
    if (/: open/.test(said)) return '.';
    const letter = side.get(String(id)) === '0' ? 'a' : 'b';
    return /crowned piece/.test(said) ? letter.toUpperCase() : letter;
  }).join('');
}, Array.from({ length: 32 }, (_, i) => cellOf(i + 1)));
/** The same position with the seats changed over: the game as seat 1 would have started it. */
const mirrored = (cells) => [...cells].reverse().map((c) => ({ a: 'b', b: 'a', A: 'B', B: 'A' })[c] ?? c).join('');

export default async function ({ a, b, step, shot, expect, goto, reload, allowErrors, log }) {
  const both = [a, b];
  const board = (p, cells) => expect.poll(() => boardOf(p), { timeout: WAIT }).toBe(cells);
  const myGo = (p) => expect(text(p, 'status')).toHaveText('Your go', { timeout: WAIT });
  const here = (p, yes) => {
    const face = expect(p.locator('[data-side="other"] button'));
    return yes ? face.toHaveAttribute('aria-label', /here now/, { timeout: WAIT }) : face.not.toHaveAttribute('aria-label', /here now/, { timeout: WAIT });
  };
  /** Everyone looks at the same new match; returns the phones as [starter, other] and how to read squares for that starter. */
  const seats = async () => {
    for (const p of both) await expect(p.locator('[data-ck-note]')).toBeVisible({ timeout: WAIT });
    const aStarts = /You're dark/.test(await a.locator('[data-ck-note]').innerText());
    const [one, two] = aStarts ? [a, b] : [b, a];
    const first = Number(await one.locator('[data-tb-token]').count()) && /'s dark/.test(await cell(one, 1).getAttribute('aria-label')) ? 0 : 1;
    return { one, two, sq: (s) => (first ? 33 - s : s), at: (cells) => (first ? mirrored(cells) : cells) };
  };
  const squares = (code) => code.split(/[-x]/).map(Number);

  let id;
  let t; // the table: who starts, and squares for that seat

  await step('A sets the table while B is somewhere else', async () => {
    await goto(b, '/');
    await press(a, 'New game');
    await expect(a.getByRole('radio', { name: /^Classic/ })).toHaveAttribute('aria-checked', 'true');
    await shot('new-game', a);
    await press(a, 'Set the table');
    await expect(a.locator('[data-ck-note]')).toBeVisible({ timeout: WAIT });
    id = matchId(a);
    if (!/You're dark/.test(await a.locator('[data-ck-note]').innerText())) {
      // the other phone was given the first move: it plays from there, and this one goes home
      await goto(b, `${APP}?m=${id}`);
      await expect(b.locator('[data-ck-note]')).toHaveText("You're dark", { timeout: WAIT });
      await goto(a, '/');
    }
    const one = (await a.locator('[data-ck-note]').count()) ? a : b;
    const first = /'s dark/.test(await cell(one, 1).getAttribute('aria-label')) ? 0 : 1;
    t = { one, two: one === a ? b : a, sq: (s) => (first ? 33 - s : s), at: (cells) => (first ? mirrored(cells) : cells) };
    await board(one, START);
  });

  await step('apart: a tap is a preview, Play sends it, and it can still come back', async () => {
    const { one, sq } = t;
    await myGo(one);
    await here(one, false);
    await cell(one, sq(11)).click();
    await expect(mark(one, 'legal', sq(15))).toBeVisible();
    await expect(mark(one, 'legal', sq(16))).toBeVisible();
    await shot('two-dots', one);
    await cell(one, sq(15)).click();
    await expect(mark(one, 'ghost', sq(15))).toBeVisible();
    expect(await one.locator('[data-tb-mark="ghost"]').count()).toBe(1);
    await board(one, START);
    await shot('preview', one);
    await press(one, 'Play');
    await expect.poll(() => boardOf(one)).not.toBe(START);
    await press(one, 'Take it back');
    await board(one, START);
    await cell(one, sq(11)).click();
    await cell(one, sq(15)).click();
    await press(one, 'Play');
    await board(one, t.at('aaaaaaaaaa.a..a.....bbbbbbbbbbbb'));
  });

  await step('the other phone gets one notice, watches the slide and has the go', async () => {
    const { two } = t;
    await goto(two, '/inbox');
    await expect(two.getByText('Your turn in Checkers')).toHaveCount(1, { timeout: WAIT }); // a move, a take-back and a move later: still one
    await goto(two, APP);
    await expect(lobby(two)).toContainText('Your go', { timeout: WAIT });
    await shot('lobby', two);
    await lobby(two).getByRole('button', { name: /With / }).first().click();
    await expect(text(two, 'catchup')).toBeVisible({ timeout: WAIT }).then(() => shot('catch-up', two), () => log('the catch-up was over before it could be seen'));
    await myGo(two);
    await board(two, t.at('aaaaaaaaaa.a..a.....bbbbbbbbbbbb'));
    await expect(two.locator('[data-ck-note]')).toHaveText("You're light");
  });

  /** One ply on the phone that has the go; `after` is the board both phones must then show. A compulsory reply may follow at once: `reply`. */
  const ply = async (mover, code, after, reply) => {
    const fine = [t.at(after), ...(reply ? [t.at(reply)] : [])];
    const path = squares(code).map(t.sq);
    await myGo(mover);
    await cell(mover, path[0]).click();
    await cell(mover, path[1]).click();
    // together a finished route plays at once; if the other phone is thought to be away, Play is asked for
    const play = button(mover, 'Play');
    await expect.poll(async () => (await play.isVisible()) || fine.includes(await boardOf(mover)), { timeout: WAIT }).toBe(true);
    if (await play.isVisible()) await play.click().catch(() => undefined);
    for (const p of both) await expect.poll(async () => fine.includes(await boardOf(p)), { timeout: WAIT }).toBe(true);
  };

  await step('together: a fork stops and asks, Start over lets go, and the choice plays at once', async () => {
    const { one, two, sq } = t;
    for (const p of both) await here(p, true);
    await ply(two, '21-17', 'aaaaaaaaaa.a..a.b....bbbbbbbbbbb');
    await ply(one, '12-16', 'aaaaaaaaaa....aab....bbbbbbbbbbb');
    await ply(two, '23-18', 'aaaaaaaaaa....aabb...b.bbbbbbbbb');
    await ply(one, '10-14', 'aaaaaaaaa....aaabb...b.bbbbbbbbb');
    await ply(two, '17x10', 'aaaaaaaaab....aa.b...b.bbbbbbbbb');
    await ply(one, '7x14x23', 'aaaaaa.aa.....aa.....babbbbbbbbb');
    await myGo(two);
    await expect(two.locator('[data-ck-note]')).toHaveText('A jump is a must');
    await expect(mark(two, 'forced', sq(26))).toBeVisible();
    await cell(two, sq(29)).click();
    await expect(text(two, 'caption')).toContainText('Captures are a must here.');
    await shot('must-jump');
    await cell(two, sq(26)).click();
    await cell(two, sq(19)).click();
    await expect(two.locator('[data-ck-note]')).toContainText('Pick the next landing');
    for (const s of [10, 12]) await expect(mark(two, 'capture', sq(s))).toBeVisible();
    await shot('fork', two);
    await press(two, 'Start over');
    await expect(two.locator('[data-tb-mark="ghost"]')).toHaveCount(0);
    await board(two, t.at('aaaaaa.aa.....aa.....babbbbbbbbb'));
    await cell(two, sq(26)).click();
    await cell(two, sq(19)).click();
    await cell(two, sq(12)).click();
    if (await button(two, 'Play').isVisible()) await press(two, 'Play').catch(() => undefined);
    for (const p of both) await board(p, t.at('aaaaaa.aa..b..a......b.bb.bbbbbb'));
    await expect(two.locator('[data-ck-taken="me"] [data-ck-row]')).toHaveAttribute('data-ck-row', '3+0');
    await reload(one);
    await board(one, t.at('aaaaaa.aa..b..a......b.bb.bbbbbb'));
  });

  await step('a new match, a whole game, and the table plays the replies nobody has to think about', async () => {
    await goto(a, `${APP}?new=1&mode=partner`);
    await press(a, 'Set the table');
    await expect(a.locator('[data-ck-note]')).toBeVisible({ timeout: WAIT });
    await expect.poll(() => matchId(a)).not.toBe(id);
    id = matchId(a);
    await goto(b, `${APP}?m=${id}`);
    t = await seats();
    for (const p of both) await here(p, true);
    let told; // the caption that explains the first compulsory reply is only there for a moment, so wait for it from the start
    for (const [i, [code, after, auto]] of GAME.entries()) {
      const mover = i % 2 ? t.two : t.one;
      if (i === 1) {
        told = expect(text(t.one, 'caption')).toContainText('the table played it for you', { timeout: 60_000 });
        told.catch(() => undefined); // reported where it is awaited
      }
      if (auto) {
        for (const p of both) await board(p, t.at(after));
        if (i === 2) {
          await told;
          await shot('compulsory');
        }
      } else if (i === GAME.length - 1) {
        const [from, to] = squares(code).map(t.sq);
        await myGo(mover);
        await cell(mover, from).click();
        await cell(mover, to).click();
        if (await button(mover, 'Play').isVisible()) await press(mover, 'Play').catch(() => undefined);
      } else await ply(mover, code, after, GAME[i + 1][2] && GAME[i + 1][1]);
      if (i === 8) await shot('double-jump');
      if (i === 16) await shot('late');
    }
  });

  await step('the same card on both phones, also after a reload', async () => {
    for (const p of both) await expect(text(p, 'headline')).toBeVisible({ timeout: WAIT });
    const words = await text(a, 'headline').innerText();
    await expect(text(b, 'headline')).toHaveText(words);
    for (const p of both) await expect(text(p, 'result-body')).toContainText('12');
    await a.waitForTimeout(1500);
    await shot('result');
    await reload(t.two);
    await expect(text(t.two, 'headline')).toHaveText(words, { timeout: WAIT });
  });

  await step('a rematch opens one match, and the other side starts', async () => {
    await press(t.two, 'Rematch');
    await expect.poll(() => matchId(t.two) !== id, { timeout: WAIT }).toBe(true);
    const next = matchId(t.two);
    await press(t.one, 'Rematch').catch(() => undefined);
    await expect.poll(() => matchId(t.one), { timeout: WAIT }).toBe(next);
    await expect(t.two.locator('[data-ck-note]')).toHaveText("You're dark", { timeout: WAIT });
    await expect(t.one.locator('[data-ck-note]')).toHaveText("You're light", { timeout: WAIT });
    const before = await boardOf(t.two);
    for (const p of both) await board(p, before);
  });

  await step('without a connection a finished route waits, and goes out by itself', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /ERR_NETWORK/);
    const p = t.two;
    const q = t.one;
    const start = await boardOf(p);
    await myGo(p);
    const seat0 = /'s dark/.test(await cell(p, 1).getAttribute('aria-label'));
    const s = (x) => (seat0 ? x : 33 - x);
    await p.context().setOffline(true);
    await p.waitForTimeout(500);
    await cell(p, s(11)).click();
    await cell(p, s(15)).click();
    if (await button(p, 'Play').isVisible()) await press(p, 'Play');
    await expect(text(p, 'status')).toHaveText('Waiting for signal', { timeout: WAIT });
    await expect(mark(p, 'ghost', s(15))).toBeVisible();
    await shot('offline', p);
    expect(await boardOf(q)).toBe(start);
    await p.context().setOffline(false);
    await expect.poll(() => boardOf(q), { timeout: WAIT }).not.toBe(start);
    expect(await boardOf(q)).toBe(await boardOf(p));
  });

  await step('how to play, and the Tide without a connection', async () => {
    await press(b, 'Game menu');
    await b.getByRole('menuitem', { name: 'How to play' }).click();
    for (let i = 1; i <= 6; i++) {
      await b.waitForTimeout(400);
      await shot(`rules-${i}`, b);
      if (i < 6) await press(b, 'Next');
    }
    await press(b, 'Got it');

    await goto(a, APP);
    await press(a, 'Start');
    await expect(a.locator('[data-ck-note]')).toBeVisible({ timeout: WAIT });
    await a.context().setOffline(true);
    await myGo(a);
    const own = /The Tide/.test(await cell(a, 1).getAttribute('aria-label')) ? 1 : 0;
    const s = (x) => (own ? 33 - x : x);
    await press(a, 'What would the Tide do?');
    await expect(a.locator('[data-tb-mark="hint"]')).toHaveCount(2, { timeout: WAIT });
    await shot('hint', a);
    const before = await boardOf(a);
    await cell(a, s(11)).click();
    await cell(a, s(15)).click();
    if (await button(a, 'Play').isVisible()) await press(a, 'Play').catch(() => undefined);
    await myGo(a);
    const after = await boardOf(a);
    expect(after).not.toBe(before);
    await shot('solo', a);
    await a.context().setOffline(false);
  });
}
