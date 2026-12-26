// The awkward corners: deep words, hold course, bad guesses, passing, withdrawing, a full plate, letting go, calling off.
// Not part of the module's main run. The narrowest phone in the dark theme is where it earns its keep:
//   node scripts/play.mjs word-kelp-code --file src/features/word-kelp-code/edges.play.mjs --theme dark --w 360 --h 640
export const timeout = 600;

export default async function ({ a, b, pair, shot, step, expect, open, goto, allowErrors }) {
  const nameA = pair.a.name, nameB = pair.b.name;
  const button = (p, name) => p.getByRole('button', { name });
  const type = (p, w) => p.keyboard.type(w, { delay: 40 });
  /** Enter rests until the dictionary is there, which takes a while on a busy machine. */
  const dictionary = (p) => expect(p.getByText('Fetching the dictionary…')).toHaveCount(0, { timeout: 30000 });
  /** On a starved machine the rules can open again before the "seen" mark has been read. */
  const settle = async (p) => {
    await p.waitForTimeout(1200);
    if (!(await button(p, 'Got it').isVisible())) return;
    await button(p, 'Got it').tap();
    await expect(button(p, 'Got it')).toHaveCount(0); // the sheet keeps the keys until it is gone
    await p.waitForTimeout(300);
  };
  const guess = async (p, w) => { await dictionary(p); await settle(p); await type(p, w); await p.keyboard.press('Enter'); await p.waitForTimeout(900); };
  const clear = async (p) => { for (let i = 0; i < 6; i++) await p.keyboard.press('Backspace'); };
  const hide = async (p, word, sub = '/new') => { await open(p, sub); await expect(button(p, 'Tie it in kelp')).toBeEnabled({ timeout: 30000 }); await type(p, word); };
  /** The rules open by themselves on somebody's first board, a moment after the screen. */
  const rules = async (p) => {
    const seen = await button(p, 'Got it').waitFor({ timeout: 8000 }).then(() => true, () => false);
    if (!seen) return;
    await button(p, 'Got it').tap();
    await expect(button(p, 'Got it')).toBeHidden();
  };
  const wide = async (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  allowErrors(/409|conflict/i); // the held-back ending below loses its compare-and-set on purpose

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
    await expect(a.getByText(/is waiting for/)).toBeVisible({ timeout: 25000 });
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
    await expect(a.getByText(/is waiting for/)).toBeVisible({ timeout: 25000 });
    await open(b, '/');
    await b.getByText(/word for you/).first().tap();
    await button(b, 'Not now').tap();
    await button(b, 'Pass').tap();
    await expect(a.getByText(`${nameB} passed on this one`)).toBeVisible({ timeout: 25000 });
    await button(a, 'Clear').tap();
    await expect(a.getByText(/passed on this one/)).toHaveCount(0);
  });
  await step('hold course and bad guesses cost nothing', async () => {
    await hide(a, 'beach', '/new?len=5&hc=1');
    await button(a, 'Tie it in kelp').tap();
    await expect(a.getByText(/is waiting for/)).toBeVisible({ timeout: 25000 });
    await b.getByText(/word for you/).first().tap();
    await b.waitForTimeout(600);
    await type(b, 'coral');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 25000 });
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
    await expect(b.getByText('9 left')).toBeVisible();
    if (await wide(b) > 0) throw new Error('board overflows');
  });
  await step('a vouched word counts in the same open board', async () => {
    // The offer stays for three and a half seconds; Enter on the same word brings it back.
    await b.keyboard.press('Enter');
    await button(b, "That's a word!").tap({ timeout: 3000 });
    await expect(button(b, `Ask ${nameA} to vouch`)).toBeVisible();
    await shot('ask-to-vouch', { only: 'b' });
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
    await expect(b.getByText('This one got away.')).toBeVisible({ timeout: 25000 });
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
      await expect(a.getByText(/word is waiting for/).first()).toBeVisible({ timeout: 25000 });
    }
    await expect(button(a, 'Hide a word')).toBeDisabled();
    await expect(a.getByText(/Three duels on your plate/)).toBeVisible();
    await shot('plate-full');
    await open(b, '/');
    await b.getByText(/6-letter word for you/).first().tap();
    await b.waitForTimeout(600);
    await type(b, 'garden');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 25000 });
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
    await b.waitForURL(/\/m\//, { timeout: 25000 });
    await b.waitForTimeout(600);
    await guess(b, 'candle');
    await open(a, `/m/${(await b.evaluate(() => location.pathname)).split('/').pop()}`);
    await settle(a);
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
  await step('the first finisher hears of the reveal even when their own phone writes the ending', async () => {
    await open(b, '/');
    await b.getByText(/6-letter word for you/).first().tap();
    await expect(button(b, 'Tie it in kelp and start')).toBeEnabled({ timeout: 30000 });
    await type(b, 'market');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 25000 });
    const id = (await b.evaluate(() => location.pathname)).split('/').pop();
    for (const w of ['orange', 'silver', 'pocket']) if (!(await b.getByText(/Cracked in/).isVisible())) await guess(b, w);
    await expect(b.getByText(/Your half is in|Sealed|Cracked in/).first()).toBeVisible();
    await b.waitForTimeout(2500);
    // A closes last. Any ending that A's phone tries to write is held back, so B's phone writes it from the lobby.
    const isEnding = (message) => String(message).includes('word-kelp-code.matches') && String(message).includes('"finished"');
    let written = 0;
    b.on('websocket', (ws) => ws.on('framesent', ({ payload }) => { if (isEnding(payload)) written += 1; }));
    await open(b, '/');
    await a.routeWebSocket(/.*/, (phone) => {
      const server = phone.connectToServer();
      phone.onMessage((message) => {
        if (isEnding(message)) setTimeout(() => server.send(message), 6000);
        else server.send(message);
      });
    });
    await open(a, `/m/${id}`);
    await guess(a, 'market');
    await expect(b.getByText('The reveal is ready').first()).toBeVisible({ timeout: 30000 });
    await b.waitForTimeout(8000);
    if (written === 0) throw new Error("B's phone did not write the ending, so this proved nothing");
    await goto(b, '/inbox');
    await expect(b.getByText('The reveal is ready').first()).toBeVisible({ timeout: 20000 });
    await shot('inbox-first-finisher', { only: 'b' });
  });
  await step('the card on Home', async () => {
    await goto(b, '/');
    const card = b.locator('[data-card="widget:word-kelp-code"], [data-widget="word-kelp-code"]');
    await expect(card).toHaveCount(1, { timeout: 30000 });
    await expect(card.getByText('The reveal is ready')).toHaveCount(1, { timeout: 15000 });
    // Home shows very few cards on a couple's first day. Ours is mounted but folded away, so unfold it to look at it.
    await card.evaluate((el) => { el.hidden = false; });
    await card.scrollIntoViewIfNeeded();
    await shot('home-card', { only: 'b' });
    // After this many duels Home may be showing a level-up sheet on top, which is not what this step is about.
    await card.getByText('The reveal is ready').dispatchEvent('click');
    await b.waitForURL(/\/f\/word-kelp-code\/m\//, { timeout: 25000 });
    await expect(button(b, /^Rematch/)).toBeVisible({ timeout: 30000 });
    await b.waitForTimeout(800);
    await shot('reveal-from-home', { only: 'b' });
    if (await wide(b) > 0) throw new Error('reveal overflows');
  });
}
