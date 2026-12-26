// Two phones, one question a day (spec section 10, items 1, 3–13, 15–17).
//   node scripts/play.mjs us-tide-question            (phone B runs at 360 px in the dark theme)
export const timeout = 900; // 17 steps: about four minutes on a quiet machine, twice that on a busy one

const SDK = '/src/core/sdk/index.ts';
const PROMPTS = '/src/kits/us-prompt-kit/index.ts';
const DAYS = 'us-tide-question.days';
const DRAFTS = 'us-tide-question.drafts';

export default async function ({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors, log }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const sheet = (p) => p.getByRole('dialog');
  const heading = (p, name) => p.getByRole('heading', { name });
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const docs = (p, coll) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, coll]);
  const today = await a.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); });
  const ago = (n) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const dayDoc = async (p, id = today) => (await docs(p, DAYS)).find((d) => d.id === id)?.data;

  /** Answer whatever form the day has; returns words that identify the answer on screen. */
  const answer = async (p, words) => {
    const box = p.getByRole('textbox', { name: /Your answer|Finish the sentence/ });
    const radio = p.getByRole('radio');
    const slider = p.getByRole('slider');
    const moods = p.getByRole('group', { name: 'Emoji to choose from' });
    await expect(box.or(radio).or(slider).or(moods).first()).toBeVisible();
    if (await box.count()) {
      await box.fill(words);
      return words;
    }
    if (await radio.count()) await p.locator('label').filter({ has: radio }).first().click();
    else if (await slider.count()) { await slider.focus(); await slider.press('ArrowRight'); }
    else await moods.getByRole('button').first().click();
    await p.getByRole('textbox', { name: /Add a few words/ }).fill(words);
    return words;
  };
  /** Put a past day on the shore, dealt from the real deck, as an earlier visit would have. */
  const wash = (p, id, form, extra = {}) => p.evaluate(async ([sdk, prompts, coll, day, f, more]) => {
    const { db } = await import(sdk);
    const kit = await import(prompts);
    await kit.prepare(['daily']);
    const used = db.list(coll).map((d) => d.data.promptId);
    const q = kit.dealOne({ kind: 'daily', maxDepth: 1, forms: [f], seed: day, exclude: used });
    await db.set(coll, day, { v: 1, day, promptId: q.id, promptText: q.text, form: q.form, depth: q.depth, source: 'pack', passed: [], answered: {}, seen: {}, starred: {}, ...more });
    await db.flush();
    return q.id;
  }, [SDK, PROMPTS, DAYS, id, form, extra]);
  const tuck = async (p, teaser) => {
    await btn(p, 'Tuck it in').click();
    await expect(sheet(p)).toBeVisible();
    if (teaser) await sheet(p).getByLabel(/one-word hint/).fill(teaser);
    await sheet(p).getByRole('button', { name: 'Tuck it in' }).click();
    await expect(sheet(p)).toHaveCount(0);
  };

  // B is the small phone at night: every step also checks the dark theme at 360 px.
  await b.setViewportSize({ width: 360, height: 780 });
  await b.emulateMedia({ colorScheme: 'dark' });
  await b.evaluate(() => localStorage.setItem('oh.pref.theme', JSON.stringify('dark')));
  await reload(b);

  await step('both phones land on the same question', async () => {
    await expect(btn(a, 'Swap this question')).toBeVisible();
    await expect(btn(b, 'Swap this question')).toBeVisible();
    await expect.poll(async () => (await dayDoc(b))?.promptId).toBe((await dayDoc(a)).promptId);
    expect((await docs(a, DAYS)).length).toBe(1);
    await expect(btn(a, 'Tuck it in')).toBeDisabled();
    await fits(a);
    await fits(b);
  });
  await shot('01-fresh');
  await btn(a, 'Got it').click();
  await btn(b, 'Got it').click();

  await step('swap: both phones follow, two taps at once are one swap, the fourth is refused kindly', async () => {
    const first = (await dayDoc(a)).promptId;
    await btn(a, 'Swap this question').click();
    await expect.poll(async () => (await dayDoc(b))?.promptId).not.toBe(first);
    await expect(b.getByText('The tide swapped in a different question.')).toBeVisible();
    const second = (await dayDoc(a)).promptId;
    await expect.poll(async () => (await dayDoc(b)).promptId).toBe(second);
    await a.waitForTimeout(700);
    await Promise.all([btn(a, 'Swap this question').click(), btn(b, 'Swap this question').click()]);
    await expect.poll(async () => (await dayDoc(a)).passed.length).toBeGreaterThan(1);
    await a.waitForTimeout(1500);
    log('passed after two taps at once', (await dayDoc(a)).passed.length);
    expect((await dayDoc(a)).passed.length).toBe(2);
    await btn(a, 'Swap this question').click();
    await expect(a.getByText("That's today's last swap.")).toBeVisible();
    await expect(btn(a, 'Swap this question')).toHaveCount(0);
    await expect(btn(b, 'Swap this question')).toHaveCount(0);
    expect(JSON.stringify(await dayDoc(a))).not.toMatch(/swappedBy|updatedBy/);
  });

  let mineA = '';
  await step('A drafts: it survives a reload and never reaches B', async () => {
    mineA = await answer(a, 'Alphabet soup at midnight');
    await expect.poll(async () => JSON.stringify(await docs(a, DRAFTS))).toContain(mineA);
    await reload(a);
    await expect(a.getByRole('textbox', { name: /Your answer|Finish the sentence|Add a few words/ }).first()).toHaveValue(mineA);
    expect(await docs(b, DRAFTS)).toEqual([]);
  });

  await step('A tucks it in with a hint', async () => {
    await btn(a, 'Tuck it in').click();
    await sheet(a).getByLabel(/one-word hint/).fill('two words');
    await expect(sheet(a).getByText('One word, up to 16 characters')).toBeVisible();
    await sheet(a).getByLabel(/one-word hint/).fill('pancakes');
    await shot('02-seal-sheet', a);
    await sheet(a).getByRole('button', { name: 'Tuck it in' }).click();
    await expect(btn(a, 'Send mine now')).toBeVisible();
    await expect(a.getByText(mineA)).toBeVisible();
  });

  await step('B sees a closed clamshell and the hint, not the answer', async () => {
    await expect(b.getByText('pancakes')).toBeVisible();
    await expect(btn(b, 'Tuck it in and open')).toBeVisible();
    await expect(b.getByText(mineA)).toHaveCount(0);
    await expect(btn(b, 'Swap this question')).toHaveCount(0);
    await fits(b);
  });
  await a.waitForTimeout(600);
  await shot('03-mine-only-and-theirs-only');

  await step('A edits before it opens, and waves once', async () => {
    await btn(a, 'Edit').click();
    const box = a.getByRole('textbox', { name: /Your answer|Finish the sentence|Add a few words/ }).first();
    mineA = 'Alphabet soup at noon';
    await box.fill(mineA);
    await btn(a, 'Save').click();
    await expect(a.getByText(mineA)).toBeVisible();
    await btn(a, 'Wave').click();
    await expect(btn(a, 'Wave')).toHaveCount(0);
  });

  let mineB = '';
  await step('A leaves; B answers and both open on B', async () => {
    await goto(a, '/');
    mineB = await answer(b, 'Building a fort of pillows');
    await btn(b, 'Tuck it in and open').click();
    await expect(b.getByText(mineA)).toBeVisible({ timeout: 15_000 });
    await expect(b.getByText(mineB)).toBeVisible();
    await expect(b.getByText('question answered together')).toBeVisible();
  });
  await b.waitForTimeout(1200);
  await shot('04-open', b);

  await step('A comes back to two clamshells ready to open', async () => {
    // Home shows one card on the first day and folds the rest away. The widget must have the line either way.
    const card = a.getByText('Two clamshells ready to open').first();
    await expect(card).toBeAttached();
    log('ready card on Home', (await card.isVisible()) ? 'shown' : 'folded away');
    await shot('05-home-widget', a);
    await open(a, '/');
    await expect(btn(a, 'Open together')).toBeVisible();
    await expect(a.getByText(mineB)).toHaveCount(0);
    await shot('06-ready', a);
    await btn(a, 'Open together').click();
    await expect(a.getByText(mineB)).toBeVisible();
    await expect(a.getByText(mineA)).toBeVisible();
    await expect(btn(a, 'Open together')).toHaveCount(0);
    await expect(a.getByText('question answered together')).toBeVisible();
    await expect.poll(async () => (await dayDoc(a)).pearlDay).toBe(today);
    await fits(a);
  });
  await a.waitForTimeout(1500);
  await shot('07-open', a);

  await step('A responds; it lands in the thread on B, who replies', async () => {
    const chip = a.getByRole('group', { name: `${nameB}'s answer`, exact: true }).getByRole('button').first();
    log('asking', await chip.innerText());
    await chip.click();
    const thread = b.getByRole('button', { name: /^Comments on/ }).last();
    await expect(thread).toHaveAccessibleName(/, 1\b/, { timeout: 15_000 });
    await thread.click();
    await expect(sheet(b)).toBeVisible();
    await sheet(b).getByRole('textbox').fill('Ask me over breakfast');
    await sheet(b).getByRole('button', { name: 'Send', exact: true }).click();
    await expect(a.getByRole('button', { name: /^Comments on/ }).last()).toHaveAccessibleName(/, 2\b/, { timeout: 15_000 });
    await shot('08-thread', b);
    await sheet(b).getByRole('button', { name: 'Close', exact: true }).click();
  });

  await step('star, History, search and the Kept filter', async () => {
    await btn(a, 'Keep this one').click();
    await expect.poll(async () => Object.keys((await dayDoc(b)).starred ?? {}).length).toBe(1);
    await btn(a, 'Past questions').click();
    const row = a.getByRole('list', { name: 'Opened pairs' }).getByRole('listitem');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`${nameB}:`);
    const search = a.getByRole('textbox', { name: 'Search questions' });
    await search.fill('pillows');
    await expect(row).toHaveCount(1);
    await search.fill('zzzz');
    await expect(a.getByText('Nothing matches that.')).toBeVisible();
    await search.fill('');
    await btn(a, 'Kept').click();
    await expect(row).toHaveCount(1);
    await fits(a);
    await shot('09-history', a);
    await row.getByRole('button').click();
  });

  await step('B takes the answer back: gone from both, the count stays, and it can be written again', async () => {
    await btn(b, 'More for this pair').click();
    await b.getByRole('menuitem', { name: 'Take my answer back' }).click();
    await sheet(b).or(b.getByRole('alertdialog')).getByRole('button', { name: 'Take it back' }).click();
    await expect(b.getByText('You took this one back. Fancy another go?')).toBeVisible();
    await expect(a.getByText('This side is empty now.')).toBeVisible();
    await expect(a.getByText(mineB)).toHaveCount(0);
    await expect(a.getByText(mineA)).toBeVisible();
    await expect.poll(async () => (await dayDoc(a)).starred ?? {}).toEqual({});
    await shot('10-taken-back');
    for (const words of ['Second thoughts', 'Third thoughts']) {
      await btn(b, 'Answer again').click();
      // The first answer was already open, so this one is readable at once, and the screen says so.
      await expect(b.getByText(`As soon as you send it, ${nameA} can read it.`)).toBeInViewport();
      await expect(b.getByText('You took this one back.')).toHaveCount(0);
      await answer(b, words);
      if (words === 'Second thoughts') await shot('10b-answer-again', b);
      await btn(b, 'Send it').click();
      await expect(a.getByText(words)).toBeVisible({ timeout: 15_000 });
      if (words !== 'Third thoughts') {
        await btn(b, 'More for this pair').click();
        await b.getByRole('menuitem', { name: 'Take my answer back' }).click();
        await sheet(b).or(b.getByRole('alertdialog')).getByRole('button', { name: 'Take it back' }).click();
        await expect(a.getByText(words)).toHaveCount(0, { timeout: 15_000 });
      }
    }
    expect((await docs(a, DAYS)).filter((d) => d.data.pairedAt)).toHaveLength(1);
  });

  await step('send mine now: B reads and responds first, then answers', async () => {
    await wash(a, ago(1), 'text');
    await open(a, `/day/${ago(1)}`);
    await open(b, `/day/${ago(1)}`);
    await answer(a, 'Sent ahead words');
    await tuck(a);
    await btn(a, 'Send mine now').click();
    await sheet(a).or(a.getByRole('alertdialog')).getByRole('button', { name: 'Send it' }).click();
    await expect(a.getByText('Sent ahead', { exact: true })).toBeVisible();
    await expect(b.getByText('Sent ahead words')).toBeVisible({ timeout: 15_000 });
    await expect(heading(b, 'Add yours whenever you like')).toBeVisible();
    await b.waitForTimeout(500);
    await shot('11-sent-ahead');
    await answer(b, 'And mine follows');
    await btn(b, 'Tuck it in').click();
    await expect(btn(b, 'Keep this one')).toBeVisible({ timeout: 15_000 });
    await btn(a, 'Open together').click();
    await expect(a.getByText('And mine follows')).toBeVisible();
    await expect.poll(async () => !!(await dayDoc(a, ago(1))).pairedAt).toBe(true);
    // one Pearl a day, however many older questions are caught up
    expect((await docs(a, DAYS)).filter((d) => d.data.pearlDay)).toHaveLength(1);
  });

  await step('saved for in person counts as an answer and can be marked as talked about', async () => {
    await wash(a, ago(2), 'this-or-that');
    await open(a, `/day/${ago(2)}`);
    await open(b, `/day/${ago(2)}`);
    await btn(a, 'More for this question').click();
    await a.getByRole('menuitem', { name: 'Save for in person' }).click();
    await expect(a.getByText('You saved this one for in person.')).toBeVisible();
    await answer(b, 'Definitely this');
    await btn(b, 'Tuck it in and open').click();
    await expect(b.getByText(`${nameA} saved this one for in person.`)).toBeVisible({ timeout: 15_000 });
    await btn(b, 'We talked about it').click();
    await expect(b.getByText('You two talked about this one.')).toBeVisible();
    await b.waitForTimeout(600);
    await shot('12-in-person', b);
  });

  await step('the other forms seal, open and read back', async () => {
    let n = 3;
    for (const form of ['slider', 'emoji', 'pick-one', 'finish']) {
      const id = ago(n++);
      await wash(a, id, form);
      await open(a, `/day/${id}`);
      await open(b, `/day/${id}`);
      await answer(a, `${form} from A`);
      await tuck(a);
      await answer(b, `${form} from B`);
      await btn(b, 'Tuck it in and open').click();
      await expect(b.getByText(`${form} from A`)).toBeVisible({ timeout: 15_000 });
      await b.waitForTimeout(900);
      await shot(`13-${form}`, b);
    }
  });

  await step('the shore: recent ones ashore, old ones in the driftwood, and drifting is private', async () => {
    await wash(a, ago(7), 'text');
    await wash(a, ago(8), 'text');
    await open(a, '/shore');
    await open(b, '/shore');
    await expect(heading(a, 'Washed ashore')).toBeVisible();
    await btn(a, 'Still answerable').click();
    const before = await b.locator('main, body').first().innerText();
    await a.getByRole('button', { name: /^More for/ }).first().click();
    await a.getByRole('menuitem', { name: 'Let it drift' }).click();
    await expect(heading(a, 'Washed ashore')).toHaveCount(0);
    await b.waitForTimeout(1200);
    expect(await b.locator('main, body').first().innerText()).toBe(before);
    expect(await docs(b, DRAFTS).then((d) => d.some((x) => x.data.drifted))).toBe(false);
    await fits(a);
    await shot('14-shore', a);
    await a.getByRole('button', { name: /^More for/ }).first().click();
    await a.getByRole('menuitem', { name: 'Bring it back' }).click();
    await expect(heading(a, 'Washed ashore')).toBeVisible();
  });

  await step('A answers offline while B swaps and answers: the earliest answer pins the question', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/i, /Failed to fetch/i, /Failed to load resource/i, /net::ERR/);
    const id = ago(7);
    await open(a, `/day/${id}`);
    await open(b, `/day/${id}`);
    const old = (await dayDoc(a, id)).promptId;
    await a.context().setOffline(true);
    await answer(a, 'Written at sea');
    await tuck(a);
    await expect(a.getByText('Written at sea')).toBeVisible();
    await btn(b, 'Swap this question').click();
    await expect.poll(async () => (await dayDoc(b, id)).promptId).not.toBe(old);
    await b.waitForTimeout(700);
    await answer(b, 'Answering another question');
    await tuck(b);
    await shot('15-offline', a);
    await a.context().setOffline(false);
    await expect.poll(async () => (await dayDoc(b, id)).promptId, { timeout: 45_000 }).toBe(old);
    await expect(b.getByText('The tide settled on a different question')).toBeVisible({ timeout: 30_000 });
    await btn(b, 'Set aside').click();
    await expect(b.getByText('Answering another question')).toBeVisible();
    await expect(b.getByText('Written at sea')).toHaveCount(0);
    await expect(a.getByText('Answering another question')).toHaveCount(0);
    await fits(b);
    await shot('16-set-aside', b);
    await answer(b, 'Now the same one');
    await btn(b, 'Tuck it in and open').click();
    await expect(b.getByText('Written at sea')).toBeVisible({ timeout: 15_000 });
  });

  await step('settings, and the odd address', async () => {
    await open(a, '/settings');
    await expect(a.getByLabel('My delivery time')).toBeVisible();
    await expect(a.getByText('Daily questions stay at the gentler of your two settings.')).toBeVisible();
    await fits(a);
    await shot('17-settings', a);
    await open(b, '/settings');
    await expect(b.getByLabel('My delivery time')).toBeVisible();
    await fits(b);
    await open(b, '/history');
    await expect(b.getByRole('list', { name: 'Opened pairs' })).toBeVisible();
    await fits(b);
    await shot('18-small-dark', b);
    await open(a, '/day/2020-01-01');
    await expect(a.getByText('Nothing washed up that day')).toBeVisible();
    await open(a, `/answer/${today}.someone`);
    await expect(a).toHaveURL(new RegExp(`/day/${today}$`));
    await open(a, '/milestone/together-10');
    await expect(a).toHaveURL(/\/history$/);
  });
}
