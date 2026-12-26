// The Pocket on two phones: an empty album, a vouch, meanings that swap places, stars, offline, milestones, League, Today.
// Games it opens or names: word-anemone, word-tidepool, word-kelp-code, word-tide-table.
import { NOISE, button, card, closeHowTo, deepWords, docs, feed, find, flush, noSideScroll, paid, paidForLines, tab, visit } from './e2e.helpers.mjs';

export const timeout = 840;

const EMPTY = 'Nothing in the pocket yet';
const editor = (page, word) => page.getByRole('dialog', { name: word });
const field = (page) => page.getByRole('textbox', { name: 'What we say it means' });
const write = async (page, word, text, opener) => {
  await button(page, opener).click();
  await field(page).fill(text);
  await editor(page, word).getByRole('button', { name: 'Save', exact: true }).click();
  await editor(page, word).waitFor({ state: 'hidden' });
};
const quote = (page) => page.locator('figure blockquote');

async function alone({ a, shot, step, expect }) {
  await step('alone: the empty album, and asking waits for a partner', async () => {
    await expect(a.getByText(EMPTY)).toBeVisible();
    await shot('solo-empty');
    await button(a, 'Put a word forward').click();
    await expect(a.getByText('It takes two to agree on a word').first()).toBeVisible();
    await shot('solo-propose');
    await a.keyboard.press('Escape');
    await a.getByRole('dialog').waitFor({ state: 'hidden' });
  });
  await step('alone: every screen renders', async () => {
    await find(a, ['quop', 'fipple', 'sposh']);
    await visit(a, '/');
    await closeHowTo(a);
    await expect(a.getByText('All found by you, so far')).toBeVisible();
    await shot('solo-finds');
    await visit(a, '/w/quop');
    await expect(a.getByText('Your partner can add their own line once they join.')).toBeVisible();
    await write(a, 'quop', 'To agree while regretting it.', 'Say what it means');
    await expect(quote(a)).toContainText('To agree while regretting it.');
    await shot('solo-word');
    await visit(a, '/league');
    await expect(a.getByText('The alphabet shelf')).toBeVisible();
    await expect(a.getByText('Head to head')).toHaveCount(0);
    await shot('solo-league');
    for (const path of ['/vouches', '/today', '/starred', '/blank', '/letter/q']) {
      await visit(a, path);
      await expect(tab(a, 'Finds')).toBeVisible();
    }
    await visit(a, '/letter/QQ');
    await expect(a.getByText('All found by you, so far')).toBeVisible();
  });
  await step('the longest word, an unbroken meaning and text at 200%: nothing scrolls sideways', async () => {
    const long = 'abcdefghijklmno';
    await a.evaluate(async (word) => {
      const { db, now } = await import('/src/core/sdk/index.ts');
      const [first] = (await db.fetch('word-kit.finds')).map((doc) => doc.data);
      await db.set('word-kit.finds', word, { ...first, word, foundAt: now() });
    }, long);
    await visit(a, `/w/${long}`);
    await write(a, long, 'm'.repeat(140), 'Say what it means');
    expect(await noSideScroll(a)).toBe(true);
    await shot('solo-long');
    await a.evaluate(() => document.documentElement.style.setProperty('font-size', '200%'));
    for (const [path, name] of [[`/w/${long}`, 'word'], ['/', 'finds'], ['/vouches', 'vouches'], ['/league', 'league'], ['/today', 'today']]) {
      await visit(a, path);
      await a.waitForTimeout(400);
      expect(await noSideScroll(a)).toBe(true);
      await shot(`big-${name}`);
    }
  });
}

export default async function (kit) {
  if (!kit.b) return alone(kit);
  await together(kit);
}

async function together({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors }) {
  const [A, B] = [pair.a.name, pair.b.name];

  await step('nothing found yet: a welcome, and a way to a word game', async () => {
    await expect(a.getByText(EMPTY)).toBeVisible();
    await expect(b.getByText(EMPTY)).toBeVisible();
    await shot('empty');
    await button(a, 'Find a word game').click();
    await expect(a.getByRole('heading', { name: "Today's puzzles" })).toBeVisible();
  });

  await step('A puts snorfle forward, B vouches, both see it', async () => {
    await open(a, '/vouches/new');
    const word = a.getByRole('textbox', { name: 'Your word' });
    await word.fill('sn');
    await expect(a.getByText('Three letters or more.')).toBeVisible({ timeout: 30_000 });
    await word.fill('kettle');
    await expect(a.getByText('The dictionary already knows this one.')).toBeVisible();
    await word.fill('snorfle');
    await a.getByRole('button', { name: `Ask ${B} to vouch` }).click();
    await expect(b.getByText(`${A} has 1 word for you to judge`)).toBeVisible();
    await shot('asked');
    await a.keyboard.press('Escape');
    await a.getByRole('dialog').waitFor({ state: 'hidden' });
    await expect(a.getByRole('heading', { name: `Waiting for ${B}` })).toBeVisible();
    await expect(tab(b, 'Vouches, 1 word waiting for you')).toBeVisible();
    await tab(b, 'Vouches').click();
    await shot('verdict');
    await button(b, 'Vouch for snorfle').click();
    for (const page of [a, b]) await expect(page.locator('[data-word="snorfle"]').getByText(`asked by ${A} in the Pocket · vouched for by ${B}`)).toBeVisible({ timeout: 15_000 });
    await shot('house-word');
    expect(await feed(a, 'snorfle')).toHaveLength(1);
  });

  await step('the first finds arrive, and the Pocket explains itself once', async () => {
    await find(a, ['quop', 'fipple', 'sposh', 'gowpen']);
    await find(b, ['zoaea', 'sika'], 'word-anemone');
    for (const page of [a, b]) await visit(page, '/');
    await a.getByRole('dialog', { name: 'How the Pocket works' }).waitFor({ timeout: 30_000 });
    await shot('how-to');
    await closeHowTo(a);
    await closeHowTo(b);
    await expect(a.getByRole('heading', { name: '6 words in the Pocket' })).toBeVisible();
    await expect(a.getByText(`You found 4 · ${B} found 2`)).toBeVisible();
    await expect(b.getByText(`You found 2 · ${A} found 4`)).toBeVisible();
    await shot('finds');
  });

  await step("today's stone is the same on both phones and stays put when it gets a meaning", async () => {
    const stone = (page) => page.getByRole('button', { name: /^Today's stone: / }).getAttribute('aria-label');
    const before = await stone(a);
    expect(await stone(b)).toBe(before);
    await button(a, 'Say what it means').click();
    await field(a).fill('A first theory.');
    await a.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await a.getByRole('dialog').waitFor({ state: 'hidden' });
    await visit(a, '/');
    expect(await stone(a)).toBe(before);
    expect(await stone(b)).toBe(before);
    await expect(b.getByText('“A first theory.”')).toBeVisible();
  });

  await step('a meaning travels, is rewritten, and swaps back', async () => {
    const word = 'zoaea';
    for (const page of [a, b]) await visit(page, `/w/${word}`);
    await expect(a.getByText(`Found by ${B} in`)).toBeVisible();
    await shot('word-blank');
    await button(a, 'Say what it means').click();
    await expect(field(a)).toBeFocused();
    await shot('editor', { only: 'a' });
    await field(a).fill('The noise a kettle makes when it has given up.');
    await a.getByRole('button', { name: 'noise', exact: true }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await a.waitForTimeout(500);
    await shot('saved', { settle: 0 });
    await expect(quote(b)).toContainText('given up');
    await expect(b.locator('.wpo-peek')).toHaveCount(1); // A's otter looks over the card
    await expect(b.locator('figure')).toContainText('noise');
    await expect.poll(async () => (await paid(a, `word-pocket:line:${word}`)).length).toBe(1);

    // B rewrites it, without a kind: the kind is gone on both phones.
    await button(b, 'Rewrite it').click();
    await expect(field(b)).toHaveValue('The noise a kettle makes when it has given up.');
    await field(b).fill('A yawn you catch from a cat.');
    await b.getByRole('button', { name: 'noise', exact: true }).click();
    await b.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    for (const page of [a, b]) {
      await expect(quote(page)).toContainText('A yawn you catch from a cat.');
      await expect(page.getByText(`Before that, ${A} said:`)).toBeVisible();
      await expect(page.locator('figure em')).toHaveCount(0);
    }
    await shot('rewritten');
    await button(a, 'Put mine back on top').click();
    for (const page of [a, b]) {
      await expect(quote(page)).toContainText('given up');
      await expect(page.getByText(`Before that, ${B} said:`)).toBeVisible();
    }
    expect(await paid(a, `word-pocket:line:${word}`)).toHaveLength(1);
  });

  await step('saving without a kind over my own line removes the kind; removing a line can be undone', async () => {
    await button(a, 'Change my line').click();
    await a.getByRole('button', { name: 'noise', exact: true }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    for (const page of [a, b]) await expect(page.locator('figure em')).toHaveCount(0);
    await button(a, 'Change my line').click();
    await button(a, 'Remove my line').click();
    await expect(quote(b)).toContainText('A yawn');
    await button(a, 'Undo').click();
    for (const page of [a, b]) await expect(quote(page)).toContainText('given up');
  });

  await step("a line that lands while the other one is typing leaves the draft alone", async () => {
    for (const page of [a, b]) await visit(page, '/w/gowpen');
    await button(b, 'Say what it means').click();
    await field(b).fill('My half-finished thought');
    await write(a, 'gowpen', 'Two hands full of something you did not ask for.', 'Say what it means');
    await expect(b.getByText(`${A} just wrote: 'Two hands full`)).toBeVisible();
    await expect(field(b)).toHaveValue('My half-finished thought');
    await shot('while-typing');
    await b.keyboard.press('Escape');
    await b.getByRole('dialog').waitFor({ state: 'hidden' });
    await button(b, 'Rewrite it').click();
    await expect(field(b)).toHaveValue('My half-finished thought'); // the draft was kept
    await b.keyboard.press('Escape');
    await b.getByRole('dialog').waitFor({ state: 'hidden' });
  });

  await step('one star, two stars, one again', async () => {
    await button(a, 'Star gowpen').click();
    await b.getByRole('button', { name: `Star gowpen. ${A} starred it` }).click();
    for (const page of [a, b]) await expect(button(page, 'Unstar gowpen. You both starred it')).toBeVisible();
    await shot('twin-star');
    await button(b, 'Unstar gowpen. You both starred it').click();
    await expect(button(a, 'Unstar gowpen')).toBeVisible();
    await visit(b, '/starred');
    await expect(card(b, 'gowpen')).toBeVisible();
  });

  await step('sorting and filters, also after a reload', async () => {
    await visit(a, '/');
    await a.getByRole('combobox', { name: 'Sort' }).selectOption('finder');
    await expect(a.getByRole('heading', { name: 'Found by you' })).toBeVisible();
    await expect(a.getByRole('heading', { name: `Found by ${B}` })).toBeVisible();
    await a.getByRole('combobox', { name: 'Sort' }).selectOption('length');
    await expect(a.getByRole('heading', { name: '6 letters' })).toBeVisible();
    await flush(a);
    await a.getByRole('button', { name: /^Needs a meaning · / }).click();
    await reload(a);
    await expect(a.getByRole('heading', { name: '6 letters' })).toBeVisible();
    await expect(a.getByRole('button', { name: /^Needs a meaning · / })).toHaveAttribute('aria-pressed', 'true');
    await expect(card(a, 'gowpen')).toHaveCount(0);
    await open(a, '/letter/q');
    await expect(a.getByText('Starts with Q · 1')).toBeVisible();
    await expect(card(a, 'quop')).toBeVisible();
    await shot('filtered');
    await button(a, 'Show every letter again').click();
    await a.getByRole('combobox', { name: 'Sort' }).selectOption('newest');
  });

  await step('both write about the same word while offline, and nothing is lost', async () => {
    allowErrors(...NOISE);
    for (const page of [a, b]) await visit(page, '/w/fipple');
    await expect(button(b, 'Say what it means')).toBeVisible();
    for (const page of [a, b]) await page.context().setOffline(true);
    await write(a, 'fipple', 'The last crisp in the bag.', 'Say what it means');
    await b.waitForTimeout(50);
    await write(b, 'fipple', 'A cough that was meant as a hint.', 'Say what it means');
    await expect(b.getByRole('img', { name: 'waiting for a connection' })).toBeVisible();
    await button(b, 'Star fipple').click();
    await shot('offline');
    for (const name of ['Vouches', 'League', 'Today', 'Finds']) {
      await visit(b, name === 'Finds' ? '/' : `/${name.toLowerCase()}`);
      await expect(tab(b, name)).toHaveAttribute('aria-selected', 'true');
    }
    await expect(b.getByText("That didn't go through")).toHaveCount(0);
    await visit(b, '/w/fipple');
    for (const page of [a, b]) await page.context().setOffline(false);
    for (const page of [a, b]) {
      await expect(quote(page)).toContainText('meant as a hint', { timeout: 30_000 });
      await expect(page.getByText('“The last crisp in the bag.”')).toBeVisible();
    }
    await expect(a.getByRole('button', { name: `Star fipple. ${B} starred it` })).toBeVisible();
    await expect.poll(async () => (await paid(a, 'word-pocket:line:fipple')).length, { timeout: 20_000 }).toBe(1);
  });

  await step('twenty-five words: one ceremony each, and neither pays nor posts from here', async () => {
    for (const page of [a, b]) await visit(page, '/');
    const more = await deepWords(a, 5, 20, ['zoaea', 'sposh']);
    await find(a, more.slice(0, 12), 'word-kelp-code');
    await find(b, more.slice(12), 'word-tidepool');
    for (const page of [a, b]) await page.getByRole('dialog', { name: '25 words in the Pocket' }).waitFor({ timeout: 30_000 });
    await a.waitForTimeout(1000);
    await shot('ceremony');
    for (const page of [a, b]) await button(page, 'Tuck them back in').click();
    await reload(a);
    await expect(a.getByRole('heading', { name: '26 words in the Pocket' })).toBeVisible();
    await a.waitForTimeout(1500);
    await expect(a.getByRole('dialog')).toHaveCount(0);
    expect((await feed(a, 'word-pocket')).filter((doc) => doc.data.feature === 'word-pocket' && JSON.stringify(doc.data).includes('25 '))).toHaveLength(0);
  });

  await step('ten meanings count once both have written three', async () => {
    const lines = (page, words) => page.evaluate(async (list) => {
      const { db, now, session } = await import('/src/core/sdk/index.ts');
      const me = session.get().me.id;
      for (const word of list) await db.merge('word-pocket.notes', word, { word, lines: { [me]: { t: `What ${word} is.`, k: null, at: now() } }, firstAt: now() });
      await db.flush();
    }, words);
    const has = await docs(a, 'word-pocket.notes');
    const written = new Set(has.filter((doc) => Object.keys(doc.data.lines ?? {}).length > 0).map((doc) => doc.id));
    const byB = has.filter((doc) => doc.data.lines?.[pair.b.memberId]).length;
    expect(byB).toBe(2);
    const free = (await docs(a, 'word-kit.finds')).map((doc) => doc.id).filter((word) => /^[a-z]{4,8}$/.test(word) && !written.has(word));
    const words = free.length > 0 ? free : (await deepWords(a, 5, 20, ['zoaea', 'sposh'])).filter((word) => !written.has(word));
    await lines(a, words.slice(0, 10));
    await a.waitForTimeout(2500);
    expect(await docs(a, 'word-pocket.marks')).toHaveLength(0);
    await visit(b, `/w/${words[10]}`);
    await write(b, words[10], 'The third one makes it ours.', 'Say what it means');
    await expect.poll(async () => (await docs(b, 'word-pocket.marks')).map((doc) => doc.id), { timeout: 20_000 }).toEqual(['lines-10']);
    await expect.poll(async () => (await feed(b, 'wrote 10 meanings')).length, { timeout: 15_000 }).toBe(1);
    const [pearl] = await paid(b, 'word-pocket:lines-10');
    expect(pearl.pearls).toBe(1);
  });

  await step('League: together first, then side by side', async () => {
    await a.evaluate(async ([me, them]) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const { stats } = await import('/src/core/services/index.ts');
      await db.set('word-anemone.tally', 'y2026', { d: { '12-01': 1, '12-02': 1 } });
      await db.set('word-tidepool.tally', 'y2026', { d: { '12-02': 1, '12-03': 1 } });
      await db.set('word-tidepool.tally', `best.${me}`, { b: { 'coop-pct-pool': 61 } });
      await db.set('word-tidepool.tally', `best.${them}`, { b: { 'coop-pct-pool': 74, 'echo-joint-pool': 212 } });
      for (const [i, result] of ['win', 'loss', 'loss', 'draw', 'loss'].entries()) await stats.record('word-tidepool', { result, vs: 'partner', key: `e2e-${i}` });
      await db.flush();
    }, [pair.a.memberId, pair.b.memberId]);
    for (const page of [a, b]) await visit(page, '/league');
    const days = a.locator('dl > div').filter({ hasText: "Days we've both played" });
    await expect(days).toContainText('3');
    await expect(a.getByText('74%')).toBeVisible();
    await expect(a.getByText('212 points')).toBeVisible();
    await expect(a.getByText(`You 1 · ${B} 3 · 1 level`)).toBeVisible();
    await expect(b.getByText(`You 3 · ${A} 1 · 1 level`)).toBeVisible();
    const order = await a.locator('h2').allTextContents();
    expect(order.indexOf('Best together')).toBeLessThan(order.indexOf('Head to head'));
    expect(order.indexOf('Together')).toBeLessThan(order.indexOf('Best together'));
    await expect(a.getByText('Raft Tiles')).toHaveCount(0);
    await shot('league');
    await a.getByRole('heading', { name: 'The alphabet shelf' }).scrollIntoViewIfNeeded();
    await b.getByRole('heading', { name: 'Odd facts' }).scrollIntoViewIfNeeded();
    await shot('league-shelf');
    await button(a, 'Q, 1 word').click();
    await expect(a.getByText('Starts with Q · 1')).toBeVisible();
  });

  await step('Today: a turn and a gift lead to their games', async () => {
    await b.evaluate(async () => {
      const { notify } = await import('/src/core/services/index.ts');
      await notify.partner({ feature: 'word-kelp-code', title: 'A code is waiting', body: 'Your turn to guess', link: '/f/word-kelp-code', kind: 'turn', key: 'e2e-turn' });
      await notify.partner({ feature: 'word-anemone', title: 'A ring made for you', body: 'Seven letters, one heart', link: '/f/word-anemone', kind: 'gift', key: 'e2e-gift' });
    });
    for (const page of [a, b]) await visit(page, '/today');
    // The shell announces both with a toast of its own; the rows are inside the tab.
    const row = (page, title) => page.locator('#root').getByRole('button', { name: new RegExp(title) });
    await expect(row(a, 'A code is waiting')).toBeVisible();
    await expect(row(a, 'A ring made for you')).toBeVisible();
    await expect(row(b, 'A code is waiting')).toHaveCount(0);
    await shot('today');
    await expect(a.getByTestId('otter-toast')).toHaveCount(0, { timeout: 20_000 });
    await row(a, 'A code is waiting').click();
    await expect.poll(() => a.evaluate(() => location.pathname + location.hash)).toContain('word-kelp-code');
  });

  await step('a word leaves the Raft and keeps its meaning', async () => {
    await open(a, '/w/snorfle');
    await write(a, 'snorfle', 'To laugh through a full mouth.', 'Say what it means');
    await visit(b, '/vouches');
    await b.getByRole('button', { name: 'More for snorfle' }).click();
    await b.getByRole('menuitem', { name: 'Remove from this Raft' }).click();
    await expect(b.getByText('Remove snorfle from this Raft?')).toBeVisible();
    await shot('remove');
    await button(b, 'Remove it').click();
    await expect(b.getByText('snorfle is off the list.')).toBeVisible();
    await expect(a.getByText("No longer on this Raft's list.")).toBeVisible();
    await expect(quote(a)).toContainText('To laugh through a full mouth.');
    await shot('orphan');
    expect(await a.evaluate(async () => {
      const kit = await import('/src/kits/word-kit/index.ts');
      return kit.checkWord(await kit.loadDictionary('core'), 'snorfle', { minLength: 3, maxLength: 8 }).ok;
    })).toBe(false);
    // quop, zoaea, gowpen, fipple, the eleventh line and snorfle: two Shells each, however often they were rewritten.
    await expect.poll(() => paidForLines(a), { timeout: 15_000 }).toBe(12);
    await visit(a, '/w/nonesuch');
    await expect(a.getByText("That word isn't in the Pocket")).toBeVisible();
  });

  await step('back from the editor and the word page lands on the list', async () => {
    await open(a, '/');
    await card(a, 'quop').click();
    await button(a, 'Say what it means').or(button(a, 'Change my line')).first().click();
    await field(a).waitFor();
    await a.keyboard.press('Escape');
    await a.getByRole('dialog').waitFor({ state: 'hidden' });
    await a.waitForTimeout(700);
    await button(a, 'Back').click();
    await expect(a.getByRole('heading', { name: '26 words in the Pocket' })).toBeVisible();
    expect(await noSideScroll(a)).toBe(true);
  });

  await step('Home shows the stone', async () => {
    await goto(a, '/');
    await goto(b, '/');
    await expect(a.getByText("Today's stone")).toBeVisible();
    await a.getByText("Today's stone").scrollIntoViewIfNeeded();
    await shot('home');
  });
}
