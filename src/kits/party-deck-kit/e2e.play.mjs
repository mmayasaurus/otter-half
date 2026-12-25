// Two phones on the real Worker: acceptance 20 of the spec, then the Warm switch, retire and undo, and the same
// ceremony once for each partner. Afterwards the in-memory gallery on phone A, in both themes and at 360 px.
const PAGE = '/src/kits/party-deck-kit/dev/demo.html';
export const route = `${PAGE}?live=1`;
export const timeout = 600;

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

export default async function ({ a, b, shot, step, expect, goto, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/); // B is taken offline on purpose
  const ready = (p) => expect(table(p)).toHaveAttribute('data-status', 'ready', { timeout: 60000 });
  let first = [];

  await step('B is offline; A deals two rounds, hearts a card and corks a bottle', async () => {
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
    await a.getByRole('button', { name: 'Cork it' }).click();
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

  await step('A retires a card: it rests on both phones until Undo', async () => {
    const other = first.filter((c) => !isMoney(c))[1];
    const at = (p) => p.locator(`[data-round] [data-card="${other.id}"]`);
    await menu(at(a), 'Not for us');
    await a.getByRole('button', { name: 'Retire it' }).click();
    for (const p of [a, b]) await expect(at(p)).toHaveAttribute('data-source', 'resting', { timeout: 30000 });
    const undo = a.getByRole('button', { name: 'Undo' });
    if (await undo.count()) { // eight seconds can pass on a loaded machine; the unit test covers Undo every time
      await undo.click();
      for (const p of [a, b]) await expect(at(p)).toHaveAttribute('data-source', 'pack', { timeout: 30000 });
    }
  });

  await step('A plays the deck out: each partner gets the ceremony once', async () => {
    const title = (p) => p.getByRole('dialog', { name: 'You finished the deck.' });
    for (let i = 0; i < 16 && !(await title(a).count()); i++) {
      const before = await a.locator('[data-round]').count();
      await deal(a);
      await expect(a.locator('[data-round]')).toHaveCount(before + 1, { timeout: 30000 });
      await a.waitForTimeout(300);
    }
    for (const p of [a, b]) await expect(title(p)).toBeVisible({ timeout: 30000 });
    await a.waitForTimeout(2500);
    await shot('ceremony');
    await a.getByRole('button', { name: 'Bring in the tide' }).click();
    await expect(title(a)).toHaveCount(0);
    await expect(title(b)).toBeVisible();
    await b.getByRole('button', { name: 'Bring in the tide' }).click();
    await a.waitForTimeout(2000);
    for (const p of [a, b]) {
      await goto(p, route);
      await ready(p);
      await p.waitForTimeout(1500);
      await expect(title(p)).toHaveCount(0);
      await expect(table(p)).toHaveAttribute('data-cycle', '2');
    }
  });

  await step('the gallery: light on A, dark at 360 px on B', async () => {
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
