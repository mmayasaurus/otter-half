// The Warm deck and fenced topics (spec section 10, items 11, 12, 13).
import { tools } from './tools.mjs';

export const timeout = 480;

export default async function (ctx) {
  const { a, b, shot, step, expect, open, goto } = ctx;
  const { btn, gameId, hold, docs, fits, waiting, cardId, wallet } = tools(ctx);
  const loaded = [];
  for (const p of [a, b]) p.on('request', (r) => { if (/\.warm/.test(r.url())) loaded.push(r.url()); });
  const comfort = async (p, act) => {
    await open(p, '/');
    await btn(p, 'Comfort').click();
    const sheet = p.getByRole('dialog');
    await act(sheet);
    await p.waitForTimeout(500);
    await btn(sheet, 'Close').first().click();
    await expect(sheet).toHaveCount(0);
  };
  const warmSwitch = (sheet) => sheet.getByRole('switch', { name: /^Warm/ });
  const noTrace = async (p) => {
    await open(p, '/start');
    await expect(p.getByText('Who starts?')).toBeVisible();
    await expect(p.getByRole('dialog').getByText(/warm/i)).toHaveCount(0);
  };

  await step('nobody asked for it: not a word and not a byte', async () => {
    await noTrace(a);
    expect(loaded).toEqual([]);
  });
  await step('one switch alone changes nothing on either phone', async () => {
    await comfort(a, async (sheet) => { await warmSwitch(sheet).click(); });
    await noTrace(a);
    await noTrace(b);
    expect(loaded).toEqual([]);
  });

  let game;
  const holding = (turn, id, kind = 'dare') => ({ turn, kind, cardId: id, setting: 'apart' });
  await step('with both on the row appears, and a Warm game stays quiet', async () => {
    await comfort(b, async (sheet) => { await warmSwitch(sheet).click(); });
    await open(a, '/start');
    const sheet = a.getByRole('dialog');
    await expect(sheet.getByRole('switch', { name: /^Warm deck/ })).toBeChecked();
    await btn(sheet, 'Apart').click();
    await fits(a, 'the sheet');
    await shot('warm-row', { only: 'a' });
    await btn(sheet, 'Deal').click();
    await expect(a.getByText('Warm', { exact: true })).toBeVisible();
    await a.getByRole('radio', { name: /^Share/ }).click();
    await cardId(a);
    await btn(a, 'Said it on a call').click();
    await expect(waiting(a)).toBeVisible();
    game = gameId(a);
    await open(b, `/m/${game}`);
    await expect(btn(b, 'Tell me later')).toHaveCount(0);
  });

  let warmCard;
  await step('a Warm card is in B’s hand when A switches Warm off', async () => {
    warmCard = await b.evaluate(async () => {
      const { daresDeck } = await import('/src/features/party-dare-share/decks.ts');
      const pack = await daresDeck.def.packs.find((p) => p.id.includes('warm')).load();
      return pack.find((c) => c.setting === 'anywhere' && c.apart?.via === 'text' && !c.apart.check)?.id ?? pack.find((c) => c.setting !== 'together').id;
    });
    await hold(b, game, holding(2, warmCard));
    await expect(b.locator(`[data-card="${warmCard}"]`)).toBeVisible();
    await expect(btn(b, 'Add a photo')).toHaveCount(0);
    await expect(btn(b, 'Take a photo')).toHaveCount(0);
    await shot('warm-card', { only: 'b' });
    const toasts = b.locator('[data-toast]');
    await comfort(a, async (sheet) => { await warmSwitch(sheet).click(); });
    await expect(b.locator(`[data-card="${warmCard}"]`)).toHaveCount(0);
    await cardId(b);
    await expect(b.getByText("That card is resting. Here's another.")).toBeVisible();
    await expect(b.getByText('Warm deck resting')).toBeVisible();
    await expect(toasts).toHaveCount(0);
    expect(await b.locator('[data-card]').getAttribute('data-card')).toMatch(/^ds[sd]-\d+$/);
  });
  await shot('warm-resting', { only: 'b' });

  await step('back on: the card is played, then rests in the log when B switches off', async () => {
    await comfort(a, async (sheet) => { await warmSwitch(sheet).click(); });
    await expect(b.getByText('Warm', { exact: true })).toBeVisible();
    await hold(b, game, holding(2, warmCard));
    await expect(b.locator(`[data-card="${warmCard}"]`)).toBeVisible();
    const words = b.getByLabel('Your words');
    if (await words.count()) { await words.fill('You, in that jumper'); await btn(b, 'Send').click(); } else await btn(b, 'Did it').click();
    await expect(waiting(b)).toBeVisible();
    await open(a, `/m/${game}`);
    await expect(a.locator('[data-review="2"]')).toBeVisible();
    await expect(a.getByText('This card is resting.')).toHaveCount(0);
    await comfort(b, async (sheet) => { await warmSwitch(sheet).click(); });
    await open(b, `/m/${game}`);
    for (const p of [a, b]) await expect(p.getByText('This card is resting.')).toBeVisible();
    await expect(a.getByText('You, in that jumper')).toHaveCount(0);
  });

  await step('one game can rest its Warm deck for good', async () => {
    await comfort(b, async (sheet) => { await warmSwitch(sheet).click(); });
    await expect(a.getByText('Warm', { exact: true })).toBeVisible();
    await btn(a, 'Game options').click();
    await a.getByRole('menuitem', { name: 'Rest the Warm deck for this game' }).click();
    await expect(a.getByText('Warm deck resting')).toBeVisible();
    await btn(a, 'Game options').click();
    await expect(a.getByRole('menuitem', { name: /Warm/ })).toHaveCount(0);
    await expect(a.getByRole('menuitem', { name: 'Filters' })).toBeVisible();
    await a.keyboard.press('Escape');
  });

  await step('it ends with a reward and without a post', async () => {
    const was = await wallet(a);
    await btn(a, "That's enough").click();
    await expect(a.getByText('Cards down.')).toBeVisible();
    await expect.poll(() => wallet(a), { timeout: 15000 }).not.toBe(was);
    for (const p of [a, b]) {
      const posts = await p.evaluate(async () => {
        const { db } = await import('/src/core/sdk/index.ts');
        await db.load('core.feed');
        return JSON.stringify(db.list('core.feed'));
      });
      expect(posts).not.toContain('party-dare-share');
    }
    expect(JSON.stringify(await docs(a, 'party-play-kit.storyQueue'))).not.toContain('party-dare-share');
  });

  await step('a topic B leaves out is gone from A’s phone too', async () => {
    const pick = await a.evaluate(async () => {
      const { daresDeck } = await import('/src/features/party-dare-share/decks.ts');
      const pack = await daresDeck.def.packs[0].load();
      const card = pack.find((c) => c.topics?.includes('family') && c.setting !== 'together');
      return card?.id ?? null;
    });
    ctx.log('fenced card', pick);
    if (!pick) throw new Error('the dares have no family card to test with');
    await hold(a, 'new', { ...holding(1, pick), pending: { config: { warm: false, cap: null } } });
    await open(a, '/new');
    await expect(a.locator(`[data-card="${pick}"]`)).toBeVisible();
    await comfort(b, async (sheet) => { await sheet.getByRole('group', { name: 'Topics to leave out' }).getByRole('button', { name: /family/i }).click(); });
    await expect(a.locator(`[data-card="${pick}"]`)).toHaveCount(0);
    await cardId(a);
    await expect(a.getByText("That card is resting. Here's another.")).toBeVisible();
  });
  void goto;
}
