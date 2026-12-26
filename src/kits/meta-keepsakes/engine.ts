// Watches the counters, raises tiers and settles them for my own member (spec 4.4 to 4.6, 4.11 to 4.13).
// Every step is recorded by a merge that only adds keys, so two phones, two devices or a retry end the same way.
import { COLL, EVAL_DEBOUNCE_MS, KIT, PAIR_PEARLS, SET_SHELLS, TIER_SHELLS } from './config';
import type { CardStore } from './cards';
import { cardDocId } from './cards';
import type { Core } from './core';
import { TIER_KEYS, needsBoth, newTiers } from './evaluate';
import { drawIdFor, isHalves } from './sets';
import type { SetStore } from './setOps';
import { t } from './strings';
import { hasDraw, stateDocId, type World } from './world';
import type { UnseenTier } from './toastPlan';
import type { KeystoneDef, SetDef, TierKey } from './types';

export const tierName = (k: TierKey | 1 | 2 | 3): string =>
  t(({ 1: 'tier.sandstone', 2: 'tier.seaglass', 3: 'tier.moonstone' } as const)[Number(k) as 1 | 2 | 3]);

export interface WaitingTier extends UnseenTier {
  id: string;
  mine: boolean;
  def?: KeystoneDef;
  shells: number;
  /** For the Raft, with the top stone of something that takes both. */
  pearls: number;
  /** What washed up with it. */
  find?: 'pool' | 'pocket';
}

export interface Engine {
  /** One full pass. Resolves when nothing is left to do. */
  run(): Promise<void>;
  /** Runs on every change until the returned function is called. Counted: several hosts share one engine. */
  start(): () => void;
  waiting(world: World): WaitingTier[];
  markSeen(tiers: readonly UnseenTier[]): void;
  /** Payments that are not a Keystone's: told by the toast layer, since the app itself stays quiet about them. */
  onNews(cb: (news: LogbookNews) => void): () => void;
}

export type LogbookNews =
  /** One of my finds lost against an earlier paw and turned into Shells. */
  | { kind: 'collision'; shells: number }
  /** Shelves that were completed, and my share for all of them. */
  | { kind: 'shelves'; sets: { id: string; title: string; icon: string }[]; shells: number };

const keyOf = (docId: string, k: TierKey): string => `${docId}:t${k}`;

export function createEngine(core: Core, sets: SetStore, cards: CardStore): Engine {
  const { db, ports, registry } = core;
  const listeners = new Set<(news: LogbookNews) => void>();
  const tell = (news: LogbookNews): void => {
    for (const cb of [...listeners]) cb(news);
  };
  let hosts = 0;
  let stop: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;
  let again = false;

  const flag = (world: World, docId: string, field: 'drawn' | 'paid' | 'seen', k: TierKey, value: true | number): Promise<unknown> =>
    db.merge(COLL.keystones, docId, { [field]: { [world.who.me]: { [k]: value } } });

  /** Has the chapter opened for either of us? From then on every new stone has its own line in the feed. */
  const chapterTold = (world: World): boolean =>
    world.seen.revealAt !== undefined
    || world.states.some(({ state }) => Object.keys(state.paid ?? {}).some((id) => id !== world.who.me));
  const paysPearls = (def: KeystoneDef | undefined): boolean => def !== undefined && needsBoth(def) && def.tiers.length === 3;

  function raise(world: World): boolean {
    const told = world.ambient.open.keystones && chapterTold(world);
    let raised = false;
    for (const def of registry.keystones()) {
      const state = world.keystoneState(def);
      const keys = newTiers(state, world.keystoneView(def).tier);
      if (keys.length === 0) continue;
      raised = true;
      const at = Object.fromEntries(keys.map((k) => [k, ports.now()]));
      core.fire('a Keystone', db.merge(
        COLL.keystones, stateDocId(def, world.who.me), { title: def.title, at }, def.scope === 'member' ? { private: true } : undefined,
      ));
      if (def.scope !== 'raft' || !told) continue;
      for (const k of keys) {
        core.fire('the feed', ports.post({
          line: t.any('feed.raise', { title: def.title, tier: tierName(k) }, { seed: keyOf(def.id, k) }), icon: def.icon,
          link: `/logbook/keystones/${def.id}`, key: `${KIT}:ks:${keyOf(def.id, k)}`, actor: 'raft',
        }));
      }
    }
    return raised;
  }

  /** The kit's own shelf a tier draws from: halves for Raft stones, whole treasures for personal ones. */
  const ownSets = (mine: boolean): SetDef[] => registry.sets().filter((def) => def.moduleId === KIT && isHalves(def) !== mine);
  const seedOf = (world: World, docId: string, k: TierKey): string => `${keyOf(docId, k)}:${world.who.me}`;

  function findFor(world: World, s: World['states'][number], k: TierKey): 'pool' | 'pocket' | undefined {
    for (const def of ownSets(s.mine)) {
      const drawId = drawIdFor(def.id, seedOf(world, s.docId, k));
      if (def.items.some((item) => hasDraw(world.item(item.id), drawId))) return s.mine ? 'pocket' : 'pool';
    }
    return undefined;
  }

  async function settleFinds(world: World): Promise<void> {
    if (!world.ambient.open.sets) return;
    for (const s of world.states) {
      for (const k of TIER_KEYS) {
        if (!s.state.at?.[k] || s.state.drawn?.[world.who.me]?.[k]) continue;
        const def = ownSets(s.mine).find((set) => sets.canFind(set.id));
        if (def && !findFor(core.world()!, s, k)) sets.drawNew(def, drawIdFor(def.id, seedOf(world, s.docId, k)));
        core.fire('a find', flag(world, s.docId, 'drawn', k, true));
      }
    }
  }

  /** The first time the Keystones chapter is open for me: remember what was already there. */
  function reveal(world: World): void {
    if (!world.ambient.open.keystones || world.seen.revealAt !== undefined) return;
    let shared = 0;
    let own = 0;
    let shells = 0;
    for (const { state, mine } of world.states) {
      for (const k of TIER_KEYS) {
        if (!state.at?.[k]) continue;
        if (mine) own += 1;
        else shared += 1;
        if (!state.paid?.[world.who.me]?.[k]) shells += TIER_SHELLS[k];
      }
    }
    core.fire('the reveal', db.merge(
      COLL.seen, world.who.me, { revealAt: ports.now(), revealCount: shared, revealOwn: own, revealShells: shells }, { private: true },
    ));
    if (shared > 0 && !chapterTold(world)) {
      core.fire('the feed', ports.post({
        line: shared === 1 ? t('feed.reveal.one') : t('feed.reveal', { n: shared }), icon: '🪨', link: '/logbook/keystones',
        key: `${KIT}:ks:reveal`, actor: 'raft',
      }));
    }
  }

  async function settlePay(world: World): Promise<void> {
    if (!world.ambient.open.keystones) return;
    const me = world.who.me;
    for (const { docId, id, mine, state } of world.states) {
      const title = state.title ?? registry.keystone(id)?.title ?? 'A Keystone';
      for (const k of TIER_KEYS) {
        if (!state.at?.[k] || state.paid?.[me]?.[k]) continue;
        await ports.pay({
          key: `${KIT}:${keyOf(docId, k)}${mine ? '' : `:${me}`}`, reason: `${title}, ${tierName(k)}`, shells: TIER_SHELLS[k],
        });
        await flag(world, docId, 'paid', k, true);
      }
      const def = registry.keystone(id);
      if (paysPearls(def) && state.at?.['3'] && !state.pearl) {
        // The grant's own key lets exactly one phone pay; the claim only stops us from asking again.
        await ports.pay({ key: `${KIT}:pair:${id}`, reason: `${title}, both of you`, pearls: PAIR_PEARLS });
        await db.merge(COLL.keystones, docId, { pearl: { by: me, at: ports.now() } });
      }
    }
  }

  async function settleSets(world: World): Promise<void> {
    if (!world.ambient.open.sets) return;
    const me = world.who.me;
    const done: { id: string; title: string; icon: string }[] = [];
    for (const doc of db.list(COLL.sets)) {
      const state = world.set(doc.id);
      if (state?.completedAt === undefined || state.paid?.[me]) continue;
      const def = registry.set(doc.id);
      const title = def?.title ?? 'A shelf';
      const { duplicate } = await ports.pay({ key: `${KIT}:set:${doc.id}:${me}`, reason: `${title}, complete`, shells: SET_SHELLS });
      await db.merge(COLL.sets, doc.id, { paid: { [me]: true } });
      if (def && !duplicate) done.push({ id: def.id, title, icon: def.items[0]!.icon });
    }
    if (done.length > 0) tell({ kind: 'shelves', sets: done, shells: SET_SHELLS * done.length });
  }

  async function keepPages(world: World): Promise<void> {
    const fresh = await cards.keepDue(world);
    const last = fresh[fresh.length - 1];
    if (!last || !world.ambient.open.sets) return;
    const docId = cardDocId(last);
    core.fire('the feed', ports.post({
      line: t.any('feed.card', { title: last.title }, { seed: docId }), icon: last.art, link: `/logbook/cards/${docId}`,
      key: `${KIT}:card:${docId}`, actor: 'raft',
    }));
  }

  async function pass(): Promise<void> {
    await core.load();
    const world = (): World | null => core.world();
    if (!core.loaded() || !world()) return;
    // Until levels and unlocks are known nothing can be told or paid, and counters wait without losing anything.
    if (!world()!.ambient.ready) return;
    // Raising can raise more (Cairn Builders counts stones).
    for (let i = 0; i < 4 && raise(world()!); i++);
    await settleFinds(world()!);
    await sets.completeFull();
    await keepPages(world()!);
    for (const shells of await sets.settleCollisions()) tell({ kind: 'collision', shells });
    reveal(world()!);
    await settlePay(world()!);
    await settleSets(world()!);
  }

  function run(): Promise<void> {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          await pass();
        } while (again);
      } catch (error) {
        // Signed out half-way or a refused write: the next change starts a fresh pass.
        ports.report('the Logbook engine', error);
      } finally {
        running = null;
      }
    })();
    return running;
  }

  return {
    run,
    start() {
      hosts += 1;
      if (hosts === 1) {
        const soon = (): void => {
          if (timer !== null) return;
          timer = setTimeout(() => {
            timer = null;
            void run();
          }, EVAL_DEBOUNCE_MS);
        };
        const off = core.subscribe(soon);
        stop = () => {
          off();
          if (timer !== null) clearTimeout(timer);
          timer = null;
        };
        soon();
      }
      let live = true;
      return () => {
        if (!live) return;
        live = false;
        hosts -= 1;
        if (hosts === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    waiting(world) {
      if (!world.ambient.open.keystones || world.seen.revealAt === undefined) return [];
      const out: WaitingTier[] = [];
      for (const s of world.states) {
        for (const k of TIER_KEYS) {
          const at = s.state.at?.[k];
          if (!at || s.state.seen?.[world.who.me]?.[k]) continue;
          // The find and the Shells come first; the toast then tells the whole story once.
          if (!s.state.paid?.[world.who.me]?.[k]) continue;
          const def = registry.keystone(s.id);
          const find = findFor(world, s, k);
          out.push({
            docId: s.docId, id: s.id, k, at, mine: s.mine, title: s.state.title ?? def?.title ?? 'A Keystone',
            shells: TIER_SHELLS[k], pearls: k === '3' && paysPearls(def) ? PAIR_PEARLS : 0, ...(def ? { def } : {}), ...(find ? { find } : {}),
          });
        }
      }
      return out;
    },
    markSeen(tiers) {
      const world = core.world();
      if (!world) return;
      for (const { docId, k } of tiers) core.fire('a toast', flag(world, docId, 'seen', k, ports.now()));
    },
    onNews(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

