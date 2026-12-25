// Which line a keeper says (spec 6.1, 6.2). The same day and Raft give the same line on both phones.
import { dayNumber, hash32 } from './days';
import type { KeeperId, LocalDay } from './types';

/** A seeded order of 0 … n − 1. */
function order(seed: string, n: number): number[] {
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => hash32(`${seed}:${a}`) - hash32(`${seed}:${b}`) || a - b);
}

/**
 * The index of today's line. The pool is walked in a freshly shuffled order each time round, so every line gets its
 * turn, and the first of a new round is never the last of the round before.
 */
export function pickLine(keeper: KeeperId, day: LocalDay, raftSeed: string, n: number): number {
  if (n <= 1) return 0;
  const d = dayNumber(day);
  if (n === 2) return (((d + hash32(`${raftSeed}:${keeper}`)) % 2) + 2) % 2;
  const round = Math.floor(d / n);
  const at = d - round * n;
  const now = order(`${raftSeed}:${keeper}:${round}`, n);
  if (at > 1) return now[at] as number;
  const before = order(`${raftSeed}:${keeper}:${round - 1}`, n);
  // the last place of a round is never swapped, so looking one round back is enough
  if (now[0] === before[n - 1]) return now[1 - at] as number;
  return now[at] as number;
}

export type ReactionKind = 'fresh' | 'bought' | 'wrapped';
export interface Reaction { keeper: KeeperId; when: ReactionKind; text: string }

export interface ReactionCue { when: ReactionKind; day: LocalDay; item?: { id: string; name: string; wearable: boolean }; partnerName?: string }

/** Quill speaks for wearables, Marigold for the rest; a fresh table alternates by day. */
export function pickReaction(lines: readonly Reaction[], cue: ReactionCue): { keeper: KeeperId; text: string } | null {
  const keeper: KeeperId = cue.item ? (cue.item.wearable ? 'quill' : 'marigold') : dayNumber(cue.day) % 2 === 0 ? 'quill' : 'marigold';
  const pool = lines.filter((l) => l.keeper === keeper && l.when === cue.when);
  const line = pool[hash32(`${cue.day}:${cue.item?.id ?? ''}`) % Math.max(1, pool.length)];
  if (!line) return null;
  return { keeper, text: line.text.replaceAll('{item}', cue.item?.name ?? '').replaceAll('{partnerName}', cue.partnerName ?? '') };
}
