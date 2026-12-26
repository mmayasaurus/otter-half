// "What would change if I wore this?", in the numbers battles really use.
import { deriveStats, itemStatPct } from '@/kits/rpg-engine';
import type { ContentIndex, HeroBuild, HeroStats, Id, ItemInstance, Slot, StatId } from '@/kits/rpg-engine';
import { PASS_PARTNER_GEAR } from './adapt';
import type { Worn } from './bag';

export type DiffLine = { k: 'stat'; stat: StatId; before: number; after: number; by: number } | { k: 'small' } | { k: 'even' };

export interface WhatIf {
  hero: HeroBuild; level: number; knacks: Id[]; worn: Worn; partnerWorn: Worn; c: ContentIndex;
  slot: Slot;
  /** null: take off whatever is there. */
  candidate: ItemInstance | null;
}

const STATS: readonly [StatId, 'maxPoise' | 'power' | 'ward'][] = [['poise', 'maxPoise'], ['power', 'power'], ['ward', 'ward']];

export function wearing(worn: Worn, slot: Slot, item: ItemInstance | null): Worn {
  const { [slot]: _off, ...rest } = worn;
  return item ? { ...rest, [slot]: item } : rest;
}

export function statsOf(o: Pick<WhatIf, 'hero' | 'level' | 'knacks' | 'worn' | 'partnerWorn' | 'c'>): HeroStats {
  return deriveStats(o.hero, o.level, Object.values(o.worn), o.knacks, o.c, PASS_PARTNER_GEAR ? Object.values(o.partnerWorn) : undefined);
}

export function whatIf(o: WhatIf): DiffLine[] {
  const now = o.worn[o.slot] ?? null;
  const before = statsOf(o);
  const after = statsOf({ ...o, worn: wearing(o.worn, o.slot, o.candidate) });
  const lines = STATS.flatMap(([stat, key]): DiffLine[] =>
    (before[key] === after[key] ? [] : [{ k: 'stat', stat, before: before[key], after: after[key], by: after[key] - before[key] }]));
  if (lines.length) return lines;
  const line = (i: ItemInstance | null): string => (i ? `${i.stat.id}${itemStatPct(i)}` : '');
  return [line(now) === line(o.candidate) ? { k: 'even' } : { k: 'small' }];
}
