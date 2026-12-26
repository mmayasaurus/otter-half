// Every ring that is not today's, on two phones: a made-for-you ring, a real turn of the day, its card, the archive, a
// replay; then narrow, wide, dark and still. Run: node scripts/play.mjs word-anemone --file src/features/word-anemone/e2e.rings.play.mjs
import { add, addAll, base, button, dev, moveRaft, noSideScroll, playable, setTheme, skipHowTo, strip } from './e2e.helpers.mjs';

export const timeout = 720;

export default async function ({ a, b, pair, shot, step, expect, goto, reload }) {
  await step('a full day for two: brimming, then crowned by the third word', async () => {
    await skipHowTo(a);
    await skipHowTo(b);
    await moveRaft(a, 'Pacific/Pago_Pago', -660); // 24 hours behind Tongatapu, where this Raft goes at the end
    await a.waitForTimeout(1500);
    await goto(a, base);
    await goto(b, base);
    await playable(a);
    await playable(b);
    // A fills the whole ring: the tide brims, and three words of B's crown it, deep finds too.
    const rare = await dev(b, 'deep', 3);
    if (rare.length < 3) {
      await addAll(b, await dev(b, 'words', 3 - rare.length));
      await expect(strip(a)).toContainText(new RegExp(`${3 - rare.length} words?`));
    }
    await addAll(a, await dev(a, 'words', 100));
    for (const page of [a, b]) await expect(page.getByRole('heading', { name: 'Spring Tide' })).toBeVisible();
    await expect(a.getByText(`Brimming. King Tide needs three words from ${pair.b.name}`, { exact: false })).toBeVisible();
    await expect(b.getByText(`${pair.a.name} filled the ring. Three words of yours crown it`, { exact: false })).toBeVisible();
    await shot('brimming');
    await addAll(b, rare);
    for (const page of [a, b]) await expect(page.getByRole('heading', { name: 'King Tide' }).first()).toBeVisible();
  });

  await step('the day turns: the old ring closes, its card and the archive open', async () => {
    const old = await a.evaluate(() => window.__anemone.day());
    const letters = await dev(a, 'letters');
    await moveRaft(b, 'Pacific/Tongatapu', 780);
    await expect(a.getByText("The tide went out on yesterday's ring.")).toBeVisible();
    await shot('rolled', { only: 'a' });
    await button(a, "Today's ring").click();
    await playable(a);
    expect(await dev(a, 'letters')).not.toBe(letters);
    await expect(a.getByText(/Yesterday closed at King Tide · nothing stayed under/)).toBeVisible();
    await shot('new-day', { only: 'a' });
    await a.getByRole('button', { name: 'See the card' }).click();
    await expect(a.getByText('Nothing stayed under. Every everyday word found.')).toBeVisible();
    await goto(a, `${base}/archive`);
    await expect(a.getByText('King Tide').first()).toBeVisible();
    await expect(a.locator('dl > div').filter({ hasText: 'Days we both played' })).toContainText('1'); // not the new day too
    await shot('archive', { only: 'a' });

    await goto(b, `${base}/replay/${old}`);
    await playable(b);
    expect(await dev(b, 'letters')).toBe(letters);
    const [w] = await dev(b, 'words', 1);
    await add(b, w);
    await expect(strip(b)).toContainText('1 word');
    await reload(b);
    await playable(b);
    await expect(strip(b)).toContainText('1 word');
    await button(b, 'More').click();
    await b.getByRole('menuitem', { name: "Show what's left" }).click();
    await button(b, "Show what's left").click();
    await expect(b.getByTestId('left-words')).toBeVisible();
    await shot('replay', { only: 'b' });
  });

  await step('a ring made for B, with a word no dictionary knows', async () => {
    await goto(a, `${base}/make`);
    const field = a.getByLabel('Your secret word');
    await field.fill('robin');
    await expect(a.getByText('5 different letters so far. A ring needs exactly 7.').first()).toBeVisible();
    await field.fill('Bridgeta');
    await expect(a.getByText('8 different letters: one too many.').first()).toBeVisible();
    await field.fill('Bramblik');
    await expect(a.getByText(/everyday words hide in this ring/).first()).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText("Not in our dictionary, which is fine: it's your word.")).toBeVisible();
    await a.getByLabel('Note').fill('The name of our imaginary boat.');
    await shot('make', { only: 'a' });
    await a.getByRole('button', { name: 'Send the ring' }).click();
    await expect(a.getByText(`${pair.b.name} will find it on their Anemone.`)).toBeVisible();

    await goto(b, base);
    await expect(b.getByText(`${pair.a.name} made you a ring`).first()).toBeVisible();
    await shot('gift-banner', { only: 'b' });
    await button(b, 'Open').click();
    await playable(b);
    await expect(b.getByTestId('gift-ribbon')).toContainText('secret bloom: 8 letters');
    await button(b, 'More').click();
    await b.getByRole('menuitem', { name: 'A little help' }).click();
    await b.getByRole('button', { name: 'Show it' }).click();
    await expect(b.getByText('The secret starts with B.')).toBeVisible();
    const [plain] = await dev(b, 'words', 1);
    await add(b, plain);
    await goto(a, `${base}/archive?tab=gifts`);
    await expect(a.getByText(/1 word in/)).toBeVisible();
    await shot('gift-list', { only: 'a' });
    await a.getByText(`A ring for ${pair.b.name}`).first().click();
    await expect(a.getByText(`${pair.b.name} is 1 word in and hasn't found your bloom yet.`)).toBeVisible();
    await add(b, 'bramblik');
    await expect(b.getByTestId('gift-note')).toContainText(`${pair.a.name}'s word was BRAMBLIK.`);
    await expect(b.getByTestId('gift-note')).toContainText('The name of our imaginary boat.', { timeout: 30_000 });
    await shot('gift-solved', { only: 'b' });
    await expect(a.getByText(`${pair.b.name} found it.`)).toBeVisible();
    await shot('maker', { only: 'a' });
  });

  await step('narrow and wide, dark, still', async () => {
    await b.setViewportSize({ width: 360, height: 740 });
    await a.setViewportSize({ width: 430, height: 932 });
    await setTheme(b, 'dark');
    await b.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await goto(b, base);
    await goto(a, base);
    await playable(a);
    await playable(b);
    await addAll(b, await dev(b, 'words', 3));
    await add(b, await dev(b, 'bloom'));
    await shot('sizes', { settle: false });
    await b.waitForTimeout(800);
    await shot('sizes');
    for (const page of [a, b]) expect(await noSideScroll(page)).toBe(true);
    for (const [name, path] of [['soundings', '/soundings'], ['archive', '/archive'], ['gifts', '/archive?tab=gifts'], ['make', '/make']]) {
      await goto(b, base + path);
      await b.waitForTimeout(1500);
      expect(await noSideScroll(b)).toBe(true);
      await shot(name, { only: 'b' });
    }
    await goto(b, '/');
    await b.waitForTimeout(1500);
    await shot('home', { only: 'b' });
  });
}
