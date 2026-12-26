// Two phones at the Dare or Share table (spec section 10, item 19): A plays while B is away, B catches up, they
// alternate to six cards, wrap it up, and nobody can tell that A passed twice.
//   node scripts/play.mjs party-dare-share            --theme dark | --w 360 | --reduced-motion
//   node scripts/play.mjs party-dare-share --file src/features/party-dare-share/scenarios/<photo|warm|launch>.play.mjs
import { tools } from './scenarios/tools.mjs';

// Pulling the plug makes the browser log every request that fails; nothing else is let through.
export const allowErrors = [/ERR_INTERNET_DISCONNECTED|WebSocket/];
export const timeout = 600;

export default async function (ctx) {
  const { a, b, shot, step, expect, open, reload, pair } = ctx;
  const { btn, chip, feed, cardId, gameId, hold, docs, wallet, fits, waiting, quickTurn } = tools(ctx);
  const passed = [];
  let first;
  let second;
  const answer = 'The kettle, because it sings before I do';
  const before = {};

  await step('an empty table invites, with one tap to a card', async () => {
    for (const p of [a, b]) {
      await expect(p.getByText('Take turns. Pass as often as you like. Stop whenever.')).toBeVisible();
      await expect(btn(p, 'Deal the first card')).toBeVisible();
      await expect(p.getByText(/one phone/i)).toHaveCount(0);
      await fits(p, 'the empty lobby');
    }
    before.a = await wallet(a);
    before.b = await wallet(b);
  });
  await shot('lobby-empty');

  await step('B goes away; A sets up a game for tonight apart', async () => {
    await b.context().setOffline(true);
    await btn(a, 'Set up a game first').click();
    const sheet = a.getByRole('dialog');
    await expect(sheet.getByText('Who starts?')).toBeVisible();
    await expect(sheet.getByText('Warm deck')).toHaveCount(0);
    await chip(sheet, 'Apart').click();
    await shot('new-game', { only: 'a' });
    await btn(sheet, 'Deal').click();
    await expect(a.getByRole('radio', { name: /^Share/ })).toBeVisible();
    await fits(a, 'the choice');
  });
  await shot('choose', { only: 'a' });

  await step('A passes twice, each time to a different card, and types a share', async () => {
    await a.getByRole('radio', { name: /^Share/ }).click();
    const ids = [await cardId(a)];
    await shot('share-in-hand', { only: 'a' });
    for (let i = 0; i < 2; i++) {
      await btn(a, 'Pass').click();
      await expect(a.locator(`[data-card="${ids.at(-1)}"]`)).toHaveCount(0);
      ids.push(await cardId(a));
    }
    expect(new Set(ids).size).toBe(3);
    passed.push(...ids.slice(0, 2));
    await expect(btn(a, 'Send')).toBeDisabled();
    await a.getByLabel('Your answer').fill(answer);
    await expect(btn(a, 'Send')).toBeEnabled();
    await fits(a, 'the card in hand');
    await shot('share-typed', { only: 'a' });
    await btn(a, 'Send').click();
    await expect(waiting(a)).toBeVisible();
    await expect(a.getByText(answer)).toBeVisible();
    first = gameId(a);
    expect(first).toBeTruthy();
  });
  await shot('sent', { only: 'a' });

  await step('A starts a second game and reports a dare', async () => {
    await a.getByRole('button', { name: /^Start another game/ }).click();
    await btn(a.getByRole('dialog'), 'Deal').click();
    await expect(a.getByRole('radio', { name: /^Dare/ })).toBeVisible();
    await hold(a, 'new', { turn: 1, kind: 'dare', cardId: 'dsd-0011', setting: 'apart', pending: { config: { warm: false, cap: null } } });
    await expect(a.locator('[data-card="dsd-0011"]')).toBeVisible();
    await a.getByLabel('A line about it, if you like').fill('A boat, very far out');
    await shot('report-dare', { only: 'a' });
    await btn(a, 'Did it').click();
    await expect(waiting(a)).toBeVisible();
    second = gameId(a);
    expect(second).not.toBe(first);
  });

  await step('A leaves a dare in a bottle', async () => {
    await a.getByRole('button', { name: /^Write a bottle/ }).click();
    const boxes = a.getByRole('textbox');
    await expect(boxes.nth(1)).toBeVisible();
    await expect(a.getByText('No bottles yet.')).toBeVisible();
    await boxes.nth(1).fill('Hum the tune that has been stuck in your head today.');
    await btn(a, 'Cork it').last().click();
    await expect(a.getByText('adrift')).toBeVisible();
    await fits(a, 'the bottles');
  });
  await shot('bottles', { only: 'a', fullPage: true });

  await step('B comes back to two games, and a bottle that says nothing but its count', async () => {
    await b.context().setOffline(false);
    await expect(b.getByRole('heading', { name: 'Ready for you' })).toBeVisible({ timeout: 20000 });
    await expect(b.getByRole('button', { name: /^Your card/ })).toHaveCount(2, { timeout: 20000 });
    await expect(b.getByText('1 bottle drifting your way.')).toBeVisible();
    await expect(b.getByText('Hum the tune')).toHaveCount(0);
    await fits(b, 'the lobby');
  });
  await shot('lobby-two-games', { only: 'b' });

  await step('B sees the answer at once and stamps it; A sees the stamp', async () => {
    await open(b, `/m/${first}`);
    await expect(b.getByText(answer)).toBeVisible();
    await open(a, `/m/${first}`);
    await b.locator('[data-stamp="sweetest"]').click();
    await expect(a.locator('[data-stamped="sweetest"]')).toBeVisible();
    await b.waitForTimeout(700);
    await b.locator('[data-stamp="funniest"]').click({ force: true });
    await b.waitForTimeout(400);
    expect((await docs(b, 'party-dare-share.extras')).find((d) => d.id === `${first}.1`).data.stamp).toBe('sweetest');
  });
  await shot('review-and-stamp');

  await step('B takes a dare by text: the rule holds Send back until six words are there', async () => {
    await hold(b, first, { turn: 2, kind: 'dare', cardId: 'dsd-0007', setting: 'apart' });
    await expect(b.getByText('The rule: exactly six words.')).toBeVisible();
    await b.getByLabel('Your words').fill('Rain, toast, a meeting');
    await expect(btn(b, 'Send')).toBeDisabled();
    await shot('rule-open', { only: 'b' });
    await b.getByLabel('Your words').fill('Rain, toast, a meeting, then you');
    await expect(b.locator('[data-hint="good"]')).toBeVisible();
    await shot('rule-met', { only: 'b' });
    await expect(btn(b, 'Did it my own way')).toBeVisible();
    await btn(b, 'Send').click();
    await expect(a.getByText('Rain, toast, a meeting, then you')).toBeVisible({ timeout: 3000 });
  });
  await shot('landed');

  await step('half a sentence survives a reload', async () => {
    await a.getByRole('radio', { name: /^Share/ }).click();
    const id = await cardId(a);
    await a.getByLabel('Your answer').fill('Half a thou');
    await a.waitForTimeout(900);
    await reload(a);
    await expect(a.locator(`[data-card="${id}"]`)).toBeVisible();
    await expect(a.getByLabel('Your answer')).toHaveValue('Half a thou');
  });

  await step('a card finished offline waits here, and leaves by itself once the connection is back', async () => {
    await a.context().setOffline(true);
    await a.getByLabel('Your answer').fill('Half a thought is plenty');
    await btn(a, 'Send').click();
    await expect(a.getByText("Saved here. It will send when you're back online.")).toBeVisible();
    await fits(a, 'the saved card');
    await shot('saved-offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(waiting(a)).toBeVisible({ timeout: 20000 });
    await expect(b.getByText('Half a thought is plenty')).toBeVisible();
  });

  await step('they alternate to six cards', async () => {
    await quickTurn(b, 'Share');
    await quickTurn(a, 'Dare');
    await quickTurn(b, 'Dare');
    await expect(a.getByRole('radio', { name: /^Dare/ })).toBeVisible();
  });

  await step("B taps That's enough: both phones show the same summary", async () => {
    await btn(b, "That's enough").click();
    for (const p of [b, a]) {
      await expect(p.getByText('Cards down.')).toBeVisible();
      await expect(p.getByText('6 cards: 3 dares, 3 shares.')).toBeVisible();
      await expect(p.locator('[data-review]')).toHaveCount(6);
      await fits(p, 'the summary');
    }
    await a.waitForTimeout(1500);
  });
  await shot('summary', { fullPage: true });

  await step('it can be opened again, and pays each of us once', async () => {
    const after = { a: await wallet(a), b: await wallet(b) };
    expect(after.a).not.toBe(before.a);
    expect(after.b).not.toBe(before.b);
    await open(a, '/');
    await expect(a.getByRole('heading', { name: 'Recent' })).toBeVisible();
    await a.getByRole('button', { name: /^6 cards/ }).click();
    await expect(a.locator('[data-review]')).toHaveCount(6);
    await reload(b);
    await expect(b.getByText('Cards down.')).toBeVisible();
    await a.waitForTimeout(1500);
    expect(await wallet(a)).toBe(after.a);
    expect(await wallet(b)).toBe(after.b);
    const plays = (await docs(b, 'party-play-kit.finishes')).filter((d) => d.data.moduleId === 'party-dare-share');
    expect(plays).toHaveLength(1); // one receipt for the game, with both of us on it
    expect(Object.keys(plays[0].data.members)).toHaveLength(2);
    expect(await feed(b)).toHaveLength(1); // the first game of its kind is worth a line; a Warm one never is (warm.play.mjs)
  });

  await step('no game, stamp, feed line or count that B can read has a trace of the two passes', async () => {
    const seen = await b.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const { game } = await import('/src/features/party-dare-share/game.ts');
      const names = [game.collection, 'party-dare-share.drafts', 'party-dare-share.signals', 'party-dare-share.extras',
        'party-deck-kit.marks', 'party-deck-kit.custom', 'party-deck-kit.raft', 'party-deck-kit.seen', 'party-deck-kit.cycles',
        'party-play-kit.finishes', 'party-play-kit.stats', 'party-play-kit.storyQueue', `core.activity.${new Date().toISOString().slice(0, 7)}`];
      const out = {};
      for (const name of names) { await db.load(name); out[name] = db.list(name); }
      return { all: out, turns: out[game.collection].length };
    });
    expect(seen.turns).toBe(2); // the check below does look at real games
    // The one exception, by design of the deck kit: to never repeat a card it keeps, for the couple, which cards were
    // dealt and which wait to come back (README, Known gaps). It must not say whose hand they were in.
    const { 'party-deck-kit.seen': dealt, 'party-deck-kit.cycles': trail, ...rest } = seen.all;
    for (const [name, value] of Object.entries(rest)) {
      for (const id of passed) expect(JSON.stringify(value).includes(id), `${id} in ${name}`).toBe(false);
    }
    expect(pair.a.memberId).toBeTruthy();
    expect(JSON.stringify([...dealt, ...trail].map((d) => d.data))).not.toContain(pair.a.memberId);
    expect(await docs(a, 'party-dare-share.drafts')).toHaveLength(0); // and the card in hand left nothing behind on A either
    expect(await docs(b, 'party-dare-share.drafts')).toHaveLength(0);
  });

  await step('the lobby shows the one game left', async () => {
    await open(b, '/');
    await expect(b.getByRole('button', { name: /^Your card/ })).toHaveCount(1);
  });
  await shot('lobby-after');
}
