// Live reads for other modules and for the Logbook's own screens (spec 3.4).
import { useMemo } from 'react';
import { listCards } from './cards';
import { useLogbook, useWorld } from './context';
import { storedTier } from './evaluate';
import { isHalves, joinablePairs } from './sets';
import { viewStat } from './stats';
import type { World } from './world';
import type {
  KeystoneProgress, KeystoneView, LogbookSummary, SetView, StatView, StoredCard,
} from './types';

export function useStat(name: string, view: StatView = 'raft'): number {
  const world = useWorld();
  if (!world) return 0;
  return viewStat(world.read(name), view, world.who.members, world.who.me, view === 'mine' ? world.readPrivate(name) : 0);
}

const NONE: readonly string[] = [];

/** Ids of the modules either partner has tried, without who or when. Empty while loading. */
export function useTriedModules(): readonly string[] {
  return useWorld()?.tried ?? NONE;
}

export function useKeystone(id: string): KeystoneProgress {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  return useMemo(() => {
    const def = registry.keystone(id);
    if (world && def) {
      const { tier, progress, next, raisedAt, eachWay } = world.keystoneView(def);
      return { tier, progress, def, raisedAt, ...(next === undefined ? {} : { next }), ...(eachWay ? { eachWay } : {}) };
    }
    const state = world?.states.find((s) => s.id === id)?.state;
    return { tier: storedTier(state), progress: 0, raisedAt: [state?.at?.['1'], state?.at?.['2'], state?.at?.['3']] };
  }, [world, registry, id]);
}

/** Surprises that have not happened yet are left out. */
export function useKeystones(f: { scope?: 'raft' | 'mine'; moduleId?: string } = {}): KeystoneView[] {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const { scope, moduleId } = f;
  return useMemo(() => {
    if (!world) return [];
    return registry.keystones()
      .filter((def) => (scope === undefined || (def.scope === 'member') === (scope === 'mine'))
        && (moduleId === undefined || def.moduleId === moduleId))
      .map((def) => world.keystoneView(def))
      .filter((view) => !view.secret);
  }, [world, registry, scope, moduleId]);
}

export function useSet(id: string): SetView {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  return useMemo(() => {
    const def = registry.set(id);
    if (!world || !def) return { have: [], total: def?.items.length ?? 0, complete: false, pool: [], open: [], ...(def ? { def } : {}) };
    return world.setView(def);
  }, [world, registry, id]);
}

export function useSets(f: { moduleId?: string } = {}): SetView[] {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const { moduleId } = f;
  return useMemo(
    () => (world ? registry.sets().filter((def) => moduleId === undefined || def.moduleId === moduleId).map((def) => world.setView(def)) : []),
    [world, registry, moduleId],
  );
}

export function useCards(f: { kind?: string; includeTucked?: boolean } = {}): StoredCard[] {
  const world = useWorld();
  const { kind, includeTucked } = f;
  return useMemo(
    () => (world ? listCards(world, { ...(kind === undefined ? {} : { kind }), ...(includeTucked ? { includeTucked } : {}) }) : []),
    [world, kind, includeTucked],
  );
}

/** Closest to its next stone; never one that needs a partner who is not aboard yet. */
export function nearestOf(views: readonly KeystoneView[]): KeystoneView | undefined {
  return views
    .filter((v) => v.next !== undefined && v.fraction > 0 && v.fraction < 1)
    .reduce<KeystoneView | undefined>((best, v) => (!best || v.fraction > best.fraction ? v : best), undefined);
}

export function summaryOf(world: World, registry: ReturnType<typeof useLogbook>['core']['registry']): LogbookSummary {
  const nearest = nearestOf(registry.keystones().map((def) => world.keystoneView(def)).filter((v) => !v.secret));
  return {
    raised: world.read('meta.raft-tiers').r,
    setsComplete: world.read('meta.sets-complete').r,
    cards: listCards(world).length,
    joinable: registry.sets().filter(isHalves).reduce((n, def) => n + joinablePairs(def, world.item).length, 0),
    ...(nearest ? { nearest } : {}),
    revealed: { keystones: world.ambient.open.keystones, sets: world.ambient.open.sets },
  };
}

export function useLogbookSummary(): LogbookSummary {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  return useMemo(
    () => (world ? summaryOf(world, registry) : { raised: 0, setsComplete: 0, cards: 0, joinable: 0, revealed: { keystones: false, sets: false } }),
    [world, registry],
  );
}
