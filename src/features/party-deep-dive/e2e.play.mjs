// A whole evening of Deep Dive on two phones: one ahead, one away; the reveals each at their own time; the tide
// offer; the surface; then a deeper tide, a swap, a drift, and a Moonpath stage.
export const timeout = 780;

const PLANS = 'party-deep-dive.plans';
const view = (page) => page.locator('[data-view]');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const tap = (page, name) => button(page, name).click();
const doc = (page, coll, id) => page.evaluate(async ([c, i]) => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load(c);
  const d = db.get(c, i);
  return d ? { locked: d.locked, data: d.data } : null;
}, [coll, id]);
const sidOf = (page) => page.url().match(/\/s\/([^/?#]+)/)?.[1];

export default async function ({ a, b, pair, shot, step, expect, reload, open, goto, allowErrors, log }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/); // a phone is switched off on purpose below
  const at = (page, v, slot, timeout = 20000) => expect(view(page).and(page.locator(`[data-view="${v}"]${slot === undefined ? '' : `[data-slot="${slot}"]`}`))).toBeVisible({ timeout })
    .catch(async (err) => { log(`wanted ${v} ${slot ?? ''}, saw ${await view(page).getAttribute('data-view').catch(() => 'nothing')} ${await view(page).getAttribute('data-slot').catch(() => '')}`); throw err; });
  const seal = async (page, text) => { await page.getByLabel('Your answer').fill(text); await tap(page, 'Seal it'); };
  const start = async (page, length, depth, setting) => {
    await tap(page, 'Start a dive');
    await page.getByRole('radio', { name: String(length), exact: true }).click();
    if (setting) await page.getByRole('radio', { name: setting, exact: true }).click();
    await page.getByRole('radio', { name: new RegExp(`^${depth}\\.`) }).click();
    await tap(page, 'Dive in');
    await at(page, 'answer', 0);
    return sidOf(page);
  };
  let first;
  let second;

  await step('B leaves a topic out, then loses the signal', async () => {
    await tap(b, 'Comfort settings');
    await b.getByRole('button', { name: /^Topics to leave out/ }).click();
    await b.getByRole('button', { name: 'Money' }).click();
    await shot('comfort', { only: 'b' });
    await b.keyboard.press('Escape');
    await expect(button(b, 'Start a dive')).toBeVisible();
    await b.waitForTimeout(800); // the fence has to leave the phone before the signal does
    await b.context().setOffline(true);
  });

  await step('A starts a five-card dive and seals the two cards that need no one else', async () => {
    await tap(a, 'Start a dive');
    await a.getByRole('radio', { name: /^Swim\./ }).click();
    await shot('setup', { only: 'a' });
    await tap(a, 'Dive in');
    await at(a, 'answer', 0);
    first = sidOf(a);
    await a.getByLabel('Your answer').fill('The smell of rain on a warm road.');
    await shot('card', { only: 'a' });
    await tap(a, 'Seal it');
    await at(a, 'held', 0);
    await shot('sealed', { only: 'a' });
    await tap(a, 'Next card');
    await at(a, 'answer', 1);
    await seal(a, 'A paper boat that made it all the way to the bridge.');
    await expect(a.getByText("The next cards are chosen once you're both in.")).toBeVisible();
    await expect(button(a, 'Write a bottle')).toBeVisible();
    await shot('needs-pick', { only: 'a' });
  });

  await step('A banks a second dive, and takes an answer back once', async () => {
    await a.getByRole('button', { name: 'Start another dive' }).click();
    await a.getByRole('radio', { name: '3', exact: true }).click();
    await expect(a.getByText('Three cards reach Swim at most.')).toBeVisible();
    await tap(a, 'Dive in');
    await at(a, 'answer', 0);
    second = sidOf(a);
    await seal(a, 'First thought.');
    await at(a, 'held', 0);
    await tap(a, 'Take it back');
    await expect(a.getByLabel('Your answer')).toHaveValue('First thought.');
    await seal(a, 'Second thought, and a better one.');
    await at(a, 'held', 0);
    await tap(a, 'Leave the dive');
    await expect(a.getByRole('list', { name: 'Waiting for you' }).getByRole('listitem')).toHaveCount(2);
    await shot('banked', { only: 'a' });
  });

  await step('B is back: both dives wait, and the words stay shut', async () => {
    await b.context().setOffline(false);
    await expect(b.getByText('2 bubbles waiting in a 5-card dive.')).toBeVisible({ timeout: 45000 });
    await expect(b.getByText('1 bubble waiting in a 3-card dive.')).toBeVisible();
    expect(await doc(b, 'party-deep-dive.answers', `${first}.0.${pair.a.memberId}`)).toMatchObject({ locked: true });
    expect(await doc(b, 'party-deep-dive.picks', `${first}.${pair.a.memberId}`)).toMatchObject({ locked: true });
    await shot('home-waiting', { only: 'b' });
  });

  await step('B picks Wade, and each answer pops at once although A is away', async () => {
    await a.context().setOffline(true);
    await b.getByText('2 bubbles waiting in a 5-card dive.').click();
    await at(b, 'pick');
    await expect(b.getByText('A 5-card dive')).toBeVisible();
    await b.getByRole('radio', { name: /^Wade\./ }).click();
    await shot('join', { only: 'b' });
    await tap(b, 'Dive in');
    await at(b, 'answer', 0);
    await seal(b, 'Toast, just before it burns.');
    await at(b, 'reveal', 0);
    await expect(b.getByText('The smell of rain on a warm road.').first()).toBeVisible();
    await expect(b.getByRole('button', { name: /Tell me later/ })).toBeVisible();
    await shot('reveal', { only: 'b' });
    await tap(b, 'Next card');
    await at(b, 'answer', 1);
    await seal(b, 'A stone shaped like a very serious potato.');
    await at(b, 'reveal', 1);
    await expect(b.getByText("The water's fine here.")).toBeVisible();
    await expect(b.getByText('Next stop: Swim')).toBeVisible();
    await b.getByRole('region', { name: 'Go deeper?' }).scrollIntoViewIfNeeded();
    await shot('tide-row', { only: 'b' });
    await tap(b, 'Next card');
    await expect(b.getByText('Staying in the Wade tonight.')).toBeVisible();
  });

  await step('B goes on to the surface, three cards ahead', async () => {
    for (const [i, text] of [[2, 'Two pillows and a lamp.'], [3, 'My neighbour, by a mile.'], [4, 'That you laughed at the potato.']]) {
      await at(b, 'answer', i);
      if (i === 4) { await b.waitForTimeout(900); await shot('surfacing', { only: 'b' }); }
      await seal(b, text);
      if (i < 4) await tap(b, i === 3 ? 'Last card' : 'Next card');
    }
    await expect(b.getByText("Every bubble sealed. They'll pop as they're answered.")).toBeVisible();
    await shot('all-sealed', { only: 'b' });
    await reload(b);
    await expect(b.getByText("Every bubble sealed. They'll pop as they're answered.")).toBeVisible();
  });

  await step('A returns to two reveals, then answers three more', async () => {
    await a.context().setOffline(false);
    await expect(a.getByText('Answers have surfaced. 2 to open.')).toBeVisible({ timeout: 45000 });
    await a.getByText('Answers have surfaced. 2 to open.').click();
    await at(a, 'reveal', 0);
    await expect(a.getByText('Toast, just before it burns.').first()).toBeVisible();
    await a.getByRole('button', { name: /Sweetest/i }).click();
    await a.getByRole('button', { name: /Tell me later/ }).click();
    await tap(a, 'Next card');
    await at(a, 'reveal', 1);
    await expect(a.getByText('Staying in the Wade tonight.')).toBeVisible();
    await tap(a, 'Next card');
    for (const i of [2, 3, 4]) {
      await at(a, 'answer', i);
      if (i === 3) await tap(a, 'Said it out loud');
      else await seal(a, `Mine for card ${i + 1}.`);
      await at(a, 'reveal', i);
      if (i === 3) { await expect(a.getByText('Said it out loud').first()).toBeVisible(); await shot('typed-and-aloud', { only: 'a' }); }
      await tap(a, i === 4 ? 'Come up for air' : 'Next card');
    }
    await at(a, 'summary');
    await expect(a.getByText('5 cards answered together')).toBeVisible();
    await expect(a.getByText('1 story saved for later')).toBeVisible();
    await shot('summary', { only: 'a' });
    await tap(a, 'Done');
    await expect(button(a, 'Start a dive')).toBeVisible();
  });

  await step('B opens the same three and comes up too; both are paid once', async () => {
    for (const i of [2, 3, 4]) { await at(b, 'reveal', i); await tap(b, i === 4 ? 'Come up for air' : 'Next card'); }
    await at(b, 'summary');
    await expect.poll(async () => Object.keys((await doc(b, 'party-play-kit.finishes', first))?.data.members ?? {}).length).toBe(2);
    const paid = (await doc(b, 'party-play-kit.finishes', first)).data.members;
    log(`paid ${JSON.stringify(Object.values(paid))}`);
    expect(Object.values(paid).every((m) => m.shells > 0)).toBe(true);
    await reload(b);
    await at(b, 'summary');
    expect((await doc(b, 'party-play-kit.finishes', first)).data.members).toEqual(paid);
    await tap(b, 'Done');
  });

  await step('no money card, and nothing deeper than Wade', async () => {
    const plan = (await doc(a, PLANS, first)).data;
    const dealt = await a.evaluate(async (ids) => {
      const { CORE } = await import('/src/features/party-deep-dive/content/core.ts');
      return ids.map((id) => CORE.find((c) => c.id === id)).filter(Boolean).map((c) => ({ id: c.id, depth: c.depth, topics: c.topics ?? [] }));
    }, Object.values(plan.slots).map((s) => s.cardId));
    expect(dealt).toHaveLength(4);
    expect(dealt.every((c) => c.depth <= 2 && !c.topics.includes('money'))).toBe(true);
    expect(plan).toMatchObject({ cap: 2, tide: 'stay' });
    expect(plan.slots[4].kind).toBe('surfacing');
  });

  await step('the second dive, side by side: a deeper tide, a swap, a drift and Surface now', async () => {
    await b.getByText('1 bubble waiting in a 3-card dive.').click();
    await b.getByRole('radio', { name: /^Wade\./ }).click();
    await tap(b, 'Dive in');
    await at(b, 'answer', 0);
    await seal(b, 'Mine for the second dive.');
    // Only now: with both picks in, a phone in the dive would already have dealt the next card at the gentler depth.
    await open(a, `/s/${second}`);
    await Promise.all([at(a, 'reveal', 0), at(b, 'reveal', 0)]);
    for (const p of [a, b]) await p.getByRole('button', { name: /^Go deeper/ }).click();
    for (const p of [a, b]) await expect(p.getByText('Going a little deeper.')).toBeVisible();
    await shot('going-deeper');
    for (const p of [a, b]) await tap(p, 'Next card');
    for (const p of [a, b]) await at(p, 'answer', 1);
    expect((await doc(a, PLANS, second)).data).toMatchObject({ cap: 3, tide: 'deeper', slots: { 1: { depth: 3 } } });
    const before = (await doc(a, PLANS, second)).data.slots[1].cardId;
    await tap(a, 'Skip');
    await expect(b.getByText("That card drifted by. Here's another.")).toBeVisible();
    const after = (await doc(b, PLANS, second)).data.slots[1];
    expect(after.cardId).not.toBe(before);
    expect(after.swapped).toBe(true);
    await shot('swapped');
    await seal(b, 'Words for a card that drifts.');
    await at(b, 'held', 1);
    await tap(a, 'Skip');
    await expect(b.getByText('That one drifted by. Plenty more in the sea.')).toBeVisible();
    await shot('drifted');
    expect((await doc(a, 'party-deep-dive.answers', `${second}.1.${pair.b.memberId}`))?.locked ?? true).toBe(true);
    await tap(b, 'Next card');
    for (const p of [a, b]) { await at(p, 'answer', 2); await tap(p, 'Said it out loud'); }
    for (const p of [a, b]) await expect(p.getByText('You both said this one out loud.')).toBeVisible();
    await a.getByRole('button', { name: /talking/i }).click();
    await expect(b.getByText("Tap when you're back")).toBeVisible();
    await shot('talking');
    await b.getByRole('button', { name: "We're back" }).click();
    await expect(a.getByText("Tap when you're back")).toBeHidden();
    for (const p of [a, b]) { await tap(p, 'Come up for air'); await at(p, 'summary'); await expect(p.getByText('2 cards answered together')).toBeVisible(); await tap(p, 'Done'); }
  });

  await step('Soundings, Ponder, Ours and Bottles', async () => {
    await a.getByRole('button', { name: /^Soundings/ }).click();
    await expect(a.getByText('A stone shaped like a very serious potato.')).toBeVisible();
    await expect(a.getByText('Words for a card that drifts.')).toHaveCount(0);
    await shot('soundings', { only: 'a' });
    const hearted = [];
    await open(a, '/ponder');
    for (let i = 0; i < 3; i++) {
      const card = a.locator('[data-ponder]');
      hearted.push(await card.getAttribute('data-ponder'));
      await tap(a, 'Heart');
      await expect(button(a, 'Hearted')).toBeVisible();
      if (i === 0) await shot('ponder', { only: 'a' });
      await tap(a, 'Next');
      await expect(card).not.toHaveAttribute('data-ponder', hearted[i]);
    }
    await open(b, '/bottles');
    await b.getByRole('textbox').first().fill('What is a sound that means home to you?');
    await shot('bottles', { only: 'b' });
    await open(b, '/packs');
    await shot('packs', { only: 'b' });
    await open(b, '/ours');
    await expect(b.getByText('Three shared hearts and this becomes a deck.')).toBeVisible();
    await shot('ours-empty', { only: 'b' });
  });

  await step('a Moonpath stage: the same two cards on both phones, then back to the evening', async () => {
    const link = await a.evaluate(async () => {
      const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
      return partyLink('party-deep-dive', { playlistId: 'night1', stepIndex: 0, returnTo: '/f/party-deep-dive/packs', mode: 'connect', rounds: 2 });
    });
    await Promise.all([goto(a, link), goto(b, link)]);
    for (const p of [a, b]) {
      await at(p, 'pick');
      await expect(p.getByRole('radio', { name: /^Dive\./ })).toHaveCount(0);
      await p.getByRole('radio', { name: /^Swim\./ }).click();
      await tap(p, 'Dive in');
    }
    expect(sidOf(a)).toBe(sidOf(b));
    await shot('stage');
    for (const i of [0, 1]) {
      for (const p of [a, b]) { await at(p, 'answer', i, 30000); await tap(p, 'Said it out loud'); }
      for (const p of [a, b]) { await at(p, 'reveal', i); await tap(p, i === 1 ? 'Back to your evening' : 'Next card'); }
    }
    for (const p of [a, b]) await expect(p.getByRole('heading', { name: 'Packs' })).toBeVisible();
  });
}
