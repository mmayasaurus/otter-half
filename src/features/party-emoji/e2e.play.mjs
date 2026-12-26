// Two phones, one Raft (spec 10 and 11.3): a glyph made, guessed and sent back; hand-over while a phone is offline; a
// packed glyph; five floating; bottles and fences; hearts; and a trade launched by Moonpath.
export const timeout = 1200;

const ID = 'party-emoji';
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
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).last();
  const result = (page) => page.getByTestId('result');
  const phraseOf = (page) => result(page).getByTestId('phrase');
  const menu = async (page, item) => {
    await page.getByRole('button', { name: 'More', exact: true }).click(slow);
    await page.getByRole('menuitem', { name: item }).click();
  };
  const noSideways = async (page) =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  /** On the desk already: picks, places and returns the phrase. */
  async function compose(page, { offer = 1, own, keys = 3, spares = 0 } = {}) {
    await expect(page.getByTestId('offer-1')).toBeVisible(slow);
    if (own) {
      await button(page, 'Write your own').click();
      await page.getByLabel('The phrase').fill(own);
      await button(page, 'Spell it in emoji').click();
    } else await page.getByTestId(`offer-${offer}`).click();
    await expect(page.getByTestId('compose')).toBeVisible(slow);
    const phrase = own ?? (await page.getByTestId('my-phrase').innerText()).split('·')[0].trim();
    for (let i = 0; i < keys; i++) await page.getByTestId('key').nth(i * 2).click();
    if (spares) {
      await page.getByTestId('spares').click();
      for (let i = 0; i < spares; i++) await page.getByTestId('key').nth(9 + i).click();
    }
    return phrase;
  }
  async function makeOne(page, opts) {
    await goto(page, `/f/${ID}/make`);
    const phrase = await compose(page, opts);
    await button(page, 'Send').click();
    await expect(page.getByTestId('on-its-way')).toBeVisible(slow);
    return phrase;
  }
  async function guess(page, text) {
    await page.getByPlaceholder('Your guess').fill(text);
    await button(page, 'Guess').click();
  }
  const forYou = (page) => page.getByTestId('for-you').getByRole('button');
  let firstId = '';
  let firstPhrase = '';

  await step('A picks, spells and sends; the desk survives a reload', async () => {
    await expect(a.getByText('Your first glyph starts the run.')).toBeVisible(slow);
    await expect(b.getByText('Your first glyph starts the run.')).toBeVisible(slow);
    await shot('lobby-empty');
    await button(a, 'Make a glyph').click();
    await expect(a.getByTestId('offer-3')).toBeVisible(slow);
    const offered = await a.locator('[data-phrase]').evaluateAll((all) => all.map((e) => e.dataset.phrase));
    await reload(a);
    await expect(a.getByTestId('offer-3')).toBeVisible(slow);
    expect(await a.locator('[data-phrase]').evaluateAll((all) => all.map((e) => e.dataset.phrase))).toEqual(offered);
    await button(a, 'Three new').click();
    await expect(button(a, 'Three new')).toHaveCount(0, slow);
    await expect(a.getByTestId('offer-3')).toBeVisible(slow);
    await shot('offer');
    await a.getByTestId('offer-1').click();
    firstPhrase = (await a.getByTestId('my-phrase').innerText()).split('·')[0].trim();
    await expect(button(a, 'Send')).toBeDisabled();
    for (const i of [0, 3, 8, 12, 15]) await a.getByTestId('key').nth(i).click();
    await expect(a.getByTestId('tray').getByTestId('placed')).toHaveCount(4); // the budget of an easy one
    await expect(a.getByTestId('note')).toContainText("That's the whole budget");
    await a.getByTestId('tray').getByTestId('placed').last().click();
    await a.getByRole('button', { name: /^Remove / }).click();
    await expect(a.getByTestId('tray').getByTestId('placed')).toHaveCount(3);
    await a.getByTestId('spares').click();
    for (const i of [20, 24]) await a.getByTestId('key').nth(i).click();
    await noSideways(a);
    await shot('desk');
    await a.waitForTimeout(700);
    await reload(a);
    await expect(a.getByTestId('tray').getByTestId('placed')).toHaveCount(3, slow);
    await expect(a.getByTestId('spares-tray').getByTestId('placed')).toHaveCount(2);
    await button(a, 'Preview').click();
    await expect(a.getByTestId('preview')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('preview');
    expect(await docs(b, `${ID}.drafts`)).toEqual([]);
    await button(a, 'Looks good, send it').click();
    await expect(a.getByTestId('on-its-way')).toBeVisible(slow);
    await expect(forYou(b)).toHaveCount(1, slow);
    await shot('sent');
  });

  await step('B misses and gets a spare on both phones, then types the phrase', async () => {
    await button(a, 'Watch it').click();
    await expect(a.getByTestId('watch')).toBeVisible(slow);
    firstId = a.url().split('/m/')[1];
    await forYou(b).first().click();
    await expect(b.getByTestId('guess-view')).toBeVisible(slow);
    const clear = JSON.stringify((await docs(b, `${ID}.matches`))[0]);
    expect(clear.toLowerCase()).not.toContain(firstPhrase.toLowerCase());
    await expect(a.getByTestId('looking')).toBeVisible(slow);
    await b.waitForTimeout(700);
    await shot('guess-and-watch');
    await guess(b, 'purple bicycle nonsense');
    await expect(b.getByTestId('tries')).toContainText('2 tries left', slow);
    for (const p of [a, b]) await expect(p.getByTestId('spares').getByRole('listitem')).toHaveCount(1, slow);
    await expect(a.getByTestId('guesses')).toContainText('purple bicycle nonsense');
    await guess(b, 'Purple  bicycle nonsense');
    await expect(b.getByText('You tried that one already.')).toBeVisible();
    await expect(b.getByTestId('tries')).toContainText('2 tries left');
    await expect(b.locator('body')).not.toContainText(firstPhrase, { ignoreCase: true });
    await shot('after-a-miss');
    await guess(b, firstPhrase);
    for (const p of [a, b]) {
      await expect(phraseOf(p)).toHaveAttribute('aria-label', firstPhrase, slow);
      await expect(result(p).getByTestId('headline')).toHaveText('Got it in two');
      await expect(result(p).getByTestId('run')).toHaveText('Run of 1', slow);
      await expect(result(p).getByTestId('reward')).toBeVisible(slow);
      await expect(result(p).getByTestId('eg')).toBeVisible(slow);
    }
    await a.waitForTimeout(1600);
    await shot('result-solved');
    await result(b).locator('[data-stage="StampTray"] button').first().click();
    await expect(result(a).getByTestId('stamp')).toBeVisible(slow);
    const t = await tallies(a);
    expect([t.rounds, t.run, t.points]).toEqual([1, 1, 1]);
  });

  await step('B sends own words back; A is stumped and the run starts fresh', async () => {
    await button(b, 'Send one back').click();
    await compose(b, { own: 'sunday pancakes' });
    await button(b, 'Send').click();
    await expect(b.getByTestId('on-its-way')).toBeVisible(slow);
    await button(a, 'Next one for you').click(slow);
    await expect(a.getByTestId('guess-view')).toBeVisible(slow);
    await guess(a, 'monday pancakes');
    await expect(a.getByTestId('blanks')).toHaveAttribute('aria-label', /found: pancakes/, slow);
    await expect(a.getByTestId('remark')).toContainText('pancakes');
    await a.waitForTimeout(500);
    await shot('warm-miss');
    await menu(a, "I'm stumped");
    await button(a, 'Show it').click();
    await goto(b, `/f/${ID}`);
    await expect(b.getByTestId('came-home')).toContainText('1 glyph came home', slow);
    await b.getByTestId('came-home').click();
    for (const p of [a, b]) {
      await expect(result(p)).toHaveAttribute('data-outcome', 'stumped', slow);
      await expect(phraseOf(p)).toHaveAttribute('aria-label', 'sunday pancakes');
      await expect(result(p).getByTestId('score')).toContainText('Run starts fresh');
      await expect(result(p).getByTestId('origin')).toHaveText(`${pair.b.name}'s own words`);
    }
    await a.waitForTimeout(1000);
    await shot('result-stumped');
    const t = await tallies(b);
    expect([t.rounds, t.run, t.best]).toEqual([2, 0, 1]);
  });

  await step('the shelf: filters, a heart from both, one keepsake', async () => {
    for (const p of [a, b]) {
      await goto(p, `/f/${ID}/shelf`);
      await expect(p.getByTestId('tile')).toHaveCount(1, slow);
    }
    await a.getByRole('button', { name: 'Got away' }).or(a.getByRole('radio', { name: 'Got away' })).first().click();
    await expect(a.locator('[data-testid="tile"][data-outcome="stumped"]')).toHaveCount(1);
    for (const p of [b, a]) {
      await goto(p, `/f/${ID}/m/${firstId}`);
      await button(p, 'Heart this glyph').click(slow);
      await expect(result(p).getByTestId('hearted')).toContainText('you', slow);
    }
    await expect(result(b).getByTestId('hearted')).toHaveText(`Hearted by ${[pair.a.name, 'you'].sort().join(' and ')}`, slow);
    const kept = () => docs(b, 'party-play-kit.keepsakes').then((all) => all.filter((k) => k.moduleId === ID).map((k) => `${k.kind} ${Boolean(k.preview?.text)}`));
    await expect.poll(kept, slow).toEqual(['glyph true']);
    await goto(b, `/f/${ID}/shelf`);
    await button(b, 'All').or(b.getByRole('radio', { name: 'All' })).first().click();
    await expect(b.getByTestId('tile')).toHaveCount(2, slow);
    await noSideways(b);
    await shot('shelf');
  });

  await step('hand-over: B is offline while A sends two, A is away while B guesses them', async () => {
    const before = await tallies(a);
    await lobby(b);
    await b.context().setOffline(true);
    const one = await makeOne(a, { offer: 2 });
    const two = await makeOne(a, { offer: 3, spares: 1 });
    log(`two under way: ${one} / ${two}`);
    await lobby(a);
    await expect(a.getByTestId('out-there').getByRole('button')).toHaveCount(2, slow);
    await b.context().setOffline(false);
    await expect(forYou(b)).toHaveCount(2, slow);
    await shot('two-for-you');
    await a.context().setOffline(true);
    await forYou(b).first().click();
    await guess(b, one);
    await expect(result(b).getByTestId('headline')).toHaveText('First try!', slow);
    await expect(result(b).getByTestId('score')).toContainText('+2 points');
    await expect(result(b).getByTestId('run')).toHaveText('Run of 1', slow);
    await button(b, 'Next one for you').click(slow);
    for (const [i, g] of ['zzyzx qwop', 'vrumbix', 'florp'].entries()) {
      await guess(b, g);
      if (i < 2) await expect(b.getByTestId('guesses').getByRole('listitem')).toHaveCount(i + 1, slow);
    }
    await expect(result(b)).toHaveAttribute('data-outcome', 'missed', slow);
    await expect.poll(async () => (await tallies(b)).rounds, slow).toBe(before.rounds + 2);
    await a.context().setOffline(false);
    await expect(a.getByTestId('came-home')).toContainText('2 glyphs came home', slow);
    await shot('came-home');
    const purse = await wallet(a);
    await a.getByTestId('came-home').click();
    await expect(phraseOf(a)).toHaveAttribute('aria-label', one, slow);
    await expect(result(a).getByTestId('run')).toHaveText('Run of 1', slow);
    await expect.poll(() => wallet(a), slow).not.toBe(purse);
    await lobby(a);
    const after = await tallies(a);
    expect([after.rounds, after.points, after.run]).toEqual([before.rounds + 2, before.points + 2, 0]);
    expect(await tallies(b)).toEqual(after);
  });

  await step('offline: packed, then out by itself and only once; taken back while untouched', async () => {
    await goto(a, `/f/${ID}/make`);
    await compose(a, { offer: 1 });
    await a.context().setOffline(true);
    await button(a, 'Send').click();
    await expect(a.getByTestId('packed')).toBeVisible(slow);
    await shot('packed');
    await lobby(b);
    await a.context().setOffline(false);
    await expect(forYou(b)).toHaveCount(1, slow);
    await a.waitForURL(/\/m\//, slow);
    await expect(a.getByTestId('watch')).toBeVisible(slow);
    await b.waitForTimeout(1500);
    await expect(forYou(b)).toHaveCount(1);
    await forYou(b).click();
    await expect(b.getByTestId('guess-view')).toBeVisible(slow);
    await b.context().setOffline(true);
    await expect(button(b, 'Needs a connection')).toBeVisible(slow);
    await b.context().setOffline(false);
    await menu(a, 'Take it back');
    await button(a, 'Take it back').click();
    await expect(a.getByRole('button', { name: 'Make a glyph' })).toBeVisible(slow);
    await expect(b.getByText('This glyph has drifted off.')).toBeVisible(slow);
  });

  await step('a sixth glyph stays on the desk; a bottle gets its author on the result only', async () => {
    await goto(b, `/f/${ID}/bottles`);
    await b.getByRole('textbox').first().fill('our wobbly teapot');
    await button(b, 'Cork it').click();
    await expect(b.getByText('floating', { exact: true })).toBeVisible(slow);
    await shot('bottles');
    // five in one go, to save the time of sixty taps; the first one is the bottle
    await lobby(a);
    await a.evaluate(async ([author]) => {
      const { createGlyph } = await import('/src/features/party-emoji/store/rounds.ts');
      const { toConfig } = await import('/src/features/party-emoji/logic/compose.ts');
      for (const [i, text] of ['our wobbly teapot', 'paper plane', 'garden gnome', 'snow globe', 'red kite'].entries()) {
        const pick = i === 0 ? { id: 'x.bottle', text, tier: 2, cat: 'bottle', src: 'bottle', by: author } : { text, tier: 2, cat: 'own', src: 'own' };
        const made = await createGlyph(toConfig({ rid: `e2e-${i}`, glyph: ['🍵', '🏠', '😂'], spares: [], pick }));
        if (!made.ok) throw new Error(`glyph ${i}: ${made.reason}`);
      }
    }, [pair.b.memberId]);
    await expect(a.getByTestId('out-there').getByRole('button')).toHaveCount(5, slow);
    await goto(a, `/f/${ID}/make`);
    await compose(a, { offer: 1 });
    await button(a, 'Send').click();
    await expect(a.getByText('Five are floating. This one waits on your desk.')).toBeVisible(slow);
    await shot('full');
    await lobby(a);
    await expect(button(a, 'Back to your glyph')).toBeVisible(slow);
    await lobby(b);
    await expect(forYou(b)).toHaveCount(5, slow);
    await forYou(b).first().click();
    await expect(b.getByTestId('guess-view')).not.toContainText('teapot');
    await guess(b, 'our wobly teapots');
    await expect(result(b).getByTestId('origin')).toHaveText(`From a bottle by ${pair.b.name}`, slow);
    await expect(result(b).getByTestId('headline')).toHaveText('First try!');
  });

  await step('a fence put up later quietly takes a floating glyph out of both lobbies', async () => {
    await lobby(a);
    await expect(a.getByTestId('out-there').getByRole('button')).toHaveCount(4, slow);
    const before = await tallies(a);
    const topic = await a.evaluate(async () => {
      const { createGlyph } = await import('/src/features/party-emoji/store/rounds.ts');
      const { toConfig } = await import('/src/features/party-emoji/logic/compose.ts');
      const packs = await Promise.all(['easy', 'medium', 'hard'].map((p) => import(`/src/features/party-emoji/content/${p}.ts`)));
      const c = packs.flatMap((p) => p.default).find((x) => x.topics?.includes('money'));
      if (!c) return null;
      const keys = [...document.querySelectorAll('x')];
      const made = await createGlyph(toConfig({ rid: 'e2e-money', glyph: ['🐟', '🐙', '🦀'], spares: [], pick: { id: c.id, text: c.text, tier: c.tier, cat: c.category, src: 'card' } }));
      return made.ok && keys.length === 0 ? c.text : null;
    });
    expect(topic).toBeTruthy();
    await lobby(b);
    await expect(forYou(b)).toHaveCount(5, slow);
    await menu(b, 'Comfort');
    await b.getByRole('button', { name: /^Topics to leave out/ }).click(slow);
    await b.getByRole('button', { name: /Money/i }).click(slow);
    await b.keyboard.press('Escape');
    await expect(forYou(b)).toHaveCount(4, slow);
    await expect(a.getByTestId('out-there').getByRole('button')).toHaveCount(4, slow);
    expect(await tallies(a)).toEqual(before);
  });

  await step('Moonpath: one trade for both, two glyphs each at the same time, one summary, and the way back', async () => {
    const path = await a.evaluate(async (id) => {
      const { encodeEntry } = await import('/src/kits/party-play-kit/entry-codec.ts');
      return `/go/${encodeEntry({ launch: { playlistId: 'evening1', stepIndex: 0, returnTo: `/f/${id}/shelf` } })}`;
    }, ID);
    await Promise.all([goto(a, `/f/${ID}${path}`), goto(b, `/f/${ID}${path}`)]);
    for (const p of [a, b]) await p.waitForURL(/\/set\//, slow);
    expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
    const made = { a: [], b: [] };
    for (const slot of [1, 2]) {
      await Promise.all([[a, 'a'], [b, 'b']].map(async ([p, who]) => {
        await expect(p.getByText(`Glyph ${slot} of 2`).first()).toBeVisible(slow);
        made[who].push(await compose(p, { offer: slot }));
      }));
      if (slot === 1) await shot('trade-make');
      await Promise.all([a, b].map((p) => button(p, 'Send').click()));
    }
    for (const [p, from] of [[a, made.b], [b, made.a]]) {
      for (const [i, phrase] of from.entries()) {
        await expect(p.getByTestId('guess-view')).toBeVisible(slow);
        await guess(p, i === 0 || p === a ? phrase : 'zzyzx');
        if (i === 1 && p === b) {
          await expect(p.getByTestId('tries')).toContainText('2 tries left', slow);
          await menu(p, "I'm stumped");
          await button(p, 'Show it').click();
        }
        await expect(phraseOf(p)).toHaveAttribute('aria-label', phrase, slow);
        if (i === 0 && p === a) await shot('trade-result');
        await button(p, 'Next').click();
      }
      if (p === a) {
        await expect(a.getByTestId('trade-wait').or(a.getByTestId('trade-summary'))).toBeVisible(slow);
        await shot('trade-wait');
      }
    }
    for (const p of [a, b]) await expect(p.getByTestId('trade-summary')).toContainText('3 of 4 solved', slow);
    await a.waitForTimeout(1200);
    await shot('trade-summary');
    await expect.poll(async () => (await docs(a, 'party-play-kit.handoffs')).map((d) => d.summaryLine), slow).toContain('Solved 3 of 4 in Otterglyphs');
    await button(a, 'Back to Moonpath').click();
    await a.waitForURL(/\/shelf$/, slow);
  });

  await step('a reload on the first glyph shows the same card and pays nothing more', async () => {
    const purses = [await wallet(a), await wallet(b)];
    const total = (await tallies(a)).rounds;
    for (const p of [a, b]) {
      await goto(p, `/f/${ID}/m/${firstId}`);
      await reload(p);
      await expect(phraseOf(p)).toHaveAttribute('aria-label', firstPhrase, slow);
      await expect(result(p).getByTestId('run')).toHaveText('Run of 1', slow);
      await p.waitForTimeout(1200);
    }
    expect([await wallet(a), await wallet(b)]).toEqual(purses);
    expect((await tallies(b)).rounds).toBe(total);
    await lobby(a);
    await lobby(b);
    await shot('lobby-end');
  });
}
