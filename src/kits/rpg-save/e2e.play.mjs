// The shared save on two real phones: one campaign from two sign-ups, forks, sealed plans, one payout, Fray and coming back.
export const route = '/src/kits/rpg-save/dev/live.html';
export const timeout = 600;

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const both = [a, b];
  const id = (page, name) => page.getByTestId(name);
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const press = (page, name) => button(page, name).click();
  const done = (page) => expect(page).toHaveTitle(/^(done|refused)/);
  /** What the kit on that phone holds, read through its own selectors. */
  const state = (page) => page.evaluate(() => {
    const { read } = window.rpgSave;
    const e = read.expedition();
    const run = e?.openRunId ? read.run(e.openRunId) : undefined;
    return {
      xp: read.campaign()?.partyXp ?? 0, level: read.level(), path: e?.path ?? null, at: e?.at ?? null, status: e?.status ?? null,
      open: run ? { id: run.id, kind: run.kind, together: run.together, phase: run.battle?.phase ?? null, round: run.battle?.round ?? 0, exchanges: run.battle?.exchanges ?? 0, real: run.battle?.real ?? [] } : null,
      battle: run?.battle ? JSON.stringify([run.battle.state, run.battle.lastEvents]) : null,
      steps: read.steps().banked, items: read.items({ ownerId: read.me() }).length, mats: read.materials(),
      yarn: read.yarn({}).map((y) => y.kind),
    };
  });

  /**
   * Waits until both phones hold the same, and returns it. A shared write shows at once on the phone that made it and is
   * taken back when the other phone was first, so a single look can catch a phone in between.
   */
  const agreed = async () => {
    const shared = async (page) => { const { xp, path, at, status, open, battle, yarn } = await state(page); return { xp, path, at, status, open, battle, yarn }; };
    await expect.poll(async () => { const [x, y] = await Promise.all(both.map(shared)); return JSON.stringify(x) === JSON.stringify(y) && x.yarn.length > 0; }).toBe(true);
    return state(a);
  };
  /** Opens the next node, with both picks when the way forks. */
  const goOn = async (pages) => {
    const [first, second] = pages;
    const ways = await first.getByRole('button', { name: /^Way \d/ }).count();
    await first.getByRole('button', { name: /^Way 1/ }).click();
    await done(first);
    if (ways > 1 && second && !(await state(first)).open) {
      await expect(id(second, 'votes')).toContainText('theirs in');
      await second.getByRole('button', { name: /^Way 1/ }).click();
      await done(second);
    }
    for (const page of pages) await expect(id(page, 'moment')).toBeVisible();
  };
  const fightOn = async (page) => {
    const { open } = await state(page);
    if (!open || !['untangle', 'knotty', 'snarl'].includes(open.kind)) return false;
    await expect.poll(async () => (await state(page)).open?.phase).toMatch(/plan|done/); // it starts a moment after it opens
    return (await state(page)).open.phase === 'plan';
  };

  await step('two people sign up at the same moment and share one campaign', async () => {
    await a.getByLabel('Tender name').fill('Pebble');
    await b.getByLabel('Tender name').fill('Moss');
    await Promise.all([press(a, 'Sign as Breakwater'), press(b, 'Sign as Whipcord')]);
    for (const page of both) {
      await expect(id(page, 'party')).toContainText('Pebble');
      await expect(id(page, 'party')).toContainText('Moss');
      await expect(id(page, 'steps')).toContainText('free now');
    }
  });

  await step('both set out at once: one expedition', async () => {
    await Promise.all(both.map((p) => press(p, 'Set out')));
    for (const page of both) await expect(page.getByRole('button', { name: /^Way 1/ })).toBeVisible();
    const x = await agreed();
    expect(x.path).toEqual([]);
    expect(x.yarn.filter((k) => k === 'expedition.set-out')).toHaveLength(1);
  });
  await shot('set-out');

  await step('sealed answers open together', async () => {
    await press(a, 'Seal an answer');
    await expect(id(b, 'kettle')).toHaveText('theirs-sealed nothing yet');
    await press(b, 'Seal an answer');
    for (const page of both) await expect(id(page, 'kettle')).toContainText('both answer of');
  });

  let fights = 0;
  await step('they walk until an untangling, side by side, and no Step is spent', async () => {
    for (let i = 0; i < 6 && !(await fightOn(a)); i++) {
      if (!(await state(a)).open) await goOn(both);
      if (await fightOn(a)) break;
      await press(a, 'Finish');
      for (const page of both) await expect.poll(async () => (await state(page)).open).toBe(null);
    }
    expect(await fightOn(a)).toBe(true);
    for (const page of both) expect((await state(page)).steps).toBe(3);
  });

  await step('both seal a plan: both phones show the same round', async () => {
    for (const page of both) await expect(id(page, 'fight')).toContainText('plan live');
    for (let i = 0; i < 40 && (await fightOn(a)); i++) {
      const before = (await state(a)).open;
      await Promise.all(both.map((p) => press(p, 'Seal a plan')));
      for (const page of both) await expect.poll(async () => (await state(page)).open?.exchanges).toBe(before.exchanges + 1);
      const x = await agreed();
      expect(x.open.round).toBe(before.round + 1);
      expect(x.open.real).toHaveLength(2);
      if (i === 0) await shot('one-round');
      fights += 1;
    }
    expect(fights).toBeGreaterThan(0);
    for (const page of both) await expect(id(page, 'fight')).toContainText('done');
  });

  await step('both phones finish it at the same moment: it is paid once, and each has their own find', async () => {
    const before = await agreed();
    const receipts = await Promise.all(both.map((p) => p.evaluate((run) => window.rpgSave.rpg.finishRun(run, { result: 'x', bundle: { mats: { 'spare-line': 2 } } }), before.open.id)));
    expect(receipts.map((r) => r.duplicate).sort()).toEqual([false, true]);
    expect({ ...receipts[0], duplicate: false }).toEqual({ ...receipts[1], duplicate: false });
    const after = await agreed();
    expect(after.open).toBe(null);
    expect(after.xp - before.xp).toBe(12); // 10 for an untangling, and a quarter on top for two
    expect(after.path).toHaveLength(before.path.length + 1);
    for (const page of both) expect((await state(page)).mats['spare-line']).toBeGreaterThanOrEqual(2);
    const lines = (s) => s.yarn.filter((k) => k.startsWith('run.')).length;
    expect(lines(after)).toBe(lines(before) + 1);
  });
  await shot('paid-once');

  await step('at a fork both pick the same way', async () => {
    const ways = await a.getByRole('button', { name: /^Way \d/ }).count();
    expect(ways).toBeGreaterThan(1);
    await b.getByRole('button', { name: /^Way 2/ }).click();
    await expect(id(a, 'votes')).toContainText('theirs in');
    await a.getByRole('button', { name: /^Way 2/ }).click();
    await expect(a).toHaveTitle(/"decidedBy":"agreed"/);
    await press(a, 'Finish');
    await expect.poll(async () => (await agreed()).open).toBe(null);
  });

  await step('B leaves, and Fray holds the other end of a fight', async () => {
    await b.goto('about:blank');
    await expect(id(a, 'steps')).not.toContainText('free now', { timeout: 60_000 });
    const out = await a.evaluate(async () => {
      const kit = window.rpgSave;
      const run = await kit.rpg.openRun({ kind: 'untangle', defId: 'ch0-enc-loose-threads', origin: { free: true }, returnTo: '/' });
      const d = kit.driver(run);
      d.start();
      const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => { setTimeout(r, 50); }); };
      await until(() => d.view().status === 'plan');
      for (let i = 0; i < 20 && d.view().status === 'plan'; i++) {
        const { exchanges } = d.view().run.battle;
        await d.lock({ actions: [0, 1, 2].map(() => ({ use: 'basic', targets: [] })) });
        await until(() => d.view().canFray);
        await d.continueWithFray();
        await until(() => d.view().run.battle.exchanges > exchanges);
      }
      const { battle } = d.view().run;
      d.stop();
      const r = await kit.rpg.finishRun(run, { result: 'x', bundle: { mats: { 'spare-line': 1 } } });
      return { phase: battle.phase, tempo: battle.tempo, real: battle.real.length, took: r.took.length, forBoth: Object.keys(r.mats).length };
    });
    expect(out).toEqual({ phase: 'done', tempo: 'echo', real: 1, took: 1, forBoth: 2 });
  });

  await step('A walks on alone: one Step, not two', async () => {
    const before = await state(a);
    await goOn([a]);
    expect((await state(a)).open.kind).toBe('camp');
    expect((await state(a)).steps).toBe(before.steps - 1);
    await press(a, 'Finish');
    await expect.poll(async () => (await state(a)).open).toBe(null);
    expect((await state(a)).steps).toBe(before.steps - 1);
  });

  await step('A reaches the Snarl: it waits for B and costs nothing', async () => {
    const before = await state(a);
    await a.getByRole('button', { name: /^Way 1: snarl/ }).click();
    await expect(a).toHaveTitle(/"blocked":"waiting"/);
    await expect(id(a, 'moment')).toHaveText('snarl waiting');
    expect((await state(a)).steps).toBe(before.steps);
  });
  await shot('waiting', { only: 'a' });

  await step('B comes back: one notice, the find, the Yarn and the place on the map', async () => {
    const mine = await state(a);
    await goto(b, route);
    await expect(id(b, 'party')).toContainText('Moss');
    const now = await agreed();
    expect(now.yarn).toEqual(mine.yarn);
    expect(now.path).toEqual(mine.path);
    expect((await state(b)).mats['spare-line']).toBeGreaterThanOrEqual(4);
    await expect(id(b, 'inbox')).toHaveText('1 together');
  });

  await step('and they start the Snarl together', async () => {
    for (const page of both) await expect(id(page, 'moment')).toHaveText('snarl ready');
    for (const page of both) await expect(id(page, 'fight')).toContainText('plan live');
    await Promise.all(both.map((p) => press(p, 'Seal a plan')));
    await expect.poll(async () => (await agreed()).open.exchanges).toBe(1);
    expect((await agreed()).open.real).toHaveLength(2);
  });

  await step('offline, a shared write is refused and nothing moves; a reload brings everything back', async () => {
    const before = await state(a);
    await a.context().setOffline(true);
    await expect.poll(() => a.evaluate(() => window.rpgSave.env.online())).toBe(false);
    const why = await a.evaluate(() => window.rpgSave.rpg.grant({ xp: 5 }, 'offline-try').then(() => 'resolved', (e) => e.reason));
    expect(why).toBe('offline');
    expect((await state(a)).xp).toBe(before.xp);
    await a.context().setOffline(false);
    await reload(a);
    await expect.poll(async () => (await state(a)).xp).toBe(before.xp);
    expect((await state(a)).yarn).toEqual(before.yarn);
  });
  await shot('back-again');
}
