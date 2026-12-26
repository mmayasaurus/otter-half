// Two phones on the real Worker: acceptance 20 of the spec, then the Warm switch, retire and undo, and a tide that both
// finish at once: paid and posted once, celebrated once on each phone. Afterwards the in-memory gallery, in both
// themes, at 360 and 430 px. Phone A is a small one in the light, phone B a large one in the dark.
const PAGE = '/src/kits/party-deck-kit/dev/demo.html';
export const route = `${PAGE}?live=1`;
export const timeout = 900;

const SECRET = 'Which song is stuck to our first summer?';
const table = (p) => p.getByTestId('live');
const round = (p, n) => p.locator(`[data-round="${n}"]`);
const cards = (p, n) => round(p, n).locator('[data-card]');
const read = (p, n) => cards(p, n).evaluateAll((els) => els.map((e) => ({ id: e.dataset.card, source: e.dataset.source,
  topics: (e.dataset.topics ?? '').split(' '), text: e.querySelector('p')?.textContent })));
const deal = (p) => p.getByRole('button', { name: 'Deal five' }).click();
const menu = async (card, item) => {
  await card.getByRole('button', { name: 'Card options' }).click();
  await card.page().getByRole('menuitem', { name: item, exact: true }).click();
};

export default async function ({ a, b, pair, baseUrl, shot, step, expect, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/); // each phone is taken offline once, on purpose
  /** What the server holds, as partner A may read it. */
  const stored = async (coll) => {
    const res = await fetch(`${baseUrl}/api/docs?coll=${coll}&since=0`, { headers: { Authorization: `Bearer ${pair.a.token}` } });
    return ((await res.json()).docs ?? []).map((d) => d.data).filter(Boolean);
  };
  const ready = (p) => expect(table(p)).toHaveAttribute('data-status', 'ready', { timeout: 60000 });
  let first = [];

  await step('B is offline; A deals two rounds, hearts a card and corks a bottle', async () => {
    await a.setViewportSize({ width: 360, height: 740 });
    await b.setViewportSize({ width: 430, height: 932 });
    await goto(a, `${route}&theme=light`);
    await goto(b, `${route}&theme=dark`);
    await ready(a);
    await ready(b);
    await b.context().setOffline(true);
    for (const n of [1, 2]) {
      await deal(a);
      await expect(cards(a, n)).toHaveCount(5, { timeout: 30000 });
    }
    first = [...await read(a, 1), ...await read(a, 2)];
    expect(new Set(first.map((c) => c.id)).size).toBe(10);
    await a.getByLabel('A conversation card', { exact: true }).fill(SECRET);
    await a.getByRole('button', { name: 'Cork it' }).dblclick(); // an eager thumb still makes one bottle
    await expect(a.getByText('Corked. It will wash up when it\'s ready.')).toBeVisible();
    await expect(a.getByTestId('readable')).toContainText(SECRET);
  });

  const isMoney = (c) => c.topics.includes('money');
  const kept = () => first.find((c) => !isMoney(c));

  await step('A hearts a card that no fence will touch', async () => {
    await menu(a.locator(`[data-card="${kept().id}"]`).first(), 'Heart');
    await shot('a-two-rounds-b-offline');
  });

  await step('still offline, B leaves out Money and deals a round', async () => {
    await b.getByRole('button', { name: /^Topics to leave out/ }).click();
    await b.getByRole('button', { name: 'Money' }).click();
    await expect(b.getByRole('button', { name: 'Money' })).toHaveAttribute('aria-pressed', 'true');
    await deal(b);
    await expect(cards(b, 1)).toHaveCount(5, { timeout: 30000 });
    const own = await read(b, 1);
    expect(own.filter((c) => c.topics.includes('money') || c.source === 'resting')).toEqual([]);
    const ids = new Set(first.map((c) => c.id));
    expect(own.filter((c) => ids.has(c.id))).toEqual([]);
  });

  await step('B returns: the same ten cards, with Money resting on both phones and no name on it', async () => {
    await b.context().setOffline(false);
    for (const p of [a, b]) {
      await expect(p.locator('[data-round]')).toHaveCount(3, { timeout: 60000 });
      for (const c of first) {
        const card = p.locator(`[data-round] [data-card="${c.id}"]`);
        await expect(card).toHaveAttribute('data-source', isMoney(c) ? 'resting' : c.source, { timeout: 45000 });
        if (!isMoney(c)) await expect(card).toContainText(c.text);
      }
    }
    expect(first.filter(isMoney).length).toBeGreaterThan(0);
    await a.getByRole('button', { name: /^Topics to leave out/ }).click();
    await expect(a.getByRole('button', { name: 'Money' })).toBeVisible();
    await expect(a.locator('[aria-label="Topics to leave out"] [aria-pressed="true"]')).toHaveCount(0);
  });

  await step('B sees a count and no text; both phones agree on the progress', async () => {
    await expect(b.getByTestId('waiting')).toHaveText('1 bottle waiting');
    expect(await b.locator('body').innerText()).not.toContain(SECRET);
    const seen = async (p) => Number(await table(p).getAttribute('data-seen'));
    await expect.poll(async () => (await seen(a)) === (await seen(b)) && (await seen(a)) > 0, { timeout: 30000 }).toBe(true);
    await shot('synced');
  });

  await step('B hearts the same card: it is in Ours on both, and can be dealt from there', async () => {
    await expect(table(b)).toHaveAttribute('data-ours', '');
    await menu(b.locator(`[data-round] [data-card="${kept().id}"]`), 'Heart');
    for (const p of [a, b]) await expect(table(p)).toHaveAttribute('data-ours', kept().id, { timeout: 30000 });
    await a.getByRole('button', { name: 'Deal from Ours' }).click();
    await expect(a.locator(`[data-card="${kept().id}"]`)).toHaveCount(2);
  });

  await step("B deals on until A's bottle washes up on both phones", async () => {
    for (let n = 4; n <= 7; n++) {
      await deal(b);
      await expect(cards(b, n)).toHaveCount(5, { timeout: 30000 });
      if (await b.locator('[data-source="custom"]').count()) break;
    }
    for (const p of [a, b]) await expect(p.locator('[data-round] [data-source="custom"]')).toContainText(SECRET, { timeout: 30000 });
    await expect(b.getByTestId('waiting')).toHaveText('0 bottles waiting');
  });

  await step('B passes on it quietly: for A it was never found, and nothing on the server names it', async () => {
    const bottles = async () => (await stored('party-deck-kit.custom')).map((c) => ({ text: c.text, found: 'dealtAt' in c || 'dealtNo' in c }));
    const named = async () => JSON.stringify([await stored('party-deck-kit.seen'), await stored('party-deck-kit.cycles')]).includes('btl_');
    expect(await bottles()).toEqual([{ text: SECRET, found: true }]);
    expect(await named()).toBe(true);
    await b.getByRole('button', { name: 'Pass on the bottle quietly' }).click();
    await expect.poll(bottles, { timeout: 30000 }).toEqual([{ text: SECRET, found: false }]);
    await expect.poll(named, { timeout: 30000 }).toBe(false);
    await expect(b.getByTestId('waiting')).toHaveText('1 bottle waiting');
    await expect(a.getByTestId('waiting')).toHaveText('0 bottles waiting');
  });

  await step('Warm waits for both, and rests again when either stops', async () => {
    const warm = (p) => p.getByRole('switch', { name: /^Warm/ }).last();
    const inPlay = (p) => p.getByText('Warm cards are in play.');
    const resting = (p) => p.getByRole('button', { name: 'Warm Currents. Resting' });
    await warm(a).click();
    await expect(warm(a)).toHaveAttribute('aria-checked', 'true');
    await a.waitForTimeout(3000);
    for (const p of [a, b]) { await expect(resting(p)).toBeVisible(); await expect(inPlay(p)).toHaveCount(0); }
    await expect(warm(b)).toHaveAttribute('aria-checked', 'false');
    await warm(b).click();
    for (const p of [a, b]) await expect(inPlay(p)).toBeVisible({ timeout: 45000 });
    await shot('warm-both');
    await warm(a).click();
    for (const p of [a, b]) { await expect(inPlay(p)).toHaveCount(0, { timeout: 45000 }); await expect(resting(p)).toBeVisible(); }
    await expect(warm(b)).toHaveAttribute('aria-checked', 'true');
  });

  await step('A retires a card: Undo brings it back, a second time it rests on both phones', async () => {
    const other = first.filter((c) => !isMoney(c))[1];
    const at = (p) => p.locator(`[data-round] [data-card="${other.id}"]`);
    const retire = async () => {
      await menu(at(a), 'Not for us');
      await a.getByRole('button', { name: 'Retire it' }).click();
    };
    await retire();
    await a.getByRole('button', { name: 'Undo' }).click({ timeout: 7500 });
    await expect(at(a)).toHaveAttribute('data-source', 'pack');
    await retire();
    for (const p of [a, b]) await expect(at(p)).toHaveAttribute('data-source', 'resting', { timeout: 30000 });
  });

  const title = (p) => p.getByRole('dialog', { name: 'You finished the deck.' });
  const KEY = 'party-deck-kit:done:party-deep-dive.cards:1';
  /** One finished tide is worth 10 XP and one line in the feed, whoever finished it and however many times. */
  const paidOnce = async () => {
    const month = new Date().toISOString().slice(0, 7);
    const read = async () => ({
      xp: (await stored('core.wallet')).map((w) => w.xp),
      grants: (await stored('core.grants')).filter((g) => g.key === KEY).map((g) => g.xp),
      feed: (await stored(`core.activity.${month}`)).filter((f) => f.key === KEY).map((f) => f.text),
    });
    await expect.poll(read, { timeout: 45000 }).toEqual({ xp: [10], grants: [10], feed: ['finished the Demo Dive deck'] });
  };

  await step('B lets Money back in, A adds a pack, and they play on until the tide is about to turn', async () => {
    await b.getByRole('button', { name: 'Money' }).click();
    const money = first.find(isMoney);
    for (const p of [a, b]) await expect(p.locator(`[data-round] [data-card="${money.id}"]`)).toHaveAttribute('data-source', 'pack', { timeout: 45000 });
    await a.getByRole('switch', { name: /^Cozy Season/ }).click();
    await expect(table(b)).toHaveAttribute('data-total', '70', { timeout: 30000 });
    const left = async () => Number(await table(a).getAttribute('data-left'));
    for (let i = 0; i < 20 && await left() > 5; i++) {
      const before = await a.locator('[data-round]').count();
      await deal(a);
      await expect(a.locator('[data-round]')).toHaveCount(before + 1, { timeout: 30000 });
      await a.waitForTimeout(300);
    }
    expect(await left()).toBeGreaterThan(0);
    await expect(table(b)).toHaveAttribute('data-left', String(await left()), { timeout: 30000 });
    expect(await stored('core.wallet')).toEqual([]);
  });

  await step('A goes offline and both finish the same tide: one reward, one line in the feed', async () => {
    await a.context().setOffline(true);
    for (const p of [a, b]) {
      for (let i = 0; i < 8 && !(await title(p).count()); i++) {
        await deal(p);
        await p.waitForTimeout(1500);
      }
      await expect(title(p)).toBeVisible({ timeout: 30000 });
    }
    await a.context().setOffline(false);
    await a.waitForTimeout(3000);
    await shot('ceremony');
    await paidOnce();
  });

  await step('each closes the ceremony once, and the water runs out first', async () => {
    const stays = await a.evaluate(() => new Promise((done) => {
      const from = performance.now();
      const look = () => { if (document.querySelector('[role="dialog"]')) requestAnimationFrame(look); else done(performance.now() - from); };
      [...document.querySelectorAll('button')].find((x) => x.textContent === 'Bring in the tide').click();
      look();
    }));
    expect(stays).toBeGreaterThan(600);
    await expect(title(a)).toHaveCount(0);
    await expect(title(b)).toBeVisible();
    await b.getByRole('button', { name: 'Bring in the tide' }).click();
    await expect(title(b)).toHaveCount(0);
    await a.waitForTimeout(2000);
    for (const p of [a, b]) {
      await goto(p, route);
      await ready(p);
      await p.waitForTimeout(1500);
      await expect(title(p)).toHaveCount(0);
      await expect(table(p)).toHaveAttribute('data-cycle', '2');
    }
    await paidOnce();
  });

  await step('the gallery: light at 430 px on A, dark at 360 px on B', async () => {
    await a.setViewportSize({ width: 430, height: 932 });
    await b.setViewportSize({ width: 360, height: 780 });
    await goto(a, `${PAGE}?only=deal,packs&theme=light&warm=1`);
    await goto(b, `${PAGE}?only=deal,packs&theme=dark`);
    for (const p of [a, b]) {
      await p.getByRole('button', { name: 'Deal three' }).click();
      await expect(p.locator('[data-card]')).toHaveCount(3, { timeout: 20000 });
      await p.locator('[data-card]').first().getByRole('button', { name: 'Card options' }).click();
      await p.waitForTimeout(600);
    }
    await shot('menu');
    for (const p of [a, b]) {
      await p.getByRole('menuitem', { name: 'Not for us' }).click();
      await p.waitForTimeout(600);
    }
    await shot('retire');
    for (const p of [a, b]) {
      await p.getByRole('button', { name: 'Retire it' }).click();
      await p.waitForTimeout(500);
    }
    await shot('retired');
    for (const p of [a, b]) await p.locator('[data-card]').nth(1).getByRole('button', { name: 'Card options' }).click();
    for (const p of [a, b]) {
      await p.getByRole('menuitem', { name: "Something's off" }).click();
      await p.waitForTimeout(700);
    }
    await shot('something-off');
    await goto(a, `${PAGE}?only=comfort&theme=light&warm=1`);
    await goto(b, `${PAGE}?only=comfort&theme=dark`);
    for (const p of [a, b]) {
      await p.getByRole('button', { name: /^Topics to leave out/ }).click();
      await p.getByRole('button', { name: 'Money' }).click();
      await p.waitForTimeout(400);
    }
    await shot('comfort');
    await goto(a, `${PAGE}?only=bottles&theme=light`);
    await goto(b, `${PAGE}?only=bottles&theme=dark`);
    for (const p of [a, b]) {
      await p.getByLabel('A conversation card', { exact: true }).fill('What would you put in a time capsule from this week, and who would you want to dig it up? '.repeat(2));
      await p.getByRole('button', { name: 'Add tags' }).first().click();
      await p.waitForTimeout(400);
    }
    await shot('bottle-editor');
    for (const p of [a, b]) {
      expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    }
    await goto(a, `${PAGE}?only=ceremony&theme=light`);
    await goto(b, `${PAGE}?only=ceremony&theme=dark`);
    for (const p of [a, b]) await expect(p.getByRole('dialog')).toBeVisible({ timeout: 30000 });
    await b.waitForTimeout(2500);
    await shot('ceremony-themes');
  });

  await step('text at 200% on B, reduced motion on A: nothing scrolls sideways', async () => {
    await b.addInitScript(() => {
      const grow = () => { document.documentElement.style.fontSize = '200%'; };
      if (document.documentElement) grow();
      else new MutationObserver((_, o) => { if (document.documentElement) { grow(); o.disconnect(); } }).observe(document, { childList: true });
    });
    await a.emulateMedia({ reducedMotion: 'reduce' });
    await a.setViewportSize({ width: 360, height: 780 });
    for (const part of ['progress,packs', 'comfort', 'bottles', 'ceremony']) {
      for (const p of [a, b]) {
        await goto(p, `${PAGE}?only=${part}&theme=${p === a ? 'dark' : 'light'}`);
      }
      for (const p of [a, b]) {
        if (part === 'comfort') await p.getByRole('button', { name: /^Topics to leave out/ }).click();
        if (part === 'bottles') await p.getByRole('button', { name: 'Add tags' }).first().click();
        if (part === 'ceremony') await expect(p.getByRole('dialog')).toBeVisible({ timeout: 30000 });
        await p.waitForTimeout(700);
        expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      }
      await shot(`large-text-${part.replace(',', '-')}`);
    }
  });
}
