// Test only: a plausible year of two people playing, made by the real transactions on a fake server.
import { hash32 } from '@/kits/rpg-engine';
import type { Action, Bundle } from '@/kits/rpg-engine';
import { COLLECTIONS, DAY_MS } from '../../constants';
import { createFakeServer, seedCampaign, settle } from '../../testing';
import type { FakeServer, TestKit } from '../../testing';
import type { RunDoc } from '../../types';

export interface Year { server: FakeServer; a: TestKit; b: TestKit; nodes: number }

const PLAN: Action[] = [{ use: 'basic', targets: [] }, { use: 'basic', targets: [] }, { use: 'guard', targets: [] }];

/** Plays one open fight to its end: Birch plays along when here, Fray holds that end otherwise. */
async function untangle(y: Year, runId: string, together: boolean): Promise<void> {
  const drivers = (together ? [y.a, y.b] : [y.a]).map((k) => k.driver(runId));
  for (const d of drivers) d.start();
  await settle(20);
  for (let i = 0; i < 40; i++) {
    const { run } = drivers[0]!.view();
    if (run?.battle?.phase === 'done') break;
    for (const d of drivers) await d.lock({ actions: PLAN });
    if (!together) await drivers[0]!.continueWithFray();
    await settle(20);
    y.server.clock.advance(800);
    await settle(20);
  }
  for (const d of drivers) d.stop();
}

export async function yearOfPlay(seed: string, nodes = 1000): Promise<Year> {
  const server = createFakeServer();
  const { a, b } = seedCampaign(server, { level: 1 });
  const y: Year = { server, a, b, nodes: 0 };
  /**
   * Every eighth fight is really played; the others take over how that one stands and are settled, which keeps a year at a few seconds.
   * The plan above only guards and always ends at the Kettle: repeating that too would keep them at their first stops all year.
   */
  let ending: RunDoc['battle'];
  let fights = 0;
  const perDay = Math.ceil(nodes / 260);
  const roll = (what: string, n: number): number => hash32(`${seed}|${what}`) % n;
  await a.rpg.setSettings({ pace: 'weekends' });

  for (let day = 0; y.nodes < nodes; day++) {
    // away on some evenings, together on most; five evenings a week
    const together = roll(`together${day}`, 3) > 0;
    b.client.setOnline(together);
    a.client.env.presence.set({ rpg: 1 });
    b.client.env.presence.set({ rpg: 1 });
    for (let i = 0; i < perDay && y.nodes < nodes; i++) {
      const camp = a.read.campaign()!;
      const id = camp.farExpeditionId ?? await a.rpg.startExpedition({ chapterId: camp.chapterId, index: 0, kind: 'far' });
      const [way] = a.read.reachable(id).nodes;
      if (together) await b.rpg.voteRoute(id, a.read.expedition(id)!.at, way!.id);
      await settle(20);
      let opened = await a.rpg.openNode(id, way!.id);
      if ('blocked' in opened && opened.blocked === 'vote') { server.clock.advance(3 * 60 * 60 * 1000); opened = await a.rpg.openNode(id, way!.id); }
      if (!('runId' in opened)) throw new Error(`stuck: ${JSON.stringify(opened)}`);
      const { runId } = opened;
      const run = a.read.run(runId)!;
      await settle(20);
      const fight = ['untangle', 'knotty', 'snarl'].includes(run.kind);
      if (fight && ending && fights++ % 8) server.put(COLLECTIONS.runs, runId, { ...run, battle: { ...ending, state: { ...ending.state, outcome: 'settled' }, real: together ? ['m-a', 'm-b'] : ['m-a'] } });
      else if (fight) await untangle(y, runId, together);
      if (fight) ending = a.read.run(runId)!.battle;
      const result = fight ? 'settled' : 'cleared';
      const mark = roll(`mark${y.nodes}`, 60);
      const bundle: Bundle = {
        loot: fight ? [{ tableId: 'fx-loot-scraps', level: run.level }, ...(roll(`loot${y.nodes}`, 3) ? [] : [{ tableId: 'fx-loot-node', level: run.level }])] : [],
        ...(mark < 40 ? { codex: [{ kind: 'splice', id: `sp-${mark}` }] } : {}),
        ...(mark < 20 ? { flags: { [`sight-${mark}`]: 1 } } : {}),
      };
      await a.rpg.finishRun(runId, {
        result, bundle, took: together ? ['m-a', 'm-b'] : ['m-a'], yarn: fight ? { splice: 'Seawall Whipping', closest: 'm-a' } : { pick: 'left', band: 'clean' },
      });
      await settle(20);
      if (together) await Promise.all([a, b].map((k) => k.rpgMoments.jointAct(`run.${runId}`, 'rpg-battle')));
      y.nodes += 1;
    }
    if (day % 3 === 0) await a.rpg.startTimer({ id: `er-${day}`, kind: 'errand', durationMs: 60 * 60 * 1000, seedKey: `errand|${day}`, payload: { errandId: 'er-fx', level: 5 } });
    if (day % 3 === 1 && a.read.timers('errand')[0]?.status === 'running') await a.rpg.claimTimer(a.read.timers('errand')[0]!.id);
    if (day % 7 === 0) {
      await a.rpg.contribute('hearth', { shells: 5, mats: {} }, `pl-${day}`);
      for (const it of a.read.items({ ownerId: 'm-a' }).slice(6)) await a.rpg.breakDown(it.uid);
      b.client.setOnline(true);
      await settle(20);
      for (const it of b.read.items({ ownerId: 'm-b' }).slice(6)) await b.rpg.breakDown(it.uid);
    }
    server.clock.advance(DAY_MS * (day % 5 === 4 ? 3 : 1));
    b.client.setOnline(true);
    await settle(20);
    if (day % 3 === 0) for (const k of [a, b]) { k.sync.reset(); await k.sync.run(); await settle(20); }
  }
  return y;
}

