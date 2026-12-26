// Photos, bottles, "said it", and the three-game limit (spec section 10, items 7, 8, 9, 14, 15).
import { tools } from './tools.mjs';

// Pulling the plug makes the browser log every request that fails; nothing else is let through.
export const allowErrors = [/ERR_INTERNET_DISCONNECTED|WebSocket/];
export const timeout = 480;

export default async function (ctx) {
  const { a, b, shot, step, expect, open, pair } = ctx;
  const { btn, chip, gameId, hold, docs, fits, waiting, quickTurn, cardId } = tools(ctx);
  const plain = { warm: false, cap: null };
  const picture = async (p, hue) => Buffer.from(await p.evaluate((h) => {
    const c = document.createElement('canvas');
    c.width = 900; c.height = 700;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 700);
    sky.addColorStop(0, `hsl(${h} 70% 75%)`); sky.addColorStop(1, `hsl(${h + 40} 60% 45%)`);
    g.fillStyle = sky; g.fillRect(0, 0, 900, 700);
    g.fillStyle = 'white'; g.beginPath(); g.moveTo(250, 420); g.lineTo(650, 420); g.lineTo(560, 540); g.lineTo(340, 540); g.fill();
    return c.toDataURL('image/png').split(',')[1];
  }, hue), 'base64');
  let game;

  await step('a photo dare: take, look, send, and the partner sees it', async () => {
    await hold(a, 'new', { turn: 1, kind: 'dare', cardId: 'dsd-0006', setting: 'apart', pending: { config: plain } });
    await expect(a.getByText('A new game, one card away')).toBeVisible();
    await a.getByRole('button', { name: /^Your card/ }).click();
    await expect(btn(a, 'Take a photo')).toBeVisible();
    await expect(btn(a, 'Send photo')).toBeDisabled();
    await expect(btn(a, 'Did it, no photo')).toBeVisible();
    await a.locator('[data-photo-input]').setInputFiles({ name: 'reach.png', mimeType: 'image/png', buffer: await picture(a, 200) });
    await expect(a.getByAltText('Your photo, not sent yet')).toBeVisible();
    await fits(a, 'the photo preview');
    await shot('photo-preview', { only: 'a' });
    await btn(a, 'Send photo').click();
    await expect(waiting(a)).toBeVisible({ timeout: 20000 });
    game = gameId(a);
    await open(b, `/m/${game}`);
    await expect(b.getByRole('button', { name: /^Open: Photo for the dare/ })).toBeVisible();
  });
  await shot('photo-arrived');

  await step('the partner opens it and removes it for both', async () => {
    await b.getByRole('button', { name: /^Open: Photo for the dare/ }).click();
    await expect(btn(b, 'Save to my phone')).toBeVisible();
    await shot('photo-open', { only: 'b' });
    await btn(b, 'Remove photo').first().click();
    await btn(b.getByRole('dialog').last(), 'Remove photo').click();
    for (const p of [a, b]) await expect(p.getByText('Photo removed.')).toBeVisible();
  });

  await step('a share said aloud together shows as said, not typed', async () => {
    await chip(b, 'Together').click();
    await b.getByRole('radio', { name: /^Share/ }).click();
    await cardId(b);
    await expect(btn(b, 'Said it')).toBeVisible();
    await shot('together-share', { only: 'b' });
    await btn(b, 'Said it').click();
    await expect(waiting(b)).toBeVisible();
    await expect(a.getByText('Said it out loud')).toBeVisible();
    await chip(a, 'Apart').click();
  });

  await step("B's bottle reaches A unsigned and is signed only once it is played", async () => {
    await b.getByRole('button', { name: /^Write a bottle/ }).click();
    await b.getByRole('textbox').nth(1).fill('Wave at the next bird you see. Mean it.');
    await btn(b, 'Cork it').last().click();
    await expect(b.getByText('adrift')).toBeVisible();
    const [bottle] = (await docs(b, 'party-deck-kit.custom')).filter((d) => JSON.stringify(d.data).includes('Wave at the next bird'));
    await a.waitForTimeout(1000);
    await hold(a, game, { turn: 3, kind: 'dare', cardId: `btl_${bottle.id}`, bottle: true, authorId: pair.b.memberId, setting: 'apart' });
    await expect(a.getByText('A bottle washed up')).toBeVisible();
    await expect(a.getByText('Wave at the next bird you see. Mean it.')).toBeVisible();
    await expect(a.getByText(/From your otter/)).toHaveCount(0);
    await shot('bottle-in-hand', { only: 'a' });
    const did = btn(a, 'Did it');
    await did.click();
    await expect(a.getByText(/^From your otter, /)).toBeVisible();
    await a.waitForTimeout(900);
    await shot('bottle-signed', { only: 'a' });
    await btn(a, 'Nice').click();
    await expect(waiting(a)).toBeVisible();
    await expect(b.getByText('found')).toBeVisible();
    await open(b, `/m/${game}`);
    await expect(b.getByText(/^Your bottle washed up\./)).toBeVisible();
    await shot('bottle-came-back', { only: 'b' });
  });

  await step('three games are the limit; wrapping one makes room', async () => {
    for (let i = 0; i < 2; i++) {
      await open(a, '/new');
      await quickTurn(a, 'Share');
    }
    await open(a, '/');
    await expect(a.getByText('Three games on the go. Wrap one up to start another.')).toBeVisible();
    await expect(btn(a, 'New game')).toBeDisabled();
    await expect(btn(a, 'One quick card')).toBeDisabled();
    await fits(a, 'the full lobby');
    await shot('lobby-full', { only: 'a', fullPage: true });
    await open(a, '/new/quick');
    await expect(a.getByText('Out at sea')).toBeVisible();
    await a.getByRole('button', { name: /^With / }).first().click();
    await a.context().setOffline(true);
    await btn(a, "That's enough").click();
    await expect(a.getByText('Cards down.')).toBeVisible();
    await a.context().setOffline(false);
    await open(a, '/');
    await expect(btn(a, 'New game')).toBeEnabled();
  });

  await step('one quick card goes straight to the otter', async () => {
    await btn(a, 'One quick card').click();
    await expect(a.getByRole('status', { name: /otter/ })).toBeVisible();
    await a.waitForTimeout(650);
    await shot('otter-picks', { only: 'a' });
    await cardId(a);
    await expect(a.getByText(/tonight you are/i)).toHaveCount(0);
  });

  await step('a game that is gone, and an address that never was', async () => {
    await open(b, '/m/nothing-here');
    await expect(b.getByText('This game has drifted away.')).toBeVisible({ timeout: 15000 });
    await open(b, '/one');
    await expect(b.getByRole('heading', { name: 'Dare or Share' })).toBeVisible();
    expect(new URL(b.url()).pathname).toMatch(/^\/f\/party-dare-share\/?$/);
  });
}
