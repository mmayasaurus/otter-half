// Points, thresholds and the seven tide ranks. Pure.
import { RING_SCORE, letterMask } from '@/kits/word-kit';
import { JOINT_WORDS, RANK_PCTS } from '../config';
import type { FoundDoc, MemberId, Rank, Word } from '../types';
import { fitsLetters } from './ring';

export const isBloom = (letters: string, word: Word): boolean => letterMask(word) === letterMask(letters);

/** What an accepted word is worth, and which shelf it belongs on. */
export function classify(
  word: Word,
  letters: string,
  required: ReadonlySet<Word>,
  check: { deepFind: boolean; tier: string },
): Pick<FoundDoc, 'w' | 'pts' | 'req' | 'bloom' | 'deep' | 'raft'> {
  const bloom = isBloom(letters, word);
  return {
    w: word,
    pts: RING_SCORE(word, bloom),
    req: required.has(word),
    ...(bloom ? { bloom: true as const } : {}),
    ...(check.deepFind ? { deep: true as const } : {}),
    ...(check.tier === 'lexicon' ? { raft: true as const } : {}),
  };
}

/** Found documents that make sense on this ring, one per word, oldest first. */
export function legalFinds(docs: readonly FoundDoc[], letters: string): FoundDoc[] {
  const seen = new Set<Word>();
  return [...docs]
    .sort((a, b) => a.at - b.at || (a.w < b.w ? -1 : 1))
    .filter((d) => {
      if (typeof d.w !== 'string' || seen.has(d.w) || !fitsLetters(letters, d.w)) return false;
      seen.add(d.w);
      return true;
    });
}

/** Score at which each rank begins: strictly increasing, the last one is the maximum itself. */
export function thresholds(max: number): number[] {
  const t: number[] = [];
  RANK_PCTS.forEach((p, i) => t.push(i === 0 ? 0 : Math.max(Math.ceil((p * max) / 100), t[i - 1] + 1)));
  t[6] = max;
  return t;
}

export interface Tide {
  score: number;
  max: number;
  /** 0 to 100 */
  pct: number;
  rank: Rank;
  /** every everyday word is in, but King Tide still waits for one of you */
  brimming: boolean;
  /** points to the next rank; null at the top (or when brimming) */
  toNext: number | null;
  counts: Record<MemberId, number>;
  points: Record<MemberId, number>;
  total: number;
  blooms: number;
}

export interface TideRules {
  /** King Tide needs JOINT_WORDS from both members listed here (null: nobody has joined yet). */
  joint: readonly [MemberId, MemberId | null] | null;
}

export function rankAt(score: number, max: number, jointMet: boolean): Rank {
  const t = thresholds(max);
  let rank = 1;
  for (let i = 1; i < 7; i++) if (score >= t[i]) rank = i + 1;
  return (rank === 7 && !jointMet ? 6 : rank) as Rank;
}

export function tideOf(finds: readonly FoundDoc[], max: number, rules: TideRules): Tide {
  const counts: Record<MemberId, number> = {};
  const points: Record<MemberId, number> = {};
  let score = 0;
  let blooms = 0;
  for (const f of finds) {
    counts[f.by] = (counts[f.by] ?? 0) + 1;
    points[f.by] = (points[f.by] ?? 0) + (f.req ? f.pts : 0);
    if (f.req) score += f.pts;
    if (f.bloom) blooms++;
  }
  const jointMet = !rules.joint || rules.joint.every((id) => id !== null && (counts[id] ?? 0) >= JOINT_WORDS);
  const rank = rankAt(score, max, jointMet);
  const t = thresholds(max);
  const full = max > 0 && score >= max;
  return {
    score,
    max,
    pct: max > 0 ? Math.min(100, Math.floor((100 * score) / max)) : 0,
    rank,
    brimming: full && rank === 6,
    toNext: full || rank === 7 ? null : t[rank] - score,
    counts,
    points,
    total: finds.length,
    blooms,
  };
}
