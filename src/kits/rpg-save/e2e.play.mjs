// The shared save on two real phones: one campaign from two sign-ups, forks, sealed plans, one payout, Fray and coming back.
export const route = '/src/kits/rpg-save/dev/live.html';
export const timeout = 600;

export default async function ({ a, b, step, shot, expect, reload, allowErrors }) {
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
    return open !== null && open.phase === 'plan';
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
    const [x, y] = await Promise.all(both.map(state));
    expect(x.path).toEqual([]);
    expect(y).toEqual(x);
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
      await Promise.all(both.map((p) => press(p, 'Finish')));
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
      const [x, y] = await Promise.all(both.map(state));
      expect(y.battle).toBe(x.battle);
      expect(x.open.round).toBe(before.round + 1);
      expect(x.open.real).toHaveLength(2);
      if (i === 0) await shot('one-round');
      fights += 1;
    }
    expect(fights).toBeGreaterThan(0);
    for (const page of both) await expect(id(page, 'fight')).toContainText('done');
  });

  await step('both press Finish: it is paid once, and each has their own find', async () => {
    const before = await state(a);
    await Promise.all(both.map((p) => press(p, 'Finish')));
    for (const page of both) await expect.poll(async () => (await state(page)).open).toBe(null);
    await expect.poll(async () => (await state(b)).xp).toBeGreaterThan(before.xp);
    const [x, y] = await Promise.all(both.map(state));
    expect(y.xp).toBe(x.xp);
    // an untangling pays 10, a knotty one more; with both there a quarter on top. Twice would be at least 24.
    expect([12, 22, 25]).toContain(x.xp - before.xp);
    for (const s of [x, y]) expect(s.mats['spare-line']).toBeGreaterThan(0);
    expect(x.yarn.filter((k) => k.startsWith('run.')).length).toBe(before.yarn.filter((k) => k.startsWith('run.')).length + 1);
  });
  await shot('paid-once');

  await step('B leaves, A goes on alone with Fray and one Step', async () => {
    await b.goto('about:blank');
    await expect(id(a, 'steps')).not.toContainText('free now', { timeout: 60_000 });
    const before = await state(a);
    if (before.status !== 'active') { // the short way was already at its end
      await a.evaluate(() => window.rpgSave.rpg.startExpedition({ chapterId: window.rpgSave.read.campaign().chapterId, index: 0, kind: 'far' }));
    }
    const runId = await a.evaluate(async () => {
      const { rpg } = window.rpgSave;
      return rpg.openRun({ kind: 'untangle', defId: window.rpgSave.env.content.get().all('encounter')[0].id, origin: { free: true }, returnTo: '/' });
    });
    const out = await a.evaluate(async (run) => {
      const kit = window.rpgSave;
      const d = kit.driver(run);
      d.start();
      const until = async (ok) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => { setTimeout(r, 50); }); };
      await until(() => d.view().status === 'plan');
      for (let i = 0; i < 20 && d.view().status === 'plan'; i++) {
        const { exchanges } = d.view().run.battle;
        await d.lock({ actions: [0, 1, 2].map(() => ({ use: 'basic', targets: [] })) });
        await until(() => d.view().canFray);
        await d.continueWithFray();
        await until(() => d.view().run.battle.exchanges > exchanges || d.view().status === 'done');
      }
      const { battle } = d.view().run;
      d.stop();
      const r = await kit.rpg.finishRun(run, { result: 'x', bundle: { mats: { 'spare-line': 1 } } });
      return { phase: battle.phase, tempo: battle.tempo, real: battle.real.length, took: r.took.length, forBoth: Object.keys(r.mats).length };
    }, runId);
    expect(out).toEqual({ phase: 'done', tempo: 'echo', real: 1, took: 1, forBoth: 2 });
    const ways = await a.getByRole('button', { name: /^Way \d/ }).count();
    if (ways > 0) {
      await a.getByRole('button', { name: /^Way 1/ }).click();
      await done(a);
      const after = await state(a);
      expect(after.open).not.toBe(null);
      // a Together moment and the main path's free nodes cost nothing; every other node costs exactly one
      expect(after.steps).toBe(after.open.together ? before.steps : before.steps - 1);
    }
  });

  let snarl = '';
  await step('A reaches a Together moment while B is away: it waits', async () => {
    const [run, gate] = await a.evaluate(async () => {
      const { rpg, read } = window.rpgSave;
      const defId = read.content().all('encounter')[0].id;
      const opened = await rpg.openRun({ kind: 'snarl', defId, origin: { free: true }, returnTo: '/', together: true, key: 'the-snarl' });
      return [opened, read.gate(opened).state];
    });
    expect(gate).toBe('waiting');
    snarl = run;
  });

  await step('B comes back: the find, the Yarn and the place on the map are there', async () => {
    const mine = await state(a);
    await b.goto(new URL(route, a.url()).href + new URL(a.url()).hash);
    await expect(id(b, 'party')).toContainText('Moss');
    await expect.poll(async () => (await state(b)).xp).toBe(mine.xp);
    const theirs = await state(b);
    expect(theirs.yarn).toEqual(mine.yarn);
    expect(theirs.path).toEqual(mine.path);
    expect(theirs.mats['spare-line']).toBeGreaterThan(1);
  });

  await step('B has one notice about it, and both may start now', async () => {
    await expect(id(b, 'inbox')).toHaveText('1 together');
    for (const page of both) await expect.poll(() => page.evaluate((run) => window.rpgSave.read.gate(run).state, snarl)).toBe('ready');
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
