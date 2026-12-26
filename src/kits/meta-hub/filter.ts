// Filter chips and feature filters. Pure.
import { byTitle } from './derive';
import { searchFeatures } from './search';
import { SHELF_ORDER } from './shelves';
import type { FeatureFilter, FilterChip, HubFeature, Pillar, ShelfId } from './types';

const PASSES: Readonly<Record<FilterChip, (f: HubFeature) => boolean>> = {
  live: (f) => f.models.includes('realtime') || f.models.includes('same-room'),
  turns: (f) => f.models.includes('async-turns'),
  solo: (f) => f.soloPlay === 'full' || f.soloPlay === 'stand-in',
  room: (f) => f.models.includes('same-room'),
  quick: (f) => f.minutes[0] <= 5,
  sea: (f) => f.offlineSolo,
};

export function passesChip(f: HubFeature, chip: FilterChip): boolean {
  return PASSES[chip](f);
}

/** Everything AND-ed together. With a query the best match comes first (ties: `ours`, then A to Z); otherwise the given order is kept. */
export function filterFeatures(all: readonly HubFeature[], f: FeatureFilter, ours: readonly string[] = []): HubFeature[] {
  const kept = all.filter(
    (x) =>
      (!f.pillar || x.pillar === f.pillar) &&
      (!f.shelf || x.shelf === f.shelf) &&
      (!f.model || x.models.includes(f.model)) &&
      (f.maxMinutes === undefined || x.minutes[0] <= f.maxMinutes) &&
      (f.chips ?? []).every((chip) => PASSES[chip](x)),
  );
  return f.query ? searchFeatures(kept, f.query, ours).map((hit) => hit.m) : kept;
}

const NAMED: readonly FilterChip[] = ['live', 'turns', 'solo', 'room', 'quick'];

/** Which chips a page offers. `within` is undefined on /hub, where the five named chips always show. */
export function offeredChips(all: readonly HubFeature[], within: Pillar | undefined, active: readonly FilterChip[], online: boolean): FilterChip[] {
  const pool = all.filter((f) => f.listed && (!within || f.pillar === within));
  const sea = !online || active.includes('sea');
  const named = !within ? [...NAMED] : pool.length < 6 ? [] : NAMED.filter((c) => pool.some((f) => PASSES[c](f)));
  // A chip that arrived with a link stays visible, so it can always be switched off again.
  for (const c of NAMED) if (active.includes(c) && !named.includes(c)) named.push(c);
  named.sort((a, b) => NAMED.indexOf(a) - NAMED.indexOf(b));
  return sea ? [...named, 'sea'] : named;
}

export interface ShelfGroup {
  shelf: ShelfId;
  items: HubFeature[];
}

/** Non-empty shelves in catalog order; inside a shelf: pinned by both, pinned by me, then A to Z. */
export function groupByShelf(all: readonly HubFeature[], ours: readonly string[], mine: readonly string[]): ShelfGroup[] {
  const weight = (f: HubFeature): number => (ours.includes(f.id) ? 0 : mine.includes(f.id) ? 1 : 2);
  return SHELF_ORDER.map((shelf) => ({
    shelf,
    items: all.filter((f) => f.shelf === shelf).sort((a, b) => weight(a) - weight(b) || byTitle(a, b)),
  })).filter((g) => g.items.length > 0);
}
