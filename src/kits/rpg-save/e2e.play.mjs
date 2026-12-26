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
  /** What this phone celebrated since the last call. */
  const moments = (page) => page.evaluate(() => {
    const seen = window.rpgSeen ?? [];
    if (!window.rpgSeen) window.rpgSave.onMoment((m) => window.rpgSeen.push(m.t));
    window.rpgSeen = [];
    return seen;
  });
  /** Opens the next node, with both picks when the way forks. */
  const goOn = async (pages) => {
    const ways = await pages[0].getByRole('button', { name: /^Way \d/ }).count();
    // at a fork everybody taps at the same moment, and nobody has to tap twice
    await Promise.all((ways > 1 ? pages : pages.slice(0, 1)).map((p) => p.getByRole('button', { name: /^Way 1/ }).click()));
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

  await step('a half-made answer survives a reload in the same second', async () => {
    await press(a, 'Start an answer');
    await a.reload();
    await expect(id(a, 'draft')).toHaveText('half a thought');
    for (const page of both) await expect(id(page, 'steps')).toContainText('free now');
  });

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
    for (const page of both) await moments(page);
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
    for (const page of both) expect((await moments(page)).filter((m) => m === 'drops')).toHaveLength(1);
  });
  await shot('paid-once');

  await step('at a fork both tap at the same moment, each another way: one of them opens on both phones', async () => {
    const ways = await a.getByRole('button', { name: /^Way \d/ }).count();
    expect(ways).toBeGreaterThan(1);
    await Promise.all([a.getByRole('button', { name: /^Way 1/ }).click(), b.getByRole('button', { name: /^Way 2/ }).click()]);
    for (const page of both) await expect(id(page, 'moment')).toBeVisible();
    expect((await agreed()).open).not.toBe(null);
    for (const page of both) {
      expect((await state(page)).steps).toBe(3);
      await expect(id(page, 'asks')).toHaveText('nothing asked');
    }
    await press(a, 'Finish');
    await expect.poll(async () => (await agreed()).open).toBe(null);
  });

  await step('a two-key craft asks the other one, and stops asking when it is called off', async () => {
    const pledge = await a.evaluate(() => window.rpgSave.rpg.pledge({ key: 'try', kind: 'rc-try', myCost: {}, partnerCost: {}, bundle: { mats: { 'spare-line': 1 } } }));
    await expect(id(b, 'asks')).toHaveText('two-key');
    await a.evaluate((p) => window.rpgSave.rpg.cancelPledge(p), pledge);
    await expect(id(b, 'asks')).toHaveText('nothing asked');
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

  await step('a plan sealed without a signal is played with Fray when it is back', async () => {
    const run = await a.evaluate(async () => {
      const kit = window.rpgSave;
      const r = await kit.rpg.openRun({ kind: 'untangle', defId: 'ch0-enc-loose-threads', origin: { free: true }, returnTo: '/' });
      kit.driver(r).start();
      kit.driver(r).setFrayMode(true);
      return r;
    });
    const fight = () => a.evaluate((r) => { const v = window.rpgSave.driver(r).view(); return [v.status, v.run?.battle?.exchanges ?? 0, v.waitingOffline]; }, run);
    await expect.poll(fight).toEqual(['plan', 0, false]);
    await a.context().setOffline(true);
    await expect.poll(() => a.evaluate(() => window.rpgSave.env.online())).toBe(false);
    await a.evaluate((r) => window.rpgSave.driver(r).lock({ actions: [{ use: 'basic', targets: [] }] }), run);
    await expect.poll(fight).toEqual(['plan', 0, true]);
    await a.context().setOffline(false);
    await expect.poll(fight, { timeout: 30_000 }).toEqual(['plan', 1, false]);
    await a.evaluate((r) => window.rpgSave.driver(r).stop(), run);
  });

  await step('something real is put aside for B', async () => {
    const found = await a.evaluate(async () => Object.values((await window.rpgSave.rpg.grant({ loot: [{ tableId: 'loot-snarl', level: 1 }] }, 'cache.try')).items).map((l) => l.length));
    expect(found).toHaveLength(2);
    expect(Math.min(...found)).toBeGreaterThan(0);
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
    expect((await state(b)).items).toBeGreaterThan(0);
    // B is on that stop's screen now, so the invitation has done its work
    await expect(id(b, 'asks')).toHaveText('nothing asked');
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

  await step('they see the Snarl through, and the expedition ends for both', async () => {
    for (const page of both) await expect(id(page, 'fight')).toContainText('plan live');
    for (let i = 0; i < 60 && (await state(a)).open.phase === 'plan'; i++) {
      const { exchanges } = (await state(a)).open;
      await Promise.all(both.map((p) => press(p, 'Seal a plan')));
      for (const page of both) await expect.poll(async () => (await state(page)).open.exchanges).toBe(exchanges + 1);
    }
    expect((await agreed()).open.phase).toBe('done');
    await press(b, 'Finish');
    for (const page of both) await expect(id(page, 'moment')).toBeHidden();
    const { yarn } = await agreed();
    expect(yarn.some((k) => k === 'run.snarl' || k === 'run.regroup')).toBe(true);
    for (const page of both) await expect(id(page, 'asks')).toHaveText('nothing asked');
  });
  await shot('snarl-over');
}
