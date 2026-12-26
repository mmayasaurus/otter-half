// Two phones on the real route '/': a live touch, a bottle and its replay, no signal, privacy, the dock and the nap.
export const timeout = 600; // several waits for presence and for a page to come back

const docsOf = (page, coll) => page.evaluate(async (c) => {
  const { db } = await import('/src/core/sdk/index.ts');
  return (await db.fetch(c)).map((d) => ({ id: d.id, data: d.data ?? null, locked: d.locked ?? false }));
}, coll);
const meOf = (page) => page.evaluate(async () => (await import('/src/core/sdk/index.ts')).session.get().me);

/** `--unpaired`: a Raft of one. Touches are a sound toy, and nothing of them is written down. */
async function alone({ a, shot, step, expect }) {
  await step('alone: an outline, an invite and otter sounds', async () => {
    await expect(a.getByTestId('float')).toBeVisible();
    await expect(a.getByText('Room for one more').first()).toBeVisible();
    await expect(a.getByRole('heading', { name: 'Otter sounds' })).toBeVisible();
    await expect(a.getByRole('heading', { name: 'Paw Hold' })).toHaveCount(0);
    await expect(a.getByText(/invite/i).first()).toBeVisible();
    expect(await a.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
  await step('alone: a touch plays here and is stored nowhere', async () => {
    await a.locator('[data-touch=chirp]').first().click();
    await expect(a.getByTestId('touch-caption')).toContainText(/Just for you|The sea enjoyed it/);
    await a.waitForTimeout(3000);
    expect(await docsOf(a, 'meta-home.touchdays')).toEqual([]);
  });
  await shot('alone');
}

export default async function (ctx) {
  const { a, b, shot, step, expect, open, log } = ctx;
  if (!b) return alone(ctx);
  const caption = (page) => page.getByTestId('touch-caption');
  const float = (page) => page.getByTestId('float');
  const nameA = (await meOf(a)).name;
  const nameB = (await meOf(b)).name;
  const idA = (await meOf(a)).id;
  /** A's touch counters, as a phone sees them. */
  const sentByA = async (page) => {
    const day = (await docsOf(page, 'meta-home.touchdays')).find((d) => d.id.startsWith(idA))?.data;
    return { live: day?.live ?? 0, bottled: day?.bottled ?? 0 };
  };
  let bottled = 0;
  // When each of A's touches left, and how long B's answer took: tells a slow machine from a phone that never answers.
  const leftAt = new Map();
  const answeredIn = new Map();
  a.on('websocket', (ws) => {
    const read = (f) => {
      if (!String(f.payload).includes('"meta-home.touch"')) return {};
      return JSON.parse(String(f.payload)).d ?? {};
    };
    ws.on('framesent', (f) => {
      const d = read(f);
      if (d.t === 'touch') leftAt.set(d.id, Date.now());
    });
    ws.on('framereceived', (f) => {
      const d = read(f);
      if (d.t === 'ack' && leftAt.has(d.id)) answeredIn.set(d.id, Date.now() - leftAt.get(d.id));
    });
  });
  const touch = (page, id) => page.locator(`[data-touch=${id}]`).first();

  await step('the shell shows the Float at / on both phones', async () => {
    for (const p of [a, b]) {
      await expect(float(p)).toBeVisible();
      await expect(p.getByRole('heading', { level: 1 })).toHaveCount(1);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await expect(a.getByTestId('coach-otters')).toBeVisible();
    await a.getByTestId('coach-otters').getByRole('button').click();
    await expect(a.getByTestId('coach-touch')).toBeVisible();
    await expect(a.getByTestId('coach-otters')).toHaveCount(0);
  });
  await shot('first-day');

  // On a brand-new Raft the shell may publish "unseen" until the next screen change: see
  // docs/requests/meta-home--presence-stuck-unseen.md. Once the levels are stored, a fresh start publishes the truth.
  // Motion is off for the live touch: drawn in software on a busy machine, the animations alone outlast the 1.5 s.
  await step('both phones open again with their privacy levels stored', async () => {
    for (const p of [a, b]) {
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await expect.poll(async () => (await docsOf(p, 'meta-settings.privacy')).length, { timeout: 60_000 }).toBe(1);
      await p.goto('about:blank');
      await open(p);
      await expect(float(p)).toBeVisible();
    }
  });
  await step('both on the Float: the presence glow lights', async () => {
    await expect(a.getByTestId('presence-glow')).toBeVisible({ timeout: 45_000 });
  });
  await step('a coo lands live, without a bottle or an inbox item', async () => {
    // On a busy machine an ack can take longer than the 1.5 s a touch waits; that one is bottled, as it should be.
    let before;
    for (let tries = 0; ; tries++) {
      before = await sentByA(a);
      await touch(a, 'coo').click();
      const landed = await a.getByText('Landed').first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
      if (landed) break;
      const id = [...leftAt.keys()].at(-1);
      log(`coo ${tries + 1} did not land: ${!id ? 'never left as a live touch' : answeredIn.has(id) ? `answered after ${answeredIn.get(id)} ms` : 'no answer within 15 s'}`);
      expect(tries).toBeLessThan(7); // eight at most: twelve bottles a day would change the captions below
      await a.waitForTimeout(3000);
    }
    await expect(caption(b)).toContainText(nameA);
    await expect.poll(async () => (await sentByA(b)).live).toBe(before.live + 1);
    expect((await sentByA(b)).bottled).toBe(before.bottled);
    if (before.bottled === 0) expect(JSON.stringify(await docsOf(b, 'core.inbox'))).not.toContain('meta-home.touch');
  });
  await shot('coo-landed');
  for (const p of [a, b]) await p.emulateMedia({ reducedMotion: null });

  await step('B leaves; two chirps become one waiting item', async () => {
    await b.goto('about:blank');
    await expect(a.getByTestId('presence-glow')).toHaveCount(0, { timeout: 60_000 });
    bottled = (await sentByA(a)).bottled;
    await touch(a, 'chirp').click();
    await expect(a.getByText(new RegExp(`(Bottled for|floating over to) ${nameB}`)).first()).toBeVisible({ timeout: 45_000 });
    await a.waitForTimeout(700);
    await touch(a, 'chirp').click();
    await expect.poll(async () => (await sentByA(a)).bottled).toBe(bottled + 2);
  });
  await step('B comes back: one caption for both, then never again', async () => {
    // The caption is up for seconds only: watch for it from before the page opens.
    const both = caption(b).filter({ hasText: `2 chirps from ${nameA}` });
    const heard = (ms) => both.waitFor({ timeout: ms }).then(() => true, () => false);
    const first = heard(90_000);
    await open(b);
    expect(await first).toBe(true);
    await expect.poll(async () => (await docsOf(b, 'meta-home.me'))[0]?.data?.touchCursor ?? null, { timeout: 45_000 }).not.toBeNull();
    const day = (await docsOf(b, 'meta-home.touchdays')).find((d) => d.id.startsWith(idA)).data;
    expect(Object.keys(day).sort()).toEqual(['bottled', 'day', 'from', 'live', 'seq', 'updatedAt']);
    await b.goto('about:blank');
    const again = heard(25_000);
    await open(b);
    await expect(float(b)).toBeVisible();
    expect(await again).toBe(false);
  });
  await shot('after-the-bottle');

  await step('no signal: the touch is queued and sails on reconnect', async () => {
    await a.context().setOffline(true);
    await expect(float(a).getByText(/^At sea/).last()).toBeVisible({ timeout: 45_000 }); // the Float knows it, not only the browser
    await a.evaluate(() => {
      const line = document.querySelector('[data-testid=touch-caption]');
      window.__said = [];
      new MutationObserver(() => window.__said.push(line.textContent)).observe(line, { childList: true, characterData: true, subtree: true });
    });
    const said = caption(a).filter({ hasText: "sets sail when signal's back" }).waitFor({ timeout: 45_000 }).then(() => true, () => false);
    await touch(a, 'whistle').click();
    if (!(await said)) throw new Error(`captions after the tap: ${JSON.stringify(await a.evaluate(() => window.__said))}`);
    await a.context().setOffline(false);
    await expect.poll(async () => (await sentByA(b)).bottled, { timeout: 60_000 }).toBe(bottled + 3);
  });

  await step('my private document stays mine', async () => {
    const mine = await docsOf(a, 'meta-home.me');
    expect(mine.find((d) => d.id === idA)?.data?.lastOpenDay).toMatch(/^\d{4}-\d\d-\d\d$/);
    const seen = (await docsOf(b, 'meta-home.me')).filter((d) => d.id === idA && d.data);
    expect(seen).toEqual([]);
    const shared = JSON.stringify([await docsOf(b, 'meta-home.float'), await docsOf(b, 'meta-home.touchdays')]);
    for (const word of ['lastOpenDay', 'touchCursor', 'dismissed', 'pace', 'coach']) expect(shared).not.toContain(word);
  });

  await step('the dock keeps four of my choosing', async () => {
    await a.goto('about:blank');
    await open(a, '/?dock=edit');
    const sheet = a.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await expect(a.locator('[data-dock]')).toHaveCount(4);
    await a.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  });

  await step('A calls it a day and shares the nap; B sees a napping otter', async () => {
    await a.getByText("That's me for today").click();
    await a.getByRole('dialog').getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(a.getByTestId('tucked-strip')).toBeVisible();
    await expect(b.getByTestId('partner-otter')).toHaveAccessibleName(new RegExp(`${nameA}, napping`), { timeout: 45_000 });
  });
  await shot('tucked-and-napping');
}
