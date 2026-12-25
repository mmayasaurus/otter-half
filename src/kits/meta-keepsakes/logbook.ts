// One complete Logbook, wired from its parts. The app has one (instance.ts); tests build two on a fake server.
import { COLL, KIT } from './config';
import { createCards, type CardStore } from './cards';
import { createCore, type Core } from './core';
import { createEngine, tierName, type Engine } from './engine';
import { storedTier } from './evaluate';
import { createSets, type SetStore } from './setOps';
import { createStatStore, type StatStore } from './statStore';
import { t } from './strings';
import { moduleOf } from './stats';
import { privateId, stateDocId } from './world';
import type { CounterDoc, DayKey, KeepsakesApi, PrivateCounterDoc, SeenDoc, TierKey } from './types';

export interface Logbook extends StatStore {
  core: Core;
  engine: Engine;
  sets: SetStore;
  cards: CardStore;
  keepsakes: KeepsakesApi;
  /** My private notes: banner dismissed, largest numbers shown. */
  remember(patch: Partial<SeenDoc>): void;
  /** Counts my new best scores in the platform's record as `meta.bests`, for modules that keep no best of their own. */
  noteBests(): void;
  /** Counts a day of mine once, however often it is told: a private counter of days in any order. */
  countDay(name: string, day: DayKey): Promise<void>;
}

export function createLogbook(deps: Parameters<typeof createCore>[0]): Logbook {
  const core = createCore(deps);
  const store = createStatStore(core);
  const cards = createCards(core);
  const sets = createSets(core, cards);
  const engine = createEngine(core, sets, cards);
  const { db, ports, registry } = core;

  const keepsakes: KeepsakesApi = {
    collect: (setId, o) => sets.collect(setId, o),
    trade: (a, b) => sets.trade(a, b),
    buyHalf: (itemId) => sets.buyHalf(itemId),
    canFind: (setId, memberId) => sets.canFind(setId, memberId),
    ackSetReward: (setId) => sets.ackSetReward(setId),
    saveCard: (card) => cards.save(card),
    pinCard: (docId, on) => cards.pin(docId, on),
    tuckCard: (docId, away) => cards.tuck(docId, away),
    tried: (moduleId) => store.markOnce('meta.tried', moduleId),
    async showPartner(keystoneId) {
      await core.load();
      const world = core.world();
      const def = registry.keystone(keystoneId);
      if (!world || def?.scope !== 'member' || world.who.members.length < 2) return;
      const state = world.keystoneState(def);
      const tier = storedTier(state);
      const k = String(tier) as TierKey;
      if (tier === 0 || state?.shown?.[k]) return;
      await db.merge(COLL.keystones, stateDocId(def, world.who.me), { shown: { [k]: true } });
      await ports.post({
        line: t.any('feed.show', { title: def.title, tier: tierName(k) }, { seed: `${def.id}:${k}` }), icon: def.icon,
        link: '/logbook/keystones', key: `${KIT}:show:${def.id}:${k}:${world.who.me}`, actor: 'me',
      });
    },
  };

  function remember(patch: Partial<SeenDoc>): void {
    const who = ports.who();
    if (who) core.fire('a note', db.merge(COLL.seen, who.me, patch as Record<string, unknown>, { private: true }));
  }

  return {
    ...store,
    core,
    engine,
    sets,
    cards,
    keepsakes,
    remember,
    async countDay(name, day) {
      await core.load();
      const who = ports.who();
      if (!who) return;
      const id = privateId(name, who.me);
      const last = (db.get(COLL.private, id)?.data as PrivateCounterDoc | undefined)?.last;
      if (last !== undefined && last >= day) return;
      core.fire('a day', db.merge(COLL.private, id, { n: name, last: day }, { private: true }));
      core.fire('a day', db.inc(COLL.private, id, 'v', 1));
    },
    noteBests() {
      const world = core.world();
      if (!world || !core.loaded()) return;
      const { me } = world.who;
      const own = new Set(db.list(COLL.counters)
        .filter((doc) => (doc.data as CounterDoc | null)?.b?.[me] !== undefined)
        .map((doc) => moduleOf(doc.id)));
      const fresh: Record<string, number> = {};
      for (const [module, rec] of Object.entries(world.ambient.core)) {
        const best = rec.best[me];
        if (best !== undefined && !own.has(module) && world.seen.bests?.[module] !== best) fresh[module] = best;
      }
      const n = Object.keys(fresh).length;
      if (n === 0) return;
      remember({ bests: fresh });
      core.fire('new bests', db.inc(COLL.counters, 'meta.bests', `m.${me}`, n));
    },
  };
}
