// Two phones in How We Float. B is offline while A seals two quizzes; B comes back, answers one and gets the card at
// once; A pops the same card later. Then Warm Fuzzies, a retake, a full raft, a removed card, a launch and a fence.
// Opens party-sandbar for the shared Comfort panel.
export const timeout = 880;

const QUIZ = { recharge: 'float-0001', trips: 'float-0002', clock: 'float-0003', coins: 'float-0011', fuzzies: 'float-0012' };
const READINGS = 'party-how-we-float.readings';

export default async function ({ a, b, shot, step, expect, reload, open, pair, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /net::ERR/);
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-how-we-float', '') || '/';
  const tile = (page, id) => page.locator(`[data-quiz="${id}"]`);
  const prompt = (page) => page.locator('[data-stage="PromptCard"] h2');
  const cardTitle = (page) => page.locator('[data-card-title]');
  const review = (page) => page.getByRole('heading', { name: 'Your side, before it floats off' });
  const mySide = (page) => page.getByRole('heading', { name: 'Your side of the raft' });
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const wallet = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('core.wallet');
    return JSON.stringify(db.get('core.wallet', 'wallet')?.data ?? null);
  });
  const noSideways = async (page, where) => {
    const over = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  /** The words that must never be on a screen of this game (acceptance 10). */
  const cleanWords = async (page, where) => {
    const text = await page.locator('.oh-screen__body').innerText();
    expect(text, `${where} shows a percentage`).not.toMatch(/\d\s?%|\bper ?cent\b/i);
    expect(text, `${where} uses a banned word`).not.toMatch(/\b(score|scored|compatib\w*|soulmate\w*|match(es|ed)?|introvert\w*|extrovert\w*|attachment)\b/i);
  };
  const shelf = async (page) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { name: 'Pick a quiz' })).toBeVisible();
  };
  /** Answers the question on screen, always at one side: 'low' or 'high'. */
  const answerOne = async (page, side) => {
    const slider = page.getByRole('slider');
    const radios = page.locator('[data-stage="ChoiceRow"]').getByRole('radio');
    const toggles = page.locator('[role="group"] button[aria-pressed]');
    if (await slider.count()) { await slider.focus(); await page.keyboard.press(side === 'low' ? 'Home' : 'End'); }
    else if (await radios.count()) await (side === 'low' ? radios.first() : radios.last()).click();
    else for (const i of [0, 1, 2]) await (side === 'low' ? toggles.nth(i) : toggles.nth((await toggles.count()) - 1 - i)).click();
  };
  /** From the question on screen to the review list. */
  const finishQuiz = async (page, side) => {
    for (let i = 0; i < 14; i += 1) {
      if (await review(page).count()) return;
      const before = await prompt(page).innerText();
      await answerOne(page, side);
      await button(page, 'Next').click();
      await expect.poll(async () => ((await review(page).count()) ? 'review' : await prompt(page).innerText())).not.toBe(before);
    }
    await expect(review(page)).toBeVisible();
  };
  const start = async (page, id) => {
    await tile(page, id).click();
    await button(page, 'Start').click();
    await expect(prompt(page)).toBeVisible();
  };
  const popAll = async (page) => {
    await expect(cardTitle(page)).toBeVisible();
    await button(page, 'Show it all').click();
    await expect(page.locator('[data-stage="SummaryCard"]')).toBeVisible();
  };
  /** Everything both phones must agree on. */
  const readCard = (page) => page.evaluate(() => {
    const texts = (q) => [...document.querySelectorAll(q)].map((e) => e.textContent);
    return {
      title: texts('[data-card-title]'), opener: texts('[data-card-opener]'), lines: texts('[data-line-text]'), shares: texts('[data-shares] li'),
      chats: [...document.querySelectorAll('[data-chat]')].map((e) => e.getAttribute('data-chat')), idea: texts('[data-try]'),
    };
  });

  // ---- a first visit ----------------------------------------------------------------------------------------------
  await step('a first visit shows all twelve quizzes and reaches question one in two taps', async () => {
    await expect(page12(a)).toHaveCount(12);
    await expect(tile(a, QUIZ.trips).getByText('Good first float')).toBeVisible();
    await noSideways(a, 'the shelf');
    await cleanWords(a, 'the shelf');
  });
  await shot('shelf-first-visit', { only: 'a', fullPage: true });
  await step('the cover says what it looks at', async () => {
    await tile(a, QUIZ.trips).click();
    await expect(a.getByText('Loose plan to full plan')).toBeVisible();
    await expect(a.getByText('For fun, not advice.')).toBeVisible();
    await noSideways(a, 'the cover');
    await shot('cover', { only: 'a' });
    await button(a, 'Start').click();
    await expect(prompt(a)).toBeVisible();
  });
  let sid;
  await step('Next waits for an answer, Skip never does, and a draft survives a reload', async () => {
    sid = route(a).replace('/s/', '');
    await expect(button(a, 'Next')).toBeDisabled();
    await expect(button(a, 'Skip')).toBeEnabled();
    const first = await prompt(a).innerText();
    await answerOne(a, 'low');
    await expect(button(a, 'Next')).toBeEnabled();
    await button(a, 'Add a note').click();
    await a.getByLabel('A note, if you like').fill('Ask me about the ferry');
    await button(a, 'Next').click();
    await expect.poll(() => prompt(a).innerText()).not.toBe(first);
    const second = await prompt(a).innerText();
    await reload(a);
    await expect(prompt(a)).toHaveText(second);
    await button(a, 'Back').click();
    await expect(prompt(a)).toHaveText(first);
    await expect(a.getByLabel('A note, if you like')).toHaveValue('Ask me about the ferry');
    await shot('question', { only: 'a' });
    await button(a, 'Next').click();
    await expect(prompt(a)).toHaveText(second);
  });
  await step("B's phone shows no trace of it", async () => {
    await expect(page12(b)).toHaveCount(12);
    await expect(b.getByText('Carry on')).toHaveCount(0);
    await expect(b.getByRole('heading', { name: 'Ready for you' })).toHaveCount(0);
  });

  // ---- B away -------------------------------------------------------------------------------------------------------
  await step('B goes offline; A answers the rest, changes one answer and seals', async () => {
    await b.context().setOffline(true);
    await finishQuiz(a, 'low');
    await expect(a.getByText('Ask me about the ferry')).toBeVisible();
    await noSideways(a, 'the review list');
    await shot('review', { only: 'a', fullPage: true });
    const rows = a.locator('.oh-screen__body').getByRole('button');
    await rows.nth(1).click();
    await expect(prompt(a)).toBeVisible();
    await button(a, 'Skip').click();
    await expect(a.getByText('Skipped')).toHaveCount(1);
    await rows.nth(1).click();
    await answerOne(a, 'low');
    await button(a, 'Next').click();
    await expect(a.getByText('Skipped')).toHaveCount(0);
    expect((await docs(a, READINGS)).length).toBe(0);
    await button(a, 'Seal it').click();
    await expect(mySide(a)).toBeVisible();
  });
  await step('A sees only their own side and no word about B', async () => {
    await expect(a.locator('[data-spot-of]')).toHaveCount(3);
    await expect(a.getByText("Here's where you floated on this one.")).toHaveCount(3);
    const text = await a.locator('.oh-screen__body').innerText();
    expect(text).not.toContain(pair.b.name);
    expect(text).not.toMatch(/waiting for|hasn't|not yet answered/i);
    await noSideways(a, 'my side');
    await cleanWords(a, 'my side');
  });
  await shot('my-side', { only: 'a', fullPage: true });
  await step('A banks a second quiz', async () => {
    await button(a, 'Pick another quiz').click();
    await expect(a.locator(`[data-floating="${QUIZ.trips}"]`)).toBeVisible();
    await expect(tile(a, QUIZ.trips)).toHaveCount(0);
    await start(a, QUIZ.clock);
    await finishQuiz(a, 'low');
    await button(a, 'Seal it').click();
    await expect(mySide(a)).toBeVisible();
    await shelf(a);
  });

  // ---- B is back ------------------------------------------------------------------------------------------------------
  await step('B comes back, finds both, answers the other way and gets the card at once', async () => {
    await b.context().setOffline(false);
    await expect(b.getByText('Your side is open.')).toHaveCount(2, { timeout: 30000 });
    await shot('ready-for-you', { only: 'b' });
    await b.getByRole('button', { name: /Trip mode/ }).click();
    await expect(prompt(b)).toBeVisible();
    expect(route(b)).toBe(`/s/${sid}`);
    await finishQuiz(b, 'high');
    await button(b, 'Seal it').click();
    await expect(cardTitle(b)).toBeVisible({ timeout: 15000 });
  });
  await step('the five beats come one at a time', async () => {
    await expect(b.locator('[data-beat]')).toHaveCount(1);
    await button(b, 'Next').click();
    await expect(b.locator('[data-beat="lines"] [data-spot-of]')).toHaveCount(6);
    await expect(b.locator('[data-said]')).toContainText('Loose plan to full plan.');
    await noSideways(b, 'the lines');
    await shot('beat-lines', { only: 'b', settle: 1200 });
    for (let i = 0; i < 8 && !(await b.locator('[data-stage="SummaryCard"]').count()); i += 1) await button(b, 'Next').click();
    await expect(b.locator('[data-stage="SummaryCard"]')).toBeVisible();
    await expect(b.locator('[data-chat]')).toHaveCount(3);
    await noSideways(b, 'the card');
    await cleanWords(b, 'the card');
  });
  await shot('card-popped', { only: 'b', fullPage: true });

  await step("A's saved-card address leads to the pop first, and both phones say the same", async () => {
    await expect(a.getByRole('heading', { name: 'Ready to pop' })).toBeVisible();
    await shot('ready-to-pop', { only: 'a' });
    await expect.poll(async () => (await docs(a, READINGS)).length).toBe(1);
    await open(a, `/r/${sid}`);
    await expect.poll(() => route(a)).toBe(`/s/${sid}`);
    await popAll(a);
    expect(await readCard(a)).toEqual(await readCard(b));
  });
  let paid;
  await step('each partner is paid once, and opening it again changes nothing', async () => {
    await expect(a.getByText(/Shells/).first()).toBeVisible();
    await a.waitForTimeout(1500);
    paid = await wallet(a);
    await button(a, 'All done').click();
    await expect(a.getByText('One pennant on the raft.')).toBeVisible();
    await open(a, `/s/${sid}`);
    await expect.poll(() => route(a)).toBe(`/r/${sid}`);
    await expect(cardTitle(a)).toBeVisible();
    await a.waitForTimeout(1500);
    expect(await wallet(a)).toBe(paid);
    const keeps = (await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.data?.moduleId === 'party-how-we-float');
    expect(keeps.length).toBe(1);
    expect(keeps[0].data.link).toBe(`/f/party-how-we-float/r/${sid}`);
    expect((await docs(b, READINGS)).length).toBe(1);
  });
  await step('the saved card keeps both sides; "Tell me later" lands on the list once', async () => {
    await a.getByText('Everything you both said').click();
    await expect(a.getByText('Ask me about the ferry').first()).toBeVisible();
    await noSideways(a, 'the saved card');
    await button(a, 'Tell me later').first().click();
    await expect(a.getByText('On the list').first()).toBeVisible();
    await reload(a);
    await expect(a.getByText('On the list')).toHaveCount(1);
    const stories = (await docs(a, 'party-play-kit.storyQueue')).filter((s) => s.data?.moduleId === 'party-how-we-float');
    expect(stories.length).toBe(1);
    await a.getByRole('checkbox', { name: 'We tried it' }).click();
    await open(b, `/r/${sid}`);
    await expect(b.getByRole('checkbox', { name: 'We tried it' })).toBeChecked();
    await cleanWords(b, 'the saved card');
  });
  await shot('saved-card', { only: 'a', fullPage: true });

  // ---- Warm Fuzzies ----------------------------------------------------------------------------------------------------
  const rate = async (page, words) => {
    const groups = page.getByRole('radiogroup');
    await expect(groups).toHaveCount(10);
    for (const [i, word] of words.entries()) await groups.nth(i).getByText(word, { exact: true }).click();
    await button(page, 'Next').click();
    await expect(prompt(page)).toContainText('Which three');
  };
  const guess = async (page, picks) => {
    const toggles = page.locator('[role="group"] button[aria-pressed]');
    for (const i of picks) await toggles.nth(i).click();
    await button(page, 'Next').click();
    await button(page, 'Seal it').click();
  };
  let fid;
  let names;
  await step('Warm Fuzzies: A rates and guesses, then B', async () => {
    await shelf(a);
    await start(a, QUIZ.fuzzies);
    fid = route(a).replace('/s/', '');
    names = await a.getByRole('radiogroup').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')));
    await noSideways(a, 'the rating rows');
    await shot('fuzzies-rate', { only: 'a' });
    await rate(a, ['Melts me', 'Lovely', 'Not for me', 'Nice']);
    await shot('fuzzies-guess', { only: 'a' });
    await guess(a, [4, 5, 9]);
    await expect(mySide(a)).toBeVisible();
    await shelf(b);
    await b.getByRole('button', { name: /Warm Fuzzies/ }).first().click();
    await rate(b, ['Not for me', 'Nice', 'Nice', 'Nice', 'Melts me', 'Lovely', 'Melts me']);
    await guess(b, [0, 2, 8]);
    await popAll(b);
  });
  await step('it shows what was spotted and what is new, never a low rating or a miss', async () => {
    const mine = b.locator(`[data-warm-of="${pair.b.memberId}"]`);
    const theirs = b.locator(`[data-warm-of="${pair.a.memberId}"]`);
    await expect(mine.getByText(`${pair.a.name} spotted this one.`)).toHaveCount(2);
    await expect(mine.getByText('New discovery')).toHaveCount(1);
    await expect(theirs.getByText(`${pair.b.name} spotted this one.`)).toHaveCount(1);
    await expect(theirs.getByText('New discovery')).toHaveCount(1);
    const text = await b.locator('.oh-screen__body').innerText();
    for (const i of [2, 3, 7, 8, 9]) expect(text, `the card shows "${names[i]}"`).not.toContain(names[i]);
    const doc = (await docs(b, READINGS)).find((r) => r.id === fid).data;
    expect(Object.keys(doc.answers).length).toBe(0);
    const stored = JSON.stringify(doc.warm);
    expect(doc.warm[pair.a.memberId].top.length).toBe(2);
    expect(doc.warm[pair.b.memberId].top.length).toBe(3);
    expect(doc.warm[pair.a.memberId].guess.length).toBe(2);
    expect(doc.warm[pair.b.memberId].guess.length).toBe(1);
    expect(stored).not.toMatch(/"r":/);
    await noSideways(b, 'the fuzzies card');
    await cleanWords(b, 'the fuzzies card');
  });
  await shot('fuzzies-card', { only: 'b', fullPage: true });

  // ---- a retake ------------------------------------------------------------------------------------------------------------
  await step('the same quiz can be floated again', async () => {
    await open(a, `/s/${fid}`);
    await popAll(a);
    await open(a, `/q/${QUIZ.trips}`);
    await expect(a.getByText(/Last floated in/)).toBeVisible();
    await button(a, 'Start').click();
    await expect(prompt(a)).toBeVisible();
    await finishQuiz(a, 'high');
    await button(a, 'Seal it').click();
    await expect(mySide(a)).toBeVisible();
    await shelf(b);
    await b.getByRole('button', { name: /Trip mode/ }).first().click();
    await expect(prompt(b)).toBeVisible();
    await finishQuiz(b, 'high');
    await button(b, 'Seal it').click();
    await popAll(b);
    await open(a, '/');
    await a.locator(`[data-pop="${QUIZ.trips}"]`).click();
    await popAll(a);
    expect(await readCard(a)).toEqual(await readCard(b));
  });
  await step('then and now: earlier spots, and no comment on closer or further apart', async () => {
    await open(a, `/history/${QUIZ.trips}`);
    await expect(a.locator('[data-before-of]').first()).toBeVisible();
    await expect(a.locator('[data-drift]').first()).toContainText(`${pair.a.name} has drifted a little since`);
    const text = await a.locator('.oh-screen__body').innerText();
    expect(text).not.toMatch(/closer|further|apart/i);
    await noSideways(a, 'the history of a quiz');
    await shot('then-and-now', { only: 'a', fullPage: true });
    await open(a, '/history');
    await expect(a.getByText('What melts you two.')).toBeVisible();
    await noSideways(a, 'all cards');
    await shot('history', { only: 'a' });
  });

  // ---- a full raft -------------------------------------------------------------------------------------------------------------
  await step('with three floating a new one waits, and putting one back frees a place', async () => {
    await shelf(a);
    for (const id of [QUIZ.coins, QUIZ.recharge]) {
      await start(a, id);
      for (let i = 0; i < 14 && !(await review(a).count()); i += 1) {
        const before = await prompt(a).innerText();
        await button(a, 'Skip').click();
        await expect.poll(async () => ((await review(a).count()) ? 'review' : await prompt(a).innerText())).not.toBe(before);
      }
      await button(a, 'Seal it').click();
      await expect(mySide(a)).toBeVisible();
      await expect(a.getByText('Not enough to place this one').first()).toBeVisible();
      await shelf(a);
    }
    await expect(a.getByText('Plenty afloat already. Nice stack.')).toBeVisible();
    await expect(button(a, 'See my side').first()).toBeVisible();
    await expect(button(a, 'Look back at a card')).toBeVisible();
    await expect(tile(a, 'float-0004')).toHaveAttribute('aria-disabled', 'true');
    await shot('full-raft', { only: 'a', fullPage: true });
    await button(a, 'Options for How we recharge').click();
    await a.getByRole('menuitem', { name: 'Put it back' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Put it back' }).click();
    await expect(a.locator(`[data-floating="${QUIZ.recharge}"]`)).toHaveCount(0);
    await expect(tile(a, 'float-0004')).not.toHaveAttribute('aria-disabled', 'true');
  });
  await step('one side skipped everything: still a card, and money leaves no trace on the shelf of keepsakes', async () => {
    await shelf(b);
    await b.getByRole('button', { name: /Money weather/ }).first().click();
    await expect(prompt(b)).toBeVisible();
    await finishQuiz(b, 'high');
    await button(b, 'Seal it').click();
    await popAll(b);
    await expect(b.locator('[data-beat="lines"] [data-spot-of]')).toHaveCount(0);
    await expect(b.locator('[data-chat]')).toHaveCount(0);
    await button(b, 'All done').click();
    await open(a, '/');
    await a.locator(`[data-pop="${QUIZ.coins}"]`).click();
    await popAll(a);
    const keeps = (await docs(b, 'party-play-kit.keepsakes')).filter((k) => k.data?.moduleId === 'party-how-we-float');
    expect(keeps.some((k) => /money/i.test(JSON.stringify(k.data)))).toBe(false);
  });

  // ---- changing a sealed answer, removing a card ------------------------------------------------------------------------------
  await step('a sealed answer can be changed while nobody else has sealed', async () => {
    await open(a, '/');
    await button(a, 'Options for Mornings and nights').click();
    await a.getByRole('menuitem', { name: 'Change an answer' }).click();
    await expect(review(a)).toBeVisible();
    await a.locator('.oh-screen__body').getByRole('button').nth(0).click();
    await expect(prompt(a)).toBeVisible();
    await answerOne(a, 'high');
    await button(a, 'Next').click();
    await button(a, 'Seal it').click();
    await expect(mySide(a)).toBeVisible();
  });
  await step('"Let it drift off" takes the content away on both phones', async () => {
    await open(a, `/r/${sid}`);
    await button(a, 'Card options').click();
    await a.getByRole('menuitem', { name: 'Let it drift off' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Let it drift off' }).click();
    await expect.poll(() => route(a)).toBe('/');
    await expect.poll(async () => JSON.stringify((await docs(b, READINGS)).find((r) => r.id === sid).data)).not.toContain('ferry');
    await open(b, `/r/${sid}`);
    await expect(b.getByText('That one has drifted off.')).toBeVisible();
    await expect.poll(async () => (await docs(b, 'party-play-kit.keepsakes')).some((k) => k.data?.link?.endsWith(`/r/${sid}`) && !k.data.removed)).toBe(false);
    await open(b, `/s/${sid}`);
    await expect(b.getByText('That one has drifted off.')).toBeVisible();
  });

  // ---- a launch -----------------------------------------------------------------------------------------------------------------
  await step('a Moonpath launch opens the same quiz on both phones and goes back afterwards', async () => {
    const at = await a.evaluate(async () => {
      const { encodeEntry } = await import('/src/kits/party-play-kit/entry-codec.ts');
      return `/go/${encodeEntry({ launch: { playlistId: 'evening1', stepIndex: 0, returnTo: '/f/party-how-we-float/history', filter: { moods: ['silly'], depth: [1, 1] } } })}`;
    });
    await Promise.all([open(a, at), open(b, at)]);
    await expect(prompt(a)).toBeVisible({ timeout: 20000 });
    await expect(prompt(b)).toBeVisible({ timeout: 20000 });
    expect(route(a)).toBe(route(b));
    await finishQuiz(a, 'low');
    await button(a, 'Seal it').click();
    await expect(mySide(a)).toBeVisible();
    await finishQuiz(b, 'low');
    await button(b, 'Seal it').click();
    await popAll(b);
    await popAll(a);
    await expect(a.locator('[data-shares] li').first()).toBeVisible();
    expect(await readCard(a)).toEqual(await readCard(b));
    await button(a, 'All done').click();
    await expect.poll(() => route(a)).toBe('/history');
  });

  // ---- a fence --------------------------------------------------------------------------------------------------------------------
  await step('B fences money: it is gone from both phones, with no gap and no reason', async () => {
    await shelf(a);
    await expect(tile(a, QUIZ.coins)).toHaveCount(1);
    await b.goto(new URL('/f/party-sandbar/comfort', b.url()).href);
    const topics = b.getByRole('group', { name: 'Topics to leave out' });
    await expect(topics).toBeVisible();
    await topics.getByRole('button', { name: /money/i }).click();
    await expect(tile(a, QUIZ.coins)).toHaveCount(0, { timeout: 15000 });
    await expect(tile(a, QUIZ.recharge)).toHaveCount(1);
    await open(a, '/history');
    await expect(a.getByText('Trip mode').first()).toBeVisible();
    await expect(a.getByText('Money weather')).toHaveCount(0);
    const text = await a.locator('.oh-screen__body').innerText();
    expect(text).not.toMatch(/money|fence|hidden|resting/i);
    await shelf(b);
    await expect(tile(b, QUIZ.coins)).toHaveCount(0);
    await open(a, `/q/${QUIZ.coins}`);
    await expect(a.getByText('This one is resting.')).toBeVisible();
  });
  await step('lifting the fence brings the card back', async () => {
    await b.goto(new URL('/f/party-sandbar/comfort', b.url()).href);
    await b.getByRole('group', { name: 'Topics to leave out' }).getByRole('button', { name: /money/i }).click();
    await open(a, '/history');
    await expect(a.getByText('Money weather').first()).toBeVisible({ timeout: 15000 });
  });
  await shot('end', { fullPage: true });

  function page12(page) { return page.locator('[data-quiz]'); }
}
