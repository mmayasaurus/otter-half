// Two phones on the kit's demo game (spec section 10, item 17). Run: node scripts/play.mjs word-duo-kit
export const route = '/src/kits/word-duo-kit/dev/demo.html?page=live';
export const timeout = 500;

const phase = (page) => page.getByTestId('phase');
const waitAll = (...jobs) => Promise.all(jobs);
const pearls = (page) => page.evaluate(async () => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load('core.wallet');
  return db.get('core.wallet', 'wallet')?.data?.pearls ?? 0;
});

export default async function ({ a, b, pair, shot, step, expect, reload, allowErrors }) {
  const A = pair.a.name;
  const B = pair.b?.name;

  if (!b) {
    // node scripts/play.mjs word-duo-kit --unpaired
    await step('alone: the puzzle, a round and the refusals all behave', async () => {
      await expect(a.getByTestId('puzzle')).toBeVisible();
      await a.getByRole('button', { name: 'Pick 3' }).click();
      await expect(phase(a)).toHaveText('waiting');
      await expect(a.getByText(/your partner joins the Raft/)).toBeVisible();
      await expect(a.getByRole('textbox', { name: /tease/i })).toHaveCount(0);
      await expect(a.getByRole('button', { name: 'Practise' })).toBeVisible();
      await expect(a.getByRole('button', { name: 'Wrap a hint' })).toBeDisabled();
    });
    await shot('alone', { fullPage: true });
    return;
  }

  await step('both phones get the same day and the same stored puzzle', async () => {
    await waitAll(expect(a.getByTestId('puzzle')).toBeVisible(), expect(b.getByTestId('puzzle')).toBeVisible());
    const text = await a.getByTestId('puzzle').innerText();
    await expect(b.getByTestId('puzzle')).toHaveText(text);
    await expect(b.getByTestId('day')).toHaveText(await a.getByTestId('day').innerText());
  });

  await step('A plays, waits with three things to do, and leaves a tease', async () => {
    await a.getByRole('button', { name: 'Pick 5' }).click();
    await expect(phase(a)).toHaveText('waiting');
    await expect(a.getByText('Number 5', { exact: true })).toBeVisible();
    const list = a.getByRole('list').filter({ hasText: 'Practise' });
    await expect(list.getByRole('button')).toHaveCount(3);
    await a.getByRole('textbox', { name: `Leave ${B} a tease` }).fill('Bring snacks.');
    await shot('a-waits', { only: 'a', fullPage: true });
    await a.getByRole('button', { name: 'Send tease' }).click();
    await expect(a.getByText('You left a tease')).toBeVisible();
  });

  await step('B sees that A has played, and the tease, but not the result', async () => {
    await expect(phase(b)).toHaveText('partner-in');
    await expect(b.getByText(`${A} left a tease`)).toBeVisible();
    await expect(b.getByText('Bring snacks.')).toBeVisible();
    const text = await b.locator('body').innerText();
    if (/Number 5/.test(text)) throw new Error('the sealed result is readable on B');
    await expect(b.getByTestId('inbox-empty')).toBeVisible();
    await shot('b-partner-in');
  });

  let line = '';
  await step('B plays: the curtain lifts on both results', async () => {
    await b.getByRole('button', { name: 'Pick 2' }).click();
    const done = b.getByRole('button', { name: 'Done' });
    await expect(done).toBeVisible();
    await expect(done).toBeFocused();
    await waitAll(expect(b.getByText('Number 2', { exact: true })).toBeVisible(), expect(b.getByText('Number 5', { exact: true })).toBeVisible());
    // The verdict itself, not the screen reader's summary, which also reads out the two numbers.
    line = (await b.getByText(new RegExp(`^(?!.*Number)(.*${A}.*3|.*3.*${A}).*$`)).first().innerText()).trim();
  });

  await step('A has one inbox item, and gets the same card with the same verdict', async () => {
    const item = a.getByRole('button', { name: 'The reveal is ready' });
    await expect(item).toHaveCount(1);
    await reload(a); // a cold open, as from the inbox
    await a.getByRole('button', { name: 'The reveal is ready' }).click();
    await expect(a.getByRole('button', { name: 'Done' })).toBeVisible();
    await expect(a.getByText(line, { exact: true })).toBeVisible();
    await shot('both-revealed');
    await a.getByRole('button', { name: 'Done' }).click();
    await expect(phase(a)).toHaveText('seen');
    await expect(phase(b)).toHaveText('ready');
    await waitAll(expect(a.getByTestId('days')).toHaveText('1'), expect(b.getByTestId('days')).toHaveText('1'));
    await b.getByRole('button', { name: 'Done' }).click(); // reports the pair a third time
    await expect(phase(b)).toHaveText('seen');
    await expect.poll(() => pearls(b)).toBe(1);
  });

  await step('a strict round: the server keeps the first result until the second one exists', async () => {
    for (const page of [a, b]) await page.getByRole('radio', { name: 'Strict' }).or(page.getByRole('button', { name: 'Strict' })).first().click();
    await b.getByRole('button', { name: 'Pick 6' }).click();
    await expect(phase(b)).toHaveText('waiting');
    await expect(phase(a)).toHaveText('partner-in');
    await a.getByRole('button', { name: 'Pick 6' }).click();
    await waitAll(expect(phase(a)).toHaveText('ready'), expect(phase(b)).toHaveText('ready'));
    await waitAll(expect(a.getByRole('button', { name: 'Done' })).toBeVisible(), expect(b.getByRole('button', { name: 'Done' })).toBeVisible());
    await expect(b.getByText('Number 6', { exact: true })).toHaveCount(2);
    await shot('strict-draw');
  });

  await step('A wraps a hint, B unwraps it, A sees that', async () => {
    await a.getByRole('button', { name: 'Wrap a hint' }).click();
    await expect(b.getByRole('button', { name: 'A hint washed up' })).toBeVisible();
    await b.getByRole('button', { name: /Hints for me/ }).click();
    await expect(b.getByText('It starts with K')).toHaveCount(0);
    await shot('hint-wrapped', { only: 'b' });
    await b.getByRole('button', { name: 'Unwrap' }).click();
    await expect(b.getByText('It starts with K')).toBeVisible();
    await a.getByRole('button', { name: 'Hints I sent' }).click();
    await expect(a.getByText('Unwrapped')).toBeVisible();
    await shot('hint-unwrapped');
    for (const page of [a, b]) await page.keyboard.press('Escape');
    await expect(b.getByRole('button', { name: 'A hint washed up' })).toHaveCount(0);
  });

  await step('A sends mail with a secret; it opens for B once solved and A is around', async () => {
    await a.getByRole('button', { name: 'Send a riddle' }).click();
    await expect(b.getByRole('button', { name: /A riddle for you/ })).toContainText('New');
    await a.getByText('Delivered').waitFor();
    await b.getByRole('button', { name: /A riddle for you/ }).click();
    await expect(a.getByText('Opened', { exact: true })).toBeVisible();
    await b.getByRole('button', { name: 'Otters!' }).click();
    await expect(b.getByTestId('secret')).toHaveText('You are my favourite answer');
    await expect(a.getByText('Solved', { exact: true })).toBeVisible();
    await shot('mail-solved', { fullPage: true });
  });

  await step('B solves two more offline; both secrets open while A just stays on the screen', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|net::/);
    const riddles = b.getByRole('button', { name: /A riddle for you/ });
    for (let i = 0; i < 2; i++) await a.getByRole('button', { name: 'Send a riddle' }).click();
    await expect(riddles).toHaveCount(3);
    await b.context().setOffline(true);
    for (const i of [0, 1]) {
      await riddles.nth(i).click();
      await b.getByRole('button', { name: 'Otters!' }).click();
      await expect(riddles.nth(i)).toContainText('The rest arrives');
    }
    await b.context().setOffline(false);
    await expect(b.getByText('Solved', { exact: true })).toHaveCount(3);
    await expect(b.getByText(/The rest arrives/)).toHaveCount(0, { timeout: 40_000 });
    await expect(a.getByRole('button', { name: `${B} finished your puzzle` })).toHaveCount(0);
  });

  await step('A leaves a ghost, B races it', async () => {
    const tap = a.getByRole('button', { name: /Tap five times/ });
    for (let i = 0; i < 5; i++) await tap.click();
    await expect(a.getByText('Run saved')).toBeVisible();
    const bar = b.getByRole('progressbar', { name: new RegExp(`${A}'s ghost`) });
    await expect(bar).toBeVisible();
    await b.getByRole('button', { name: /Tap five times/ }).click();
    await expect(bar).toHaveAttribute('aria-valuemax', '5');
  });

  await step('everything is still there after a reload', async () => {
    await waitAll(reload(a), reload(b));
    await waitAll(expect(phase(a)).toHaveText('seen'), expect(phase(b)).toHaveText('seen'));
    await expect(b.getByText('Solved', { exact: true })).toHaveCount(3);
    await shot('after-reload');
  });

  await step('B, in another time zone, moves the shared clock, and the question says what will happen', async () => {
    const before = await a.getByTestId('day').innerText();
    const cdp = await b.context().newCDPSession(b);
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Kiritimati' });
    await reload(b);
    await b.getByRole('button', { name: "Use this phone's time zone" }).click();
    const dialog = b.getByRole('dialog').or(b.getByRole('alertdialog'));
    const ends = /a new day starts/.test(await dialog.innerText());
    await shot('clock-question', { only: 'b' });
    await b.getByRole('button', { name: 'Use it' }).click();
    await expect(a.getByText(/in Pacific\/Kiritimati/)).toBeVisible();
    const after = await a.getByTestId('day').innerText();
    if (after > before !== ends) throw new Error(`the question said ${ends ? 'the day ends' : 'today stays'}, but ${before} became ${after}`);
    await expect(b.getByTestId('day')).toHaveText(after);
  });
}
