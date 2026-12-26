// The deep end, side by side: both pick Dive and switch Warm on; shared hearts; "Keep this" by one and by both; an
// Ours dive; "Not for us"; "Surface now"; calling a dive off.
// Run: node scripts/play.mjs party-deep-dive --file src/features/party-deep-dive/deep.play.mjs
export const timeout = 780;

const PLANS = 'party-deep-dive.plans';
const ANSWERS = 'party-deep-dive.answers';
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

export default async function ({ a, b, pair, shot, step, expect, open, log }) {
  const both = [a, b];
  const at = (page, v, slot) => expect(page.locator(`[data-view="${v}"]${slot === undefined ? '' : `[data-slot="${slot}"]`}`)).toBeVisible({ timeout: 30000 })
    .catch(async (err) => { log(`wanted ${v} ${slot ?? ''}, saw ${await view(page).getAttribute('data-view').catch(() => 'nothing')} ${await view(page).getAttribute('data-slot').catch(() => '')}`); throw err; });
  // A wildcard may turn up in front of a card.
  const reach = async (page, i) => {
    await expect(page.locator(`[data-view="answer"][data-slot="${i}"], [data-view="interlude"][data-slot="${i}"]`)).toBeVisible({ timeout: 30000 });
    if (await view(page).getAttribute('data-view') === 'interlude') { await shot('interlude'); await tap(page, 'Done'); }
    await at(page, 'answer', i);
  };
  const type = async (page, text) => {
    const field = page.getByLabel('Your answer');
    if (!await field.isVisible()) await tap(page, 'or type it');
    await field.fill(text);
    await tap(page, 'Seal it');
  };
  const menu = async (page, item) => { await tap(page, 'Card options'); await page.getByRole('menuitem', { name: item, exact: true }).click(); };
  const planOf = async (page, sid) => (await doc(page, PLANS, sid)).data;
  const warm = [];
  a.on('request', (r) => { if (r.url().includes('warm.warm')) warm.push(r.url()); });

  await step('Warm stays in its box until both switch it on', async () => {
    await open(a, '/ponder');
    await expect(a.locator('[data-ponder]')).toBeVisible({ timeout: 30000 });
    await open(a, '/');
    for (const p of both) {
      await tap(p, 'Comfort settings');
      const sw = p.getByRole('switch', { name: /warm/i }).first();
      await sw.scrollIntoViewIfNeeded();
      if (p === b) expect(warm).toEqual([]);
      await sw.click();
      await p.keyboard.press('Escape');
    }
    await open(a, '/ponder');
    await expect.poll(() => warm.length, { timeout: 30000 }).toBeGreaterThan(0);
  });

  let sid;
  let deepAnswers;
  await step('both pick Dive, in the same room', async () => {
    await open(a, '/new/5');
    await a.getByRole('radio', { name: 'Together', exact: true }).click();
    await a.getByRole('radio', { name: /^Dive\./ }).click();
    await tap(a, 'Dive in');
    await at(a, 'answer', 0);
    await shot('together-card', { only: 'a' });
    sid = sidOf(a);
    await tap(a, 'Said it out loud');
    await b.getByText(/waiting in a 5-card dive/).click();
    await b.getByRole('radio', { name: /^Dive\./ }).click();
    await tap(b, 'Dive in');
    await reach(b, 0);
    await type(b, 'A long summer, two bikes and no plan at all.');
  });

  await step('hearts from both, then a Dive card', async () => {
    for (const i of [0, 1, 2]) {
      if (i > 0) {
        for (const p of both) await reach(p, i);
        await type(a, `From ${pair.a.name}, card ${i + 1}.`);
        await type(b, `From ${pair.b.name}, card ${i + 1}.`);
      }
      for (const p of both) { await at(p, 'reveal', i); await menu(p, 'Heart'); await tap(p, 'Next card'); }
    }
    for (const p of both) await reach(p, 3);
    expect((await planOf(a, sid)).slots[3].depth).toBe(4);
    await shot('dive-card');
    await type(a, 'That I would be too much, and you never once made me feel it.');
    await type(b, 'Quiet mornings. I used to think I was only good at the loud parts.');
    for (const p of both) { await at(p, 'reveal', 3); await expect(p.getByText('Saved to Soundings only if you both keep it.')).toBeVisible({ timeout: 15000 }); }
    for (const p of both) await expect(p.getByRole('button', { name: /Sweetest/i })).toHaveCount(0);
    await tap(a, 'Keep this');
    await shot('dive-reveal');
    deepAnswers = [pair.a, pair.b].map((m) => `${sid}.3.${m.memberId}`);
    for (const p of both) { await tap(p, 'Next card'); await reach(p, 4); await tap(p, 'Said it out loud'); }
    for (const p of both) { await at(p, 'reveal', 4); await tap(p, 'Come up for air'); await at(p, 'summary'); }
    await shot('summary-keep');
    for (const id of deepAnswers) expect(await doc(a, ANSWERS, id)).not.toBeNull();
    for (const p of both) await tap(p, 'Done');
    for (const id of deepAnswers) await expect.poll(() => doc(a, ANSWERS, id), { timeout: 20000 }).toBeNull();
  });

  await step('an Ours dive deals shared hearts first; what both keep stays', async () => {
    await open(a, '/ours');
    await expect(button(a, 'Dive into Ours')).toBeEnabled({ timeout: 20000 });
    await shot('ours', { only: 'a' });
    await tap(a, 'Dive into Ours');
    await a.getByRole('radio', { name: 'Ours', exact: true }).waitFor();
    await a.waitForTimeout(500);
    await shot('setup-ours', { only: 'a' });
    await tap(a, 'Dive in');
    await at(a, 'answer', 0);
    sid = sidOf(a);
    expect((await planOf(a, sid)).slots[0].src).toBe('ours');
    await tap(a, 'Said it out loud');
    await open(b, `/s/${sid}`);
    await tap(b, 'Dive in'); // the last pick is still chosen
    for (const i of [0, 1, 2, 3]) {
      if (i > 0) { await reach(a, i); await type(a, `Kept by both, ${i}.`); }
      await reach(b, i);
      await type(b, `Kept by both too, ${i}.`);
      for (const p of both) {
        await at(p, 'reveal', i);
        await expect(p.getByRole('button', { name: /Tell me later/ })).toBeVisible({ timeout: 15000 });
        if (await button(p, 'Keep this').count()) await tap(p, 'Keep this');
        await tap(p, 'Next card');
      }
    }
    for (const p of both) { await reach(p, 4); await tap(p, 'Said it out loud'); }
    for (const p of both) { await at(p, 'reveal', 4); await tap(p, 'Come up for air'); await tap(p, 'Done'); }
    await open(a, '/soundings');
    const covered = button(a, 'Tap to open').first();
    await expect(covered).toBeVisible({ timeout: 20000 });
    await expect(a.getByText('Quiet mornings.')).toHaveCount(0);
    await shot('soundings-kept', { only: 'a' });
    await covered.click();
    await expect(a.getByText(/Kept by both too/).first()).toBeVisible();
  });

  await step('Not for us lets a card go; Surface now jumps to the last card; a dive can be called off', async () => {
    await open(a, '/new/8');
    await tap(a, 'Dive in');
    await at(a, 'answer', 0);
    sid = sidOf(a);
    const before = (await planOf(a, sid)).slots[0].cardId;
    await menu(a, 'Not for us');
    await tap(a, 'Retire it');
    await expect.poll(async () => (await planOf(a, sid)).slots[0].cardId, { timeout: 15000 }).not.toBe(before);
    await tap(a, 'Dive options');
    await a.getByRole('menuitem', { name: 'Surface now' }).click();
    await at(a, 'answer', 7);
    await expect(a.getByText('Coming up for air.')).toBeVisible();
    await a.waitForTimeout(900);
    await shot('surface-now', { only: 'a' });
    await tap(a, 'Dive options');
    await a.getByRole('menuitem', { name: 'Call it off' }).click();
    await tap(a, 'Call it off');
    await expect(button(a, 'Start a dive')).toBeVisible();
    await open(b, `/s/${sid}`);
    await expect(b.getByText('This dive has drifted off.')).toBeVisible({ timeout: 20000 });
    await shot('gone', { only: 'b' });
  });

  await step('text at twice the size: nothing runs off the side', async () => {
    await open(a, '/new/5');
    await tap(a, 'Dive in');
    await at(a, 'answer', 0);
    const inside = `/s/${sidOf(a)}`;
    for (const [name, path] of [['home', '/'], ['ponder', '/ponder'], ['soundings', '/soundings'], ['card', inside]]) {
      await open(a, path);
      await a.waitForTimeout(700);
      const wide = await a.evaluate(() => { document.documentElement.style.fontSize = '200%'; return document.documentElement.scrollWidth - window.innerWidth; });
      expect(wide, name).toBeLessThanOrEqual(0);
      await a.waitForTimeout(600);
      await shot(`large-${name}`, { only: 'a' });
      await a.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  });
}
