// Stepping Stones on two phones: practice, a relay, a sealed Versus with a tossed stone, a meet, a written crossing.
// The waiting views link to word-tide-table.
export const timeout = 480;

export default async function ({ a, b, pair, shot, step, expect, reload, open, goto }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const button = (page, name, exact = false) => page.getByRole('button', { name, exact });
  const slow = { timeout: 30_000 };
  const stone = (page, word) => page.getByRole('listitem', { name: new RegExp(`Stone \\d+, ${word}`, 'i') }).first();
  const steps = (page, text) => expect(page.getByTestId('step-counter')).toContainText(text, slow);

  /** Changes one letter of the end word on the keys and lays it. */
  const spell = async (page, from, to) => {
    await expect(page.getByText('Fetching the dictionary…')).toHaveCount(0, slow);
    const i = [...to].findIndex((ch, n) => ch !== from[n]);
    await page.getByRole('button', { name: new RegExp(`^Letter ${i + 1} of ${from.length}, ${from[i]}`, 'i') }).tap(slow);
    await page.keyboard.press(to[i]);
    await page.keyboard.press('Enter');
  };
  const lay = async (page, from, to) => {
    await spell(page, from, to);
    await expect(stone(page, to)).toBeVisible(slow);
  };
  /** The rules open by themselves the first time somebody stands on the bank. */
  const closeRules = async (page) => {
    await button(page, 'Got it').tap(slow);
    await expect(button(page, 'Got it')).toBeHidden();
  };
  const find = async (page, query) => {
    await open(page, `/new?${query}`);
    await expect(button(page, 'Find a stream')).toBeEnabled(slow);
    await button(page, 'Find a stream').tap();
  };
  const pathOf = (page) => new URL(page.url()).pathname.replace(/^\/f\/word-stepping-stones/, '');

  await step('a new stream is friendly', async () => {
    await expect(a.getByText('No crossings yet. The stream is waiting.')).toBeVisible(slow);
    await expect(a.getByText('Pick a way across.')).toBeVisible();
    await shot('lobby-empty');
  });

  await step('A practises: entry, step back, ears, reload, offline', async () => {
    await open(a, '/solo?len=4&dist=short&pair=wave-sand');
    await closeRules(a);
    await expect(button(a, 'Step back')).toBeDisabled();
    await lay(a, 'wave', 'save');
    await steps(a, 'Step 1 · par 3');
    // A word that is already a stone, and a word that is not one.
    await spell(a, 'save', 'wave');
    await expect(a.getByText('Already a stone. Step back instead.').first()).toBeVisible();
    await spell(a, 'save', 'savq');
    await expect(a.getByText(/not in our dictionary|dictionary shrugs|no sign of that one/i).first()).toBeVisible();
    await steps(a, 'Step 1 · par 3');
    await button(a, "Otter's ears: warmer or colder").tap();
    await a.waitForTimeout(1200);
    await button(a, 'Step back').tap();
    await steps(a, 'Step 2 · par 3');
    await expect(a.getByTestId('ears-line')).toHaveText(/colder|further off/i, slow);
    await lay(a, 'wave', 'save');
    await expect(a.getByTestId('ears-line')).toHaveText(/warmer|closer/i);
    await shot('solo-board');
    await reload(a);
    await steps(a, 'Step 3 · par 3');
    await expect(stone(a, 'save')).toBeVisible();
    await a.context().setOffline(true);
    await lay(a, 'save', 'sane');
    await spell(a, 'sane', 'sand');
    await expect(a.getByTestId('finish')).toContainText('5 steps · par 3');
    await expect(a.getByTestId('finish')).toContainText('Damp toes');
    await expect(a.getByTestId('finish')).toContainText("Otter's ears");
    await a.waitForTimeout(1500);
    await shot('solo-finish');
    await a.context().setOffline(false);
  });

  let relay;
  await step('a relay, one stone each', async () => {
    await find(a, 'mode=relay&pair=wave-sand');
    await a.waitForURL(/\/m\//, slow);
    relay = pathOf(a);
    await expect(a.getByTestId('match-banner')).toContainText('Your stone.', slow);
    await lay(a, 'wave', 'save');
    await expect(a.getByTestId('match-banner')).toContainText(`${nameB}'s stone.`, slow);
    await expect(a.getByText('Meanwhile:')).toBeVisible();
    await expect(a.getByText('Practise a crossing')).toBeVisible();
    await expect(button(a, 'Lay stone')).toHaveCount(0);
    await shot('relay-waiting');
    await b.getByText(/Your stone · WAVE → SAND/).tap(slow);
    await closeRules(b);
    await expect(b.getByTestId('match-banner')).toContainText(`${nameA} laid SAVE.`, slow);
    await expect(b.getByRole('listitem', { name: `Stone 1, SAVE, laid by ${nameA}, changed letter 1` })).toBeVisible();
    await shot('relay-turn');
  });

  await step('a relay move needs a connection, and the draft waits', async () => {
    await b.context().setOffline(true);
    await expect(b.getByText('Offline', { exact: true }).first()).toBeVisible(slow);
    await spell(b, 'save', 'sane');
    await expect(b.getByText(/This one needs a connection/)).toBeVisible();
    await expect(button(b, /changed to N/)).toBeVisible();
    await shot('relay-offline');
    await b.context().setOffline(false);
    await expect(b.getByText('Offline', { exact: true })).toHaveCount(0, slow);
    await b.keyboard.press('Enter');
    await expect(b.getByTestId('match-banner')).toContainText(`${nameA}'s stone.`, slow);
  });

  await step('toss it back once, then across together', async () => {
    await expect(a.getByTestId('match-banner')).toContainText(`${nameB} laid SANE.`, slow);
    await button(a, 'Toss it back').tap();
    await expect(b.getByTestId('match-banner')).toContainText(`${nameA} tossed it to you.`, slow);
    await expect(button(b, 'Toss it back')).toBeDisabled();
    await spell(b, 'sane', 'sand');
    for (const page of [a, b]) {
      await expect(page.getByTestId('finish')).toContainText('3 steps · par 3', slow);
      await expect(page.getByTestId('finish')).toContainText('Dry paws');
    }
    await a.waitForTimeout(1600);
    await shot('relay-finish');
    await reload(a);
    await expect(a.getByTestId('finish')).toContainText('3 steps · par 3', slow);
    for (const page of [a, b]) {
      await open(page, '/');
      await expect(button(page, /Relay.*WAVE → SAND.*3 steps · par 3/)).toBeVisible(slow);
    }
  });

  let round;
  await step('A sets a Versus and crosses first; nothing leaks', async () => {
    await find(a, 'mode=versus&pair=cake-tart');
    await a.waitForURL(/\/v\//, slow);
    round = pathOf(a);
    await expect(a.getByText('The banks appear when you start.', { exact: false })).toBeVisible(slow);
    await expect(a.getByText(/CAKE/)).toHaveCount(0);
    await shot('versus-ready');
    await button(a, 'Start crossing').tap();
    await lay(a, 'cake', 'care');
    await lay(a, 'care', 'cart');
    await spell(a, 'cart', 'tart');
    await expect(a.getByTestId('finish')).toContainText('3 steps · par 3', slow);
    await expect(a.getByText('Practise a crossing')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('versus-waiting');
    await expect(b.getByText('Versus · 4 letters · par 3')).toBeVisible(slow);
    await expect(b.getByText(/CAKE|CARE|CART/)).toHaveCount(0);
  });

  await step('A tosses two stones and no third; B uses one', async () => {
    await b.getByText('Versus · 4 letters · par 3').tap();
    await button(b, 'Start crossing').tap(slow);
    await button(a, `Toss ${nameB} a stone`).tap();
    await a.waitForTimeout(600);
    await button(a, `Toss ${nameB} a stone`).tap();
    await expect(button(a, `Toss ${nameB} a stone`)).toHaveCount(0);
    await expect(button(b, `Use ${nameA}'s stone`)).toBeVisible(slow);
    await b.waitForTimeout(1000);
    await shot('versus-gift');
    await button(b, `Use ${nameA}'s stone`).tap();
    await steps(b, 'Step 1 · par 3');
    await expect(b.getByRole('listitem', { name: /^Stone 1, / })).toHaveCount(1);
    await button(b, 'Step back').tap();
    await steps(b, 'Step 2 · par 3');
    await lay(b, 'cake', 'care');
    await lay(b, 'care', 'cart');
    await spell(b, 'cart', 'tart');
  });

  await step('the reveal, the same from both sides', async () => {
    await expect(b.getByText(new RegExp(`${nameA}.*2 steps`)).first()).toBeVisible(slow);
    await expect(a.getByRole('heading', { name: 'CAKE → TART' }).last()).toBeVisible(slow);
    await expect(a.getByText(/2 steps/).first()).toBeVisible(slow);
    await a.waitForTimeout(1800);
    await shot('versus-reveal');
    await reload(a);
    await expect(a.getByText('5 steps · 1 back', { exact: false })).toBeVisible(slow);
    await open(a, '/');
    await expect(a.getByText(`You 1 · In step 0 · ${nameB} 0`)).toBeVisible(slow);
    await expect(a.getByText('The reveal is ready')).toHaveCount(0);
  });

  await step('they walk from both banks and meet', async () => {
    await find(a, 'mode=meet&pair=wave-sand');
    await a.waitForURL(/\/x\//, slow);
    await open(b, '/');
    await b.getByText(`Meet ${nameA}`).tap(slow);
    await lay(b, 'sand', 'sank');
    await expect(stone(a, 'sank')).toBeVisible(slow);
    await expect(a.getByText(`${nameB} is here`)).toBeVisible(slow);
    await shot('meet-board');
    await button(b, 'Step back').tap();
    await lay(b, 'sand', 'sane');
    await spell(a, 'wave', 'save');
    for (const page of [a, b]) {
      await expect(page.getByTestId('finish')).toContainText('5 steps · par 3', slow);
      await expect(page.getByRole('img', { name: 'Paws linked here' })).toBeVisible();
    }
    await a.waitForTimeout(1600);
    await shot('meet-finish');
  });

  await step('A writes a crossing with a note', async () => {
    await open(a, '/write');
    await expect(a.getByText('Fetching the dictionary…')).toHaveCount(0, slow);
    const line = a.getByTestId('check-line');
    await expect(line).toHaveText('Two words, same length.');
    await a.getByRole('radio', { name: '5 letters' }).tap();
    await a.keyboard.type('grapejuice', { delay: 40 });
    await expect(line).toHaveText('No way across between these two. Try another far bank?', slow);
    await expect(button(a, `Send to ${nameB}`)).toBeDisabled();
    await a.getByRole('radio', { name: '4 letters' }).tap();
    for (let i = 0; i < 9; i++) await a.keyboard.press('Backspace');
    await a.keyboard.type('kisshugs', { delay: 40 });
    await expect(line).toHaveText('Crossable. Par 3.', slow);
    await a.getByLabel('A note for the far bank (optional)').fill('You found the short way to me.');
    await shot('write');
    await button(a, `Send to ${nameB}`).tap();
    await expect(a.getByText('Not opened yet')).toBeVisible(slow);
  });

  await step('B crosses it while A is away, and finds the note later', async () => {
    await a.context().setOffline(true);
    await open(b, '/');
    await b.getByText(`${nameA} wrote you a crossing`).first().tap(slow);
    await steps(b, 'Step 0 · par 3');
    await b.getByRole('button', { name: 'More' }).tap();
    await b.getByRole('menuitem', { name: 'Swim for it' }).tap();
    await expect(b.getByText('Swim the rest?')).toBeVisible();
    await button(b, 'Keep going').tap();
    await lay(b, 'kiss', 'hiss');
    await lay(b, 'hiss', 'huss');
    await spell(b, 'huss', 'hugs');
    await expect(b.getByTestId('finish')).toContainText('3 steps · par 3', slow);
    await expect(b.getByText(`${nameA}'s note floats over`, { exact: false })).toBeVisible();
    await shot('mail-waiting-note');
    await a.context().setOffline(false);
    await expect(b.getByText('You found the short way to me.')).toBeVisible({ timeout: 60_000 });
    await shot('mail-note');
    await expect(a.getByText(`${nameB} crossed in`, { exact: false }).first()).toBeVisible(slow);
    await a.getByText(`${nameB} crossed in`, { exact: false }).first().tap();
    await expect(a.getByRole('heading', { name: `${nameB}'s crossing` })).toBeVisible(slow);
    await shot('mail-author');
  });

  await step('a fourth sealed round has to wait', async () => {
    for (let i = 0; i < 3; i++) {
      await find(a, 'mode=versus&len=5&dist=long');
      await a.waitForURL(/\/v\//, slow);
    }
    await open(a, '/');
    await expect(a.getByText('Three sealed rounds waiting. Cross one first.')).toBeVisible(slow);
    await expect(button(a, /^Versus.*Three sealed rounds/)).toBeDisabled();
    await shot('lobby-full');
  });

  await step('old links end somewhere friendly', async () => {
    await open(b, '/v/nowhere');
    await expect(b.getByText('This crossing has washed away')).toBeVisible(slow);
    await button(b, 'Back to the stream').tap();
    await open(b, relay);
    await expect(b.getByTestId('finish')).toContainText('Dry paws', slow);
    await open(b, round);
    await expect(b.getByText(/3 steps/).first()).toBeVisible(slow);
    await goto(b, '/inbox');
    await expect(b.getByText('A Versus crossing is waiting').first()).toBeVisible(slow);
    await shot('inbox');
  });
}
