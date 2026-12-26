// Two phones on the Sandbar: the welcome, Tonight, the shared story menu, a real stack of sealed rounds, hearts,
// bottles, comfort, a phone without a signal, and a very full shelf. The stack is filled by playing the real games
// (party-rather, party-know-you and, for turns, party-dare-share); play-kit's own code in the page only makes the one
// quiet round and clears what has been checked.
// Phone B is the narrow one in the dark: 360 px and Night Cove from start to end. With --unpaired: one phone alone.
export const timeout = 900;

const slow = { timeout: 30_000 };
const RATHER = 'party-rather';
const KNOW = 'party-know-you';
const DARE = 'party-dare-share';

export default async function ({ a, b, shot, step, expect, reload, open, goto, pair, log, allowErrors }) {
  // Every part starts from its own screen, so one that breaks does not hide what the later ones have to say.
  const broken = [];
  const part = async (title, run) => { try { await step(title, run); } catch { broken.push(title); } };
  /** Makes sure a phone shows this screen, with nothing lying over it. */
  const at = async (page, sub = '') => {
    const there = new URL(page.url()).pathname.replace(/\/$/, '') === `/f/party-sandbar${sub}`;
    if (!there || await page.getByRole('dialog').count()) await open(page, sub);
  };
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const headline = (page) => page.locator('[data-headline]');
  const bubble = (page, id) => page.locator(`[data-bubble="${id}"]`);
  const noSideways = async (page, where) => {
    const over = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /404.*\/api\/blobs\/x{32}/s); // B goes away on purpose; one picture is lost on purpose
  const nothing = "Nothing waiting. The tide's all yours.";
  const back = (page) => page.getByRole('button', { name: 'Back' }).first().click();

  /** Seals one answer in a fresh one-question round, as a game would. (Module addresses must be written out here.) */
  const bank = (page, moduleId, quiet = false) => page.evaluate(async ([id, q]) => {
    const { createSession } = await import('/src/kits/party-play-kit/index.ts');
    const { sealOn } = await import('/src/kits/party-play-kit/sealed.ts');
    const { runtime } = await import('/src/kits/party-play-kit/runtime.ts');
    const s = await createSession({ moduleId: id, mode: 'e2e', pace: 'async', reveal: 'per-step', config: {}, steps: ['?'], quiet: q });
    await sealOn(runtime(), s.id, 0, 'mine');
    return s.id;
  }, [moduleId, quiet]);
  /** Seals everything still open in a round. */
  const answer = (page, sid) => page.evaluate(async (id) => {
    const { sealOn } = await import('/src/kits/party-play-kit/sealed.ts');
    const { runtime } = await import('/src/kits/party-play-kit/runtime.ts');
    const { db } = await import('/src/core/sdk/index.ts');
    const n = db.get('party-play-kit.sessions', id).data.steps.length;
    for (let i = 0; i < n; i++) await sealOn(runtime(), id, i, 'yours');
  }, sid);
  const watch = (page, sid) => page.evaluate(async (id) => {
    const { markWatchedOn } = await import('/src/kits/party-play-kit/sessions.ts');
    const { runtime } = await import('/src/kits/party-play-kit/runtime.ts');
    await markWatchedOn(runtime(), id);
  }, sid);
  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => JSON.stringify({ id: d.id, data: d.data }));
  }, coll);
  /** Rather Otter notes that a round was watched once it has settled everything else, a moment after the summary. */
  const noted = (page, sid, memberId) => expect.poll(async () => {
    const doc = (await docs(page, 'party-play-kit.sessions')).map((t) => JSON.parse(t)).find((d) => d.id === sid);
    return Boolean(doc?.data.finishedAt && doc.data.watched?.[memberId]);
  }, slow).toBe(true);
  const pathOf = (page) => new URL(page.url()).pathname;

  /** One dilemma, played on the screens of the game: which one I pick, which one I think you will pick, sealed. */
  const dilemma = async (page, pick, guess) => {
    const side = (n) => page.getByRole('radiogroup').nth(n).getByRole('radio');
    await expect(side(0)).toHaveCount(2, slow);
    await side(0).nth(pick).click();
    await side(1).nth(guess).click();
    await button(page, 'Seal it').click();
  };
  /** Banks one dilemma from the Sandbar: its quick dip when today's row has it, the game's own lobby otherwise. */
  const bankDilemma = async (page) => {
    await at(page);
    const dip = page.locator(`[data-dip="${RATHER}"]`);
    if (await dip.count()) await dip.click();
    else { await goto(page, `/f/${RATHER}`); await button(page, 'Just one').click(); }
    await dilemma(page, 0, 1);
    await expect(page.getByText('Sealed and floating.', { exact: true })).toBeVisible(slow);
    return pathOf(page).split('/').pop();
  };
  /** Banks a two-question round of Know Your Otter. */
  const bankKnowYou = async (page) => {
    await goto(page, `/f/${KNOW}`);
    await page.getByRole('radio', { name: 'Quick dip (2)' }).click(slow);
    const atEnd = page.getByRole('radio', { name: 'Pop all at the end' });
    if (await atEnd.count()) await atEnd.click();
    await page.locator('[data-start="both-ways"]').click();
    const next = button(page, 'Next');
    for (let i = 0; i < 2; i++) {
      await expect(page.locator('[data-part="mine"]')).toBeVisible(slow);
      await page.locator('[data-stage="ChoiceRow"] [role="radio"]').nth(0).click();
      await next.click();
      await expect(page.locator('[data-part="guess"]')).toBeVisible(slow);
      await page.locator('[data-stage="PredictRow"] [role="radio"]').nth(1).click();
      await next.click();
    }
    await button(page, 'Seal the bubble').click();
    await expect(page.getByText('Sealed and floating.')).toBeVisible(slow);
    return pathOf(page).split('/').pop();
  };

  if (!b) {
    await part('alone on the Raft: every screen opens and nothing asks for a partner', async () => {
      await button(a, 'Skip').click(slow);
      await expect(a.locator('[data-scene]')).toBeVisible(slow);
      await expect(headline(a)).toHaveText(nothing, slow);
      await expect(a.getByText('Before your partner comes aboard')).toBeVisible();
      const n = await a.locator('[data-section="away"] [data-option]').count();
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(4);
      await expect(a.locator('[data-option="bubble"]')).toHaveCount(0);
      await expect(a.locator(`[data-game="${RATHER}"]`)).toContainText('needs two');
      await noSideways(a, 'Home');
      await shot('alone', { fullPage: true });
      for (const sub of ['/shelf', '/shelf/stickers', '/shelf/titles', '/stories', '/stash', '/comfort']) {
        await open(a, sub);
        await expect(a.locator('.oh-screen__body')).toBeVisible(slow);
        await noSideways(a, sub);
        await shot(`alone${sub.replaceAll('/', '-')}`);
      }
    });
    return;
  }

  await part('A reads the welcome, B skips it, and nobody sees it twice', async () => {
    await b.setViewportSize({ width: 360, height: 780 });
    await b.evaluate(() => localStorage.setItem('oh.pref.theme', JSON.stringify('dark')));
    await reload(b);
    for (const p of [a, b]) await expect(p.locator('[data-intro="1"]')).toBeVisible(slow);
    await shot('welcome-1', { settle: 600 });
    await button(b, 'Skip').click();
    await expect(b.locator('[data-scene]')).toBeVisible(slow);
    await button(a, 'Next').click();
    await expect(a.getByText('Sealed, then together.')).toBeVisible();
    await expect(button(a, 'Skip')).toBeVisible();
    await shot('welcome-2', { only: 'a', settle: 600 });
    await button(a, 'Next').click();
    await expect(a.getByText('Your comfort, your call.')).toBeVisible();
    await expect(button(a, 'Take a quick dip')).toBeVisible();
    await noSideways(a, 'the welcome');
    await shot('welcome-3', { only: 'a', settle: 600 });
    await button(a, 'Look around first').click();
    await expect(a.locator('[data-scene]')).toBeVisible(slow);
    await reload(a);
    await expect(a.locator('[data-scene]')).toBeVisible(slow);
    await expect(a.locator('[data-intro]')).toHaveCount(0);
  });

  await part('the front: nothing waiting, who is here, and the same dips on both phones', async () => {
    for (const p of [a, b]) await at(p);
    for (const p of [a, b]) {
      await expect(headline(p)).toHaveText(nothing, slow);
      await expect(p.locator('[data-here]')).toContainText('is on the Sandbar', slow);
      await noSideways(p, 'Home');
    }
    const dips = (p) => p.locator('[data-dip]').evaluateAll((els) => els.map((e) => e.dataset.dip));
    expect(await dips(a)).toEqual(await dips(b));
    log('games here:', await a.locator('[data-game]').evaluateAll((els) => els.map((e) => e.dataset.game)));
    await shot('front');
    await shot('front-full', { fullPage: true });
  });

  await part('Tonight is one setting for both phones, and says nothing about who set it', async () => {
    for (const p of [a, b]) await at(p);
    await a.getByRole('radio', { name: 'Together' }).or(a.getByRole('tab', { name: 'Together' })).or(button(a, 'Together')).first().click();
    await button(a, 'Add a mood').click();
    await expect(a.getByRole('dialog')).toContainText("What's the mood?");
    await shot('mood-sheet', { only: 'a', settle: 500 });
    await a.getByRole('dialog').getByRole('button', { name: /Cozy/ }).or(a.getByRole('dialog').getByRole('radio', { name: /Cozy/ })).first().click();
    const strip = b.locator('[data-section="tonight"]');
    await expect(b.locator('[data-tonight-line]')).toHaveText('Dealing for a cozy night together.', slow);
    await expect(b.locator('[data-setting="together"]')).toBeVisible();
    for (const name of [pair.a.name, pair.b.name]) await expect(strip).not.toContainText(name);
    await shot('tonight');
  });

  await part('a story A jots is on the menu for B, who tells it, takes it back, and tells it again', async () => {
    for (const p of [a, b]) await at(p);
    await a.locator('[data-door="/stories"]').click();
    await expect(a.getByText('No stories on the menu.')).toBeVisible(slow);
    await shot('stories-empty', { only: 'a' });
    const jot = async (text, who) => {
      await button(a, 'Jot a story').first().click();
      const sheet = a.getByRole('dialog');
      await sheet.getByLabel('The story, in a line').fill(text);
      if (who) await sheet.getByText(who, { exact: true }).click();
      await sheet.getByRole('button', { name: 'Add to the menu' }).click();
      await expect(a.locator('[data-story]').filter({ hasText: text })).toBeVisible(slow);
      await expect(sheet).toHaveCount(0, slow);
    };
    await jot('The night the tent nearly took off');
    await expect(b.getByRole('button', { name: 'Stories, 1 on the menu' })).toBeVisible(slow);
    await jot('Why the kettle has a name', 'Both of us');
    await open(b, '/stories');
    const tent = b.locator('[data-story]').filter({ hasText: 'tent' });
    await expect(tent).toContainText(`${pair.a.name}'s to tell`, slow);
    await button(b, 'Pick one for tonight').click();
    await expect(b.locator('[data-serving]')).toHaveCount(1);
    await shot('stories', { settle: 500 });
    await noSideways(b, 'Stories');
    await tent.getByRole('button', { name: /^Mark as told/ }).click();
    await expect(tent).toHaveCount(0);
    await button(b, 'Undo').click();
    await expect(tent).toBeVisible();
    await a.waitForTimeout(4500);
    await expect(a.getByText('Told (1)')).toHaveCount(0); // taken back: nothing was recorded
    await tent.getByRole('button', { name: /^Mark as told/ }).click();
    await expect(a.getByText('Told (1)')).toBeVisible(slow);
    await expect(b.getByText('Told (1)')).toBeVisible(slow);
    await b.locator('[data-story]').filter({ hasText: 'kettle' }).getByRole('button', { name: /^Mark as told/ }).click();
    await back(b); // leaves inside the four seconds: still told
    await expect(a.getByText('Told (2)')).toBeVisible(slow);
    await a.getByText('Told (2)').click();
    await shot('stories-told', { only: 'a' });
    await back(a);
  });

  await part('rounds A banks while B is away make one stack for B, and nothing for A', async () => {
    await at(b);
    await b.context().setOffline(true);
    const rounds = [await bankDilemma(a), await bankDilemma(a)];
    const other = await bankKnowYou(a);
    await open(a);
    await expect(headline(a)).toHaveText(nothing, slow);
    await expect(a.locator('[data-bubble]')).toHaveCount(0);
    await expect(a.locator('.oh-screen__body')).not.toContainText(/floating|banked/i);
    await b.context().setOffline(false);
    await open(b);
    await expect(headline(b)).toHaveText('Three bubbles are waiting for you.', slow);
    await expect(b.locator('[data-bubble]')).toHaveCount(2);
    await expect(bubble(b, RATHER).locator('[data-badge]')).toHaveText('2');
    await expect(bubble(b, RATHER)).toContainText('2 to answer');
    await expect(bubble(b, KNOW)).toContainText('1 to answer');
    await expect(bubble(b, KNOW).locator('[data-badge]')).toHaveCount(0);
    await noSideways(b, 'the stack');
    await shot('stack', { settle: 800 });

    await bubble(b, RATHER).click(); // the oldest round itself, not the lobby
    await expect(b).toHaveURL(new RegExp(`/f/${RATHER}/s/${rounds[0]}`), slow);
    await dilemma(b, 1, 0);
    await expect(b.locator('[data-stage="RevealStage"][data-phase="settled"]')).toBeVisible(slow);
    await shot('stack-opens-the-round', { only: 'b' });
    await button(b, 'See the summary').click(); // finishes the round for both; A still has a reveal to watch
    await expect(b.locator('[data-stage="SummaryCard"]')).toBeVisible(slow);
    await noted(b, rounds[0], pair.b.memberId);
    await b.goBack(); // no reload: the stack has to notice by itself
    await expect(headline(b)).toHaveText('Two bubbles are waiting for you.', slow);
    await expect(headline(a)).toHaveText('One bubble is waiting for you.', slow);
    await expect(bubble(a, RATHER)).toContainText('1 ready to pop');
    await shot('ready-to-pop', { settle: 800 });
    await bubble(a, RATHER).click();
    await expect(a.locator('[data-stage="RevealStage"][data-phase="settled"]')).toBeVisible(slow);
    await button(a, 'See the summary').click();
    await noted(a, rounds[0], pair.a.memberId);
    await a.goBack();
    await expect(headline(a)).toHaveText(nothing, slow);
    for (const sid of [rounds[1], other]) {
      await answer(b, sid);
      await watch(b, sid);
      await expect(a.locator('[data-bubble]').first()).toBeVisible(slow);
      await watch(a, sid);
    }
    for (const p of [a, b]) await expect(headline(p)).toHaveText(nothing, slow);
  });

  await part('a quiet round is a bubble without a name', async () => {
    for (const p of [a, b]) await at(p);
    const sid = await bank(a, RATHER, true);
    await expect(bubble(b, 'quiet')).toContainText('Something for you', slow);
    await expect(bubble(b, 'quiet')).toContainText('1 waiting');
    const title = await b.locator(`[data-game="${RATHER}"] .font-display`).first().innerText();
    await expect(b.locator('[data-section="stack"]')).not.toContainText(title);
    await expect(b.locator(`[data-game="${RATHER}"]`)).not.toHaveAttribute('aria-label', /waiting/);
    await shot('quiet', { only: 'b', settle: 700 });
    await answer(b, sid);
    await watch(b, sid);
    await expect(bubble(a, 'quiet')).toBeVisible(slow);
    await watch(a, sid);
    await expect(a.locator('[data-bubble]')).toHaveCount(0, slow);
  });

  await part('the shelf: empty first, then drawings, words, a picture and what is left of a lost one', async () => {
    await at(a);
    await a.locator('[data-door="/shelf"]').click();
    await expect(a.getByText('This shelf is waiting for its first doodle.')).toBeVisible(slow);
    await shot('shelf-empty', { only: 'a' });
    await a.evaluate(async ([me, them]) => {
      const { saveKeepsake, giveStamp } = await import('/src/kits/party-play-kit/index.ts');
      const { encodeDrawing } = await import('/src/kits/party-canvas-kit/index.ts');
      const { blobs } = await import('/src/core/sdk/index.ts');
      const ring = (cx, cy, r, color, t) => ({ color, width: 2, t, pts: Array.from({ length: 25 }, (_, i) => [Math.round(cx + Math.cos(i / 3.8) * r), Math.round(cy + Math.sin(i / 3.8) * r), i * 20]).flat() });
      const drawing = encodeDrawing({ v: 1, aspect: 1, ms: 1500, strokes: [ring(500, 520, 300, 1, 0), ring(400, 450, 40, 0, 500), ring(610, 450, 40, 0, 700), ring(505, 640, 90, 3, 900)] });
      const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 300 });
      const g = canvas.getContext('2d');
      g.fillStyle = '#7fb8c4'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#f2d59b'; g.fillRect(0, 190, 400, 110);
      g.fillStyle = '#e8864a'; g.beginPath(); g.arc(290, 90, 42, 0, 7); g.fill();
      const file = new File([await new Promise((r) => canvas.toBlob(r, 'image/png'))], 'beach.png', { type: 'image/png' });
      const { id: blobId } = await blobs.upload(file);
      const save = (id, kind, title, by, preview, moduleId = 'party-doodle') => saveKeepsake({ moduleId, kind, title, by, preview, link: `/f/${moduleId}` }, { id, quiet: true });
      await save('e2e-doodle', 'doodle', 'Moon with opinions', [me], { drawing });
      await save('e2e-collage', 'collage', 'Our imaginary beach', [me, them], { blobId }, 'party-date-night');
      await save('e2e-lost', 'collage', 'The one that got away', [them], { blobId: 'x'.repeat(32) }, 'party-date-night');
      await save('e2e-book', 'book', 'The ferry that was early', [me, them], { text: 'The ferry had never been early before, so nobody had thought about what to do with the extra nine minutes.' }, 'party-yarn');
      await save('e2e-glyph', 'glyph', 'Breakfast in bed', [them], { glyph: '🥐🛏️☕' }, 'party-emoji');
      await save('e2e-title', 'title', 'Keeper of the Good Blanket', [them], { glyph: '🎖️' }, 'party-confessions');
      for (const [stamp, label] of [['funniest', 'the moose answer'], ['sweetest', 'the bit about the porch light'], ['unhinged', 'soup, but as a sport'], ['funniest', 'a very long answer about a very small boat']]) {
        await giveStamp(them, stamp, { moduleId: 'party-rather', label });
      }
    }, [pair.a.memberId, pair.b.memberId]);
    await expect(a.locator('[data-tile]')).toHaveCount(5, slow);
    await expect(a.locator('[data-tile="e2e-lost"] [data-preview="glyph"]')).toBeVisible(slow);
    await expect(a.locator('[data-tile="e2e-collage"] [data-preview="image"]')).toBeVisible();
    await noSideways(a, 'the shelf');
    await shot('shelf', { only: 'a', settle: 700 });
  });

  await part('two hearts on one keepsake: live on both phones, and one moment in the feed, once', async () => {
    for (const p of [a, b]) await at(p, '/shelf');
    const marker = (p) => p.locator('[data-tile="e2e-doodle"] [data-hearts]');
    await a.locator('[data-tile="e2e-doodle"]').getByRole('button').click();
    await expect(a).toHaveURL(/\/shelf\/i\/e2e-doodle$/);
    await button(a, 'Heart this keepsake').click();
    await expect(marker(b)).toHaveAttribute('data-hearts', '1', slow);
    await shot('keepsake', { settle: 700 });
    await b.locator('[data-tile="e2e-doodle"]').getByRole('button').click();
    await expect(b.getByText(`${pair.a.name} hearted this`)).toBeVisible(slow);
    await button(b, 'Heart this keepsake').click();
    await expect(b.getByText('You both hearted this one.')).toBeVisible(slow);
    await shot('both-hearted', { settle: 250 });
    await expect(a.getByRole('dialog').locator('[data-hearts="2"]')).toBeVisible(slow);
    await button(b, 'Take your heart back').click();
    await expect(a.getByRole('dialog').locator('[data-hearts="1"]')).toBeVisible(slow);
    await button(b, 'Heart this keepsake').click();
    await expect(a.getByRole('dialog').locator('[data-hearts="2"]')).toBeVisible(slow);
    await a.waitForTimeout(1500);
    const moments = await b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const feed = `core.activity.${new Date().toISOString().slice(0, 7)}`;
      await db.load(feed);
      return db.list(feed).map((d) => JSON.stringify(d.data)).filter((t) => t.includes('hearted the same keepsake'));
    });
    expect(moments).toHaveLength(1);
    expect(moments[0]).toContain('/f/party-sandbar/shelf/i/e2e-doodle');
    await a.keyboard.press('Escape');
    await expect(a).toHaveURL(/\/shelf$/, slow);
    await expect(a.getByRole('dialog')).toHaveCount(0, slow);
  });

  await part('a link from the feed opens the keepsake over the shelf, and an unknown one says so', async () => {
    await open(b, '/shelf/i/e2e-book');
    await expect(b.getByRole('dialog')).toContainText('extra nine minutes', slow);
    await shot('keepsake-from-a-link', { only: 'b', settle: 600 });
    await b.keyboard.press('Escape');
    await expect(b).toHaveURL(/\/shelf$/, slow);
    await Promise.all([ // the toast may have come and gone by the time the page counts as settled
      expect(b.getByText('That keepsake has drifted off.')).toBeVisible({ timeout: 60_000 }),
      open(b, '/shelf/i/nobody-knows'),
    ]);
    await expect(b).toHaveURL(/\/shelf$/, slow);
  });

  await part('stickers and titles', async () => {
    for (const p of [a, b]) await at(p, '/shelf');
    await b.getByRole('tab', { name: 'Stickers' }).click();
    await expect(b.locator('[data-sticker]')).toHaveCount(4, slow);
    await expect(b.locator('[data-sticker-totals]')).toContainText('Cackling Clam ×2');
    await b.locator('[data-sticker]').first().click();
    await a.getByRole('tab', { name: 'Titles' }).click();
    await expect(a.locator('[data-titles="theirs"]')).toContainText('Keeper of the Good Blanket', slow);
    await noSideways(b, 'Stickers');
    await shot('stickers-and-titles', { settle: 700 });
  });

  await part('a bottle: A writes, edits and tips out; B learns only how many', async () => {
    await open(a, '/stash');
    const slots = a.locator('[data-slot]');
    if (!(await slots.count())) {
      await expect(a.getByText('No decks are taking bottles yet.')).toBeVisible(slow);
      await shot('stash-empty', { only: 'a' });
      return log('no installed game takes bottles yet');
    }
    await expect(a.locator('[data-slot="party-trivia.about-us"]')).toHaveCount(0);
    await shot('stash', { only: 'a', fullPage: true });
    await slots.first().getByRole('button').click();
    await expect(a.locator('[data-spark]')).toBeVisible(slow);
    const write = async (words) => {
      const fields = a.locator('form').first().locator('input[type="text"], input:not([type]), textarea');
      await expect(fields.first()).toHaveValue('', slow); // the last bottle has drifted off and the form is back
      const n = await fields.count();
      for (let i = 0; i < n; i++) await fields.nth(i).fill(`${words} ${i + 1}`);
      await button(a, 'Cork it').click();
    };
    await write('Secret pancake');
    await expect(a.locator('[data-bottle="waiting"]')).toHaveCount(1, slow);
    await write('Hidden lighthouse');
    await expect(a.locator('[data-bottle="waiting"]')).toHaveCount(2, slow);
    await noSideways(a, 'a bottle on its way');
    await expect(a.locator('form').first()).toBeVisible(slow);
    await noSideways(a, 'a stash slot');
    await shot('stash-slot', { only: 'a', fullPage: true, settle: 900 });
    await open(b, '/stash');
    await expect(b.locator('[data-drifting]')).toContainText('2 bottles are drifting your way.', slow);
    await expect(b.locator('body')).not.toContainText(/pancake|lighthouse 1/);
    await shot('stash-partner', { only: 'b' });
    await a.locator('[data-bottle="waiting"]').filter({ hasText: 'pancake' }).click();
    const sheet = a.getByRole('dialog');
    await expect(sheet).toContainText('Edit this bottle');
    await sheet.locator('input[type="text"], input:not([type]), textarea').first().fill('Secret waffle');
    await shot('bottle-edit', { only: 'a', settle: 600 });
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(a.locator('[data-bottle="waiting"]').filter({ hasText: 'waffle' })).toBeVisible(slow);
    await a.locator('[data-bottle="waiting"]').filter({ hasText: 'waffle' }).click();
    await sheet.getByRole('button', { name: 'Tip it out' }).click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog').filter({ hasText: 'nobody will know' })).getByRole('button', { name: 'Tip it out' }).last().click();
    await expect(a.locator('[data-bottle="waiting"]')).toHaveCount(1, slow);
    await expect(b.locator('[data-drifting]')).toContainText('1 bottle is drifting your way.', slow);
  });

  await part('comfort is private: nothing A chooses changes a word on B', async () => {
    await open(b, '/comfort');
    await open(a, '/comfort');
    await expect(b.locator('[data-section="explainer"]')).toContainText('Your partner has their own.', slow);
    const words = async () => (await b.locator('.oh-screen__body').innerText()).replace(/\s+/g, ' ');
    const before = await words();
    await a.getByRole('button', { name: /Only you can see this/ }).first().click();
    const topics = a.getByRole('group', { name: 'Topics to leave out' });
    await topics.getByRole('button').or(topics.getByRole('checkbox')).first().click();
    const warm = a.getByRole('switch', { name: /^Warm/ });
    if (!(await warm.isVisible())) await a.getByRole('button', { name: /Only you can see this/ }).nth(1).click();
    await a.getByRole('switch', { name: /^Warm/ }).click();
    await a.waitForTimeout(2500);
    expect(await words()).toBe(before);
    await noSideways(a, 'Comfort');
    await shot('comfort', { fullPage: true });
    await a.locator('[data-deck]').first().getByRole('button').first().click();
    await shot('comfort-deck', { only: 'a', settle: 700 });
  });

  await part("A's notice switches are obeyed by B's phone", async () => {
    const notices = () => docs(a, 'core.inbox');
    const game = 'party-trivia'; // one B has not sent a notice about today: a game gets one a day
    await open(a, '/comfort');
    await at(b);
    const toggle = (name) => a.locator('[data-section="notify"]').getByRole('switch', { name });
    await expect(toggle(/^Bubbles waiting/)).toBeChecked(slow);
    await expect(toggle(/^Keep them vague/)).not.toBeChecked();
    const before = await notices();
    await toggle(/^Bubbles waiting/).click();
    await expect.poll(async () => (await docs(b, 'party-sandbar.notifyPrefs')).join(), slow).toContain('"waiting":false');
    const quietly = await bank(b, game);
    await a.waitForTimeout(3000);
    expect(await notices()).toEqual(before);
    await toggle(/^Bubbles waiting/).click();
    await toggle(/^Keep them vague/).click();
    await expect.poll(async () => (await docs(b, 'party-sandbar.notifyPrefs')).join(), slow).toContain('"vague":true');
    const vaguely = await bank(b, game);
    await expect.poll(async () => (await notices()).length, slow).toBe(before.length + 1);
    const fresh = (await notices()).find((t) => !before.includes(t));
    log('the vague notice:', fresh);
    expect(fresh).toContain('Something is waiting on the Sandbar.');
    expect(fresh).toContain('"link":"/f/party-sandbar"');
    await a.locator('[data-section="notify"]').scrollIntoViewIfNeeded();
    await shot('notice-switches', { only: 'a' });
    for (const sid of [quietly, vaguely]) {
      await answer(a, sid);
      await watch(a, sid);
      await expect(bubble(b, game)).toContainText('1 ready to pop', slow); // B has heard of the answer
      await watch(b, sid);
      await expect(bubble(b, game)).toHaveCount(0, slow);
    }
  });

  await part('the decks of a game turn up on Comfort once it has been opened', async () => {
    await open(a);
    await a.locator(`[data-game="${RATHER}"]`).click();
    await expect(button(a, 'Just one')).toBeVisible(slow);
    await a.goBack();
    await a.locator('[data-door="/comfort"]').click();
    await expect(a.locator(`[data-deck^="${RATHER}."]`).first()).toBeVisible(slow);
    await a.locator(`[data-deck^="${RATHER}."]`).first().scrollIntoViewIfNeeded();
    await shot('decks-of-a-game', { only: 'a', settle: 600 });
  });

  await part('without a signal everything here still opens, and a heart waits its turn', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/, /net::ERR/);
    await open(b);
    await expect(b.locator('[data-scene]')).toBeVisible(slow);
    await b.context().setOffline(true);
    await expect(b.getByText(/^Offline|offline/i).first()).toBeVisible(slow);
    await expect(b.locator('[data-section="away"] [data-option]').nth(1)).toBeVisible(slow);
    const options = await b.locator('[data-section="away"] [data-option]').count();
    expect(options).toBeGreaterThanOrEqual(2);
    expect(options).toBeLessThanOrEqual(4);
    await shot('offline', { only: 'b', fullPage: true });
    for (const [door, seen] of [['/stories', 'Stories for later'], ['/stash', 'The stash'], ['/comfort', 'Comfort'], ['/shelf', 'The shelf']]) {
      await b.locator(`[data-door="${door}"]`).click();
      await expect(b.getByRole('heading', { name: seen, exact: true }).first()).toBeVisible(slow);
      if (door !== '/shelf') await back(b);
    }
    await b.locator('[data-tile="e2e-book"]').getByRole('button').click();
    await button(b, 'Heart this keepsake').click();
    await open(a, '/shelf/i/e2e-book');
    await button(a, 'Heart this keepsake').click(); // both hearts, neither knows of the other
    await b.context().setOffline(false);
    await expect(a.getByRole('dialog').locator('[data-hearts="2"]')).toBeVisible(slow);
    await expect(b.getByRole('dialog').locator('[data-hearts="2"]')).toBeVisible(slow);
    await a.waitForTimeout(2500);
    const n = await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const feed = `core.activity.${new Date().toISOString().slice(0, 7)}`;
      await db.load(feed);
      return db.list(feed).filter((d) => JSON.stringify(d.data).includes('/shelf/i/e2e-book')).length;
    });
    expect(n).toBe(1);
  });

  await part('five hundred keepsakes: only the rows in view exist', async () => {
    await a.evaluate(async ([me]) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const t = Date.now();
      for (let at = 0; at < 500; at += 25) {
        await db.batch(Array.from({ length: 25 }, (_, i) => ({ op: 'set', coll: 'party-play-kit.keepsakes', id: `many-${at + i}`, data: {
          moduleId: 'party-doodle', kind: 'doodle', title: `Doodle number ${at + i + 1}`, createdAt: t - (at + i) * 60000, by: [me], preview: { glyph: '🦦' }, link: '/f/party-doodle' } })));
      }
    }, [pair.a.memberId]);
    await open(a, '/shelf/k/doodle');
    await expect(a.locator('[data-tile]').first()).toBeVisible(slow);
    let most = 0;
    for (const part of [0, 0.3, 0.6, 1]) {
      await a.evaluate((x) => { const s = document.querySelector('.oh-screen__body'); s.scrollTop = (s.scrollHeight - s.clientHeight) * x; }, part);
      await a.waitForTimeout(400);
      most = Math.max(most, await a.locator('[data-tile]').count());
    }
    log(`most tiles mounted at once: ${most}`);
    expect(most).toBeLessThanOrEqual(40);
    await expect(a.locator('[data-tile="many-499"]')).toBeVisible();
    await shot('five-hundred', { only: 'a' });
  });

  await part('A phone at 360 px: nothing scrolls sideways anywhere', async () => {
    await a.setViewportSize({ width: 360, height: 780 });
    for (const sub of ['', '/intro', '/shelf', '/shelf/stickers', '/shelf/titles', '/stories', '/stash', '/comfort']) {
      await open(a, sub);
      await expect(a.locator('.oh-screen__body')).toBeVisible(slow);
      await a.waitForTimeout(500);
      await noSideways(a, sub || '/');
      if (!sub || sub === '/shelf/stickers') await shot(`narrow${sub.replaceAll('/', '-')}`, { only: 'a' });
    }
  });

  await part('a turn game: my move is a bubble until I have moved', async () => {
    await at(b);
    await goto(a, `/f/${DARE}`);
    await button(a, 'Set up a game first').click(slow);
    await button(a.getByRole('dialog'), 'Deal').click();
    const share = async (page) => {
      await page.getByRole('radio', { name: /^Share/ }).click(slow);
      await page.getByRole('button', { name: /^Said it/ }).first().click(slow);
      await expect(page.getByText('Card played. Nothing more to do here.')).toBeVisible(slow);
    };
    await share(a);
    const match = pathOf(a).split('/').pop();
    await expect(bubble(b, DARE)).toContainText('your move', slow);
    await shot('your-move', { only: 'b', settle: 800 });
    await bubble(b, DARE).click();
    await expect(b).toHaveURL(new RegExp(`/f/${DARE}/m/${match}`), slow);
    await b.goBack();
    await expect(bubble(b, DARE)).toBeVisible(slow); // looking is not moving
    await bubble(b, DARE).click();
    await share(b);
    await b.goBack();
    await expect(headline(b)).toHaveText(nothing, slow);
    await open(a);
    await expect(bubble(a, DARE)).toContainText('your move', slow);
  });

  await part('the card on the home screen', async () => {
    await goto(a, '/');
    const card = a.locator('[data-card="widget:party-sandbar"]');
    await expect(card).toBeAttached(slow);
    // Home shows the first few cards; the others move up as those in front are put away.
    const front = a.locator('[data-card]:not([hidden])');
    for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
      const more = a.getByRole('button', { name: /^Show \d+ more/ });
      if (await more.count()) await more.click();
      else await front.first().getByRole('button', { name: 'Tuck this card away' }).click();
      await a.waitForTimeout(500);
    }
    await card.scrollIntoViewIfNeeded();
    await expect(card).toContainText('One bubble waiting on the Sandbar', slow);
    await expect(card).not.toContainText('Dare or Share');
    await noSideways(a, 'home');
    await shot('home-card', { only: 'a' });
    await card.getByText('One bubble waiting on the Sandbar').click();
    await expect(a.locator('[data-scene]')).toBeVisible(slow);
  });

  if (broken.length) throw new Error(`did not hold: ${broken.join(' · ')}`);
}
