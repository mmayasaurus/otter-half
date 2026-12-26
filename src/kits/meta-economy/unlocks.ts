// The unlock ladder (spec 4.8). Pure: which rungs are open, and what comes next.
import { DAY_MS, UNLOCK_ALIASES, UNLOCK_META, UNLOCK_RULES } from './config';
import { STRINGS } from './strings';
import type { UnlockDef, UnlockId, UnlocksDoc } from './types';

const text = (key: string): string => (STRINGS as Readonly<Record<string, string>>)[key] ?? '';

/** Every rung, in ladder order. */
export const UNLOCKS: readonly UnlockDef[] = UNLOCK_RULES.flatMap((rule) =>
  rule.ids.map((id): UnlockDef => ({
    id,
    level: rule.level,
    day: rule.day,
    title: text(`unlock.${id}.title`),
    line: text(`unlock.${id}.line`),
    icon: UNLOCK_META[id]?.icon ?? '🎁',
    ...(UNLOCK_META[id]?.link ? { link: UNLOCK_META[id].link } : {}),
    ...(UNLOCK_META[id]?.forTwo ? { forTwo: true as const } : {}),
  })),
);

const BY_ID = new Map(UNLOCKS.map((def) => [def.id, def]));

export function canonicalUnlock(id: UnlockId): UnlockId {
  return UNLOCK_ALIASES[id] ?? id;
}
export function unlockDef(id: UnlockId): UnlockDef | undefined {
  return BY_ID.get(canonicalUnlock(id));
}

/** Day 0 is the Raft's first 24 hours; the same on both phones. */
export function raftDayOf(createdAt: number, now: number): number {
  return Math.max(0, Math.floor((now - createdAt) / DAY_MS));
}

export function latchOf(doc: UnlocksDoc | undefined, id: UnlockId): UnlocksDoc[`o_${string}`] {
  const latch = doc?.[`o_${id}`];
  return latch && typeof latch.at === 'number' ? latch : undefined;
}

/** Rungs whose rule is met but which are not latched yet. The level wins when both rules are met. */
export function evaluateUnlocks(
  level: number,
  raftDay: number,
  latched: UnlocksDoc | undefined,
  ladder: readonly Pick<UnlockDef, 'id' | 'level' | 'day'>[] = UNLOCKS,
): { id: UnlockId; by: 'level' | 'day' }[] {
  const out: { id: UnlockId; by: 'level' | 'day' }[] = [];
  for (const def of ladder) {
    if (latchOf(latched, def.id)) continue;
    if (level >= def.level) out.push({ id: def.id, by: 'level' });
    else if (raftDay >= def.day) out.push({ id: def.id, by: 'day' });
  }
  return out;
}

/** Open right now: latched for good, or the rule is met and the latch is still on its way. */
export function isOpen(def: Pick<UnlockDef, 'id' | 'level' | 'day'>, level: number, raftDay: number, latched: UnlocksDoc | undefined): boolean {
  return Boolean(latchOf(latched, def.id)) || level >= def.level || raftDay >= def.day;
}

/** What somebody hears about: things for two stay unmentioned until there are two. */
export const mentionable = (defs: readonly UnlockDef[], solo: boolean): readonly UnlockDef[] => (solo ? defs.filter((def) => !def.forTwo) : defs);

/** The nearest closed rule's rungs (empty once everything is open). */
export function nextUnlocks(level: number, raftDay: number, latched: UnlocksDoc | undefined, solo = false): UnlockDef[] {
  const ladder = mentionable(UNLOCKS, solo);
  const first = ladder.find((def) => !isOpen(def, level, raftDay, latched));
  if (!first) return [];
  return ladder.filter((def) => def.level === first.level && def.day === first.day && !isOpen(def, level, raftDay, latched));
}
