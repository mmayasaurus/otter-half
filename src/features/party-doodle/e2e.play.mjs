// Two phones, one Raft (spec 10.16 and 11.3): a doodle sent, replayed and guessed; a clue nobody gets; hearts and the
// gallery; a full hand-over while each phone is offline in turn; a fence; and a live set with wet ink.
export const timeout = 1200;

const ID = 'party-doodle';
const SDK = '/src/core/sdk/index.ts';
/** This module's documents, read through the app's own SDK. */
const docs = (page, coll) => page.evaluate(async ([sdk, name]) => {
  const { db } = await import(sdk);
  await db.load(name);
  return db.list(name).filter((d) => d.data).map((d) => ({ id: d.id, ...d.data }));
}, [SDK, coll]);
const tallies = async (page) => (await docs(page, `${ID}.tallies`))[0] ?? { rounds: 0, run: 0, best: 0, points: 0 };
const wallet = (page) => page.evaluate(async () => {
  const { rewards } = await import('/src/core/services/index.ts');
  const { shells, pearls, xp } = rewards.wallet();
  return `${shells}/${pearls}/${xp}`;
});

export default async function ({ a, b, pair, shot, step, expect, goto, reload, allowErrors, log }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  const slow = { timeout: 30000 };
  const lobby = (page) => goto(page, `/f/${ID}`);
  const sheet = (page) => page.locator('[data-canvas-kit="pad"] [data-canvas-kit="sheet"]').first();
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).last();
  const ME = { a: pair.a, b: pair.b };

  async function line(page, points) {
    await sheet(page).scrollIntoViewIfNeeded();
    const box = await sheet(page).boundingBox();
    const xy = ([x, y]) => [box.x + x * box.width, box.y + y * box.height];
    await page.mouse.move(...xy(points[0]));
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...xy(p), { steps: 6 });
    await page.mouse.up();
  }
  async function scribble(page) {
    await line(page, [[0.2, 0.7], [0.5, 0.25], [0.8, 0.7], [0.2, 0.7]]);
    await line(page, [[0.4, 0.7], [0.4, 0.5], [0.6, 0.5], [0.6, 0.7]]);
    await line(page, [[0.1, 0.85], [0.35, 0.8], [0.6, 0.88], [0.9, 0.82]]);
  }
  /** Everything that must be on the phone's screen without scrolling. */
  async function fits(page, locators) {
    const { height, width } = page.viewportSize();
    for (const l of locators) {
      const box = await l.boundingBox();
      expect(box, 'is on the page').toBeTruthy();
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(Math.round(box.y + box.height)).toBeLessThanOrEqual(height);
      expect(Math.round(box.x + box.width)).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  async function pickWord(page, which = 'easy') {
    await expect(page.getByTestId(`word-${which}`)).toBeVisible(slow);
    await page.getByTestId(`word-${which}`).click();
    await page.getByRole('button', { name: /^(Draw|Describe) / }).last().click();
  }
  /** From the lobby to a doodle on the water. Returns the word. */
  async function sendDoodle(page, which = 'easy') {
    await button(page, 'Draw a doodle').click();
    await pickWord(page, which);
    await expect(sheet(page)).toBeVisible(slow);
    const word = await page.getByTestId('picked-word').innerText();
    await scribble(page);
    await button(page, 'Send').click();
    await expect(page.getByTestId('floating')).toBeVisible(slow);
    return word;
  }
  async function watch(page) {
    await button(page, 'Watch the doodle').click(slow);
    await expect(page.locator('[data-canvas-kit="replay"]')).toBeVisible(slow);
    await expect(page.getByPlaceholder('Your guess')).toBeEnabled(slow);
  }
  async function guess(page, text) {
    await page.getByPlaceholder('Your guess').fill(text);
    await button(page, 'Guess').click();
  }
  async function miss(page) {
    for (const [i, g] of ['zzyzx', 'qwopple', 'vrumbix'].entries()) {
      await guess(page, g);
      if (i < 2) await expect(page.getByTestId('guesses').getByText('not that')).toHaveCount(i + 1, slow);
    }
  }
  const card = (page) => page.getByTestId('doodle-card');
  let firstId = '';
  let firstWord = '';

  await step('A picks a word and draws; nothing about it reaches B, and a reload keeps the page', async () => {
    await expect(a.getByText('Your first doodle starts the run.')).toBeVisible(slow);
    await shot('lobby-empty');
    await button(a, 'Draw a doodle').click();
    await expect(a.getByTestId('word-easy')).toBeVisible(slow);
    await expect(a.getByTestId('word-medium')).toBeVisible();
    await expect(a.getByTestId('word-hard')).toBeVisible();
    const offered = await a.getByRole('radio').allInnerTexts();
    await reload(a);
    await expect(a.getByTestId('word-easy')).toBeVisible(slow);
    expect(await a.getByRole('radio').allInnerTexts()).toEqual(offered);
    await button(a, 'Three new words').click();
    await expect(button(a, "That's the lot")).toBeDisabled(slow);
    await a.getByTestId('word-easy').click();
    await shot('choose');
    await a.getByRole('button', { name: /^Draw .+/ }).last().click();
    await expect(sheet(a)).toBeVisible(slow);
    firstWord = await a.getByTestId('picked-word').innerText();
    await expect(button(a, 'Send')).toBeDisabled();
    await scribble(a);
    await expect(button(a, 'Send')).toBeEnabled();
    await fits(a, [sheet(a), button(a, 'Send'), a.getByRole('button', { name: 'Undo' }).last()]);
    await shot('pad');
    await reload(a);
    await expect(sheet(a)).toBeVisible(slow);
    await expect(a.locator('[data-canvas-kit="pad"]').first()).toHaveAttribute('data-strokes', '3', slow);
    expect(await docs(b, `${ID}.drafts`)).toEqual([]);
    expect(await docs(b, `${ID}.matches`)).toEqual([]);
  });

  await step('A sends it and B finds it waiting', async () => {
    await button(a, 'Send').click();
    await expect(a.getByTestId('floating')).toBeVisible(slow);
    await expect(b.getByTestId('for-me')).toContainText('1 doodle waiting for you', slow);
    await shot('sent-and-waiting');
  });

  await step('B replays it, misses, takes a hint and gets it; both phones show the same card', async () => {
    await b.getByTestId('for-me').click();
    await watch(b);
    await expect(b.locator('body')).not.toContainText(firstWord, { ignoreCase: true });
    await guess(b, 'zzyzx');
    await expect(b.getByTestId('guesses').getByText('not that')).toBeVisible(slow);
    await expect(b.getByText('Not that. 2 guesses left.')).toBeVisible();
    await guess(b, 'Zzyzx');
    await expect(b.getByRole('alert').or(b.getByText(/already/i)).first()).toBeVisible();
    await b.getByRole('button', { name: /Hint/ }).click();
    await expect(b.getByTestId('blanks').locator('[data-kind="shown"]')).toHaveCount(1, slow);
    await expect(b.getByTestId('worth')).toHaveText('Worth 0');
    await fits(b, [b.getByPlaceholder('Your guess'), button(b, 'Guess')]);
    await shot('guessing');
    firstId = b.url().split('/m/')[1];
    await guess(b, firstWord.toLowerCase());
    for (const p of [a, b]) {
      await expect(card(p).getByTestId('result-word')).toHaveAttribute('aria-label', firstWord, slow)
        .catch(() => expect(card(p).getByTestId('result-word')).toHaveText(firstWord));
      await expect(card(p).getByTestId('points')).toHaveText('+0');
      await expect(card(p).getByTestId('run')).toHaveText('Run of 1', slow);
    }
    await a.waitForTimeout(1500);
    await shot('result-solved');
    await button(b, 'Squint').or(card(b).locator('[data-stage="StampTray"] button')).first().click();
    await expect(card(a).getByTestId('stamp')).toBeVisible(slow);
    expect((await tallies(a)).rounds).toBe(1);
  });

  await step('B describes one back, A is stumped, and the run starts fresh on both', async () => {
    await lobby(b);
    await button(b, 'Draw a doodle').click();
    await expect(b.getByTestId('word-medium')).toBeVisible(slow);
    await b.getByRole('radio', { name: 'Describe' }).or(b.getByRole('button', { name: 'Describe', exact: true })).first().click();
    await pickWord(b, 'medium');
    const word = await b.getByTestId('picked-word').innerText();
    await b.getByLabel('First word').fill(word.split(' ')[0]);
    await expect(button(b, 'Send clue')).toBeDisabled();
    await b.getByLabel('First word').fill('qux');
    await b.getByLabel('Second word').fill('vim');
    await b.getByLabel('Third word').fill('jinx');
    await shot('clue-pad');
    await button(b, 'Send clue').click();
    await expect(b.getByTestId('floating')).toBeVisible(slow);
    await lobby(a);
    await a.getByTestId('for-me').click(slow);
    await expect(a.getByTestId('clue').getByText('vim')).toBeVisible(slow);
    await a.waitForTimeout(2000);
    await shot('clue-guess');
    await a.getByRole('button', { name: "I'm stumped" }).click();
    await a.getByRole('button', { name: 'Show it' }).click();
    for (const p of [a, b]) {
      await expect(card(p)).toHaveAttribute('data-outcome', 'passed', slow);
      await expect(card(p).getByTestId('result-word')).toContainText(word);
      await expect(card(p).getByTestId('run')).toHaveText('Run of 0', slow);
    }
    await shot('result-missed');
    const t = await tallies(a);
    expect([t.rounds, t.run, t.best]).toEqual([2, 0, 1]);
  });

  await step('A hearts the first doodle; B sees two on the wall, one hearted', async () => {
    await goto(a, `/f/${ID}/gallery`);
    await expect(a.getByTestId('tile')).toHaveCount(2, slow);
    await a.getByTestId('tile').last().click();
    await a.getByRole('button', { name: 'Heart this doodle' }).click(slow);
    await expect(a.getByTestId('hearted')).toHaveText('Hearted by you', slow);
    await expect(a.getByTestId('finished-page')).toBeVisible();
    await button(a, 'Play it back').click();
    await expect(a.locator('[data-canvas-kit="scrubber"]')).toBeVisible();
    await goto(b, `/f/${ID}/gallery`);
    await expect(b.getByTestId('tile')).toHaveCount(2, slow);
    await expect(b.getByRole('button', { name: /, hearted$/ })).toHaveCount(1, slow);
    await shot('gallery');
    await b.getByRole('radio', { name: 'Hearted' }).or(b.getByRole('button', { name: 'Hearted', exact: true })).first().click();
    await expect(b.getByTestId('tile')).toHaveCount(1);
    const kept = () => docs(b, 'party-play-kit.keepsakes').then((all) => all.filter((k) => k.moduleId === ID).length);
    await expect.poll(kept, slow).toBe(1);
  });

  await step('hand-over: B is away while A sends two; A is away while B guesses them', async () => {
    const before = await tallies(a);
    await lobby(a);
    await lobby(b);
    await b.context().setOffline(true);
    const one = await sendDoodle(a, 'easy');
    await lobby(a);
    await sendDoodle(a, 'hard');
    await lobby(a);
    await expect(a.getByText('2 of 5 floating')).toBeVisible(slow);
    await shot('two-floating');
    await b.context().setOffline(false);
    await expect(b.getByTestId('for-me')).toContainText('2 doodles waiting for you', slow);
    await a.context().setOffline(true);
    const purse = await wallet(b);
    await b.getByTestId('for-me').click();
    await watch(b);
    await guess(b, one);
    await expect(card(b).getByTestId('points')).toHaveText('+1', slow);
    await expect(card(b).getByTestId('run')).toHaveText('Run of 1', slow);
    await expect.poll(() => wallet(b), slow).not.toBe(purse);
    await expect(card(b).getByTestId('reward')).toBeVisible();
    await button(b, 'Next doodle').click();
    await watch(b);
    await miss(b);
    await expect(card(b)).toHaveAttribute('data-outcome', 'missed', slow);
    await expect(card(b).getByTestId('run')).toHaveText('Run of 0', slow);
    await a.context().setOffline(false);
    await expect(a.getByTestId('came-back')).toContainText('2 of yours came back', slow);
    await shot('came-back');
    const mine = await wallet(a);
    await a.getByTestId('came-back').click();
    await expect(card(a).getByTestId('result-word')).toContainText(one, { ...slow, ignoreCase: true }).catch(async () => {
      expect(await card(a).getByTestId('result-word').getAttribute('aria-label')).toBe(one);
    });
    await expect(card(a).getByTestId('run')).toHaveText('Run of 1');
    await expect.poll(() => wallet(a), slow).not.toBe(mine);
    await button(a, 'Back to the lobby').click();
    await expect(a.getByTestId('came-back')).toContainText('1 of yours came back', slow);
    await a.getByTestId('came-back').click(slow);
    await expect(card(a)).toHaveAttribute('data-outcome', 'missed', slow);
    await expect(card(a).getByTestId('run')).toHaveText('Run of 0');
    const after = await tallies(a);
    expect(after.rounds).toBe(before.rounds + 2);
    expect(after.points).toBe(before.points + 1);
    expect(await tallies(b)).toEqual(after);
  });

  await step('offline: a finished doodle is packed and leaves by itself; guessing waits', async () => {
    await lobby(a);
    await a.context().setOffline(true);
    await button(a, 'Draw a doodle').click();
    await pickWord(a, 'easy');
    await expect(sheet(a)).toBeVisible(slow);
    await scribble(a);
    await button(a, 'Send').click();
    await expect(a.getByTestId('packed')).toBeVisible(slow);
    await shot('packed');
    await a.context().setOffline(false);
    await lobby(b);
    await expect(b.getByTestId('for-me')).toContainText('1 doodle waiting', slow);
    await b.getByTestId('for-me').click();
    await expect(button(b, 'Watch the doodle')).toBeVisible(slow);
    await b.context().setOffline(true);
    await expect(b.getByText('Guessing needs a connection. The doodle will keep.')).toBeVisible(slow);
    await b.context().setOffline(false);
    await lobby(a);
    await a.getByRole('button', { name: /^Open / }).first().click(slow);
    await a.getByRole('button', { name: 'More', exact: true }).click();
    await a.getByRole('menuitem', { name: 'Take it back' }).or(a.getByRole('button', { name: 'Take it back' })).first().click();
    await a.getByRole('button', { name: 'Take it back' }).last().click();
    await expect(a.getByText('0 of 5 floating')).toBeVisible(slow);
    await lobby(b);
    await expect(b.getByTestId('for-me')).toHaveCount(0, slow);
  });

  await step('a fence put up later quietly takes a floating doodle out of both lobbies', async () => {
    const before = await tallies(a);
    await button(a, 'Draw a doodle').click();
    await expect(a.getByTestId('word-medium')).toBeVisible(slow);
    // the word is chosen for the test: a card of the money topic
    await a.evaluate(async ([sdk, id, me]) => {
      const { db } = await import(sdk);
      const { default: cards } = await import(`/src/features/${id}/content/medium.ts`);
      const found = cards.find((c) => c.topics?.includes('money'));
      const draft = db.get(`${id}.drafts`, `${me}.easel`).data;
      const offer = draft.offer.map((w) => (w.tier === 2 ? { ...w, cardId: found.id, text: found.text, alts: [], source: 'pack' } : w));
      await db.merge(`${id}.drafts`, `${me}.easel`, { offer }, { private: true });
    }, [SDK, ID, ME.a.memberId]);
    await pickWord(a, 'medium');
    await expect(sheet(a)).toBeVisible(slow);
    log(`money word: ${await a.getByTestId('picked-word').innerText()}`);
    await scribble(a);
    await button(a, 'Send').click();
    await expect(a.getByTestId('floating')).toBeVisible(slow);
    await lobby(a);
    await expect(b.getByTestId('for-me')).toBeVisible(slow);
    await b.getByRole('button', { name: /^Settings/ }).last().click();
    await b.getByRole('button', { name: /^Topics to leave out/ }).click(slow);
    await b.getByRole('button', { name: /Money/i }).click(slow);
    await shot('settings');
    await b.keyboard.press('Escape');
    await expect(b.getByTestId('for-me')).toHaveCount(0, slow);
    await expect(a.getByText('0 of 5 floating')).toBeVisible(slow);
    expect(await tallies(a)).toEqual(before);
  });

  await step('a live set of two: wet ink on the other phone, a guess, and the pencil changes hands', async () => {
    await lobby(a);
    await lobby(b);
    await a.getByRole('button', { name: /Play live with/ }).click(slow);
    await a.getByRole('radio', { name: '2 doodles' }).or(a.getByRole('button', { name: '2 doodles' })).first().click();
    await button(a, 'Start').click();
    await b.getByTestId('live-row').click(slow);
    for (const [i, [drawer, guesser]] of [[a, b], [b, a]].entries()) {
      await expect(drawer.getByTestId('word-easy')).toBeVisible(slow);
      await expect(guesser.getByText(/is picking a word/)).toBeVisible(slow);
      if (i === 0) await shot('live-choose');
      await drawer.getByTestId('word-easy').click();
      await button(drawer, 'Start drawing').click();
      await expect(sheet(drawer)).toBeVisible(slow);
      const word = await drawer.getByTestId('picked-word').innerText();
      await expect(guesser.locator('[data-canvas-kit="live"]')).toBeVisible(slow);
      await expect(guesser.getByPlaceholder('Your guess')).toBeDisabled();
      await line(drawer, [[0.2, 0.7], [0.5, 0.25], [0.8, 0.7]]);
      await expect(guesser.locator('[data-canvas-kit="live"]').first()).toHaveAttribute('data-strokes', '1', slow);
      await guess(guesser, 'zzyzx');
      await expect(drawer.getByText('zzyzx')).toBeVisible(slow);
      if (i === 0) {
        await shot('live-ink');
        await reload(drawer);
        await expect(sheet(drawer)).toBeVisible(slow);
      }
      await line(drawer, [[0.4, 0.8], [0.6, 0.8]]);
      await expect(guesser.locator('[data-canvas-kit="live"]').first()).toHaveAttribute('data-strokes', '2', slow);
      await guess(guesser, word);
      for (const p of [a, b]) await expect(card(p).getByTestId('run')).toHaveText(`Run of ${i + 1}`, slow);
      if (i === 0) await shot('live-result');
      await button(guesser, i === 0 ? 'Next' : 'See how you did').click();
    }
    for (const p of [a, b]) {
      await expect(p.getByText('Solved 2 of 2')).toBeVisible(slow);
      await expect(p.getByText('Run of 2 · longest 2')).toBeVisible(slow);
    }
    await expect(a.getByRole('button', { name: /^Open / })).toHaveCount(2);
    await shot('live-summary');
  });

  await step('a reload on the first round shows the same card and pays nothing more', async () => {
    const purses = [await wallet(a), await wallet(b)];
    const total = (await tallies(a)).rounds;
    for (const p of [a, b]) {
      await goto(p, `/f/${ID}/m/${firstId}`);
      await reload(p);
      await expect(card(p).getByTestId('result-word')).toHaveText(firstWord, slow);
      await expect(card(p).getByTestId('run')).toHaveText('Run of 1', slow);
      await p.waitForTimeout(1500);
    }
    expect([await wallet(a), await wallet(b)]).toEqual(purses);
    expect((await tallies(b)).rounds).toBe(total);
    await lobby(a);
    await expect(a.getByTestId('run-strip')).toContainText('Run of 2');
    await shot('lobby-end');
  });
  await step('bottles stay secret, five may float, and a bottle is signed only once it is guessed', async () => {
    await goto(a, `/f/${ID}/bottles`);
    await a.getByLabel('A word to draw').fill('wobbly teapot');
    await button(a, 'Cork it').click();
    await expect(a.getByText('drifting', { exact: true })).toBeVisible(slow);
    await goto(b, `/f/${ID}/bottles`);
    await expect(b.getByText(/Some from .+ are drifting your way/)).toBeVisible(slow);
    await expect(b.locator('body')).not.toContainText('wobbly teapot');
    await shot('bottles');
    // B fishes it out and sends it with four more; the clues are written here to save ten minutes of drawing
    await lobby(b);
    await b.evaluate(async ([id, author]) => {
      const { createRound } = await import('/src/features/party-doodle/store/rounds.ts');
      const { roundConfig, newRid } = await import('/src/features/party-doodle/store/send.ts');
      const words = ['wobbly teapot', 'lighthouse keeper', 'paper plane', 'garden gnome', 'snow globe'];
      for (const [i, text] of words.entries()) {
        const word = i === 0 ? { text, tier: 2, alts: [], source: 'custom', authorId: author } : { text, tier: 2, alts: [], source: 'own' };
        const made = await createRound(roundConfig(word, newRid(), { kind: 'clue', pace: 'async', clue: ['small', 'round', `clue${i}`] }));
        if (!made.ok) throw new Error(`round ${i} of ${id}: ${made.reason}`);
      }
    }, [ID, ME.a.memberId]);
    await expect(b.getByText("Five doodles are floating. That's a full tide.")).toBeVisible(slow);
    await expect(b.getByRole('button', { name: 'Draw a doodle' })).toHaveCount(0);
    await lobby(a);
    await expect(a.getByTestId('for-me')).toContainText('5 doodles waiting for you', slow);
    await shot('full-tide');
    await a.getByTestId('for-me').click();
    await expect(a.getByTestId('clue').getByText('clue0')).toBeVisible(slow);
    await expect(a.getByText(/^From /)).toHaveCount(0);
    await guess(a, 'wobbly tepot');
    await expect(card(a).getByText(`From ${ME.a.name}`)).toBeVisible(slow);
    await expect(card(a).getByTestId('points')).toHaveText('+2');
    await expect(b.getByRole('button', { name: 'Draw a doodle' })).toBeVisible(slow);
    await expect(b.getByText('4 of 5 floating')).toBeVisible();
    await shot('bottle-result');
  });

  await step('Moonpath: both phones land in one set, a guesser who leaves gets a normal round, and the way back works', async () => {
    const path = await a.evaluate(async (id) => {
      const { encodeEntry } = await import('/src/kits/party-play-kit/entry-codec.ts');
      return `/go/${encodeEntry({ mode: 'live', rounds: 1, launch: { playlistId: 'evening1', stepIndex: 0, returnTo: `/f/${id}/gallery`, mode: 'live', rounds: 1 } })}`;
    }, ID);
    await Promise.all([goto(a, `/f/${ID}${path}`), goto(b, `/f/${ID}${path}`)]);
    for (const p of [a, b]) await p.waitForURL(/\/set\//, slow);
    expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
    const setPath = new URL(a.url()).pathname;
    const phones = ME.a.memberId < ME.b.memberId ? [[a, b], [b, a]] : [[b, a], [a, b]];
    for (const [i, [drawer, guesser]] of phones.entries()) {
      await expect(drawer.getByTestId('word-easy')).toBeVisible(slow);
      await drawer.getByTestId('word-easy').click();
      await button(drawer, 'Start drawing').click();
      await expect(sheet(drawer)).toBeVisible(slow);
      const word = await drawer.getByTestId('picked-word').innerText();
      await line(drawer, [[0.2, 0.7], [0.5, 0.25], [0.8, 0.7]]);
      await expect(guesser.locator('[data-canvas-kit="live"]').first()).toHaveAttribute('data-strokes', '1', slow);
      if (i === 1) {
        await lobby(guesser);
        await line(drawer, [[0.3, 0.8], [0.7, 0.8]]);
        await button(drawer, 'Pen down').click();
        await expect(drawer.getByText('The page is safe. Guesses pop up here.').or(drawer.getByText('Pen down. Over to them.')).first()).toBeVisible(slow);
        await goto(guesser, setPath);
        await expect(guesser.getByTestId('finished-page').or(guesser.getByRole('button', { name: 'Watch the doodle' })).first()).toBeVisible(slow);
        await shot('live-left-and-back');
      }
      await expect(guesser.getByPlaceholder('Your guess')).toBeEnabled(slow);
      await guess(guesser, word);
      for (const p of [a, b]) await expect(card(p)).toHaveAttribute('data-outcome', 'solved', slow);
      await button(drawer, i === 0 ? 'Next' : 'See how you did').click();
    }
    for (const p of [a, b]) await expect(p.getByText('Solved 2 of 2')).toBeVisible(slow);
    await expect.poll(async () => (await docs(a, 'party-play-kit.handoffs')).map((d) => d.summaryLine), slow).toContain('Solved 2 of 2 in Doodle Drift');
    await button(a, 'Back to Moonpath').click();
    await a.waitForURL(/\/gallery$/, slow);
    await expect(a.getByTestId('tile').first()).toBeVisible(slow);
  });
}
