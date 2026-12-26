// Puts one kit together from an environment. index.ts does it with the real one, testing.ts with a fake one.
import { buyApi } from './buy';
import { campaignApi } from './campaign';
import { causeOf, createCeremony } from './ceremony';
import type { Ctx } from './ctx';
import { createPlayedMarks } from './device';
import { createDriver } from './driver';
import type { DriverCore } from './driver';
import type { Env } from './env';
import { expeditionApi } from './expedition';
import { createForkWatch } from './forkWatch';
import { gearApi } from './gear';
import { createHereTracker } from './here';
import { createLinks } from './links';
import { createMoments } from './moments';
import { pledgeApi } from './pledge';
import { questsApi } from './quests';
import { runsApi } from './runs';
import { createSeals } from './seals';
import { createSelectors } from './selectors';
import { stationsApi } from './stations';
import { createStore } from './store';
import { createSync } from './sync';
import { timersApi } from './timers';
import type { ReceiptDoc, RpgApi, RpgMoment } from './types';

export type Kit = ReturnType<typeof createKit>;

export function createKit(env: Env) {
  const store = createStore(env);
  const here = createHereTracker(env);
  const read = createSelectors(env, store, here);
  const links = createLinks(read.me);
  const listeners = new Set<(m: RpgMoment) => void>();
  const told = new Set<string>();
  const emit = (m: RpgMoment): void => {
    // once per phone and cause, whether this phone wrote it or saw it arrive
    const cause = causeOf(m);
    if (cause && told.has(cause)) return;
    if (cause) told.add(cause);
    for (const cb of [...listeners]) {
      try {
        cb(m);
      } catch (err) {
        console.error(err);
      }
    }
  };
  const moments = createMoments({ env, store, here, read, links, emit });
  const x: Ctx = { env, store, here, read, links, emit, moments: moments.api };
  const seals = createSeals(x);
  const played = createPlayedMarks(env);
  const sync = createSync(x, moments, played);
  const gear = gearApi(x);
  const expeditions = expeditionApi(x, seals);
  const forks = createForkWatch(x, expeditions.openNode);
  const runs = runsApi(x, seals);
  const rpg: RpgApi = {
    ...campaignApi(x), ...expeditions, openNode: forks.openNode, ...runs, ...gear, ...buyApi(x, gear.grant), ...pledgeApi(x),
    ...timersApi(x), ...stationsApi(x), ...questsApi(x),
    async finishRun(runId, outcome) {
      const receipt = await runs.finishRun(runId, outcome);
      if (receipt.duplicate) ceremony.answered(runId);
      return receipt;
    },
  };
  const ceremony = createCeremony(x);
  const drivers = new Map<string, DriverCore>();
  const onScreen: { runId: string }[] = [];
  let users = 0;
  let leave: (() => void)[] = [];

  store.start();
  here.start();

  return {
    env, store, here, read, seals, rpg, rpgMoments: moments.api, rpgLinks: links, sync, played,
    onMoment(cb: (m: RpgMoment) => void): () => void {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
    /** One driver per fight; a screen starts and stops it. */
    driver(runId: string): DriverCore {
      let d = drivers.get(runId);
      if (!d) {
        for (const id of [...drivers.keys()].slice(0, Math.max(0, drivers.size - 7))) drivers.delete(id);
        drivers.set(runId, (d = createDriver(x, seals, played, runId)));
      }
      return d;
    },
    /** While a run is on screen the partner's phone may know which one. Returns the way out. */
    enterRun(runId: string): () => void {
      const token = { runId };
      onScreen.push(token);
      env.presence.set({ rpgRun: runId });
      const unwatch = ceremony.watch(runId);
      const note = store.get<ReceiptDoc>('receipts', `notice.${runId}`)?.notice;
      // they are here: the invitation has done its work
      if (note?.open && note.kind === 'together' && note.to === read.me()) void moments.api.resolved(runId).catch(() => undefined);
      return () => {
        const at = onScreen.indexOf(token);
        if (at < 0) return;
        onScreen.splice(at, 1);
        unwatch();
        env.presence.set({ rpgRun: onScreen[onScreen.length - 1]?.runId ?? null });
      };
    },
    /** While a gate is mounted: announce this phone, tell of arrivals, tidy up once. Returns the way out. */
    enter(): () => void {
      users += 1;
      if (users === 1) {
        env.presence.set({ rpg: 1 });
        leave = [here.onArrival(() => emit({ t: 'partner-arrived' })), forks.start()];
      }
      void sync.run().catch(() => undefined);
      void seals.restoreDrafts().catch(() => undefined);
      let left = false;
      return () => {
        if (left) return;
        left = true;
        users -= 1;
        if (users > 0) return;
        env.presence.set({ rpg: null });
        for (const stop of leave) stop();
        leave = [];
        void seals.flushDrafts();
      };
    },
    /** For tests and hot reloads. */
    dispose(): void {
      for (const d of drivers.values()) d.stop();
      drivers.clear();
      store.stop();
      here.stop();
    },
  };
}
