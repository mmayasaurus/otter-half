// The quiet corners: names inside choices, notices that arrive late, a swap under an open sheet, reminders taken back.
//   node scripts/play.mjs us-tide-question --file src/features/us-tide-question/care.play.mjs --w 430
// Phone A runs in the dark theme, phone B at 360 px in the light one: the other way round from e2e.play.mjs.
export const timeout = 600;

const SDK = '/src/core/sdk/index.ts';
const PROMPTS = '/src/kits/us-prompt-kit/index.ts';
const DAYS = 'us-tide-question.days';

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors }) {
  const btn = (p, name) => p.getByRole('button', { name, exact: true });
  const sheet = (p) => p.getByRole('dialog');
  const docs = (p, coll) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, coll]);
  const notices = async (p) => (await docs(p, 'core.inbox')).filter((d) => d.data?.feature === 'us-tide-question').map((d) => d.data);
  const ago = (n) => a.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() - k); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-'); }, n);
  const wash = (id, promptId) => a.evaluate(async ([sdk, prompts, coll, day, pid]) => {
    const { db } = await import(sdk);
    const kit = await import(prompts);
    await kit.prepare(['daily']);
    const q = kit.getPrompt(pid);
    await db.set(coll, day, { v: 1, day, promptId: q.id, promptText: q.text, form: q.form, depth: q.depth, source: 'pack', passed: [], answered: {}, seen: {}, starred: {} });
    await db.flush();
  }, [SDK, PROMPTS, DAYS, id, promptId]);
  const both = async (id) => { await open(a, `/day/${id}`); await open(b, `/day/${id}`); };
  const pick = (p, name) => p.locator('label').filter({ hasText: name }).first().click();
  const tuck = async (p) => {
    await btn(p, 'Tuck it in').click();
    await sheet(p).getByRole('button', { name: 'Tuck it in' }).click();
    await expect(sheet(p)).toHaveCount(0);
  };
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await b.setViewportSize({ width: 360, height: 740 });
  await a.emulateMedia({ colorScheme: 'dark' });
  await a.evaluate(() => localStorage.setItem('oh.pref.theme', JSON.stringify('dark')));
  await reload(a);
  // Today is dealt first, so that nothing below meets the first-visit card.
  await expect(btn(a, 'Swap this question')).toBeVisible();

  await step('a choice that names the partner reads right in History and in the scrapbook', async () => {
    const id = await ago(1);
    await wash(id, 'ds-045');
    await both(id);
    await pick(a, `After ${pair.b.name}`);
    await tuck(a);
    await expect(btn(b, 'Tuck it in and open')).toBeVisible();
    await shot('care-01-theirs-only');
    await pick(b, `After ${pair.a.name}`);
    await btn(b, 'Tuck it in and open').click();
    await expect(btn(b, 'Keep this one')).toBeVisible({ timeout: 20_000 });
    await btn(b, 'Keep this one').click();
    await fits(b);
    await b.waitForTimeout(900);
    await btn(b, 'Keep this one').scrollIntoViewIfNeeded();
    await shot('care-02-open-foot', b);
    await open(b, '/history');
    const row = b.getByRole('list', { name: 'Opened pairs' }).getByRole('listitem').first();
    await expect(row).toContainText(`You: After ${pair.a.name}`);
    await expect(row).toContainText(`${pair.b.name === pair.a.name ? '' : pair.a.name}: After ${pair.b.name}`);
    await expect(b.getByText('{partner}')).toHaveCount(0);
    await shot('care-03-history', b);
    const kept = await b.evaluate(async (sdk) => {
      const { db } = await import(sdk);
      await db.load('us-common-kit.keepsakes');
      return JSON.stringify(db.list('us-common-kit.keepsakes').map((d) => d.data));
    }, SDK);
    expect(kept).not.toContain('{partner}');
  });

  await step('a swap under an open sheet closes it and offers the words back', async () => {
    const id = await ago(2);
    await wash(id, 'ds-001');
    await both(id);
    await expect(btn(b, 'Swap this question')).toBeVisible();
    const box = a.getByRole('textbox', { name: /Your answer|Finish the sentence/ });
    const typed = (await box.count()) > 0;
    if (typed) await box.fill('Half a thought about breakfast');
    else { await a.locator('label').filter({ has: a.getByRole('radio') }).first().click(); await a.getByRole('textbox', { name: /Add a few words/ }).fill('Half a thought about breakfast'); }
    await btn(a, 'Tuck it in').click();
    await expect(sheet(a)).toBeVisible();
    await btn(b, 'Swap this question').click();
    await expect(sheet(a)).toHaveCount(0, { timeout: 15_000 });
    const offer = a.getByRole('group', { name: 'The question changed. Keep what you wrote?' });
    await expect(offer.getByRole('button', { name: 'Use it' })).toBeInViewport({ timeout: 10_000 });
    await a.waitForTimeout(700);
    await shot('care-04-kept-words', a);
    await offer.getByRole('button', { name: 'Use it' }).click();
    await expect(offer).toHaveCount(0);
  });

  await step('"save for in person" taken back takes its reminder along', async () => {
    const id = await ago(3);
    await wash(id, 'ds-220');
    await open(a, `/day/${id}`);
    await btn(a, 'More for this question').click();
    await a.getByRole('menuitem', { name: 'Save for in person' }).click();
    const reminders = async () => (await docs(a, 'us-seal-kit.talkLater')).filter((d) => d.data?.target?.id === id && !d.data.deletedAt).length;
    await expect.poll(reminders).toBe(1);
    await btn(a, 'Take it back').click();
    await expect(a.getByText('Back in your hands.')).toBeVisible();
    await expect.poll(reminders).toBe(0);
  });

  await step('two answers sealed without knowing of each other leave one notice, and opening clears it', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/i, /Failed to fetch/i, /Failed to load resource/i, /net::ERR/);
    const id = await ago(4);
    await wash(id, 'ds-045');
    await both(id);
    await expect(btn(b, 'Tuck it in')).toBeVisible();
    await b.context().setOffline(true);
    await pick(b, 'After a snack');
    await tuck(b);
    await pick(a, 'A terrible pun');
    await tuck(a);
    await expect(btn(a, 'Send mine now')).toBeVisible();
    await b.context().setOffline(false);
    await expect(btn(a, 'Open together')).toBeVisible({ timeout: 45_000 });
    await expect(btn(b, 'Open together')).toBeVisible({ timeout: 45_000 });
    const about = async (p) => (await notices(p)).filter((n) => n.link?.endsWith(id)).map((n) => n.title);
    await expect.poll(async () => (await about(a)).filter((t) => /tucked an answer/.test(t)).length, { timeout: 30_000 }).toBe(0);
    await btn(a, 'Open together').click();
    await btn(b, 'Open together').click();
    await expect(btn(a, 'Keep this one')).toBeVisible({ timeout: 15_000 });
    await expect(btn(b, 'Keep this one')).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => [...(await about(a)), ...(await about(b))], { timeout: 30_000 }).toEqual([]);
  });

  await step('a sent-ahead answer taken back: the next one says it goes straight out', async () => {
    const id = await ago(5);
    await wash(id, 'ds-220');
    await both(id);
    await pick(a, 'When food arrives');
    await tuck(a);
    await btn(a, 'Send mine now').click();
    await sheet(a).or(a.getByRole('alertdialog')).getByRole('button', { name: 'Send it' }).click();
    await btn(a, 'Take it back').click();
    await expect(a.getByText(`As soon as you send it, ${pair.b.name} can read it.`)).toBeVisible();
    await expect(btn(a, 'Send it')).toBeEnabled();
    await a.waitForTimeout(500);
    await shot('care-05-straight-out', a);
    await btn(a, 'Send it').click();
    await expect(b.getByText('Add yours whenever you like')).toBeVisible({ timeout: 15_000 });
  });
}
