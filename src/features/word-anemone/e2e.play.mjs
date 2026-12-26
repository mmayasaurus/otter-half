// Anemone, two phones: one ring, live finds, a double claim, offline words, buds, Soundings, a made-for-you ring.
export const timeout = 720;

const REACH = 'button[aria-label$=", petal"], button[aria-label$=", heart letter"]';
/** The petals sway for ever, so the usual wait for a button to hold still would never end: hence `force`. */
const spell = async (page, word) => {
  for (const ch of word.toUpperCase()) {
    await page.locator(`button[aria-label="${ch}, petal"], button[aria-label="${ch}, heart letter"]`).click({ force: true });
  }
};
const add = async (page, word) => {
  await spell(page, word);
  await page.getByTestId('add').click();
};
const dev = (page, fn, arg) => page.evaluate(([f, a]) => window.__anemone[f](a), [fn, arg]);
const ready = (page) => page.waitForFunction(() => (window.__anemone?.words(1).length ?? 0) > 0, null, { timeout: 60_000 });
const strip = (page) => page.getByTestId('found-strip');
/** The first-visit sheet opens by itself once. */
const skipHowTo = async (page) => {
  const sheet = page.getByRole('dialog', { name: 'How to play' });
  await sheet.waitFor();
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
};

const ALL_NOISE = [/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to load resource/];
/** Moves the whole Raft to another time zone: the only honest way to turn a day in a test. */
const moveRaft = (page, zone, offsetMin) =>
  page.evaluate(async ([z, o]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.set('word-duo-kit.config', 'day', { v: 1, zone: z, offsetMin: o, rolloverHour: 4 });
  }, [zone, offsetMin]);
/** What the feed holds about the Anemone, and which results each member has reported. */
const ledger = (page, ringKey) =>
  page.evaluate(async (key) => {
    const { db, now } = await import('/src/core/sdk/index.ts');
    const month = new Date(now()).toISOString().slice(0, 7);
    const feed = (await db.fetch(`core.activity.${month}`)).filter((d) => d.data.feature === 'word-anemone').map((d) => d.data.key).sort();
    const reported = (await db.fetch('word-anemone.me')).filter((d) => d.data.ring === key).map((d) => d.data.reported ?? null);
    return { feed, reported };
  }, ringKey);
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const setTheme = (page, theme) => page.evaluate((t) => localStorage.setItem('oh.pref.theme', JSON.stringify(t)), theme);

/** node scripts/play.mjs word-anemone --unpaired */
async function alone({ a, shot, step, expect, open, goto }) {
  await step('alone: the ring plays, and nothing asks for a partner', async () => {
    await open(a);
    await skipHowTo(a);
    await ready(a);
    await expect(a.getByRole('button', { name: /^Leave for/ })).toHaveCount(0);
    for (const w of await dev(a, 'words', 100)) await add(a, w);
    await expect(a.getByRole('heading', { name: 'Spring Tide' })).toBeVisible();
    await expect(a.getByText('King Tide takes two otters.')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('solo-full', { fullPage: true });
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

async function together({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors }) {
  const base = '/f/word-anemone';

  await step('the same ring on both phones, and how to play once', async () => {
    await goto(a, '/');
    await goto(b, '/');
    await moveRaft(a, 'Pacific/Pago_Pago', -660); // 24 hours behind Tongatapu, where this Raft goes at the end
    await open(a);
    await a.getByRole('dialog', { name: 'How to play' }).waitFor({ timeout: 60_000 });
    await shot('01-how-to', { only: 'a' });
    await skipHowTo(a);
    await ready(a);
    await open(b);
    await skipHowTo(b);
    await ready(b);
    const letters = await dev(a, 'letters');
    expect(letters).toHaveLength(7);
    expect(await dev(b, 'letters')).toBe(letters);
    await expect(a.locator(REACH)).toHaveCount(7);
    await expect(a.getByText('Nothing in the net yet. Feed it a word.')).toBeVisible();
    await shot('02-empty');
  });

  await step('typing: sway, delete, too short, no heart', async () => {
    const order = () => a.locator('button[aria-label$=", petal"]').allTextContents();
    const before = await order();
    await a.getByRole('button', { name: 'Sway' }).click();
    const after = await order();
    expect(after).not.toEqual(before);
    expect([...after].sort()).toEqual([...before].sort());
    const [heart, ...petals] = await dev(a, 'letters');
    await a.waitForTimeout(600); // the swirl
    await add(a, petals[0] + petals[1]);
    await expect(a.getByText('Anemone words need 4 letters.')).toBeVisible();
    await a.getByRole('button', { name: 'Delete' }).click();
    await expect(a.getByTestId('entry')).toHaveText(new RegExp(petals[0], 'i'));
    await a.getByRole('button', { name: 'Delete' }).click({ delay: 700 });
    await expect(a.getByTestId('entry')).toContainText('tap letters');
    await add(a, petals.slice(0, 4).join(''));
    await expect(a.getByText(`Every word needs the heart letter, ${heart.toUpperCase()}.`)).toBeVisible();
    await a.getByRole('button', { name: 'Delete' }).click({ delay: 700 });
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
    await expect(b.getByText(`${pair.a.name} already found that one.`)).toBeVisible();
    await b.getByRole('button', { name: 'Delete' }).click({ delay: 700 });
    await shot('03-two-words');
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
    await b.waitForTimeout(350);
    await shot('04-bloom', { only: 'b', settle: false });
    await expect(b.getByText(/FULL BLOOM!/).first()).toBeVisible();
    await expect(a.getByRole('heading', { name: /First Ripple|Turning Tide|Half Tide/ })).toBeVisible();
    const deep = await dev(a, 'deep');
    if (deep) await add(a, deep);
    await shot('05-rank-up');
  });

  await step('the words sheet groups by finder', async () => {
    await strip(a).click();
    const sheet = a.getByRole('dialog', { name: 'Words so far' });
    await expect(sheet.getByRole('heading', { name: pair.a.name })).toBeVisible();
    await expect(sheet.getByRole('heading', { name: pair.b.name })).toBeVisible();
    await expect(sheet.getByText(/Deep finds · 1/)).toBeVisible();
    await shot('06-words', { only: 'a' });
    await sheet.getByRole('radio', { name: 'A to Z' }).or(sheet.getByText('A to Z')).first().click();
    await shot('07-words-az', { only: 'a' });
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
    await shot('08-soundings', { only: 'b' });
    const [w] = await dev(a, 'words', 1);
    await add(a, w);
    await expect(summary).not.toHaveText(before);
    await sheet.getByRole('tab', { name: 'Two-letter starts' }).click();
    await shot('09-starts', { only: 'b' });
    await b.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
  });

  let budWord;
  await step('a bud shows two letters and a length, and opens with the word', async () => {
    budWord = (await dev(a, 'words', 40)).at(-1);
    await ready(a);
    await spell(a, budWord);
    await a.getByRole('button', { name: `Leave for ${pair.b.name}, 5 left` }).click();
    await a.getByRole('button', { name: 'Leave it' }).click();
    const label = `${budWord.slice(0, 2).toUpperCase()} · ${budWord.length}`;
    await expect(a.getByTestId('buds')).toContainText(`${label} for ${pair.b.name}`);
    await expect(b.getByTestId('buds')).toContainText(`${label} from ${pair.a.name}`);
    await expect(b.getByTestId('buds')).not.toContainText(budWord);
    await shot('10-bud');
    await add(a, budWord);
    await a.getByRole('button', { name: `Keep it for ${pair.b.name}` }).click();
    await expect(a.getByTestId('entry')).toContainText('tap letters');
    await add(b, budWord);
    await expect(b.getByText(new RegExp(`A bud from ${pair.a.name}, opened|FULL BLOOM`)).first()).toBeVisible();
    await expect(b.getByTestId('buds')).toHaveCount(0);
    await expect(a.getByTestId('buds')).toHaveCount(0);
  });

  await step('offline words wait, then join the list', async () => {
    allowErrors(...ALL_NOISE);
    await b.context().setOffline(true);
    await expect(b.getByText(/Offline: words wait here/)).toBeVisible({ timeout: 30_000 });
    const [w] = await dev(b, 'words', 1);
    await add(b, w);
    await expect(b.locator('.wan-chip[data-waiting]').first()).toContainText(w);
    await shot('11-offline', { only: 'b' });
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
    for (const w of more) await add(a, w);
    await a.waitForTimeout(1500);
    await open(b);
    await ready(b);
    await expect(b.getByText(new RegExp(`While you were out: ${pair.a.name} added 3 words`))).toBeVisible();
    await shot('12-while-out', { only: 'b' });
    const total = await strip(b).innerText();
    await reload(b);
    await ready(b);
    expect((await strip(b).innerText()).split('\n')[0]).toBe(total.split('\n')[0]);
  });

  await step('the day card (preview of the open day)', async () => {
    await goto(a, `${base}/day/nothing`);
    await expect(a.getByText('No ring for that day yet.')).toBeVisible();
    await goto(a, base);
    await ready(a);
    const key = await a.evaluate(() => window.__anemone.day());
    await goto(a, `${base}/day/${key}?preview=1`);
    await expect(a.getByTestId('day-card')).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText('with soundings')).toBeVisible();
    await expect(a.getByRole('heading', { name: 'The ones that stayed under' })).toBeVisible();
    await a.waitForTimeout(1200);
    await shot('13-day-card', { only: 'a', fullPage: true });
  });

  await step('a ring made for B, with a word no dictionary knows', async () => {
    await goto(a, `${base}/make`);
    const field = a.getByLabel('Your secret word');
    await field.fill('robin');
    await expect(a.getByText('5 different letters so far. A ring needs exactly 7.')).toBeVisible();
    await field.fill('Bridgeta');
    await expect(a.getByText('8 different letters: one too many.')).toBeVisible();
    await field.fill('Lindarae');
    await expect(a.getByText(/everyday words hide in this ring/)).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText("Not in our dictionary, which is fine: it's your word.")).toBeVisible();
    await a.getByLabel('Note').fill('The name of our imaginary boat.');
    await shot('14-make', { only: 'a' });
    await a.getByRole('button', { name: 'Send the ring' }).click();
    await expect(a.getByText(`${pair.b.name} will find it on their Anemone.`)).toBeVisible();

    await goto(b, base);
    await expect(b.getByText(`${pair.a.name} made you a ring`).first()).toBeVisible();
    await shot('15-gift-banner', { only: 'b' });
    await b.getByRole('button', { name: 'Open', exact: true }).click();
    await ready(b);
    await expect(b.getByTestId('gift-ribbon')).toContainText('secret bloom: 8 letters');
    await b.getByRole('button', { name: 'More' }).click();
    await b.getByRole('menuitem', { name: 'A little help' }).click();
    await b.getByRole('button', { name: 'Show it' }).click();
    await expect(b.getByText('The secret starts with L.')).toBeVisible();
    await add(b, 'lindarae');
    await expect(b.getByTestId('gift-note')).toContainText(`${pair.a.name}'s word was LINDARAE.`);
    await expect(b.getByTestId('gift-note')).toContainText('The name of our imaginary boat.', { timeout: 30_000 });
    await shot('16-gift-solved', { only: 'b' });
    await goto(a, `${base}/archive?tab=gifts`);
    await a.getByText(`A ring for ${pair.b.name}`).first().click();
    await expect(a.getByText(`${pair.b.name} found it.`)).toBeVisible();
    await shot('17-maker', { only: 'a' });
  });

  await step('the inbox: at most one rank item, and it is gone once B looks', async () => {
    await goto(b, '/');
    await goto(a, base);
    await ready(a);
    // Everything but one word, so that the last one is B's to place.
    const rest = await dev(a, 'words', 100);
    for (const w of rest.slice(0, -1)) await add(a, w);
    await a.waitForTimeout(2500);
    await goto(a, '/');
    await goto(b, '/inbox');
    await expect(b.getByText(/in the Anemone$/)).toHaveCount(1);
    await shot('18-inbox', { only: 'b' });
  });

  await step('the last word crowns the ring on both phones', async () => {
    await goto(a, base);
    await ready(a);
    await goto(b, base);
    await ready(b);
    const [last] = await dev(b, 'words', 1);
    await add(b, last);
    await expect(b.getByRole('heading', { name: 'King Tide' }).first()).toBeVisible();
    await expect(a.getByRole('heading', { name: 'King Tide' }).first()).toBeVisible();
    await shot('19-king-tide', { settle: false });
    await b.waitForTimeout(5000);
    await shot('20-crowned', { fullPage: true });
    const day = await a.evaluate(() => window.__anemone.day());
    await reload(a);
    await reload(b);
    await ready(a);
    await ready(b);
    await a.waitForTimeout(2500);
    const { feed, reported } = await ledger(a, `d.${day}`);
    expect(feed.filter((k) => k.includes(`king:${day}`))).toHaveLength(1);
    expect(feed.filter((k) => k.includes(`bloom:${day}`))).toHaveLength(1);
    expect(feed.filter((k) => k.includes('gift:'))).toHaveLength(1);
    expect(reported).toEqual([{ finish: true, together: true }, { finish: true, together: true }]);
  });

  await step('the day turns: the old ring closes, its card and the archive open', async () => {
    const old = await a.evaluate(() => window.__anemone.day());
    const letters = await dev(a, 'letters');
    await moveRaft(b, 'Pacific/Tongatapu', 780);
    await expect(a.getByText("The tide went out on yesterday's ring.")).toBeVisible();
    await shot('21-rolled', { only: 'a' });
    await a.getByRole('button', { name: "Today's ring" }).click();
    await ready(a);
    expect(await dev(a, 'letters')).not.toBe(letters);
    await expect(a.getByText(/Yesterday closed at King Tide · nothing stayed under/)).toBeVisible();
    await shot('22-new-day', { only: 'a' });
    await a.getByRole('button', { name: 'See the card' }).click();
    await expect(a.getByText('Nothing stayed under. Every everyday word found.')).toBeVisible();
    await goto(a, `${base}/archive`);
    await expect(a.getByText('King Tide').first()).toBeVisible();
    await shot('23-archive', { only: 'a' });

    await goto(b, `${base}/replay/${old}`);
    await ready(b);
    expect(await dev(b, 'letters')).toBe(letters);
    const [w] = await dev(b, 'words', 1);
    await add(b, w);
    await expect(strip(b)).toContainText('1 word');
    await reload(b);
    await ready(b);
    await expect(strip(b)).toContainText('1 word');
    await b.getByRole('button', { name: 'More' }).click();
    await b.getByRole('menuitem', { name: "Show what's left" }).click();
    await b.getByRole('button', { name: "Show what's left" }).click();
    await expect(b.getByTestId('left-words')).toBeVisible();
    await shot('24-replay', { only: 'b', fullPage: true });
  });

  await step('narrow and wide, dark, still', async () => {
    await b.setViewportSize({ width: 360, height: 740 });
    await a.setViewportSize({ width: 430, height: 932 });
    await setTheme(b, 'dark');
    await b.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await goto(b, base);
    await goto(a, base);
    await ready(a);
    await ready(b);
    for (const w of (await dev(b, 'words', 3))) await add(b, w);
    await add(b, await dev(b, 'bloom'));
    await shot('25-sizes', { settle: false });
    await b.waitForTimeout(800);
    await shot('26-sizes');
    for (const page of [a, b]) expect(await noSideScroll(page)).toBe(true);
    for (const [name, path] of [['27-soundings', '/soundings'], ['28-archive', '/archive'], ['29-gifts', '/archive?tab=gifts'], ['30-make', '/make']]) {
      await goto(b, base + path);
      await b.waitForTimeout(1500);
      expect(await noSideScroll(b)).toBe(true);
      await shot(name, { only: 'b' });
    }
    await goto(b, '/');
    await b.waitForTimeout(1500);
    await shot('31-home', { only: 'b', fullPage: true });
  });
}
