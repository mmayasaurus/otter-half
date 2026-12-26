// Kelp Code on two phones: a whole duel, the hand-over in both directions, reloads, guessing offline, a rematch.
export const timeout = 420;

export default async function ({ a, b, pair, shot, step, expect, reload, open, goto }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const id = (page) => page.url().match(/\/m\/([^/?]+)/)?.[1];
  const button = (page, name) => page.getByRole('button', { name });
  /** Enter rests until the dictionary is there, which takes a while on a busy machine. */
  const guess = async (page, word) => {
    await expect(page.getByText('Fetching the dictionary…')).toHaveCount(0, { timeout: 30_000 });
    await page.keyboard.type(word, { delay: 40 });
    await page.keyboard.press('Enter');
  };
  /** The rules open by themselves the first time somebody plays. */
  const closeRules = async (page) => {
    await button(page, 'Got it').tap();
    await expect(button(page, 'Got it')).toBeHidden();
  };

  /** The activity feed, and everything in it that would tell how the first duel ended. */
  const wake = (page) => goto(page, '/activity');
  const ENDING = /won Kelp Code|took this one|cracked .* word/;

  await step('a new shore is friendly and empty', async () => {
    await expect(a.getByText('No words in the kelp yet')).toBeVisible();
    await shot('lobby-empty');
  });

  await step('A hides a word', async () => {
    await button(a, 'Hide a word').tap();
    await expect(a.getByRole('radio', { name: '5 letters' })).toBeVisible();
    await a.waitForTimeout(600);
    await guess(a, 'zzzzz');
    await expect(a.getByText(/Not in our dictionary/).first()).toBeVisible();
    for (let i = 0; i < 5; i++) await a.keyboard.press('Backspace');
    await a.keyboard.type('coral', { delay: 40 });
    await expect(a.getByText('Fair game. A word most people know.')).toBeVisible();
    await shot('hide-word');
    await button(a, 'Tie it in kelp').tap();
    await expect(a.getByText(`Your 5-letter word is waiting for ${nameB}`)).toBeVisible({ timeout: 10_000 });
  });

  await step('B finds the invite and hides one back', async () => {
    await b.getByText(`${nameA} hid a 5-letter word for you`).first().tap();
    await expect(b.getByText(/coral/i)).toHaveCount(0);
    await b.keyboard.type('beach', { delay: 40 });
    await shot('hide-back');
    await button(b, 'Tie it in kelp and start').tap();
    await b.waitForURL(/\/m\//, { timeout: 15_000 });
    await closeRules(b);
  });

  await step('A cracks it in two while B sees only a count', async () => {
    await a.getByText(`Crack ${nameB}'s word · 5 letters`).tap();
    await closeRules(a);
    await guess(a, 'reach');
    await expect(b.getByText('1 guess', { exact: true })).toBeVisible();
    await expect(b.getByText(/reach/i)).toHaveCount(0);
    await a.waitForTimeout(1200);
    await shot('crack');
    await reload(a);
    await expect(a.getByText('9 left')).toBeVisible();
    await guess(a, 'beach');
    await expect(b.getByText('2 guesses', { exact: true })).toBeVisible();
    await expect(a.getByText('Cracked in 2.')).toBeVisible({ timeout: 10_000 });
    await expect(a.getByText(/coral/i)).toHaveCount(0);
    await shot('waiting');
  });

  await step('B answers while A is on another screen', async () => {
    await a.getByRole('button', { name: 'Back', exact: true }).tap();
    await expect(a.getByText(`Sealed until ${nameB} finishes`)).toBeVisible();
    await shot('lobby-waiting');
    await b.context().setOffline(true);
    await guess(b, 'coral');
    await expect(b.getByText('First try. Are you two sharing a brain?')).toBeVisible();
    await b.waitForTimeout(2500);
    await expect(b.getByText('Cracked in 1.')).toBeVisible();
    await shot('waiting-offline');
    await b.context().setOffline(false);
  });

  let first;
  await step('both watch the same reveal, each from their own side', async () => {
    await expect(a.getByText('The reveal is ready').first()).toBeVisible({ timeout: 40_000 });
    // The inbox says that it is ready, never who won.
    await goto(a, '/inbox');
    await expect(a.getByText('The reveal is ready').first()).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText(/won Kelp Code/)).toHaveCount(0);
    await shot('inbox', { only: 'a' });
    await open(a, '/');
    // The first to watch must not give the ending away on the other one's feed.
    await expect(button(b, 'Rematch')).toBeVisible({ timeout: 30_000 });
    await b.waitForTimeout(4000);
    await wake(a);
    await a.waitForTimeout(3000);
    await expect(a.getByText(ENDING)).toHaveCount(0);
    await open(a, '/');
    await a.getByText('Both boards are in.').tap();
    await a.waitForTimeout(1500);
    await shot('curtain');
    for (const page of [a, b]) {
      await expect(button(page, 'Rematch')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText('BEACH', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('CORAL', { exact: true }).first()).toBeVisible();
      await expect(page.getByText(/one guess/).first()).toBeVisible();
    }
    await a.waitForTimeout(1500);
    await shot('reveal');
    first = id(a);
    await reload(a);
    await expect(button(a, 'Rematch')).toBeVisible();
  });

  await step('the record counts one win for B on both phones', async () => {
    await open(a, '/');
    await open(b, '/');
    await expect(a.getByText('You 0', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(a.getByText(`${nameB} 1`, { exact: true })).toBeVisible();
    await expect(b.getByText('You 1', { exact: true })).toBeVisible();
    await expect(b.getByText(`${nameA} 0`, { exact: true })).toBeVisible();
    await shot('lobby-history');
    // Both have watched now, so the feed may tell it: once, and with each one's quick crack.
    await wake(a);
    await expect(a.getByText(/won Kelp Code against|took this one/)).toHaveCount(1, { timeout: 30_000 });
    await expect(a.getByText(/on the very first guess/)).toHaveCount(1);
    await shot('feed', { only: 'a' });
  });

  await step('both ask for the same rematch: one duel comes of it', async () => {
    await open(a, `/m/${first}`);
    await open(b, `/m/${first}`);
    await button(a, 'Rematch').tap();
    await button(b, 'Rematch').tap();
    await a.waitForURL(/\/new/);
    await b.waitForURL(/\/new/);
    await a.waitForTimeout(600);
    await a.keyboard.type('maple', { delay: 40 });
    await button(a, 'Tie it in kelp').tap();
    await expect(a.getByText(`Your 5-letter word is waiting for ${nameB}`)).toBeVisible({ timeout: 10_000 });
    await b.keyboard.type('ocean', { delay: 40 });
    await button(b, 'Tie it in kelp').tap();
    await b.waitForURL(/\/m\//, { timeout: 15_000 });
    await expect(a.getByText(`Crack ${nameB}'s word · 5 letters`)).toHaveCount(1);
  });

  await step('the rematch ends in sync', async () => {
    await b.waitForTimeout(600);
    await guess(b, 'maple');
    await a.getByText(`Crack ${nameB}'s word · 5 letters`).tap();
    await expect(a.getByText('10 left')).toBeVisible();
    await guess(a, 'ocean');
    for (const page of [a, b]) await expect(button(page, 'Rematch')).toBeVisible({ timeout: 30_000 });
    await a.waitForTimeout(800);
    await shot('reveal-in-sync');
    await open(a, '/');
    await expect(a.getByText('In sync 1', { exact: true })).toBeVisible({ timeout: 10_000 });
  });

  await step('practice keeps its place and can show the answer', async () => {
    await button(a, 'Practise').tap();
    await expect(a.getByText('10 left')).toBeVisible({ timeout: 10_000 });
    await guess(a, 'crane');
    await expect(a.getByText('9 left')).toBeVisible();
    await a.waitForTimeout(1000);
    await reload(a);
    await expect(a.getByText('9 left')).toBeVisible();
    await shot('practice');
    await button(a, 'More').tap();
    await a.getByRole('menuitem', { name: 'Show me' }).tap();
    await button(a, 'Show me').tap();
    await expect(a.getByText(/^It was [A-Z]{5}\.$/)).toBeVisible();
    await expect(a.getByText(/Played 1 · cracked 0/)).toBeVisible();
    await shot('practice-result');
    await button(a, 'Next word').tap();
    await expect(a.getByText('10 left')).toBeVisible();
  });
}
