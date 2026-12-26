// Two phones: a private page nobody learns about, one that is shown, answered and taken back, and a week of Good Tides.
export const timeout = 720;

const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
/** What the server gives this phone, straight from the SDK the app itself uses. */
const docs = (page, coll) => page.evaluate(async (name) => {
  const { db } = await import('/src/core/sdk/index.ts');
  return (await db.fetch(name)).map((d) => ({ id: d.id, by: d.createdBy, private: d.private, locked: d.locked, data: d.data }));
}, coll);
const inMonth = async (page, prefix) => {
  const month = await page.evaluate(async () => (await import('/src/core/services/index.ts')).day.today().slice(0, 7));
  return docs(page, `${prefix}.${month}`);
};
const pagesOf = (page) => inMonth(page, 'pet-journal.pages');
const careOf = async (page) => (await inMonth(page, 'pet-cove-kit.care')).filter((d) => d.data?.source === 'pet-journal').map((d) => d.data);
/** Pearls this module has paid out. The Cove kit pays one of its own when both of us looked after ourselves on one day. */
const pearls = async (page) => (await inMonth(page, 'core.ledger')).filter((d) => d.data.feature === 'pet-journal').reduce((sum, d) => sum + d.data.pearls, 0);
/** Every synced document of this module that reached this phone's own cache. */
const cached = (page) => page.evaluate(async () => {
  const [{ db }, { day }] = await Promise.all([import('/src/core/sdk/index.ts'), import('/src/core/services/index.ts')]);
  const month = day.today().slice(0, 7);
  return ['shown', 'replies', 'rounds', 'prefs', `pages.${month}`].flatMap((c) => db.list(`pet-journal.${c}`).map((d) => `${c}/${d.id}`));
});
const cutOff = (page) => page.evaluate(() => [...document.querySelectorAll('main *')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && getComputedStyle(el).overflowX === 'hidden' && el.closest('article, ul')).map((el) => el.className).slice(0, 3));

export default async function ({ a, b, pair, shot, step, expect, goto, reload, allowErrors }) {
  const slow = { timeout: 30_000 };
  const A = pair.a.name;
  const B = pair.b.name;
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const LINE = 'The lamp nobody else noticed';
  let asked = '';
  let pageId = '';

  await step('A opens Reed Notes for the first time', async () => {
    await expect(a.getByText('Your pages stay on your side unless you hand one over.')).toBeVisible();
    await expect(a.getByText(`Once a week: three good things, one of them about ${B}.`)).toBeVisible();
    await expect(a.getByRole('heading', { name: /^A question for the (morning|afternoon|evening)$/ })).toBeVisible();
    await a.waitForTimeout(900);
    await shot('home-first', { only: 'a' });
    expect(await noSideScroll(a)).toBe(true);
    await a.getByRole('heading', { name: 'Shelves' }).scrollIntoViewIfNeeded();
    await shot('home-shelves', { only: 'a' });
  });

  await step('A picks a question from a shelf and writes one line', async () => {
    await a.getByRole('button', { name: /^Sun on the Water/ }).tap();
    await a.waitForTimeout(500);
    await shot('shelf', { only: 'a' });
    await a.locator('.oh-row__title').nth(1).tap();
    asked = await a.locator('main h2').first().innerText();
    await expect(button(a, 'Press the page')).toBeDisabled();
    await a.getByRole('textbox').first().fill(LINE);
    await button(a, 'Tags').tap();
    await a.getByRole('group', { name: 'Tags' }).getByRole('button').first().tap();
    await a.waitForTimeout(700);
    await shot('write', { only: 'a' });
    expect(await noSideScroll(a)).toBe(true);
  });

  await step('A reloads in the middle: the draft is still there', async () => {
    await reload(a);
    await expect(a.getByRole('textbox').first()).toHaveValue(LINE);
    await goto(a, '/f/pet-journal');
    await expect(a.getByText('A page you started')).toBeVisible();
    await button(a, 'Carry on').tap();
    await expect(a.getByRole('textbox').first()).toHaveValue(LINE);
  });

  await step('A presses the page: a reed grows and Warmth arrives', async () => {
    await button(a, 'Press the page').tap();
    await expect(a.getByRole('heading', { name: 'Pressed' })).toBeVisible();
    await shot('pressing', { only: 'a' });
    await expect(a.getByText(/\+\d+ Warmth/).first()).toBeVisible();
    await expect(a.getByText('Only you. Not even a ripple.')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('pressed', { only: 'a' });
    const [page] = await pagesOf(a);
    pageId = page.id;
    expect(page.private).toBe(true);
    expect(page.data.lines[0]).toBe(LINE);
    await expect.poll(async () => (await careOf(a)).length, slow).toBe(1);
    const [care] = await careOf(a);
    expect([care.kind, care.share, care.refId]).toEqual(['reflection', 'me', pageId]);
  });

  await step("B's phone learned nothing", async () => {
    await goto(b, '/f/pet-journal');
    await expect(b.getByText('Your pages stay on your side unless you hand one over.')).toBeVisible();
    await expect(b.getByText('Left for you')).toHaveCount(0);
    expect(await cached(b)).toEqual([]);
    expect(await pagesOf(b)).toEqual([]);
    expect(await docs(b, 'pet-journal.shown')).toEqual([]);
    expect(await careOf(b)).toEqual([]);
  });

  await step('Done walks back Home; the page is in the reed bed', async () => {
    await button(a, 'Done').tap();
    await expect(a.getByRole('heading', { name: 'Shelves' })).toBeVisible();
    await expect(a.getByText('A page you started')).toHaveCount(0);
    await button(a, 'The reed bed').tap();
    await a.getByRole('button', { name: /, one page$/ }).waitFor();
    await a.waitForTimeout(500);
    await shot('bed-calendar', { only: 'a' });
    await a.getByRole('button', { name: /, one page$/ }).tap();
    await a.waitForTimeout(400);
    await shot('bed-day', { only: 'a' });
    await a.getByRole('dialog').getByRole('button', { name: new RegExp(asked.slice(0, 18).replace(/[?.*+()]/g, '.')) }).tap();
    await expect(a.getByText(LINE)).toBeVisible();
  });

  await step('A looks at what B will see, and shows it', async () => {
    await a.getByRole('radio', { name: 'Shown' }).tap();
    const sheet = a.getByRole('dialog');
    await expect(sheet.getByText('Tags and the time of day stay with you.')).toBeVisible();
    await expect(sheet.getByRole('list', { name: 'Tags' })).toHaveCount(0);
    await expect(sheet.getByText(LINE)).toBeVisible();
    await a.waitForTimeout(400);
    await shot('preview', { only: 'a' });
    await button(sheet, 'Keep it to myself').tap();
    await expect(a.getByRole('radio', { name: 'Just me' })).toBeChecked();
    expect(await docs(b, 'pet-journal.shown')).toEqual([]);
    await a.getByRole('radio', { name: 'Shown' }).tap();
    await button(sheet, 'Show it').tap();
    await expect(a.getByText(`Shown to ${B}. You can take it back whenever you like.`)).toBeVisible();
  });

  await step('B finds it under Left for you, with only what A agreed to', async () => {
    await expect(b.getByText(`A page from ${A}`)).toBeVisible();
    const [copy] = await docs(b, 'pet-journal.shown');
    for (const key of ['tags', 'at', 'careId', 'kept', 'editedAt']) expect(Object.keys(copy.data)).not.toContain(key);
    expect(await pagesOf(b)).toEqual([]);
    await b.getByText(`A page from ${A}`).scrollIntoViewIfNeeded();
    await shot('left-for-you', { only: 'b' });
    await b.getByText(`A page from ${A}`).tap();
    await expect(b.getByText(LINE)).toBeVisible();
    await b.waitForTimeout(400);
    await shot('partner-page', { only: 'b' });
  });

  await step('B sends a cheer and asks for more', async () => {
    await b.getByRole('group', { name: 'Gestures' }).getByRole('button', { name: /Hooray for this/ }).tap();
    await expect(b.getByRole('group', { name: 'Gestures' }).getByRole('button', { name: /Hooray for this/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(b.getByRole('group', { name: 'Questions' }).getByRole('button')).toHaveCount(3);
    await b.getByRole('group', { name: 'Questions' }).getByRole('button').first().tap();
    await expect(b.getByRole('list', { name: 'You sent' }).getByRole('listitem')).toHaveCount(2);
    await b.waitForTimeout(500);
    await shot('partner-sent', { only: 'b' });
    expect(await noSideScroll(b)).toBe(true);
  });

  await step('A sees both and answers', async () => {
    const list = a.getByRole('list', { name: `From ${B}` });
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await list.scrollIntoViewIfNeeded();
    await list.getByRole('textbox', { name: 'Your answer' }).fill('It was the green one by the stairs');
    await shot('owner-replies', { only: 'a' });
    await button(list, 'Answer').tap();
    await button(list, 'Thanks for: Hooray for this').tap();
    await expect(list.getByText('You sent a paw back.')).toBeVisible();
    await expect(b.getByText(`${A}: “It was the green one by the stairs”`)).toBeVisible();
    await expect(b.getByText(`${A} sent a paw back.`)).toBeVisible();
    await b.getByRole('list', { name: 'You sent' }).scrollIntoViewIfNeeded();
    await shot('partner-answered', { only: 'b' });
  });

  await step('A edits the page: the copy B reads changes too', async () => {
    await button(a, 'Page').tap();
    await a.getByRole('menuitem', { name: 'Edit' }).tap();
    await expect(a.getByRole('textbox').first()).toHaveValue(LINE);
    await a.getByRole('textbox').first().fill(`${LINE} but me`);
    await button(a, 'Save the changes').tap();
    await expect(a.getByRole('article').getByText(`${LINE} but me`)).toBeVisible();
    await expect(b.getByText(`${LINE} but me`)).toBeVisible();
  });

  await step("A takes it back: B's open page goes quiet, with no word about why", async () => {
    await a.getByRole('radio', { name: 'Just me' }).tap();
    await expect(b.getByText('Nothing here right now')).toBeVisible();
    await expect(b.getByText(/removed|withdr|took|deleted|unshared/i)).toHaveCount(0);
    await shot('partner-neutral', { only: 'b' });
    await expect(a.getByText(`Kept from ${B}`)).toBeVisible();
    await a.getByText(`Kept from ${B}`).scrollIntoViewIfNeeded();
    await shot('owner-kept', { only: 'a' });
    for (const coll of ['pet-journal.shown', 'pet-journal.replies']) await expect.poll(async () => (await docs(b, coll)).length, slow).toBe(0);
    await b.getByRole('main').getByRole('button', { name: 'Back', exact: true }).tap();
    await expect(b.getByRole('heading', { name: 'Shelves' })).toBeVisible();
    await expect(b.getByText('Left for you')).toHaveCount(0);
  });

  await step('one good tide, without a signal', async () => {
    await goto(a, '/f/pet-journal/one');
    await a.getByRole('textbox', { name: /^One good thing/ }).fill('Soup, twice');
    await shot('one', { only: 'a' });
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await a.context().setOffline(true);
    await button(a, 'Keep it').tap();
    await expect(a.getByRole('heading', { name: 'Pressed' })).toBeVisible();
    await expect(a.getByText('Soup, twice')).toBeVisible();
    await a.context().setOffline(false);
    await expect.poll(async () => (await pagesOf(a)).filter((p) => p.data.careId).length, { timeout: 60_000 }).toBe(2);
  });

  await step('A starts Good Tides and writes a set', async () => {
    await goto(a, '/f/pet-journal/tides');
    await expect(a.getByText('Your first set will sit here. Small things count, soup included.')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('tides-setup', { only: 'a' });
    await button(a, 'Write the first ones now').tap();
    await expect(button(a, 'Tuck them in')).toBeDisabled();
    await button(a, 'Soup, twice').tap();
    await expect(a.getByRole('textbox', { name: 'Something good', exact: true })).toHaveValue('Soup, twice');
    await a.getByRole('textbox', { name: 'Something else, any size' }).fill('A bus that waited');
    await button(a, 'Need a nudge?').tap();
    await a.getByRole('textbox', { name: `Something about ${B}` }).fill('You made the long queue feel short');
    await a.waitForTimeout(500);
    await shot('tides-write', { only: 'a' });
    expect(await noSideScroll(a)).toBe(true);
    await button(a, 'Tuck them in').tap();
    await expect(a.getByText(/^Tucked in until .+ tomorrow, or sooner$/)).toBeVisible();
    await a.waitForTimeout(1100);
    await shot('tides-tucked', { only: 'a' });
  });

  await step('B sees that something is there, and none of what', async () => {
    await expect(b.getByText(`${A} has set out three good tides. Yours open both.`)).toBeVisible();
    await expect.poll(async () => (await docs(b, 'pet-journal.rounds')).map((d) => [d.locked, d.data]), slow).toEqual([[true, null]]);
    await b.getByText(`${A} has set out three good tides. Yours open both.`).scrollIntoViewIfNeeded();
    await shot('tides-waiting', { only: 'b' });
    // The card on the app's Home says the same, and nothing that was written.
    await goto(b, '/');
    const card = b.locator('[data-card="widget:pet-journal"], [data-widget="pet-journal"]');
    await expect(card.getByText(`${A} has set out three good tides`)).toHaveCount(1, slow);
    // Home folds most cards away on a couple's first day, ours too. It is mounted; unfold it to look at it.
    await card.evaluate((el) => { el.hidden = false; });
    await card.scrollIntoViewIfNeeded(slow);
    await expect(card.getByText('Yours to answer')).toBeVisible(slow);
    await b.waitForTimeout(500);
    await shot('widget', { only: 'b' });
    await goto(b, '/f/pet-journal');
  });

  await step('A changes a word while it is still sealed', async () => {
    await button(a, 'Edit').tap();
    await a.getByRole('textbox', { name: 'Something else, any size' }).fill('A bus that waited for me');
    await button(a, 'Save the changes').tap();
    await expect(a.getByText('A bus that waited for me')).toBeVisible();
    await expect(a.getByText(/^Tucked in until/)).toBeVisible();
  });

  await step('B writes theirs, and both open', async () => {
    await button(b, 'Write mine').tap();
    await b.getByRole('textbox', { name: 'Something good', exact: true }).fill('The first cold morning');
    await b.getByRole('textbox', { name: /^Because…/ }).first().fill('it smelled of apples');
    await b.getByRole('textbox', { name: `Something about ${A}` }).fill('You remembered the small key');
    await button(b, 'Tuck them in').tap();
    await expect(button(b, 'Open them')).toBeVisible(slow);
    await expect(button(a, 'Open them')).toBeVisible(slow);
    await shot('reveal-tied');
    await button(b, 'Open them').tap();
    await b.waitForTimeout(2600);
    await shot('reveal-turning', { only: 'b' });
    for (const page of [a, b]) await expect(page.getByText('You remembered the small key')).toHaveCount(page === b ? 1 : 0, { timeout: 15_000 });
    await button(a, 'Open them').tap();
    await button(a, 'Skip').tap();
    for (const page of [a, b]) {
      for (const text of ['Soup, twice', 'A bus that waited for me', 'You made the long queue feel short', 'The first cold morning', 'You remembered the small key']) await expect(page.getByText(text)).toBeVisible();
    }
    await a.getByText('You remembered the small key').scrollIntoViewIfNeeded();
    await b.getByText('You remembered the small key').scrollIntoViewIfNeeded();
    await shot('reveal-done');
    // The two about each other stand last.
    const order = await a.locator('main').innerText();
    expect(order.indexOf('You remembered')).toBeGreaterThan(order.indexOf('A bus that waited'));
    expect(order.indexOf('You made the long')).toBeGreaterThan(order.indexOf('A bus that waited'));
  });

  await step('exactly one Pearl, and the reveal plays only once', async () => {
    await expect.poll(() => pearls(a), slow).toBe(1);
    await expect.poll(() => pearls(b), slow).toBe(1);
    await goto(a, '/f/pet-journal/tides');
    await a.waitForTimeout(500);
    await shot('tides-hub', { only: 'a' });
    await a.locator('.oh-row__title').first().tap();
    await expect(button(a, 'See it open again')).toBeVisible();
    await expect(button(a, 'Open them')).toHaveCount(0);
    await shot('tides-open', { only: 'a' });
    expect(await pearls(a)).toBe(1);
  });

  await step('From me lists all that B can read; taking the set back removes it there', async () => {
    await goto(a, '/f/pet-journal/left?tab=mine');
    await expect(a.getByText(`This is everything ${B} can read here.`)).toBeVisible();
    await shot('from-me', { only: 'a' });
    await a.getByRole('button', { name: /^Take it back/ }).tap();
    await expect(a.getByText('Nothing shown right now.')).toBeVisible();
    await expect(b.getByText('You made the long queue feel short')).toHaveCount(0, slow);
    await expect(b.getByText('The first cold morning')).toBeVisible();
    await expect.poll(async () => (await docs(b, 'pet-journal.rounds')).length, slow).toBe(1);
    expect(await pearls(b)).toBe(1);
    // A set I took back still counts as written: the week is not offered again.
    await goto(a, '/f/pet-journal/tides/write');
    await expect(a.getByText(/^Next one opens /)).toBeVisible();
    await expect(a.getByRole('textbox')).toHaveCount(0);
  });

  await step('a free page from a link: Done returns to where it began, long words stay inside', async () => {
    await goto(a, '/f/pet-journal?new=1&from=not/a/module');
    await a.getByRole('textbox', { name: /^Title/ }).fill('Rain on the roof');
    await a.getByRole('textbox', { name: 'Your page' }).fill(`First line.\n\nhttps://example.com/${'averylongaddress'.repeat(8)}`);
    await a.waitForTimeout(300);
    await shot('free', { only: 'a' });
    await button(a, 'Press the page').tap();
    await expect(a.getByRole('heading', { name: 'Rain on the roof' })).toBeVisible();
    expect(await cutOff(a)).toEqual([]);
    expect(await noSideScroll(a)).toBe(true);
    await a.getByRole('radio', { name: 'Shown' }).tap();
    await button(a.getByRole('dialog'), 'Show it').tap();
    const id = /page\/([^?]+)/.exec(a.url())[1];
    await goto(b, `/f/pet-journal/page/${id}`);
    await expect(b.getByRole('heading', { name: 'Rain on the roof' })).toBeVisible();
    expect(await cutOff(b)).toEqual([]);
    expect(await noSideScroll(b)).toBe(true);
    await button(a, 'Done').tap();
    await expect(a.getByRole('heading', { name: 'Shelves' })).toBeVisible();
    expect(new URL(a.url()).pathname).toBe('/f/pet-journal');
  });

  await step('the list, a tag, and letting a page go', async () => {
    await goto(a, '/f/pet-journal/bed?view=list');
    await expect(a.getByText('Shown', { exact: true })).toBeVisible();
    await shot('bed-list', { only: 'a' });
    await a.getByRole('group', { name: 'Tags' }).getByRole('button').first().tap();
    await expect(a.getByText('Rain on the roof')).toHaveCount(0);
    await a.getByRole('group', { name: 'Tags' }).getByRole('button').first().tap();
    await a.getByText('Rain on the roof').tap();
    await button(a, 'Page').tap();
    await a.getByRole('menuitem', { name: 'Delete' }).tap();
    await expect(a.getByText('It can’t be fished back out.')).toBeVisible();
    await button(a, 'Let it go').tap();
    await expect(b.getByText('Nothing here right now')).toBeVisible(slow);
    await expect.poll(async () => (await pagesOf(a)).length, slow).toBe(2);
  });

  await step('settings, and deleting everything', async () => {
    await goto(a, '/f/pet-journal/settings');
    await a.waitForTimeout(400);
    await shot('settings', { only: 'a' });
    await button(a, 'Delete all my pages').tap();
    await button(a, 'Delete everything').tap();
    await expect.poll(async () => (await pagesOf(a)).length, slow).toBe(0);
    await expect.poll(async () => (await docs(a, 'pet-journal.rounds')).filter((d) => d.by === pair.a.memberId).length, slow).toBe(0);
    await expect(b.getByText(/deleted|removed/i)).toHaveCount(0);
  });

  await step('a set just for me reaches nobody', async () => {
    await goto(a, '/f/pet-journal/tides/write');
    await expect(a.getByText(`${B} can read them straight away.`)).toBeVisible();
    await a.getByRole('textbox', { name: 'Something good', exact: true }).fill('A quiet hour');
    await expect(button(a, 'Tuck them in')).toBeDisabled();
    await button(a, 'Keep this one just for me').tap();
    await expect(a.getByText('Only on your side')).toBeVisible();
    await expect(a.getByText('The first cold morning')).toBeVisible();
    await a.waitForTimeout(900);
    await shot('tides-own');
    await expect.poll(async () => (await docs(a, 'pet-journal.rounds')).length, slow).toBe(2);
    expect((await docs(b, 'pet-journal.rounds')).map((d) => d.by)).toEqual([pair.b.memberId]);
    await expect(b.getByText('A quiet hour')).toHaveCount(0);
    await button(a, 'Take them out').tap();
    await button(a.getByRole('dialog'), 'Take them out').tap();
    await expect(button(a, 'Add mine')).toBeVisible();
  });

  await step('joining a set that is already open opens both at once, for the same one Pearl', async () => {
    await button(a, 'Add mine').tap();
    await a.getByRole('textbox', { name: 'Something good', exact: true }).fill('The kettle sang');
    await a.getByRole('textbox', { name: `Something about ${B}` }).fill('You left the light on');
    await button(a, 'Tuck them in').tap();
    for (const page of [a, b]) {
      await expect(page.getByText('You left the light on')).toBeVisible(slow);
      await expect(page.getByText('The first cold morning')).toBeVisible();
    }
    await a.waitForTimeout(1500);
    expect([await pearls(a), await pearls(b)]).toEqual([1, 1]);
  });

  await step('a set that has waited a day opens by itself, wherever its writer opens the app', async () => {
    const id = `2025-W10.${pair.a.memberId}`;
    await a.evaluate(async ([key, by]) => {
      const { db, now } = await import('/src/core/sdk/index.ts');
      const at = now() - 25 * 3_600_000;
      const things = [{ text: 'An older kindness' }, { text: '' }, { text: 'You waved from the ferry' }];
      await db.set('pet-journal.rounds', key, { v: 1, by, round: '2025-W10', day: '2025-03-09', at, mode: 'sealed', things }, { sealed: 'r.2025-W10' });
    }, [id, pair.a.memberId]);
    const seen = async () => (await docs(b, 'pet-journal.rounds')).find((d) => d.id === id)?.locked;
    await expect.poll(seen, slow).toBe(true);
    await goto(a, '/');
    await expect.poll(seen, { timeout: 60_000 }).toBe(false);
    await goto(b, '/f/pet-journal/tides/2025-W10');
    await expect(b.getByText('You waved from the ferry')).toBeVisible();
  });
}
