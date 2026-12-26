// The awkward corners: deep words, hold course, bad guesses, passing, withdrawing, a full plate, letting go, calling off.
// Not part of the module's main run. The narrowest phone in the dark theme is where it earns its keep:
//   node scripts/play.mjs word-kelp-code --file src/features/word-kelp-code/edges.play.mjs --theme dark --w 360 --h 640
export const timeout = 600;

export default async function ({ a, b, pair, shot, step, expect, open, goto }) {
  const nameA = pair.a.name, nameB = pair.b.name;
  const button = (p, name) => p.getByRole('button', { name });
  const type = (p, w) => p.keyboard.type(w, { delay: 40 });
  const guess = async (p, w) => { await type(p, w); await p.keyboard.press('Enter'); await p.waitForTimeout(900); };
  const clear = async (p) => { for (let i = 0; i < 6; i++) await p.keyboard.press('Backspace'); };
  const hide = async (p, word, sub = '/new') => { await open(p, sub); await p.waitForTimeout(700); await type(p, word); };
  /** The rules open by themselves on somebody's first board, a moment after the screen. */
  const rules = async (p) => {
    await expect(button(p, 'Got it')).toBeVisible({ timeout: 15000 });
    await button(p, 'Got it').tap();
    await expect(button(p, 'Got it')).toBeHidden();
  };
  const wide = async (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  await step('short, unknown and deep words', async () => {
    await hide(a, 'cor');
    await a.keyboard.press('Enter');
    await expect(a.getByText('Needs 5 letters.').first()).toBeVisible();
    await clear(a);
    await type(a, 'xylem');
    await a.waitForTimeout(400);
    await shot('meter');
    await clear(a);
    await a.getByRole('switch').tap();
    await type(a, 'llama');
    await expect(a.getByText('Double letter. Sneaky.')).toBeVisible();
    await shot('meter-double');
    await button(a, 'Tie it in kelp').tap();
    await a.waitForTimeout(400);
    const yes = button(a, 'Yes, hide it');
    if (await yes.isVisible()) await yes.tap();
    await expect(a.getByText(/is waiting for/)).toBeVisible({ timeout: 15000 });
    if (await wide(a) > 0) throw new Error('lobby overflows');
  });
  await step('withdraw', async () => {
    await button(a, 'More').first().tap();
    await shot('invite-menu');
    await a.getByRole('menuitem', { name: 'Withdraw' }).tap();
    await button(a, 'Withdraw').tap();
    await expect(a.getByText(/is waiting for/)).toHaveCount(0);
    await expect(b.getByText(/word for you/)).toHaveCount(0);
  });
  await step('pass and clear', async () => {
    await hide(a, 'maple');
    await button(a, 'Tie it in kelp').tap();
    await expect(a.getByRole('status', { name: 'Hidden' })).toBeVisible();
    await a.waitForTimeout(450);
    await shot('wrapped', { only: 'a', settle: 0 });
    await expect(a.getByText(/is waiting for/)).toBeVisible({ timeout: 15000 });
    await open(b, '/');
    await b.getByText(/word for you/).first().tap();
    await button(b, 'Not now').tap();
    await button(b, 'Pass').tap();
    await expect(a.getByText(`${nameB} passed on this one`)).toBeVisible({ timeout: 10000 });
    await button(a, 'Clear').tap();
    await expect(a.getByText(/passed on this one/)).toHaveCount(0);
  });
  await step('hold course and bad guesses cost nothing', async () => {
    await open(a, '/new?len=5&hc=1');
    await a.waitForTimeout(700);
    await type(a, 'beach');
    await button(a, 'Tie it in kelp').tap();
    await expect(a.getByText(/is waiting for/)).toBeVisible({ timeout: 15000 });
    await b.getByText(/word for you/).first().tap();
    await b.waitForTimeout(600);
    await type(b, 'coral');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 15000 });
    await rules(b);
    await guess(b, 'reach');
    await expect(b.getByText('9 left')).toBeVisible();
    await guess(b, 'coral');
    await expect(b.getByText(/Hold course: keep E in spot 2/).first()).toBeVisible();
    await shot('hold-course');
    await clear(b);
    await guess(b, 'reach');
    await expect(b.getByText('Already in the net.').first()).toBeVisible();
    await clear(b);
    await guess(b, 'qeach');
    await shot('unknown-guess');
    await expect(b.getByText('9 left')).toBeVisible();
    if (await wide(b) > 0) throw new Error('board overflows');
  });
  await step('a vouched word counts in the same open board', async () => {
    await button(b, "That's a word!").tap();
    await button(b, `Ask ${nameA} to vouch`).tap();
    await a.getByText(`${nameB} thinks this is a word`).tap();
    await button(a, 'Vouch for qeach').tap();
    await shot('vouch');
    await a.waitForTimeout(6000); // the verdict can be undone for four seconds
    await open(b, `/m/${(await b.evaluate(() => location.pathname)).split('/').pop()}`);
    await b.waitForTimeout(1500);
    await guess(b, 'qeach');
    await expect(b.getByText('8 left')).toBeVisible();
  });
  await step('letting go, washing out', async () => {
    await button(b, 'More').tap();
    await b.getByRole('menuitem', { name: 'Let this one go' }).tap();
    await button(b, 'Let it go').tap();
    await expect(b.getByText('This one got away.')).toBeVisible({ timeout: 10000 });
    await expect(b.getByText(/beach/i)).toHaveCount(0);
    await a.getByText(/Crack .* word/).first().tap();
    await rules(a);
    const misses = ['light', 'spend', 'fudge', 'whisk', 'jumpy', 'width', 'ninth', 'empty', 'tight', 'dusty'];
    for (const w of misses.slice(0, 5)) await guess(a, w);
    await shot('five-rows');
    for (const w of misses.slice(5, 9)) await guess(a, w);
    await expect(a.getByText('Last one.', { exact: true })).toBeVisible();
    await shot('nine-rows');
    await guess(a, misses[9]);
    for (const p of [a, b]) await expect(button(p, /^Rematch/)).toBeVisible({ timeout: 30000 });
    await expect(a.getByText('CORAL', { exact: true }).first()).toBeVisible();
    await a.waitForTimeout(800);
    await shot('both-away');
    if (await wide(a) > 0) throw new Error('reveal overflows');
  });
  await step('six letters, and a full plate', async () => {
    for (const w of ['orange', 'silver', 'pocket']) {
      await hide(a, w, '/new?len=6');
      await button(a, 'Tie it in kelp').tap();
      await expect(a.getByText(/word is waiting for/).first()).toBeVisible({ timeout: 15000 });
    }
    await expect(button(a, 'Hide a word')).toBeDisabled();
    await expect(a.getByText(/Three duels on your plate/)).toBeVisible();
    await shot('plate-full');
    await open(b, '/');
    await b.getByText(/6-letter word for you/).first().tap();
    await b.waitForTimeout(600);
    await type(b, 'garden');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 15000 });
    await b.waitForTimeout(600);
    const first = (await b.evaluate(() => location.pathname)).split('/').pop();
    for (const w of ['orange', 'silver', 'pocket']) if (!(await b.getByText(/Cracked in/).isVisible())) await guess(b, w);
    await b.waitForTimeout(2500);
    await open(a, `/m/${first}`);
    await a.waitForTimeout(600);
    await guess(a, 'planet');
    await guess(a, 'garden');
    for (const p of [a, b]) await expect(button(p, /^Rematch/)).toBeVisible({ timeout: 30000 });
    await a.waitForTimeout(800);
    await shot('reveal-six');
    if (await wide(a) > 0) throw new Error('six-letter reveal overflows');
  });
  await step('calling it off ends it for both', async () => {
    await open(b, '/');
    await b.getByText(/6-letter word for you/).first().tap();
    await b.waitForTimeout(600);
    await type(b, 'basket');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 15000 });
    await b.waitForTimeout(600);
    await guess(b, 'candle');
    await open(a, `/m/${(await b.evaluate(() => location.pathname)).split('/').pop()}`);
    await button(a, 'More').tap();
    await a.getByRole('menuitem', { name: 'Call it off' }).tap();
    await shot('call-off-ask');
    await button(a, 'Call it off').tap();
    for (const p of [a, b]) await expect(button(p, /^Rematch/)).toBeVisible({ timeout: 30000 });
    await expect(b.getByText('unfinished').first()).toBeVisible();
    await a.waitForTimeout(800);
    await shot('called-off');
    await open(a, '/');
    await a.waitForTimeout(800);
    await shot('lobby-full', { fullPage: true });
    await button(a, 'Settings').tap();
    await a.waitForTimeout(500);
    await shot('settings');
  });
  await step('the card on Home', async () => {
    await goto(a, '/');
    await a.getByText('Your words are waiting').or(a.getByText('hid a word for you')).or(a.getByText('to crack')).or(a.getByText(`Hide a word for ${nameB}`)).first().scrollIntoViewIfNeeded();
    await shot('home-card', { only: 'a' });
  });
}
