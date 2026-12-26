// Two phones, one decision (spec section 10: items 2 to 16, 18, 19 and 21).
//   node scripts/play.mjs us-picks            (phone B runs at 360 px in the dark theme)
export const timeout = 900;

const SDK = '/src/core/sdk/index.ts';
const KIT = '/src/kits/us-common-kit/index.ts';
const PICKS = 'us-picks.picks';
const SLIPS = 'us-picks.slips';
const VOTES = 'us-picks.votes';

export default async function ({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors, log }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const radio = (p, name) => p.getByRole('radio', { name });
  const text = (p, words) => p.getByText(words).first();
  const winner = (p) => p.getByTestId('winner');
  const how = (p) => p.getByTestId('how');
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const docs = (p, coll) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, coll]);
  const pickDoc = async (p, id) => (await docs(p, PICKS)).find((d) => d.id === id)?.data;
  const idOf = (p) => new URL(p.url()).href.match(/\/pick\/([\w-]+)/)?.[1];
  const notices = async (p) => (await docs(p, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes('us-picks'));
  const started = async (p) => {
    await expect.poll(() => idOf(p)).toBeTruthy();
    return idOf(p);
  };

  /** Type a question with its options, choose a way, and start. */
  const ask = async (p, question, options, way, set) => {
    await open(p, '/new');
    await p.getByLabel('What are we deciding?').fill(question);
    if (options) {
      await p.getByLabel('Add an option').fill(options.join(', '));
      await btn(p, 'Add').click();
      await expect(p.getByTestId('count')).toHaveText(`${options.length} in`);
    }
    await radio(p, way).click();
    if (set) await set();
    await p.getByRole('button', { name: /^(Start|Send the question|Ask the tide)$/ }).click();
    return started(p);
  };
  const top = (p) => p.locator('[data-swipe-card="top"] h2');
  /** One vote on the card on top. Returns its title. */
  const vote = async (p, choose) => {
    await expect(top(p)).toBeVisible();
    const title = (await top(p).innerText()).trim();
    // The pile ignores a press that follows the last one too fast to be meant, so on a busy machine one may be lost.
    await expect(async () => {
      if ((await top(p).count()) && (await top(p).innerText()).trim() === title) await p.locator(`[data-vote="${choose(title)}"]`).click({ timeout: 2000 });
      await p.waitForTimeout(450);
      expect((await top(p).count()) ? (await top(p).innerText()).trim() : null).not.toBe(title);
    }).toPass({ timeout: 20_000 });
    return title;
  };
  const swipeAll = async (p, n, choose) => {
    const seen = [];
    while (seen.length < n) seen.push(await vote(p, choose));
    return seen;
  };
  const only = (...yes) => (t) => (yes.includes(t) ? 'yes' : 'no');

  // B is the small phone at night: every step also checks the dark theme at 360 px.
  await b.setViewportSize({ width: 360, height: 780 });
  await b.emulateMedia({ colorScheme: 'dark' });
  await b.evaluate(() => localStorage.setItem('oh.pref.theme', JSON.stringify('dark')));
  await reload(b);

  await step('both land on an empty hub that is ready to go', async () => {
    for (const p of [a, b]) {
      await expect(btn(p, 'Dinner')).toBeVisible();
      await expect(p.getByText('What are we deciding?')).toBeVisible();
      await fits(p);
    }
  });
  await shot('hub-new');

  let x; // the one they share
  let dinner;
  await step('A asks about dinner in two taps, swipes eight, and takes the last one back', async () => {
    await btn(a, 'Dinner').click();
    await expect(a.getByTestId('count')).toHaveText('8 in');
    await expect(radio(a, /Swipe/)).toHaveAttribute('aria-checked', 'true');
    await fits(a);
    await shot('new-dinner', { only: 'a' });
    await btn(a, 'Start').click();
    dinner = await started(a);
    x = Object.values((await pickDoc(a, dinner)).options)[3].title;
    const seen = await swipeAll(a, 8, only(x));
    expect(new Set(seen).size).toBe(8);
    await expect(text(a, "That's your half.")).toBeVisible();
    await btn(a, 'Undo', false).click();
    await expect(top(a)).toHaveText(seen[7]);
    await a.waitForTimeout(4500); // a card I took back stops the clock
    expect((await pickDoc(a, dinner)).halves).toBeUndefined();
    await vote(a, only(x));
    await expect(btn(a, 'Go ahead with one of mine')).toBeVisible({ timeout: 10_000 });
    await expect.poll(async () => Object.keys((await pickDoc(b, dinner))?.halves?.swipe ?? {})).toEqual([pair.a.memberId]);
  });

  await step('B is asked once, sees nothing of A\'s half, and finds the one they share', async () => {
    await expect.poll(async () => (await notices(b)).map((d) => d.data.title)).toEqual([`${nameA} has a question for you two`]);
    const votes = JSON.stringify((await docs(b, VOTES)).filter((d) => JSON.stringify(d).includes(pair.a.memberId)));
    expect(votes).not.toMatch(/"(no|later)"/);
    await expect(btn(b, 'Swipe')).toBeVisible();
    await btn(b, 'Swipe').click();
    await expect(top(b)).toBeVisible();
    await expect(b.getByText('Maybes stay tucked away', { exact: false })).toBeVisible();
    await fits(b);
    await shot('swipe-and-waiting');
    let left = 8;
    while (left > 0) {
      const t = await vote(b, only(x));
      left -= 1;
      if (t === x) {
        await expect(text(b, `You both said yes: ${x}`)).toBeVisible();
        await shot('match-mid-swipe');
        await btn(b, 'Keep swiping').click();
      }
    }
    for (const p of [a, b]) await expect(winner(p)).toHaveText(x, { timeout: 20_000 });
    for (const p of [a, b]) await expect(how(p)).toHaveText('You both said yes.');
  });
  await a.waitForTimeout(1200);
  await shot('decided-dinner');

  await step('a reload shows the answer with no second show; the notices are gone; both got a Shell', async () => {
    await reload(b);
    await expect(winner(b)).toHaveText(x);
    await expect(how(b)).toBeVisible();
    await expect.poll(async () => (await notices(b)).filter((d) => !d.data.readAt).length).toBe(0);
    expect(JSON.stringify(await notices(b))).not.toContain(x);
    for (const [p, who] of [[a, pair.a], [b, pair.b]]) {
      await expect.poll(async () => (await docs(p, SLIPS)).find((d) => d.id === `${dinner}.${who.memberId}`)?.data.paid, { timeout: 15_000 }).toBe(true);
    }
  });

  await step('a match in mid-swipe can settle it for both', async () => {
    const id = await ask(a, 'Which walk?', ['Harbour', 'Dunes', 'Old mill', 'Lighthouse'], /Swipe/);
    await open(b, `/pick/${id}`);
    const t = await vote(a, () => 'yes');
    for (;;) if ((await vote(b, only(t))) === t) break;
    for (const p of [a, b]) await expect(text(p, `You both said yes: ${t}`)).toBeVisible();
    await btn(a, "That'll do").click();
    for (const p of [a, b]) await expect(winner(p)).toHaveText(t, { timeout: 15_000 });
  });

  await step('two matches: a runoff in secret, a dead heat, one winner', async () => {
    const id = await ask(a, 'What do we cook?', ['Tacos', 'Soup', 'Toast'], /Swipe/);
    await open(b, `/pick/${id}`);
    await swipeAll(a, 3, only('Tacos', 'Soup'));
    let n = 0;
    while (n < 3) {
      await vote(b, only('Tacos', 'Soup'));
      n += 1;
    }
    for (const p of [a, b]) await expect(p.getByRole('heading', { name: 'Down to 2' })).toBeVisible({ timeout: 25_000 });
    await btn(a, 'Tacos').click();
    await btn(b, 'Soup').click();
    await fits(b);
    await shot('runoff');
    await btn(a, 'Seal my order').click();
    await expect(text(a, "Your order's in. It'll keep.")).toBeVisible();
    await expect(b.getByText('Tacos')).toHaveCount(1); // only as an option, never as A's favourite
    await btn(b, 'Seal my order').click();
    for (const p of [a, b]) await expect(how(p)).toHaveText('A dead heat, so the tide chose.', { timeout: 20_000 });
    expect(await winner(a).innerText()).toBe(await winner(b).innerText());
  });

  await step('a maybe meets a yes, and nobody learns whose it was', async () => {
    const id = await ask(a, 'Which film?', ['The long one', 'The odd one', 'The old one'], /Swipe/);
    await swipeAll(a, 3, (t) => (t === 'The odd one' ? 'later' : 'no'));
    await expect(btn(a, 'Go ahead with one of mine')).toBeVisible({ timeout: 10_000 });
    await open(b, `/pick/${id}`);
    await swipeAll(b, 3, only('The odd one'));
    await expect(b.getByText('You both said yes', { exact: false })).toHaveCount(0);
    for (const p of [a, b]) await expect(text(p, "No matching yeses, but you're both open to this one.")).toBeVisible({ timeout: 25_000 });
    await shot('both-open-to-one');
    await btn(b, 'Go with The odd one').click();
    for (const p of [a, b]) await expect(winner(p)).toHaveText('The odd one', { timeout: 15_000 });
  });

  await step('nothing crossed: both reach for a fresh handful, one new pick comes of it', async () => {
    await open(a, '/new/deck/cozy');
    await radio(a, /Swipe/).click();
    await expect(a.getByTestId('count')).toHaveText('8 in');
    await btn(a, 'Start').click();
    const id = await started(a);
    await swipeAll(a, 8, () => 'no');
    await open(b, `/pick/${id}`);
    await swipeAll(b, 8, () => 'yes');
    for (const p of [a, b]) await expect(btn(p, 'Fresh handful')).toBeEnabled({ timeout: 25_000 });
    await shot('nothing-crossed');
    const before = (await docs(a, PICKS)).length;
    allowErrors(/409|Conflict/i);
    await Promise.all([btn(a, 'Fresh handful').click(), btn(b, 'Fresh handful').click()]);
    await expect.poll(() => idOf(a)).not.toBe(id);
    await expect.poll(() => idOf(b) === idOf(a)).toBe(true);
    expect((await docs(a, PICKS)).length).toBe(before + 1);
    const [old, next] = [await pickDoc(a, id), await pickDoc(a, idOf(a))];
    const was = Object.values(old.options).map((o) => o.title);
    expect(Object.values(next.options).some((o) => was.includes(o.title))).toBe(false);
    await btn(a, 'More').click();
    await a.getByRole('menuitem', { name: 'Call it off' }).click();
    await expect(text(b, 'This one was put away.')).toBeVisible();
  });

  await step('strike-out: A lists five, B cuts two loose, A has the last word', async () => {
    await open(a, '/new/deck/chores');
    await expect(a.getByTestId('count')).toHaveText('5 in');
    await btn(a, 'Send the question').click();
    const id = await started(a);
    await expect(btn(a, 'Let the tide strike')).toBeVisible();
    await expect.poll(async () => (await notices(b)).some((d) => d.data.title === 'Your turn to strike')).toBe(true);
    await open(b, `/pick/${id}`);
    const buoys = b.getByRole('button', { name: /^Strike / });
    await expect(buoys).toHaveCount(5);
    await buoys.nth(1).click();
    await buoys.nth(3).click();
    await buoys.nth(0).click(); // a third is one too many
    await expect(b.locator('[data-cut]')).toHaveCount(2);
    await fits(b);
    await shot('strike');
    await open(a); // whoever is looking at the pick needs no notice, so A is elsewhere
    await btn(b, 'Send two out to sea').click();
    await expect.poll(async () => (await notices(a)).some((d) => d.data.title === 'Yours to choose')).toBe(true);
    await btn(a, 'Choose').click();
    await expect(a.getByRole('heading', { name: 'Yours to choose' })).toBeVisible();
    await expect(a.getByRole('radio')).toHaveCount(3);
    const pickMe = (await a.getByRole('radio').first().locator('.font-display.text-2xl').first().innerText()).trim();
    await a.getByRole('radio').first().click();
    await shot('choose');
    await btn(a, "That's the one").click();
    for (const p of [a, b]) await expect(winner(p)).toHaveText(pickMe, { timeout: 15_000 });
    await expect(how(a)).toHaveText('You had the last word.');
    await expect(how(b)).toHaveText(`${nameA} had the last word.`);
  });

  await step('roles swap, one of three can go, a strike out of range is kept, and the tide can finish it', async () => {
    const id = await ask(a, 'Who does what?', null, /Strike-out/, () => radio(a, `${nameB} lists`).click());
    await open(b, `/pick/${id}`);
    await expect(text(b, `${nameA} wants your shortlist`)).toBeVisible();
    await btn(a, "I'll list instead").click();
    await a.getByLabel('Add an option').fill('Sweep, Mop, Dust');
    await btn(a, 'Add').click();
    await expect(btn(a, 'Send for striking')).toBeEnabled();
    await shot('list');
    await btn(a, 'Send for striking').click();
    const buoys = b.getByRole('button', { name: /^Strike / });
    await expect(buoys).toHaveCount(3);
    await buoys.nth(0).click();
    await buoys.nth(1).click();
    await expect(b.locator('[data-cut]')).toHaveCount(1);
    await b.context().setOffline(true);
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|net::/i);
    await btn(b, 'Send one out to sea').click();
    await expect(text(b, "You're out of range. Kept here for when you're back.")).toBeVisible();
    await b.context().setOffline(false);
    await reload(b);
    await expect(b.locator('[data-cut]')).toHaveCount(1);
    expect((await pickDoc(a, id)).stage).toBe('strike');
    await expect(async () => {
      await btn(b, 'Send one out to sea').click({ timeout: 2000 });
      await expect(btn(b, 'Let the tide choose')).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 25_000 });
    await btn(b, 'Let the tide choose').click();
    for (const p of [a, b]) await expect(how(p)).toHaveText('The tide had the last word.', { timeout: 15_000 });
  });

  await step('the wheel: both watch the same spin land on the same slice', async () => {
    const id = await ask(a, 'Where to on Sunday?', ['North', 'East', 'South', 'West', 'Home'], /Tide/, () => radio(a, 'Wheel').click());
    await open(b, `/pick/${id}`);
    await expect(btn(b, 'Spin it')).toBeVisible();
    await btn(a, 'Spin it').click();
    await a.waitForTimeout(1500);
    await shot('wheel-spinning');
    for (const p of [a, b]) await expect(how(p)).toHaveText('The wheel has spoken.', { timeout: 20_000 });
    expect(await winner(a).innerText()).toBe(await winner(b).innerText());
    await fits(b);
    await b.waitForTimeout(1200);
    await shot('wheel-decided');
  });

  await step('the coin, best of three, out of range: B watches it later and sees the same', async () => {
    await open(a, '/new/mode/tide');
    await a.getByLabel('What are we deciding?').fill('Who gets up first?');
    await a.getByLabel('Add an option').fill('Me, You');
    await btn(a, 'Add').click();
    await a.getByRole('switch', { name: /Best of three/ }).click();
    await a.context().setOffline(true);
    await btn(a, 'Ask the tide').click();
    const id = await started(a);
    await btn(a, 'Flip it').click();
    await expect(how(a)).toHaveText('Two out of three.', { timeout: 25_000 });
    await a.context().setOffline(false);
    await expect.poll(async () => (await pickDoc(b, id))?.status, { timeout: 30_000 }).toBe('decided');
    await open(b, `/pick/${id}`);
    await expect(text(b, 'The tide rolled while you were out')).toBeVisible();
    await btn(b, 'Watch it').click();
    await b.waitForTimeout(700);
    await shot('coin-later');
    await expect(how(b)).toHaveText('Two out of three.', { timeout: 25_000 });
    expect(await winner(b).innerText()).toBe(await winner(a).innerText());
  });

  await step('the same question again: the tide says what it said, and going on is written down', async () => {
    const id = await ask(a, 'Who gets up first?', ['Me', 'You'], /Tide/);
    await btn(a, 'Flip it').click();
    await expect(a.getByRole('alertdialog').or(a.getByRole('dialog'))).toContainText('The tide already answered this today');
    await btn(a, 'Ask anyway').click();
    await expect(how(a)).toHaveText('The coin has spoken.', { timeout: 20_000 });
    await expect(text(a, 'Asked again.')).toBeVisible();
    expect((await pickDoc(a, id)).redoOf).toBeTruthy();
  });

  await step('the clams: one taps, both find the same', async () => {
    const id = await ask(a, 'Who reads aloud?', ['Ana', 'Bo', 'The otter'], /Tide/, () => radio(a, 'Clams').click());
    await open(b, `/pick/${id}`);
    await btn(a, 'Shuffle').click();
    await expect(text(a, 'Tap a clam')).toBeVisible({ timeout: 15_000 });
    await shot('clams');
    await btn(a, 'Second clam').click();
    for (const p of [a, b]) await expect(winner(p)).toBeVisible({ timeout: 25_000 });
    expect(await winner(a).innerText()).toBe(await winner(b).innerText());
    await expect(how(a)).toHaveText('Your clam knew.');
    // five notices about the tide in one evening are one line
    await expect.poll(async () => (await notices(b)).filter((d) => /tide/i.test(d.data.title)).length).toBeLessThanOrEqual(1);
  });

  await step('twelve on the wheel, by keyboard, with reduced motion: nothing turns, both get the same', async () => {
    await b.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const id = await ask(b, 'Which mug tonight?', Array.from({ length: 12 }, (_, i) => `Mug ${i + 1}`), /Tide/);
    await expect(btn(b, 'Spin it')).toBeVisible();
    await fits(b);
    await shot('wheel-of-twelve', { only: 'b' });
    await open(a, `/pick/${id}`);
    await btn(b, 'Spin it').press('Enter');
    for (const p of [a, b]) await expect(how(p)).toHaveText('The wheel has spoken.', { timeout: 20_000 });
    expect(await winner(a).innerText()).toBe(await winner(b).innerText());
    await open(a, '/log');
    await a.getByText('Who reads aloud?').first().click();
    await expect(winner(a)).toBeVisible();
    await b.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  });

  await step('a usual: saved from an answer, started in two taps, kept by both', async () => {
    await btn(a, 'Save options as a usual').click();
    await a.getByRole('dialog').getByLabel('Name').fill('Story time');
    await a.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await open(a);
    await open(b);
    await expect(btn(b, /Story time/)).toBeVisible();
    await shot('hub-lived-in');
    await btn(a, /Story time/).click();
    await expect(a.getByTestId('count')).toHaveText('3 in');
    await btn(a, 'Edit this usual').click();
    await btn(b, /Story time/).click();
    await btn(b, 'Edit this usual').click();
    await Promise.all([[a, 'Grandma'], [b, 'The cat']].map(async ([p, who]) => {
      await p.getByLabel('Add an option').fill(who);
      await btn(p, 'Add').click();
    }));
    for (const p of [a, b]) for (const who of ['Grandma', 'The cat']) await expect(p.getByLabel(`Rename ${who}`)).toBeVisible();
    await fits(b);
    await shot('usual');
    await btn(a, 'Use it now').click();
    await expect(a.getByTestId('count')).toHaveText('5 in');
  });

  await step('a hidden card is never dealt, to either of us', async () => {
    await open(b, '/decks/chores');
    const hide = b.getByRole('button', { name: /^Hide / });
    await expect(hide.first()).toBeVisible();
    const title = (await hide.first().getAttribute('aria-label')).slice(5);
    await hide.first().click();
    await expect(b.getByRole('heading', { name: 'Never offered' })).toBeVisible();
    await fits(b);
    await open(a, '/decks/chores');
    await expect(btn(a, `Offer ${title} again`)).toBeVisible();
    await shot('decks');
    await btn(a, `Offer ${title} again`).click();
    await expect(btn(b, `Hide ${title}`)).toBeVisible();
  });

  await step('twenty options from somewhere else: sixteen in, four waiting', async () => {
    await a.evaluate(async (kit) => {
      const { handoff } = await import(kit);
      handoff({ to: 'us-picks', action: 'new-pick', draft: { question: 'Which name?', options: Array.from({ length: 20 }, (_, i) => `Name ${i + 1}`) } });
    }, KIT);
    await expect(a.getByLabel('What are we deciding?')).toHaveValue('Which name?');
    await expect(a.getByTestId('count')).toHaveText('16 in');
    await expect(a.getByRole('button', { pressed: false, name: /^Name / })).toHaveCount(4);
    await expect(btn(a, 'Trim to 12').first()).toBeVisible();
    await shot('handoff', { only: 'a' });
    await a.goBack();
    await expect.poll(async () => [(await docs(a, 'us-common-kit.handoffs')).length, (await docs(a, SLIPS)).some((d) => d.id.startsWith('draft.'))]).toEqual([0, false]);
    await open(a, '/new');
    await expect(a.getByLabel('What are we deciding?')).toHaveValue('');
  });

  await step('the log remembers it all, and an answer can be taken out of it', async () => {
    await open(a, '/log');
    await open(b, '/log');
    for (const p of [a, b]) await expect(p.getByText('What do we cook?')).toBeVisible();
    await fits(b);
    await shot('log');
    await btn(a, `More for ${x}`).click();
    await a.getByRole('menuitem', { name: 'Remove from the log' }).click();
    await expect(b.getByText("What's for dinner?")).toHaveCount(0);
    await btn(a, 'Undo').click();
    await expect(b.getByText("What's for dinner?")).toHaveCount(1);
  });

  await step('three Shells a day and no more', async () => {
    await expect.poll(async () => {
      const mine = (await docs(a, SLIPS)).filter((d) => d.id.endsWith(`.${pair.a.memberId}`) && d.data.creditDay);
      return [mine.filter((d) => d.data.paid).length, mine.length > 5];
    }, { timeout: 20_000 }).toEqual([3, true]);
    log(`${(await docs(a, PICKS)).length} picks were made`);
  });
}
