// Two phones on the kit's bench page: one deal for both, swaps, holds, consent, a quiet mute, a written question,
// "not for us" and an offline phone (checklist items 14 to 18 of the spec); then the gallery for the one-phone Dive and
// large text.
export const route = '/src/kits/us-prompt-kit/dev/demo.html?bench=main';
export const timeout = 480;
const gallery = '/src/kits/us-prompt-kit/dev/demo.html';

const textOf = (page) => page.getByTestId('text').textContent();
const idOf = (page) => page.getByTestId('id').textContent();
const tap = (page, name) => page.getByRole('button', { name, exact: true }).click();
const mode = (page, name) => page.getByRole('radio', { name, exact: true }).click();
const swapButton = (page) => page.getByRole('button', { name: 'Swap this question' });

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  const phones = [a, b];
  const ready = (page) => expect(page.getByTestId('status')).toHaveText('ready', { timeout: 20_000 });
  const open = async (page) => {
    await tap(page, 'Open slot');
    await ready(page);
  };
  const same = async () => {
    await expect.poll(async () => (await idOf(a)) !== '' && (await idOf(a)) === (await idOf(b)), { timeout: 10_000 }).toBe(true);
    return idOf(a);
  };
  const nextSlot = (page) => tap(page, 'Next slot');
  const setMenu = async (page, topic, item) => {
    await page.getByRole('button', { name: `More for ${topic}` }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };

  await step('both open the same daily slot at the same moment: the same card', async () => {
    await Promise.all(phones.map(open));
    await same();
    await expect(a.locator('.pk-text')).toBeVisible();
    await shot('same-card');
  });

  await step('A swaps; B follows, and nothing says who did it', async () => {
    const before = await idOf(a);
    await swapButton(a).click();
    await expect.poll(() => idOf(a)).not.toBe(before);
    expect(await same()).not.toBe(before);
    await expect(b.getByText(/swapped/i)).toHaveCount(0);
  });

  await step('B holds the card; the swap button leaves both phones; a reload changes nothing', async () => {
    const card = await idOf(a);
    await tap(b, 'Hold');
    for (const page of phones) await expect(swapButton(page)).toHaveCount(0);
    await reload(a);
    await open(a);
    expect(await idOf(a)).toBe(card);
    await expect(swapButton(a)).toHaveCount(0);
  });

  await step('A turns the dial to Swim, B stays at Wade: both are at Wade together', async () => {
    for (const page of phones) await tap(page, 'Settings');
    await a.locator('.pk-stop[data-depth="3"]').click();
    for (const page of phones) await expect(page.getByText("Together you're at: Wade")).toBeVisible();
    await shot('dial');
  });

  await step('B quietly mutes Home; a Home card that A deals never appears on B, and both end on one replacement', async () => {
    await setMenu(b, 'Home', 'Mute quietly');
    await expect(b.getByText('muted (only you can see this)')).toBeVisible();
    await tap(b, 'Settings');
    await mode(a, 'home');
    await open(a);
    const home = await textOf(a);
    await expect(a.getByText('topics [home]')).toBeVisible();
    // write down every question B's page ever contains
    await b.evaluate(() => {
      window.seenTexts = [];
      new MutationObserver(() => window.seenTexts.push(document.body.textContent)).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await mode(b, 'home');
    await tap(b, 'Open slot');
    await expect(b.getByTestId('status')).toHaveText(/ready|empty/, { timeout: 20_000 });
    await same();
    expect(await b.evaluate((t) => window.seenTexts.some((s) => s.includes(t)), home)).toBe(false);
    expect(await textOf(a)).not.toBe(home);
    await expect(a.getByText(/muted/i)).toHaveCount(0);
    await shot('after-mute');
  });

  await step('A writes a question: B sees a count, never the words; on its day it is dealt with the ribbon', async () => {
    const words = 'Which song should play when we walk into a room?';
    await a.getByRole('button', { name: 'Write one' }).click();
    await a.getByRole('textbox', { name: 'Your question' }).fill(words);
    await shot('composer');
    await tap(a, 'Tuck it into the tide');
    await expect(a.getByText('Waiting', { exact: true })).toBeVisible();
    await tap(b, 'Settings');
    await expect(b.getByText(/1 question from .+ is waiting/)).toBeVisible();
    await expect(b.getByText(words)).toHaveCount(0);
    for (const page of phones) await mode(page, 'custom');
    await open(b);
    await open(a);
    await same();
    await expect(b.locator('.pk-text')).toHaveText(words);
    await expect(b.getByText(/^A question from /)).toBeVisible();
    await expect(a.getByText(/^Asked /)).toBeVisible();
    await shot('written');
  });

  await step('"Not for us" swaps the card on both phones; bringing it back restores it', async () => {
    for (const page of phones) {
      await mode(page, 'today');
      await nextSlot(page);
    }
    await open(a);
    await open(b);
    const gone = await same();
    await a.getByRole('button', { name: 'More for this question' }).click();
    await a.getByRole('menuitem', { name: 'Not for us' }).click();
    await expect.poll(() => idOf(a)).not.toBe(gone);
    expect(await same()).not.toBe(gone);
    await b.getByRole('button', { name: /^Bring back/ }).click();
    await expect(a.getByText('Nothing here. Every card is still in the deck.')).toBeVisible();
  });

  await step('a Dive needs both; then both phones hold the same session, and either can surface', async () => {
    const session = (page) => page.getByTestId('session').textContent();
    const depths = async (page) => (await session(page)).split(' ').map((c) => Number(c[0]));
    const pact = (page) => page.getByRole('switch', { name: "I'm up for a Dive tonight" });
    for (const page of phones) await mode(page, 'dive');
    await pact(a).click();
    await expect(pact(a)).toBeChecked();
    await expect(a.getByText("Tonight's depth:")).toContainText('Wade');
    await expect(b.getByText("Tonight's depth:")).toContainText('Wade');
    await expect(pact(b)).not.toBeChecked();
    await pact(b).click();
    for (const page of phones) await expect(page.getByText("Tonight's depth:")).toContainText('Dive');
    await shot('dive-pact');
    await tap(b, 'Open slot');                       // the reading phone waits for the dealing one
    await expect(b.getByTestId('status')).toHaveText('idle', { timeout: 20_000 });
    await open(a);
    await ready(b);
    expect(await session(b)).toBe(await session(a));
    expect(await depths(a)).toEqual([1, 2, 2, 3, 3, 4, expect.any(Number)]);
    await tap(b, 'Surface');
    for (const page of phones) await expect.poll(async () => Math.max(...await depths(page)), { timeout: 10_000 }).toBeLessThanOrEqual(2);
    await expect.poll(async () => (await session(a)) === (await session(b)), { timeout: 10_000 }).toBe(true);
    for (const page of phones) await mode(page, 'today');
  });

  await step('offline, A opens a new slot, swaps and writes a question; back online both agree', async () => {
    for (const page of phones) await nextSlot(page);
    await a.context().setOffline(true);
    await open(a);
    const first = await idOf(a);
    await swapButton(a).click();
    await expect.poll(() => idOf(a)).not.toBe(first);
    const mine = await idOf(a);
    await a.getByRole('button', { name: 'Write one' }).click();
    await a.getByRole('textbox', { name: 'Your question' }).fill('What should we name the next houseplant?');
    await tap(a, 'Tuck it into the tide');
    await a.context().setOffline(false);
    await expect(b.getByText(/1 question from .+ is waiting/)).toBeVisible({ timeout: 40_000 });
    await open(b);
    expect(await same()).toBe(mine);
    // two questions in one day are still one gift in B's inbox
    const gifts = await b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.load('core.inbox');
      return db.list('core.inbox').filter((d) => d.data.key?.startsWith('us-prompt-kit:custom:')).map((d) => [d.data.kind, d.data.title]);
    });
    expect(gifts).toHaveLength(1);
    expect(gifts[0][0]).toBe('gift');
    expect(gifts[0][1]).toMatch(/tucked a question into the tide for you$/);
    await shot('after-offline');
  });

  await step('A swaps offline a card that B has just answered: the answered card stays, also after B takes it back', async () => {
    for (const page of phones) await nextSlot(page);
    await open(a);
    await open(b);
    const card = await same();
    await a.context().setOffline(true);
    await tap(b, 'Hold');
    await expect(swapButton(b)).toHaveCount(0);
    await swapButton(a).click();                     // A cannot know yet
    await expect.poll(() => idOf(a)).not.toBe(card);
    await a.context().setOffline(false);
    await expect.poll(() => idOf(a), { timeout: 40_000 }).toBe(card);
    await expect(swapButton(a)).toHaveCount(0);
    await tap(b, 'Release');
    for (const page of phones) {
      await expect(swapButton(page)).toBeVisible();
      expect(await idOf(page)).toBe(card);
    }
    await swapButton(b).click();
    await expect.poll(() => idOf(b)).not.toBe(card);
    await same();
  });

  await step('on one phone, two people hold their names at the same time and both count', async () => {
    await goto(a, `${gallery}?part=Consent`);
    const names = a.locator('.pk-hold');
    await names.first().scrollIntoViewIfNeeded();
    const fingers = [];
    for (const id of [0, 1]) {
      const r = await names.nth(id).boundingBox();
      fingers.push({ x: r.x + r.width / 2, y: r.y + r.height / 2, id });
    }
    const touch = await a.context().newCDPSession(a);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fingers[0]] });
    await a.waitForTimeout(150);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers });
    await expect(a.getByText('You both chose a Dive')).toBeVisible();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(a.locator('.pk-dusk')).toHaveCount(0, { timeout: 10_000 });
    await shot('one-phone-dive', { only: 'a' });
  });

  await step('text at 200% stays inside its card and whole on every part of the gallery', async () => {
    for (const part of ['Consent', 'Cards', 'Answers', 'Side by side', 'Writing', 'No card']) {
      await goto(b, `${gallery}?part=${encodeURIComponent(part)}&text=200`);
      await expect(b.getByRole('heading', { name: part, exact: true })).toBeVisible();
      const outside = await b.evaluate(() => [...document.querySelectorAll('#root *')].filter((e) => {
        if (e.closest('svg, .oh-sr, .pk-hidden-input, .pk-line')) return false;
        const edge = Math.min(innerWidth, e.closest('.oh-card')?.getBoundingClientRect().right ?? innerWidth);
        const cut = getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1;
        return cut || e.getBoundingClientRect().right > edge + 1;
      }).map((e) => `${e.tagName}.${e.className} ${e.textContent.slice(0, 20)}`));
      expect(outside, part).toEqual([]);
      if (part === 'Consent' || part === 'Cards') await shot(`large-text-${part.toLowerCase()}`, { only: 'b' });
    }
  });
}
