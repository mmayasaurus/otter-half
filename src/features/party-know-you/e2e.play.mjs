// Acceptance 19 on two phones: a round sealed while the other phone is away, a second one banked, the reveal on each
// side in its own time, one payment each, the same reef on both phones; then a live round, a question set aside, a topic
// left out, and a stage of an evening.
export const timeout = 800;

const visibleText = (page) => page.locator('main').last().innerText();
const next = (page) => page.getByRole('button', { name: 'Next', exact: true });
/** Read this module's documents through the app's own SDK. */
const docs = (page, coll) => page.evaluate(async (name) => {
  const { db } = await import('/src/core/sdk/index.ts');
  await db.load(name);
  return db.list(name).filter((d) => d.data).map((d) => ({ id: d.id, ...d.data }));
}, coll);

export default async function ({ a, b, shot, step, expect, open, reload, allowErrors, log }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/);
  const start = (page, mode) => page.locator(`[data-start="${mode}"]`).click();
  const options = (page) => page.locator('[data-stage="ChoiceRow"] [role="radio"]');

  /** One Both Ways question. `mine`: option number or text to type; `guess`: 0 to 3, or 4 for "Something else". */
  async function answer(page, { mine, note, guess, seal }) {
    await expect(page.locator('[data-part="mine"]')).toBeVisible({ timeout: 30000 });
    if (seal === undefined || guess !== undefined) await expect(next(page)).toBeDisabled();
    if (typeof mine === 'string') {
      await page.getByRole('button', { name: 'Something else' }).click();
      await page.getByRole('textbox').first().fill(mine);
    } else await options(page).nth(mine).click();
    if (note) await page.getByPlaceholder('Add a note, if you like').fill(note);
    await next(page).click();
    await expect(page.locator('[data-part="guess"]')).toBeVisible();
    await page.locator('[data-stage="PredictRow"] [role="radio"]').nth(guess).click();
    if (seal) await page.getByRole('button', { name: 'Seal', exact: true }).click();
    else await next(page).click();
  }
  const sealIt = (page) => page.getByRole('button', { name: 'Seal the bubble' }).click();
  /** Watch every beat of a reveal; returns what the live region said for each. */
  async function watch(page, beats) {
    const heard = [];
    for (let i = 0; i < beats; i += 1) {
      await expect(page.locator('[data-stage="RevealStage"]')).toBeVisible({ timeout: 30000 });
      await expect(next(page)).toBeEnabled({ timeout: 20000 });
      heard.push(await page.locator('[data-reveal-live]').innerText());
      if (i === 1) await shot(`beat-${page === a ? 'a' : 'b'}`);
      await next(page).click();
    }
    return heard;
  }

  await step('an empty lobby on both phones', async () => {
    for (const p of [a, b]) {
      await expect(p.getByText('Your reef starts with one round.')).toBeVisible();
      await expect(p.locator('[data-start="both-ways"]')).toBeVisible();
    }
    await shot('lobby-empty');
  });

  await step('B goes away; A answers a quick dip, and a reload keeps the place', async () => {
    await b.context().setOffline(true);
    await a.getByRole('radio', { name: 'Quick dip (2)' }).click();
    if (await a.getByRole('radio', { name: 'Pop all at the end' }).count()) await a.getByRole('radio', { name: 'Pop all at the end' }).click();
    await start(a, 'both-ways');
    await expect(a.locator('[data-part="mine"]')).toBeVisible({ timeout: 30000 });
    await shot('question');
    await answer(a, { mine: 0, guess: 0 });
    await expect(options(a)).toHaveCount(4);
    await a.waitForTimeout(600);
    await reload(a);
    await answer(a, { mine: 'soup, always soup', note: 'after a long day', guess: 2 });
    await expect(a.getByText('One last look')).toBeVisible();
    await expect(a.getByText(/You: soup, always soup · Your guess: /)).toBeVisible();
    await shot('review');
    await sealIt(a);
    await expect(a.getByText('Sealed and floating.')).toBeVisible();
    await shot('sealed');
    expect(await visibleText(a)).not.toMatch(/waiting for|hasn't|not answered|yet to/i);
  });

  await step('A changes an answer, seals again, and banks a second round', async () => {
    await a.getByRole('button', { name: 'Change my answers' }).click();
    await expect(a.getByText('One last look')).toBeVisible({ timeout: 20000 });
    await expect(a.getByText(/You: soup, always soup/)).toBeVisible();
    await sealIt(a);
    await a.getByRole('button', { name: 'Bank another round' }).click();
    await start(a, 'both-ways');
    await answer(a, { mine: 1, guess: 1 });
    await answer(a, { mine: 1, guess: 4 });
    await sealIt(a);
    await expect(a.getByText('Sealed and floating.')).toBeVisible();
    await open(a, '/');
    await expect(a.getByText('2 rounds floating')).toBeVisible();
    await shot('two-floating');
  });

  await step('B comes back, answers the first round and sees it pop at once', async () => {
    await b.context().setOffline(false);
    const ready = b.getByText('A round is ready for you');
    await expect(ready).toHaveCount(2, { timeout: 60000 });
    const early = await docs(b, 'party-play-kit.entries');
    expect(JSON.stringify(early)).not.toContain('soup');
    await ready.first().click();
    await answer(b, { mine: 1, guess: 0 }); // my guess for A lands; A's guess for me does not
    await answer(b, { mine: 2, guess: 3 }); // my guess for A does not; A's guess for me does
    await sealIt(b);
    const heard = await watch(b, 4);
    log(heard.join(' | '));
    expect(heard.filter((t) => t.includes('In sync.')).length).toBe(2);
    expect(heard.filter((t) => t.includes('New discovery.')).length).toBe(2);
    expect(heard.join(' ')).toContain('soup, always soup, with a note: after a long day');
    await expect(b.getByText('One worth a story')).toBeVisible();
    await shot('follow-up');
    await b.getByRole('button', { name: 'Tell me later' }).click();
    await b.getByRole('button', { name: 'See what grew' }).click();
  });

  await step('B reads shared totals and gets Shells', async () => {
    await expect(b.getByText('2 new discoveries · 2 in sync')).toBeVisible();
    await expect(b.getByText('4 pieces of coral added')).toBeVisible();
    await expect(b.locator('[data-rewards]')).toBeVisible({ timeout: 30000 });
    await b.waitForTimeout(900);
    await shot('summary');
    expect(await visibleText(b)).not.toMatch(/%|knows? more|points/i);
  });

  await step('A finds it ready to pop; the reef spoils nothing before that', async () => {
    await expect(a.getByText('Ready to pop')).toBeVisible({ timeout: 30000 });
    await expect(a.getByText('Your reef starts with one round.')).toBeVisible();
    await open(a, '/reef');
    await expect(a.getByText('Bubbles are waiting to pop')).toBeVisible();
    await expect(a.locator('[data-reef-totals]')).toHaveText(/^0 pieces/);
    await a.getByText('Bubbles are waiting to pop').click();
    await watch(a, 4);
    await a.getByRole('button', { name: 'See what grew' }).click();
    await expect(a.getByText('2 new discoveries · 2 in sync')).toBeVisible();
    await expect(a.locator('[data-rewards]')).toBeVisible({ timeout: 30000 });
  });

  await step('the same reef on both phones, one keepsake per discovery, nobody paid twice', async () => {
    for (const p of [a, b]) {
      await p.getByRole('button', { name: 'See the reef' }).click();
      await expect(p.locator('[data-reef-totals]')).toHaveText('4 pieces · 2 in sync · 2 new discoveries', { timeout: 20000 });
    }
    await a.waitForTimeout(1800);
    await shot('reef');
    const [ca, cb] = [await docs(a, 'party-know-you.coral'), await docs(b, 'party-know-you.coral')];
    const strip = (l) => JSON.stringify(l.map((c) => [c.id, c.area, c.answer, c.known]));
    expect(ca.length).toBe(4);
    expect(strip(ca)).toBe(strip(cb));
    const paid = JSON.stringify(await docs(a, 'party-play-kit.finishes'));
    const [round] = await docs(a, 'party-know-you.rounds');
    for (const p of [a, b]) {
      await open(p, `/s/${round.id}`);
      await expect(p.getByText('Into the reef')).toBeVisible({ timeout: 30000 });
      await p.waitForTimeout(1200);
    }
    expect(JSON.stringify(await docs(a, 'party-play-kit.finishes'))).toBe(paid);
    expect((await docs(a, 'party-know-you.rounds')).length).toBe(1);
    const kept = (await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.moduleId === 'party-know-you');
    expect(kept.length).toBe(2);
    log(kept.map((k) => `${k.title} → ${k.link}`).join(' | '));
    // The keepsake's link opens its coral.
    await open(b, kept[0].link.replace('/f/party-know-you', ''));
    await expect(b.locator('[data-detail]')).toBeVisible();
    await shot('coral-detail');
  });

  await step('a live round pops question by question, and "Not for us" takes a question out for both', async () => {
    await open(b, '/');
    await open(a, '/');
    await a.getByRole('radio', { name: 'Quick dip (2)' }).click();
    await a.getByRole('radio', { name: 'Pop one by one' }).click();
    await start(a, 'about-us');
    await expect(b.getByText('A live round is open. Jump in.')).toBeVisible({ timeout: 30000 });
    await b.getByText('A live round is open. Jump in.').click();
    for (const p of [a, b]) {
      await options(p).nth(2).click();
      await p.getByRole('button', { name: 'Seal', exact: true }).click();
    }
    // A sealed first and went on to the next question; the pop waits for a tap there.
    await a.getByRole('button', { name: 'Bubble ready' }).click({ timeout: 30000 });
    const said = await Promise.all([a, b].map((p) => watchOne(p)));
    for (const s of said) expect(s).toContain('Twin Tide.');
    await b.getByRole('button', { name: 'Card options' }).click();
    await b.getByRole('menuitem', { name: 'Not for us' }).click();
    await b.getByRole('button', { name: 'Set it aside' }).click();
    for (const p of [a, b]) await expect(p.getByText('Into the reef').or(p.getByText('One worth a story'))).toBeVisible({ timeout: 30000 });
    await shot('live-done');
    expect((await docs(a, 'party-know-you.coral')).filter((c) => c.subject === 'us').length).toBe(1);
  });
  await step('B leaves a topic out; the next round on the other phone is dealt without it', async () => {
    await open(b, '/');
    await b.getByRole('button', { name: 'Game settings' }).click();
    await b.getByRole('menuitem', { name: 'Comfort' }).click();
    await b.getByRole('button', { name: /^Topics to leave out/ }).click();
    for (const name of ['Family', 'Health, body and mind', 'Work']) await b.getByRole('button', { name, exact: true }).click();
    await b.waitForTimeout(1500);
    const before = new Set((await docs(a, 'party-play-kit.sessions')).map((s) => s.id));
    await open(a, '/');
    await a.getByRole('radio', { name: 'Round (5)' }).click();
    await start(a, 'both-ways');
    await expect(a.locator('[data-part="mine"]')).toBeVisible({ timeout: 30000 });
    const [dealt] = (await docs(a, 'party-play-kit.sessions')).filter((s) => !before.has(s.id));
    const topics = await a.evaluate(async (ids) => {
      const { ME_CARDS } = await import('/src/features/party-know-you/content/me.ts');
      return ids.map((id) => ME_CARDS.find((c) => c.id === id)?.topics ?? []);
    }, dealt.steps.map((s) => s.cardId));
    expect(topics.length).toBe(5);
    for (const t of topics) for (const fenced of ['family', 'health', 'work']) expect(t).not.toContain(fenced);
  });

  await step('a stage of an evening: no lobby, one session for both, and a one-line result to take back', async () => {
    const path = await a.evaluate(async () => {
      const { encodeEntry } = await import('/src/kits/party-play-kit/entry-codec.ts');
      return `/go/${encodeEntry({ launch: { playlistId: 'evening1', stepIndex: 0, returnTo: '/f/party-know-you/reef', mode: 'both-ways', rounds: 2 } })}`;
    });
    await Promise.all([open(a, path), open(b, path)]);
    for (const p of [a, b]) await expect(p.locator('[data-part="mine"]')).toBeVisible({ timeout: 40000 });
    expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
    for (const p of [a, b]) await answer(p, { mine: 0, guess: 0, seal: true });
    // Whoever sealed first is on the next question already; the other phone goes straight to the pop.
    await a.getByRole('button', { name: 'Bubble ready' }).click({ timeout: 30000 });
    await Promise.all([a, b].map((p) => watch(p, 2)));
    for (const p of [a, b]) await answer(p, { mine: 1, guess: 1, seal: true });
    await Promise.all([a, b].map((p) => watch(p, 2)));
    for (const p of [a, b]) {
      const on = p.getByRole('button', { name: 'See what grew' });
      await expect(on.or(p.getByText('Into the reef'))).toBeVisible({ timeout: 30000 });
      if (await on.count()) await on.click();
      await expect(p.getByRole('button', { name: 'Back to the evening' })).toBeVisible();
      await expect(p.locator('[data-rewards]')).toBeVisible({ timeout: 30000 });
    }
    const [result] = await docs(a, 'party-play-kit.handoffs');
    expect(result.summaryLine).toContain('4 in sync');
    await shot('evening');
    await a.getByRole('button', { name: 'Back to the evening' }).click();
    await expect(a.locator('[data-reef-totals]')).toBeVisible();
  });

  async function watchOne(page) {
    await expect(next(page)).toBeEnabled({ timeout: 40000 });
    const text = await page.locator('[data-reveal-live]').innerText();
    await next(page).click();
    return text;
  }
}
