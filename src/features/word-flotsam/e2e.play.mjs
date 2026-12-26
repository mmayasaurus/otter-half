// Two phones on the tideline: a Solo run (also offline), a ghost race with a challenge and a shared catch, a live race
// with a phone that comes and goes, Untangle, a rack sent on from a Solo run, and banking.
// A holds an ordinary phone and types; B holds a 360 px one in the dark and taps.
export const timeout = 900;

export default async function ({ a, b, pair, shot, step: strict, expect, open, reload, ready, allowErrors }) {
  const wrong = [];
  const step = (name, fn) => strict(name, () => fn().catch(async (err) => {
    wrong.push(`${name}: ${err.message}\n${(err.stack ?? '').split('\n').filter((l) => l.includes('e2e')).slice(0, 4).join('\n')}`);
    await a.context().setOffline(false);
    await shot(`WRONG ${wrong.length}`);
  }));
  const A = pair.a.name;
  const B = pair.b.name;
  const ID = 'word-flotsam';
  const CLOCK = 20; // seconds for a rack of the Solo run
  const tid = (page, id) => page.getByTestId(id);
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const press = (page, name) => button(page, name).click();
  const path = (page) => new URL(page.url()).pathname.replace(`/f/${ID}`, '');
  const raw = async (page) => Number(await tid(page, 'my-raw').textContent());
  const worth = (w) => ({ 3: 1, 4: 2, 5: 4, 6: 6, 7: 9 })[w.length];
  const total = (list) => list.reduce((sum, w) => sum + worth(w), 0);
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const merge = (page, coll, id, patch) => page.evaluate(async ([c, i, p]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    await db.merge(c, i, p);
  }, [coll, id, patch]);
  const roundDoc = async (page, id) => (await docs(page, `${ID}.rounds`)).find((d) => d.id === id)?.data;
  const inbox = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes(text));
  const feed = async (page, text) => (await docs(page, `core.activity.${new Date().toISOString().slice(0, 7)}`)).filter((d) => JSON.stringify(d.data).includes(text));
  const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  /** The whole page: it scrolls inside the app, so the phone grows for a moment. */
  const tall = async (name, only, height = 2000) => {
    const pages = [a, b].filter((p) => !only || p === { a, b }[only]);
    const sizes = pages.map((p) => p.viewportSize());
    for (const [i, p] of pages.entries()) await p.setViewportSize({ width: sizes[i].width, height });
    await pages[0].waitForTimeout(500);
    await shot(name, only ? { only } : {});
    for (const [i, p] of pages.entries()) await p.setViewportSize(sizes[i]);
  };
  const hints = async (page, n) => {
    await page.waitForFunction(() => window.__flotsam !== undefined);
    return page.evaluate((k) => ({ words: window.__flotsam.words(k), whole: window.__flotsam.catchWord() }), n);
  };
  const tiles = (page) => page.locator('.wpk-rackrow button').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')));
  const tapLetters = async (page, word) => {
    for (const ch of word) await page.locator('.wpk-rackrow').getByRole('button', { name: new RegExp(`^letter ${ch}\\b`, 'i') }).first().click();
  };
  const tapWord = async (page, word) => {
    await tapLetters(page, word);
    await press(page, 'Catch');
  };
  const type = async (page, word) => {
    await page.keyboard.type(word);
    await page.keyboard.press('Enter');
  };
  const inBucket = (page, word) => expect(tid(page, 'bucket').getByText(word, { exact: true }).first()).toBeVisible();
  const playing = (page) => expect(tid(page, 'rack-game')).toHaveAttribute('data-playing', 'true', { timeout: 20000 });
  const menu = async (page, name) => {
    await press(page, 'Round menu');
    await page.getByRole('menuitem', { name, exact: true }).click();
  };
  const finish = async (page) => {
    await menu(page, "I'm done");
    await page.getByRole('dialog').getByRole('button', { name: "I'm done" }).click();
  };
  const choose = async (page, ...options) => {
    for (const o of options) await page.getByRole('radio', { name: o, exact: true }).or(page.getByRole('tab', { name: o, exact: true })).click();
  };
  const newRack = async (page, ...options) => {
    await open(page, '/new');
    await choose(page, ...options);
    await press(page, 'Wash them ashore');
  };

  await step('the first visit explains the game, then the beach is empty', async () => {
    for (const page of [a, b]) {
      await expect(page.getByText('How Flotsam works')).toBeVisible();
      if (page === a) await shot('how-to', { only: 'a' });
      await page.getByRole('dialog').getByRole('button').last().click();
      await expect(page.getByText('Nothing on the tideline yet. Go and comb it.')).toBeVisible();
    }
    await b.setViewportSize({ width: 360, height: 640 });
    await b.emulateMedia({ colorScheme: 'dark' });
    await b.waitForTimeout(400);
  });
  await shot('lobby-empty');

  let runId;
  await step('A pushes off alone, with the network off: the catch, then a rack that gets away', async () => {
    await open(a, '/solo?clock=' + CLOCK);
    await expect(tid(a, 'solo-start')).toBeVisible();
    await shot('solo-start', { only: 'a' });
    await docs(a, `${ID}.solo`); // offline there is nothing left to fetch the SDK from
    allowErrors(/ERR_|WebSocket/);
    await a.context().setOffline(true);
    await press(a, 'Push off');
    await playing(a);
    const { words, whole } = await hints(a, 2);
    expect(whole).toHaveLength(7);
    await type(a, words[0]);
    await inBucket(a, words[0]);
    const again = a.getByText('Already in the net.').first().waitFor(); // it comes and goes quickly
    await type(a, words[0]);
    await again;
    expect(await raw(a)).toBe(worth(words[0]));
    await expect(button(a, 'Next rack')).toHaveCount(0);
    await type(a, whole);
    await expect(tid(a, 'catch-moment')).toBeVisible();
    await shot('solo-catch', { only: 'a' });
    // The moment is still up: the next word goes in regardless.
    await type(a, words[1]);
    expect(await raw(a)).toBe(total([...words, whole]));
    await press(a, 'Next rack');
    await expect(tid(a, 'breather')).toHaveAttribute('data-lost', 'false');
    await a.waitForTimeout(700);
    await shot('breather-cleared', { only: 'a' });
    expect(await docs(a, `${ID}.solo`)).toHaveLength(0);
    await a.context().setOffline(false);

    await press(a, 'Next rack');
    await playing(a);
    const second = await hints(a, 1);
    await type(a, second.words[0]);
    await reload(a);
    await playing(a);
    await inBucket(a, second.words[0]);
    await expect(tid(a, 'breather')).toHaveAttribute('data-lost', 'true', { timeout: 40000 });
    await expect(tid(a, 'missed-catch')).toContainText(second.whole.toUpperCase());
    await expect(tid(a, 'floats')).toHaveAttribute('data-left', '2');
    await a.waitForTimeout(1500);
    await tall('breather-lost', 'a');
    await open(a, '/');
    await expect(tid(a, 'card-solo')).toContainText('two floats left');
    await press(a, 'Carry on');
    await expect(tid(a, 'breather')).toBeVisible();
    await press(a, 'End the run here');
    await expect(tid(a, 'solo-summary')).toBeVisible();
    runId = path(a).split('/').pop();
    await expect(tid(a, 'solo-summary')).toContainText('New best!');
    await expect(tid(a, 'solo-row')).toHaveCount(2);
    await expect.poll(async () => (await docs(a, `${ID}.solo`))[0]?.data.reported).toBe(true);
  });
  await tall('solo-summary', 'a');

  let roundId;
  let mineA;
  let hint;
  let rackA;
  await step('A lays a Clash rack and combs it: unknown words keep their letters, a reload keeps the rest', async () => {
    await open(a, '/new');
    await choose(a, 'Rack race', 'Clash', 'Ghost');
    await shot('setup', { only: 'a' });
    await press(a, 'Wash them ashore');
    await expect(tid(a, 'curtain')).toContainText('You set the pace');
    await expect(tid(a, 'curtain')).toContainText('90 seconds');
    await shot('curtain', { only: 'a' });
    roundId = path(a).split('/')[2];
    await press(a, 'Start');
    await a.waitForTimeout(700);
    await shot('count-in', { only: 'a' });
    await playing(a);
    rackA = await tiles(a);
    expect(rackA).toHaveLength(7);
    hint = await hints(a, 6);
    mineA = [hint.whole, ...hint.words.slice(0, 3)];
    await type(a, hint.whole);
    for (const w of hint.words.slice(0, 2)) await type(a, w);
    // The tiles in their starting order never spell a word.
    const nonsense = rackA.map((l) => l.replace(/^letter (.).*$/i, '$1').toLowerCase()).join('');
    const before = await raw(a);
    await type(a, nonsense);
    await expect(a.locator('.wpk-entry').getByRole('button')).toHaveCount(7);
    expect(await raw(a)).toBe(before);
    // Whoever is sure of it asks the partner; the offer is up for a few seconds only.
    let offered = false;
    for (let n = 7; n >= 4 && !offered; n--) {
      if (n < 7) {
        await a.keyboard.press('Escape');
        await type(a, nonsense.slice(0, n));
      }
      offered = await a.getByRole('button', { name: "That's a word!" }).click({ timeout: 1500 }).then(() => true, () => false);
    }
    expect(offered).toBe(true);
    await a.getByRole('button', { name: `Ask ${B} to vouch` }).click();
    await a.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await a.keyboard.press('Escape');
    await a.keyboard.type(nonsense);
    await a.waitForTimeout(300);
    await shot('unknown-word', { only: 'a' });
    await a.keyboard.press('Backspace');
    await expect(a.locator('.wpk-entry').getByRole('button')).toHaveCount(6);
    await a.keyboard.press('Escape');
    await a.keyboard.press('Space');
    expect(await raw(a)).toBe(before);
    await reload(a);
    await playing(a);
    expect(await raw(a)).toBe(before);
    expect(await a.getByRole('timer').first().textContent()).not.toContain('1:30');
    await type(a, hint.words[2]);
    await shot('play-pace', { only: 'a' });
    await finish(a);
    await expect(tid(a, 'sealed')).toBeVisible({ timeout: 15000 });
  });

  await step('A sees only their own list, dares B once, and B has one card and one notice', async () => {
    await expect(tid(a, 'sealed-raw')).toHaveText(String(total(mineA)));
    await expect(tid(a, 'got-away')).toHaveCount(0);
    await expect(a.getByText('Words you asked for')).toBeVisible();
    await expect(tid(b, 'card-ghost')).toContainText(`${A} left a ghost`, { timeout: 5000 });
    await expect.poll(async () => (await inbox(b, `${ID}:ghost:${roundId}`)).length).toBe(1);
    await tall('sealed', 'a');
    await a.getByRole('radio', { name: 'No pressure. Some pressure.' }).click();
    await press(a, `Send to ${B}`);
    await expect(tid(a, 'challenge-sent')).toContainText('No pressure. Some pressure.');
    await expect(tid(b, 'card-ghost')).toContainText('No pressure. Some pressure.', { timeout: 5000 });
    await expect.poll(async () => JSON.stringify((await inbox(b, `${ID}:ghost:${roundId}`)).map((d) => d.data))).toContain('sent you a Flotsam challenge');
    expect(await inbox(b, `${ID}:ghost:${roundId}`)).toHaveLength(1);
    await expect.poll(async () => (await feed(b, 'left a Flotsam challenge')).length).toBe(1);
  });
  await shot('lobby-ghost', { only: 'b' });
  await step('B vouches for the word A was sure of', async () => {
    await b.getByRole('button', { name: `${A} thinks this is a word` }).click();
    await b.getByRole('button', { name: /^Vouch for / }).click();
    await expect(b.getByText(`${A} thinks this is a word`)).toHaveCount(0, { timeout: 20000 });
  });

  let mineB;
  await step('B races the ghost on the very same letters', async () => {
    await press(b, 'Race it');
    await expect(tid(b, 'curtain')).toContainText(`${A}'s ghost is waiting`);
    await expect(tid(b, 'curtain')).toContainText('The ghost shows raw points');
    await shot('curtain-ghost', { only: 'b' });
    await press(b, 'Start');
    await playing(b);
    expect(await tiles(b)).toEqual(rackA);
    await expect(tid(b, 'ghost-row')).toBeVisible();
    mineB = [hint.whole, hint.words[1], hint.words[3], hint.words[4]];
    await tapWord(b, mineB[1]);
    await expect(tid(b, 'ghost-row')).toHaveAttribute('data-flag', 'true', { timeout: 20000 });
    await tapWord(b, mineB[0]);
    await expect(tid(b, 'catch-moment')).toBeVisible();
    await shot('play-ghost-catch', { only: 'b' });
    for (const w of mineB.slice(2)) await tapWord(b, w);
    await tapLetters(b, hint.words[5].slice(0, 3));
    await b.waitForTimeout(1800);
    await shot('play-ghost', { only: 'b' });
    expect(await fits(b)).toBe(true);
    expect(await b.evaluate(() => { const e = document.querySelector('[data-testid="rack-game"]').getBoundingClientRect(); return e.bottom <= innerHeight; })).toBe(true);
    await finish(b);
    await expect(tid(b, 'haul')).toBeVisible({ timeout: 15000 });
    await shot('haul', { only: 'b' });
  });

  await step('both phones agree: shared words clash, both have the catch, one Pearl is asked for', async () => {
    for (const page of [a, b]) await expect(tid(page, 'result')).toBeVisible({ timeout: 20000 });
    const sa = total([hint.words[0], hint.words[2]]);
    const sb = total([hint.words[3], hint.words[4]]);
    await expect(a.getByText(`2 words clashed. You ${sa}, ${B} ${sb}. Both found the catch.`)).toBeAttached();
    await expect(b.getByText(`2 words clashed. You ${sb}, ${A} ${sa}. Both found the catch.`)).toBeAttached();
    for (const page of [a, b]) {
      await expect(tid(page, 'catch-card')).toHaveAttribute('data-caught', 'both');
      await expect(tid(page, 'column-me').locator('[data-shared=true]')).toHaveCount(2);
      for (const w of [...mineA, ...mineB]) await expect(tid(page, 'got-away').getByText(w, { exact: true })).toHaveCount(0);
      await expect(tid(page, 'got-away').getByText(/^Small fry and deep water/)).toBeVisible();
    }
    await expect.poll(async () => (await docs(a, `${ID}.runs`)).filter((d) => d.data.reported).length, { timeout: 20000 }).toBe(2);
    expect(await feed(a, 'both hauled in')).toHaveLength(1);
    // The inbox is one collection for both of us: one notice, and it is for whoever played first.
    const told = await inbox(b, 'The haul is in');
    expect(told.map((d) => d.data.to)).toEqual([pair.a.memberId]);
    await a.waitForTimeout(1500);
    const counts = async () => JSON.stringify([(await docs(a, `${ID}.records`)).map((d) => [d.id, d.data.words, d.data.catches]).sort(), await docs(a, 'core.wallet').catch(() => [])]);
    const before = await counts();
    for (const page of [a, b]) {
      await reload(page);
      await expect(tid(page, 'result')).toBeVisible();
      await expect(tid(page, 'haul')).toHaveCount(0);
    }
    await a.waitForTimeout(1500);
    expect(await counts()).toBe(before);
    expect(await feed(a, 'both hauled in')).toHaveLength(1);
  });
  await shot('result');
  await tall('result-full');

  let liveId;
  await step('a live Echo rack: both ready, one start, points and a flag but no words', async () => {
    await open(b, '/');
    await newRack(a, 'Rack race', 'Echo', 'Live');
    await expect(button(a, "I'm ready")).toBeVisible({ timeout: 20000 });
    await expect(tid(b, 'live-banner')).toContainText(`${A} is waiting on the tideline`, { timeout: 15000 });
    await shot('live-lobby');
    await press(b, 'Join');
    await expect(button(b, "I'm ready")).toBeVisible({ timeout: 20000 });
    liveId = path(a).split('/')[2];
    await press(a, "I'm ready");
    await press(b, "I'm ready");
    await Promise.all([playing(a), playing(b)]);
    const runs = (await docs(a, `${ID}.runs`)).filter((d) => d.data.round === liveId);
    expect(runs).toHaveLength(2);
    expect(runs[0].data.startedAt).toBe(runs[1].data.startedAt);
    const { words, whole } = await hints(a, 3);
    await type(a, whole);
    await type(a, words[0]);
    await tapWord(b, words[0]);
    await expect(tid(b, 'their-raw')).toHaveText(String(total([whole, words[0]])));
    await expect(tid(b, 'live-chip')).toHaveAttribute('aria-label', /2 words, has the catch/);
    await expect(tid(a, 'their-raw')).toHaveText(String(worth(words[0])));
    await expect(tid(b, 'live-chip')).not.toContainText(whole);
    await shot('live-play');
    // B's phone goes to sleep and comes back: the clock went on, the words are still there.
    await b.goto('about:blank');
    await type(a, words[1]);
    await playing(a);
    await open(b, `/r/${liveId}`);
    await playing(b);
    await inBucket(b, words[0]);
    await tapWord(b, words[1]);
    await finish(a);
    await expect(tid(a, 'sealed')).toBeVisible({ timeout: 15000 });
    await expect(tid(b, 'live-chip')).toContainText('finished', { timeout: 10000 });
    await finish(b);
    for (const page of [a, b]) await expect(tid(page, 'result')).toBeVisible({ timeout: 30000 });
    await expect(a.getByText(/^2 words echoed/)).toBeAttached();
    await expect(tid(a, 'catch-card')).toHaveAttribute('data-caught', 'me');
    await a.waitForTimeout(1500);
  });
  await shot('echo-result');
  await step('Another rack leads both into the same room', async () => {
    await press(a, 'Another rack');
    await expect.poll(() => path(a)).toMatch(/^\/live\//);
    await press(b, `Join ${A} for another`);
    await expect.poll(() => path(b)).toBe(path(a));
    // A changes their mind and leaves a ghost instead; time runs out on it.
    await press(a, 'Play it now and leave a ghost');
    await press(a, 'Start');
    await playing(a);
    const id = path(a).split('/')[2];
    const { words } = await hints(a, 1);
    await type(a, words[0]);
    await open(a, '/');
    await expect(tid(a, 'card-playing')).toBeVisible();
    const run = (await docs(a, `${ID}.runs`)).find((d) => d.data.round === id && d.data.member === pair.a.memberId);
    await merge(a, `${ID}.runs`, run.id, { startedAt: run.data.startedAt - 200000, endsAt: run.data.endsAt - 200000 });
    await open(a, `/r/${id}`);
    await expect(tid(a, 'my-haul')).toContainText(words[0], { timeout: 20000 });
    // Three days later it can be banked, and B's card goes away.
    await expect.poll(async () => (await roundDoc(a, id))?.played?.[pair.a.memberId] ?? null).not.toBeNull();
    await merge(a, `${ID}.rounds`, id, { played: { [pair.a.memberId]: Date.now() - 73 * 3600e3 } });
    await press(a, 'Bank it as a solo run');
    await a.getByRole('dialog').getByRole('button', { name: 'Bank it' }).click();
    await expect(tid(a, 'banked')).toBeVisible({ timeout: 20000 });
    await tall('banked', 'a');
    await open(b, '/');
    await ready(b);
    await expect(tid(b, 'card-ghost')).toHaveCount(0);
    await expect.poll(async () => (await inbox(b, `${ID}:ghost:${id}`)).length).toBe(0);
    await open(b, `/r/${id}`);
    await expect(b.getByText(`${A} kept this one as a solo run`)).toBeVisible();
  });

  await step('Untangle: ten knots each, a skip costs twenty seconds, and nothing shows before both are done', async () => {
    const solve = async (page, enter, skipAt) => {
      for (let i = 0; i < 10; i++) {
        await expect(tid(page, 'untangle')).toHaveAttribute('data-index', String(i));
        if (i === skipAt) {
          await page.getByRole('button', { name: 'Skip (+20 s)' }).click({ timeout: 10000 });
          continue;
        }
        if (i === 2) await shot('untangle-play', { only: page === a ? 'a' : 'b' });
        const answer = await page.evaluate(() => window.__flotsamKnot);
        await enter(page, answer);
        if (i < 9) await expect(tid(page, 'untangle')).toHaveAttribute('data-index', String(i + 1));
      }
    };
    await open(a, '/new');
    await choose(a, 'Untangle');
    await press(a, 'Wash them ashore');
    await press(a, 'Start');
    await a.waitForFunction(() => window.__flotsamKnot !== undefined);
    await solve(a, (p, w) => p.keyboard.type(w), 4);
    await expect(tid(a, 'my-ten')).toBeVisible({ timeout: 15000 });
    await expect(tid(a, 'my-ten')).toContainText('with 20 s for skips');
    await tall('untangle-sealed', 'a');
    await open(b, '/');
    await expect(tid(b, 'card-untangle')).toBeVisible({ timeout: 10000 });
    await tid(b, 'card-untangle').getByRole('button').click();
    await expect(tid(b, 'curtain')).not.toContainText(/\d:\d\d\.\d/);
    await press(b, 'Start');
    await b.waitForFunction(() => window.__flotsamKnot !== undefined);
    await solve(b, tapLetters, -1);
    for (const page of [a, b]) await expect(tid(page, 'knots')).toBeVisible({ timeout: 20000 });
    const [ta, tb] = [await tid(a, 'scoreboard').textContent(), await tid(b, 'scoreboard').textContent()];
    for (const t of ta.match(/\d:\d\d\.\d/g)) expect(tb).toContain(t);
    await a.waitForTimeout(800);
  });
  await tall('untangle-result');

  await step('a rack of the Solo run goes to B as a ghost', async () => {
    await open(a, `/solo/run/${runId}`);
    await a.getByRole('button', { name: `Send to ${B}` }).first().click();
    await a.waitForTimeout(500);
    await shot('send-sheet', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: 'Echo' }).click();
    await expect(a.getByText(`Sent to ${B}`)).toBeVisible({ timeout: 20000 });
    await open(b, '/');
    await expect(tid(b, 'card-ghost')).toContainText('Echo', { timeout: 10000 });
    await press(b, 'Race it');
    await expect(tid(b, 'curtain')).toContainText(`${CLOCK} seconds`);
    await b.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await press(b, 'Start');
    await playing(b);
    await b.waitForTimeout((CLOCK - 6) * 1000);
    await shot('last-seconds', { only: 'b' });
    await expect(tid(b, 'result')).toBeVisible({ timeout: 30000 });
    await expect(tid(b, 'haul')).toHaveCount(0);
    await expect(button(b, 'Replay')).toHaveCount(0);
    await b.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  });

  await step('calm water has no clock, and a rack can be let go', async () => {
    await open(b, '/');
    await press(b, 'Flotsam settings');
    await b.getByRole('switch', { name: 'Calm mode' }).click();
    await b.waitForTimeout(400);
    await shot('settings', { only: 'b' });
    await b.keyboard.press('Escape');
    await open(b, '/solo');
    await expect(b.getByText(/^\w+: 1 rack/)).toBeVisible();
    await press(b, 'Push off, no clock');
    await playing(b);
    await expect(b.getByText('No clock')).toBeVisible();
    await shot('solo-calm', { only: 'b' });
    await b.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await b.waitForTimeout(400);
    await tall('text-200', 'b');
    expect(await fits(b)).toBe(true);
    await b.evaluate(() => { document.documentElement.style.fontSize = ''; });
    for (let float = 2; float >= 0; float--) {
      await press(b, 'Let this one go');
      await b.getByRole('dialog').getByRole('button', { name: 'Let it go' }).click();
      await expect(tid(b, 'floats')).toHaveAttribute('data-left', String(float));
      if (float > 0) {
        await press(b, 'Next rack');
        await playing(b);
      }
    }
    await shot('solo-over', { only: 'b' });
    await press(b, 'See the run');
    await expect(tid(b, 'solo-summary')).toContainText('Calm run');
    await expect(tid(b, 'solo-summary')).not.toContainText('New best!');
  });

  await step('out of reach of the shore, setup explains itself', async () => {
    await open(a, '/new');
    await a.context().setOffline(true);
    await expect(a.getByText('Shared racks need a connection to start.', { exact: false })).toBeVisible({ timeout: 20000 });
    await expect(button(a, 'Wash them ashore')).toBeDisabled();
    await shot('setup-offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(button(a, 'Wash them ashore')).toBeEnabled({ timeout: 30000 });
    await a.setViewportSize({ width: 430, height: 932 });
  });

  await step('the lobby remembers it all', async () => {
    for (const page of [a, b]) {
      await open(page, '/');
      await ready(page);
      await expect(page.getByRole('heading', { name: 'Lately' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Records' })).toBeVisible();
      expect(await fits(page)).toBe(true);
    }
  });
  await tall('lobby-full');
  await strict('nothing went wrong', () => { if (wrong.length) throw new Error(wrong.join('\n----\n')); });
}
