// Today's ring on two phones: one ring, live finds, a double claim, buds, offline words, the hand-over, King Tide.
// The other rings (made for you, past days, the turn of the day) are in e2e.rings.play.mjs.
import {
  LETTERS, NOISE, add, addAll, base, button, clearEntry, dev, ledger, playable, skipHowTo, spell, strip, toast,
} from './e2e.helpers.mjs';

export const timeout = 720;

/** node scripts/play.mjs word-anemone --unpaired */
async function alone({ a, shot, step, expect, goto }) {
  await step('alone: the ring plays, and nothing asks for a partner', async () => {
    await skipHowTo(a);
    await playable(a);
    await expect(a.getByRole('button', { name: /^Leave for/ })).toHaveCount(0);
    await addAll(a, await dev(a, 'words', 100));
    await expect(a.getByRole('heading', { name: 'Spring Tide' })).toBeVisible();
    await expect(a.getByText('King Tide takes two otters.')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('solo-full');
    await goto(a, '/f/word-anemone/make');
    await shot('solo-make');
    await goto(a, '/f/word-anemone/archive');
    await shot('solo-archive');
  });
}

export default async function (kit) {
  if (!kit.b) return alone(kit);
  await together(kit);
}

async function together({ a, b, pair, shot, step, expect, goto, reload, allowErrors }) {
  await step('the same ring on both phones, and how to play once', async () => {
    await a.getByRole('dialog', { name: 'How to play' }).waitFor({ timeout: 60_000 });
    await shot('how-to', { only: 'a' });
    await skipHowTo(a);
    await skipHowTo(b);
    await playable(a);
    await playable(b);
    const letters = await dev(a, 'letters');
    expect(letters).toHaveLength(7);
    expect(await dev(b, 'letters')).toBe(letters);
    await expect(a.locator(LETTERS)).toHaveCount(7);
    await expect(a.getByText('Nothing in the net yet. Feed it a word.')).toBeVisible();
    await shot('empty');
  });

  await step('typing: sway, delete, too short, no heart', async () => {
    const order = () => a.locator('button[aria-label$=", petal"]').allTextContents();
    const before = await order();
    await button(a, 'Sway').click();
    const after = await order();
    expect(after).not.toEqual(before);
    expect([...after].sort()).toEqual([...before].sort());
    const [heart, ...petals] = await dev(a, 'letters');
    await a.waitForTimeout(600); // the swirl
    await add(a, petals[0] + petals[1]);
    await expect(toast(a, 'Anemone words need 4 letters.')).toBeVisible();
    await button(a, 'Delete').click();
    await expect(a.getByTestId('entry')).toHaveText(new RegExp(petals[0], 'i'));
    await clearEntry(a);
    await expect(a.getByTestId('entry')).toContainText('tap letters');
    await add(a, petals.slice(0, 4).join(''));
    await expect(toast(a, `Every word needs the heart letter, ${heart.toUpperCase()}.`)).toBeVisible();
    await clearEntry(a);
  });

  await step('a word from A lands on B by itself, and the other way round', async () => {
    const [one] = await dev(a, 'words', 1);
    await add(a, one);
    await expect(strip(a)).toContainText('1 word');
    await expect(strip(b)).toContainText('1 word');
    await expect(strip(b)).toContainText(one);
    const [two] = await dev(b, 'words', 1);
    await add(b, two);
    await expect(strip(b)).toContainText('2 words');
    await expect(strip(a)).toContainText('2 words');
    await add(b, one);
    await expect(toast(b, `${pair.a.name} already found that one.`)).toBeVisible();
    await clearEntry(b);
    await shot('two-words');
  });

  await step('both add the same word at once: one finder', async () => {
    const [same] = await dev(a, 'words', 1);
    await Promise.all([spell(a, same), spell(b, same)]);
    await Promise.all([a.getByTestId('add').click(), b.getByTestId('add').click()]);
    await expect(strip(a)).toContainText('3 words');
    await expect(strip(b)).toContainText('3 words');
    await a.waitForTimeout(1500);
    const mine = async (page) => page.locator('.wan-count').allInnerTexts();
    const [ca, cb] = [await mine(a), await mine(b)];
    const n = (t) => Number(t.match(/\d+/g).at(-1));
    expect(n(ca[0]) + n(ca[1])).toBe(3);
    expect(n(ca[0])).toBe(n(cb[1]));
  });

  await step('a full bloom, ranks and a deep find', async () => {
    const bloom = await dev(b, 'bloom');
    await add(b, bloom);
    await expect(b.getByText(/^FULL BLOOM!/).first()).toBeVisible();
    await shot('bloom', { only: 'b', settle: false });
    await expect(a.getByRole('heading', { name: /First Ripple|Turning Tide|Half Tide/ })).toBeVisible();
    const [deep] = await dev(a, 'deep', 1);
    await add(a, deep);
    await shot('rank-up');
  });

  await step('the words sheet groups by finder', async () => {
    await strip(a).click();
    const sheet = a.getByRole('dialog', { name: 'Words so far' });
    await expect(sheet.getByRole('heading', { name: pair.a.name })).toBeVisible();
    await expect(sheet.getByRole('heading', { name: pair.b.name })).toBeVisible();
    await expect(sheet.getByText(/Deep finds · 1/)).toBeVisible();
    await shot('words', { only: 'a' });
    await sheet.getByRole('radio', { name: 'A to Z' }).or(sheet.getByText('A to Z')).first().click();
    await shot('words-az', { only: 'a' });
    await a.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
  });

  await step('Soundings, by its own address', async () => {
    await goto(b, `${base}/soundings`);
    const sheet = b.getByRole('dialog', { name: 'Soundings' });
    await sheet.getByRole('button', { name: 'Take soundings' }).click();
    const summary = sheet.getByText(/still under/);
    await expect(summary).toBeVisible();
    const before = await summary.innerText();
    await shot('soundings', { only: 'b' });
    const [w] = await dev(a, 'words', 1);
    await add(a, w);
    await expect(summary).not.toHaveText(before);
    await sheet.getByRole('tab', { name: 'Two-letter starts' }).click();
    await shot('starts', { only: 'b' });
    await b.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
  });

  let budWord;
  await step('a bud shows two letters and a length, and opens with the word', async () => {
    budWord = (await dev(a, 'words', 40)).at(-1);
    await playable(a);
    await spell(a, budWord);
    await a.getByRole('button', { name: `Leave for ${pair.b.name}, 5 left` }).click();
    await a.getByRole('button', { name: 'Leave it' }).click();
    const label = `${budWord.slice(0, 2).toUpperCase()} · ${budWord.length}`;
    await expect(a.getByTestId('buds')).toContainText(`${label} for ${pair.b.name}`);
    await expect(b.getByTestId('buds')).toContainText(`${label} from ${pair.a.name}`);
    await expect(b.getByTestId('buds')).not.toContainText(budWord);
    await shot('bud');
    await add(a, budWord);
    await a.getByRole('button', { name: `Keep it for ${pair.b.name}` }).click();
    await expect(a.getByTestId('entry')).toContainText('tap letters');
    await add(b, budWord);
    await expect(b.getByText(new RegExp(`^A bud from ${pair.a.name}, opened|^FULL BLOOM`)).first()).toBeVisible();
    await expect(b.getByTestId('buds')).toHaveCount(0);
    await expect(a.getByTestId('buds')).toHaveCount(0);
  });

  await step('offline words wait, then join the list', async () => {
    allowErrors(...NOISE);
    await b.context().setOffline(true);
    await expect(b.getByText(/Offline: words wait here/)).toBeVisible({ timeout: 30_000 });
    const [w] = await dev(b, 'words', 1);
    await add(b, w);
    await expect(b.locator('.wan-chip[data-waiting]').first()).toContainText(w);
    await shot('offline', { only: 'b' });
    await b.context().setOffline(false);
    await expect(b.locator('.wan-chip[data-waiting]')).toHaveCount(0, { timeout: 40_000 });
    await strip(a).click();
    await expect(a.getByRole('dialog', { name: 'Words so far' }).getByText(w, { exact: true }).first()).toBeVisible();
    await a.keyboard.press('Escape');
    await a.getByRole('dialog', { name: 'Words so far' }).waitFor({ state: 'hidden' });
  });

  await step('a hand-over: B leaves, A plays on, B hears about it', async () => {
    await goto(b, '/');
    const more = await dev(a, 'words', 3);
    await addAll(a, more);
    await a.waitForTimeout(1500);
    await goto(b, base);
    await playable(b);
    await expect(b.getByText(new RegExp(`While you were out: ${pair.a.name} added 3 words`))).toBeVisible();
    await shot('while-out', { only: 'b' });
    const total = await strip(b).innerText();
    await reload(b);
    await playable(b);
    expect((await strip(b).innerText()).split('\n')[0]).toBe(total.split('\n')[0]);
  });

  await step('the day card (preview of the open day)', async () => {
    await goto(a, `${base}/day/nothing`);
    await expect(a.getByText('No ring for that day yet.')).toBeVisible();
    await goto(a, base);
    await playable(a);
    const key = await a.evaluate(() => window.__anemone.day());
    await goto(a, `${base}/day/${key}?preview=1`);
    await expect(a.getByTestId('day-card')).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText('with soundings')).toBeVisible();
    await expect(a.getByRole('heading', { name: 'The ones that stayed under' })).toBeVisible();
    await a.waitForTimeout(1200);
    await shot('day-card', { only: 'a' });
    await a.getByRole('heading', { name: 'The ones that stayed under' }).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot('day-card-below', { only: 'a' });
  });

  await step('the inbox: one rank item however many ranks A climbed', async () => {
    await goto(b, '/');
    await goto(a, base);
    await playable(a);
    // Everything but one word, so that the last one is B's to place.
    const rest = await dev(a, 'words', 100);
    await addAll(a, rest.slice(0, -1));
    await a.waitForTimeout(2500);
    await button(a, 'Back').click(); // leaving the ring is what sends the item
    await goto(b, '/inbox');
    await expect(b.getByText(/in the Anemone$/)).toHaveCount(1);
    await shot('inbox', { only: 'b' });
  });

  await step('the last word crowns the ring on both phones', async () => {
    await goto(a, base);
    await playable(a);
    await goto(b, base);
    await playable(b);
    const [last] = await dev(b, 'words', 1);
    await add(b, last);
    await expect(b.getByRole('heading', { name: 'King Tide' }).first()).toBeVisible();
    await expect(a.getByRole('heading', { name: 'King Tide' }).first()).toBeVisible();
    await shot('king-tide', { settle: false });
    await b.waitForTimeout(5000);
    await shot('crowned');
    const day = await a.evaluate(() => window.__anemone.day());
    await reload(a);
    await reload(b);
    for (const page of [a, b]) await expect(page.getByRole('heading', { name: 'King Tide' }).first()).toBeVisible();
    await a.waitForTimeout(2500);
    const { feed, reported } = await ledger(a, `d.${day}`);
    expect(feed.filter((k) => k.includes(`king:${day}`))).toHaveLength(1);
    expect(feed.filter((k) => k.includes(`bloom:${day}`))).toHaveLength(1);
    expect(reported).toEqual([{ finish: true, together: true }, { finish: true, together: true }]);
    await goto(b, '/inbox'); // B has seen the ring since, so its items have done their job
    await expect(b.getByRole('heading', { name: 'Bottle Post' })).toBeVisible();
    await b.waitForTimeout(2500);
    await expect(b.getByText(/in the Anemone$/)).toHaveCount(0);
  });
}
