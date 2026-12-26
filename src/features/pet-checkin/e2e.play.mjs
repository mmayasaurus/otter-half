// Two phones: a shared Fluff-Up, what comes back, a private one that nobody learns about, and a quiet withdrawal.
export const timeout = 720;

const pick = async (page, state) => page.getByRole('radio', { name: new RegExp(`^${state}`) }).tap();
const save = async (page) => page.getByRole('button', { name: 'Save', exact: true }).tap();
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
/** What the server gives this phone, straight from the SDK the app itself uses. */
const docs = (page, coll) => page.evaluate(async (name) => {
  const { db } = await import('/src/core/sdk/index.ts');
  return (await db.fetch(name)).map((d) => ({ id: d.id, by: d.createdBy, data: d.data }));
}, coll);
const entriesOf = (page) => page.evaluate(async () => {
  const [{ db }, { day }] = await Promise.all([import('/src/core/sdk/index.ts'), import('/src/core/services/index.ts')]);
  return (await db.fetch(`pet-checkin.entries.${day.today().slice(0, 7)}`)).map((d) => ({ id: d.id, private: d.private, data: d.data }));
});

const careOf = (page) => page.evaluate(async () => {
  const [{ db }, { day }] = await Promise.all([import('/src/core/sdk/index.ts'), import('/src/core/services/index.ts')]);
  return (await db.fetch(`pet-cove-kit.care.${day.today().slice(0, 7)}`)).map((d) => d.data).filter((d) => d.source === 'pet-checkin').map((d) => ({ refId: d.refId, share: d.share }));
});
/** Text cut off inside a card does not make the page scroll, so look at every element that hides its overflow. */
const cutOff = (page) => page.evaluate(() => [...document.querySelectorAll('main *')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && getComputedStyle(el).overflowX === 'hidden' && el.closest('article, ul')).map((el) => el.className).slice(0, 3));

export default async function ({ a, b, pair, shot, step, expect, goto, reload, allowErrors }) {
  const slow = { timeout: 30_000 };
  const A = pair.a.name;
  const B = pair.b.name;

  await step('A opens Fluff-Up and starts one', async () => {
    await expect(a.getByText('Nothing noted yet today. Twenty seconds is plenty.')).toBeVisible();
    await shot('home-empty', { only: 'a' });
    await a.getByRole('button', { name: 'Fluff up', exact: true }).tap();
    await expect(a.getByText('Drag the float to where you are')).toBeVisible();
    await expect(a.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await shot('pad-empty', { only: 'a' });
  });

  await step('A drags the float: the label follows, and a drag may leave the pad', async () => {
    const box = await a.getByRole('slider', { name: 'Float' }).boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await a.mouse.move(x, y);
    await a.mouse.down();
    await a.mouse.move(x - 40, y - 30, { steps: 4 });
    await expect(a.getByText('A touch choppy')).toBeVisible();
    await a.mouse.move(x + 260, y + 400, { steps: 6 });
    await expect(a.getByText('Very still')).toBeVisible();
    await a.mouse.up();
    await a.getByRole('slider', { name: 'Float' }).press('ArrowLeft');
    await expect(a.getByRole('radio', { name: /^Still/ })).toBeChecked();
  });

  await step('A picks Sparkling, a word, a tag and a line, and shows it with a wish', async () => {
    await pick(a, 'Sparkling');
    await expect(a.getByRole('radio', { name: /^Sparkling/ })).toBeChecked();
    await a.getByRole('button', { name: 'proud', exact: true }).tap();
    await a.getByRole('button', { name: /^Add tags or a line/ }).tap();
    await a.getByRole('group', { name: 'Doing' }).getByRole('button').first().tap();
    await a.getByRole('textbox', { name: 'One line (optional)' }).fill('Finished the thing I kept putting off');
    await a.getByRole('group', { name: 'One thing for today' }).getByRole('button', { name: /Go gently/ }).tap();
    await shot('flow-tags', { only: 'a' });
    const dial = a.getByRole('region', { name: 'Who sees this' });
    await dial.getByText('Shown', { exact: true }).tap();
    await dial.getByRole('button', { name: 'Cheer me on' }).tap();
    await expect(dial.getByRole('article', { name: `What ${B} will see` })).toBeVisible();
    await dial.scrollIntoViewIfNeeded();
    await shot('flow-share', { only: 'a' });
    expect(await noSideScroll(a)).toBe(true);
  });

  await step('A reloads: the draft is still there', async () => {
    await a.waitForTimeout(500);
    await reload(a);
    await expect(a.getByRole('radio', { name: /^Sparkling/ })).toBeChecked();
    await expect(a.getByRole('textbox', { name: 'One line (optional)' })).toHaveValue('Finished the thing I kept putting off');
  });

  await step('A saves: the otter fluffs up and the Warmth arrives', async () => {
    await save(a);
    await expect(a.getByRole('heading', { name: 'Fluffed' })).toBeVisible();
    await shot('fluffed-groom', { only: 'a' });
    await expect(a.getByText(`Shared with ${B}.`)).toBeVisible();
    await expect(a.getByText(/\+\d+ Warmth/).first()).toBeVisible();
    await shot('fluffed', { only: 'a' });
    await a.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(a.getByText(/^Your sky shows Sparkling until/)).toBeVisible();
    await expect(a.getByRole('button', { name: /^Shared/ }).filter({ hasText: 'see of each other' })).toBeVisible();
    await shot('home-with-sky', { only: 'a' });
  });

  await step('B sees the card and the sky, and nothing private', async () => {
    await expect(b.getByText(`Sparkling water over ${A}'s otter.`)).toBeVisible();
    await b.getByText('Sparkling, proud').scrollIntoViewIfNeeded();
    await shot('partner-home', { only: 'b' });
    await b.getByText('Sparkling, proud').tap();
    await expect(b.getByRole('article', { name: `${A}'s Fluff-Up` })).toContainText('Finished the thing I kept putting off');
    await expect(b.getByRole('article', { name: `${A}'s Fluff-Up` })).toContainText('Go gently');
    await expect(b.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await shot('partner-view', { only: 'b' });
  });

  await step('B sends a cheer and a question', async () => {
    const tray = b.getByRole('group', { name: 'Gestures' });
    await tray.getByRole('button', { name: /Hooray for you/ }).tap();
    await expect(tray.getByRole('button', { name: /Hooray for you/ })).toHaveAttribute('aria-pressed', 'true');
    await shot('partner-gesture', { only: 'b' });
    const asks = b.getByRole('group', { name: 'Questions' }).getByRole('button');
    await expect(asks).toHaveCount(3);
    await asks.first().tap();
    await expect(b.getByRole('list', { name: 'You sent' }).getByRole('listitem')).toHaveCount(2);
  });

  await step('A finds both and answers', async () => {
    await a.locator('.oh-row__title', { hasText: `${B} sent something back` }).tap();
    const list = a.getByRole('list', { name: `From ${B}` });
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await shot('owner-reactions', { only: 'a' });
    await list.getByRole('textbox', { name: 'Your answer' }).fill('The moment it was finally done');
    await list.getByRole('button', { name: 'Answer', exact: true }).tap();
    await list.getByRole('button', { name: 'Thanks for: Hooray for you' }).tap();
    await expect(list.getByText('You sent a paw back.')).toBeVisible();
    await a.waitForTimeout(2600);
    await shot('owner-answered', { only: 'a' });
  });

  await step('B sees the answer', async () => {
    await expect(b.getByText(`${A}: “The moment it was finally done”`)).toBeVisible();
    await expect(b.getByText(`${A} sent a paw back.`)).toBeVisible();
    await b.getByRole('list', { name: 'You sent' }).scrollIntoViewIfNeeded();
    await shot('partner-answer', { only: 'b' });
  });

  await step('B changes the question: what A typed stays, and an answer stays with its question', async () => {
    const asks = b.getByRole('group', { name: 'Questions' }).getByRole('button');
    const asked = async (i) => /[^\n]*\?/.exec(await asks.nth(i).innerText())[0].trim();
    await expect(asks).toHaveCount(3);
    const [q0, q1, q2] = [await asked(0), await asked(1), await asked(2)];
    const list = a.getByRole('list', { name: `From ${B}` });
    await asks.nth(1).tap();
    await expect(list.getByText(q1, { exact: true })).toBeVisible();
    await expect(list.getByText(`To “${q0}”`)).toBeVisible();
    const box = list.getByRole('textbox', { name: 'Your answer' });
    await box.fill('Half a thought');
    await asks.nth(2).tap();
    await expect(list.getByText(`${B} changed the question.`)).toBeVisible();
    await expect(box).toHaveValue('Half a thought');
    // Both at once: A cannot see the next question yet when the answer goes out.
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await a.context().setOffline(true);
    await asks.nth(1).tap();
    await expect(b.getByRole('list', { name: 'You sent' }).getByText(q1, { exact: true })).toBeVisible();
    await b.waitForTimeout(800);
    await box.fill('Meant for the third');
    await list.getByRole('button', { name: 'Answer', exact: true }).tap();
    await a.context().setOffline(false);
    await expect(b.getByText(`${A}: “Meant for the third”`)).toBeVisible({ timeout: 60_000 });
    await expect(b.getByText(`To “${q2}”`)).toBeVisible();
    await expect(list.getByText(`To “${q2}”`)).toBeVisible({ timeout: 60_000 });
    await b.getByRole('list', { name: 'You sent' }).scrollIntoViewIfNeeded();
    await shot('question-changed');
  });

  await step('A notes a choppy moment, just for herself', async () => {
    await goto(a, '/f/pet-checkin/new');
    await pick(a, 'Choppy');
    await expect(a.getByRole('region', { name: 'Who sees this' }).getByText('Only you. Not even a ripple.')).toBeVisible();
    await save(a);
    await expect(a.getByText('Gentle day.')).toBeVisible();
    await expect(a.getByText(/^Your sky still shows Sparkling from/)).toBeVisible();
    await expect(a.getByRole('button', { name: `Let ${B} know I'd like a soft day` })).toBeVisible();
    await a.waitForTimeout(2200);
    await shot('fluffed-choppy', { only: 'a' });
  });

  await step("B's phone learned nothing about it", async () => {
    await expect.poll(async () => (await entriesOf(a)).filter((e) => e.data.careId && e.private).length, slow).toBe(2);
    expect(await entriesOf(b)).toEqual([]);
    const shared = await docs(b, 'pet-checkin.shared');
    expect(shared).toHaveLength(1);
    expect(Object.keys(shared[0].data).sort()).toEqual(['at', 'by', 'day', 'intent', 'note', 'state', 'tags', 'v', 'wish', 'word']);
    expect((await docs(b, 'pet-checkin.sky')).map((d) => d.data.state)).toEqual(['sparkling']);
    await goto(b, '/f/pet-checkin');
    await expect(b.getByText(`Sparkling water over ${A}'s otter.`)).toBeVisible();
    await expect(b.getByText('Sparkling, proud')).toHaveCount(1);
    await expect(b.getByText(/choppy/i)).toHaveCount(0);
    await expect(b.getByText('Gentle day.')).toHaveCount(0);
    await goto(b, '/f/pet-checkin/shared');
    await expect(b.getByText('Sparkling, proud')).toHaveCount(1);
    await expect(b.getByText(/choppy/i)).toHaveCount(0);
    await b.getByText('Sparkling, proud').tap();
    await expect(b.getByRole('article', { name: `${A}'s Fluff-Up` })).toBeVisible();
  });

  await step('A takes the first one back', async () => {
    await goto(a, '/f/pet-checkin/shared?tab=mine');
    await expect(a.getByText(new RegExp(`This is everything ${B} can see`))).toBeVisible();
    await shot('from-me', { only: 'a' });
    await a.getByRole('button', { name: 'Take it back' }).tap();
    await expect(a.getByText('Nothing shared right now.')).toBeVisible();
  });

  await step("B's open page goes quiet, with no word about why", async () => {
    await expect(b.getByText('Nothing here right now')).toBeVisible();
    await expect(b.getByText(/removed|withdr|took|deleted|unshared/i)).toHaveCount(0);
    await shot('partner-neutral', { only: 'b' });
    await b.getByRole('button', { name: 'Back', exact: true }).last().tap();
    await expect(b.getByText('Nothing noted yet today. Twenty seconds is plenty.')).toBeVisible();
    await expect(b.getByText(`From ${A}`)).toHaveCount(0);
  });

  await step('A keeps the entry, with what was said about it', async () => {
    await goto(a, '/f/pet-checkin/calendar');
    await a.getByRole('button', { name: /2 entries$/ }).tap();
    await shot('calendar-day', { only: 'a' });
    await a.getByRole('dialog').getByText('proud', { exact: true }).tap();
    await expect(a.getByRole('list', { name: 'Kept' })).toContainText('Hooray for you');
    await shot('owner-kept', { only: 'a' });
    await a.goBack();
    await expect(a.getByRole('dialog')).toBeVisible();
  });

  await step('nothing of it is left on the server for B', async () => {
    for (const coll of ['pet-checkin.shared', 'pet-checkin.sky', 'pet-checkin.reactions']) {
      await expect.poll(async () => (await docs(b, coll)).length, slow).toBe(0);
    }
  });

  await step('a soft day: one tap on, one tap off', async () => {
    await goto(a, '/f/pet-checkin');
    await a.getByRole('button', { name: `Let ${B} know I'd like a soft day` }).tap();
    await expect(a.getByText(`Soft day is on. ${B} sees your otter sheltering, nothing else.`)).toBeVisible();
    await a.getByRole('group', { name: 'Soft day' }).scrollIntoViewIfNeeded();
    await shot('soft-day', { only: 'a' });
    await a.getByRole('button', { name: 'Turn off' }).tap();
    await expect(a.getByRole('button', { name: `Let ${B} know I'd like a soft day` })).toBeVisible();
  });

  await step('from a list, without a signal, it saves all the same', async () => {
    await goto(a, '/f/pet-checkin/settings');
    await a.getByText('Pick sea state from a list instead of dragging').tap();
    await shot('settings', { only: 'a' });
    await a.getByRole('button', { name: 'Back', exact: true }).first().tap();
    await a.getByRole('button', { name: 'Fluff up', exact: true }).tap();
    await pick(a, 'Still');
    await shot('flow-list', { only: 'a' });
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await a.context().setOffline(true);
    await save(a);
    await expect(a.getByRole('heading', { name: 'Fluffed' })).toBeVisible();
    await a.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(a.getByRole('region', { name: 'Today' }).or(a.getByRole('main')).first()).toContainText('Still');
    await a.context().setOffline(false);
    await expect.poll(async () => (await entriesOf(a)).filter((e) => e.data.careId).length, { timeout: 60_000 }).toBe(3);
  });

  await step('an entry can be reworded, and let go', async () => {
    await a.getByText('Still', { exact: true }).first().tap();
    await a.getByRole('button', { name: 'Edit', exact: true }).tap();
    const sheet = a.getByRole('dialog');
    await sheet.getByRole('group', { name: 'Words' }).getByRole('button').first().tap();
    await shot('edit-sheet', { only: 'a' });
    await sheet.getByRole('button', { name: 'Save changes' }).tap();
    await expect(sheet).toHaveCount(0);
    await a.getByRole('button', { name: 'Delete this entry' }).tap();
    await a.getByRole('button', { name: 'Delete', exact: true }).tap();
    await expect.poll(async () => (await entriesOf(a)).length, slow).toBe(2);
  });

  await step('Done steps back: one Back leaves Fluff-Up, and quick taps save once', async () => {
    const depth = () => a.evaluate(() => window.history.state?.ohDepth);
    await goto(a, '/f/pet-checkin');
    const before = await depth();
    const had = (await entriesOf(a)).length;
    await a.getByRole('button', { name: 'Fluff up', exact: true }).tap();
    await pick(a, 'Still');
    const at = await a.getByRole('button', { name: 'Save', exact: true }).boundingBox();
    // Four quick taps on one spot, whatever lies under it by then. Timed in the page: a busy machine would space them out.
    await a.evaluate(([x, y]) => new Promise((done) => {
      let n = 0;
      const tap = () => { document.elementFromPoint(x, y)?.closest('button')?.click(); if (++n < 4) setTimeout(tap, 90); else done(); };
      tap();
    }), [at.x + at.width / 2, at.y + at.height / 2]);
    await expect(a.getByRole('heading', { name: 'Fluffed' })).toBeVisible();
    await a.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(a.getByRole('button', { name: 'Fluff up', exact: true })).toBeVisible();
    expect(await depth()).toBe(before);
    await expect.poll(async () => (await entriesOf(a)).length, slow).toBe(had + 1);
  });

  await step('from a goal B can see: nothing about it reaches B', async () => {
    const goal = (mode, share) => a.evaluate(async ([owner, m, s]) => {
      const { saveCareItem } = await import('/src/kits/pet-cove-kit/index.ts');
      return (await saveCareItem({ owner, mode: m, module: 'pet-goals', title: `Notice my water (${m})`, icon: '🫧', kind: 'checkin', schedule: { kind: 'daily' }, launch: '/f/pet-checkin/new', share: s })).id;
    }, [pair.a.memberId, mode, share]);
    const [shown, quiet] = [await goal('mine-flagged', 'full'), await goal('mine', 'me')];
    for (const item of [shown, quiet]) {
      await goto(a, `/f/pet-checkin/new?item=${item}&from=pet-goals`);
      await pick(a, 'Choppy');
      await save(a);
      await expect(a.getByRole('heading', { name: 'Fluffed' })).toBeVisible();
      await expect(a.getByText(/is a goal you share/)).toHaveCount(item === shown ? 1 : 0);
      await expect.poll(async () => (await entriesOf(a)).filter((e) => e.data.item === item && e.data.careId).length, slow).toBe(1);
      if (item === shown) await shot('goal-note', { only: 'a' });
    }
    const mine = await careOf(a);
    expect(mine.every((c) => c.share === 'me')).toBe(true);
    expect(mine.map((c) => c.refId)).toContain(quiet); // a goal of A's alone is ticked
    expect(mine.map((c) => c.refId)).not.toContain(shown);
    expect(await careOf(b)).toEqual([]);
  });

  await step('very long words stay inside their cards on both phones', async () => {
    await goto(a, '/f/pet-checkin/new');
    await pick(a, 'Foggy');
    await a.getByRole('button', { name: /^Add tags or a line/ }).tap();
    await a.getByRole('textbox', { name: 'One line (optional)' }).fill(`https://example.com/${'averylongaddress'.repeat(6)}`);
    const dial = a.getByRole('region', { name: 'Who sees this' });
    await dial.getByText('Shown', { exact: true }).tap();
    await dial.getByRole('button', { name: 'Help with one thing' }).tap();
    await a.getByRole('textbox', { name: /The one thing/ }).fill('x'.repeat(60));
    await expect(dial.getByRole('article')).toContainText('averylongaddress');
    expect(await cutOff(a)).toEqual([]);
    await save(a);
    await expect(a.getByRole('heading', { name: 'Fluffed' })).toBeVisible();
    const id = /saved\/([^?]+)/.exec(a.url())[1];
    await goto(b, `/f/pet-checkin/entry/${id}`);
    await expect(b.getByRole('article')).toContainText('averylongaddress');
    expect(await cutOff(b)).toEqual([]);
    await shot('long-words', { only: 'b' });
    await goto(a, `/f/pet-checkin/entry/${id}`);
    await expect(a.getByText(/averylongaddress/).first()).toBeVisible();
    expect(await cutOff(a)).toEqual([]);
  });

  await step('delete everything', async () => {
    await goto(a, '/f/pet-checkin/settings');
    await a.getByRole('button', { name: 'Delete all my Fluff-Ups' }).tap();
    await a.getByRole('button', { name: 'Delete everything' }).tap();
    await expect(a.getByText('Nothing noted yet today. Twenty seconds is plenty.')).toBeVisible(slow);
    expect(await entriesOf(a)).toEqual([]);
  });
}
