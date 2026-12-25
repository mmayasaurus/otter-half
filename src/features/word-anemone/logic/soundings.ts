// The free computed hint: how many everyday words are left, by first letter and length. Pure.
import { RING_SCORE } from '@/kits/word-kit';
import type { Word } from '../types';
import { isBloom } from './score';

export const LENGTHS = [4, 5, 6, 7, 8] as const;
export type SoundingLength = (typeof LENGTHS)[number];

export interface Soundings {
  /** first letters with at least one everyday word, a to z */
  letters: string[];
  /** 8 means 8 or more */
  cells: Record<string, Record<SoundingLength, { total: number; left: number }>>;
  rowLeft: Record<string, number>;
  colLeft: Record<SoundingLength, number>;
  wordsLeft: number;
  pointsLeft: number;
  bloomsTotal: number;
  bloomsLeft: number;
  /** words left by their first two letters, a to z */
  pairs: { prefix: string; left: number }[];
}

export function soundings(required: readonly Word[], found: ReadonlySet<Word>, ring: string): Soundings {
  const out: Soundings = {
    letters: [], cells: {}, rowLeft: {}, colLeft: { 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 },
    wordsLeft: 0, pointsLeft: 0, bloomsTotal: 0, bloomsLeft: 0, pairs: [],
  };
  const pairs = new Map<string, number>();
  for (const word of [...required].sort()) {
    const first = word[0];
    const len = Math.min(8, word.length) as SoundingLength;
    if (!out.cells[first]) {
      out.letters.push(first);
      out.rowLeft[first] = 0;
      out.cells[first] = {
        4: { total: 0, left: 0 }, 5: { total: 0, left: 0 }, 6: { total: 0, left: 0 }, 7: { total: 0, left: 0 }, 8: { total: 0, left: 0 },
      };
    }
    const cell = out.cells[first][len];
    const bloom = isBloom(ring, word);
    cell.total++;
    if (bloom) out.bloomsTotal++;
    if (found.has(word)) continue;
    cell.left++;
    out.rowLeft[first]++;
    out.colLeft[len]++;
    out.wordsLeft++;
    out.pointsLeft += RING_SCORE(word, bloom);
    if (bloom) out.bloomsLeft++;
    pairs.set(word.slice(0, 2), (pairs.get(word.slice(0, 2)) ?? 0) + 1);
  }
  out.pairs = [...pairs].map(([prefix, left]) => ({ prefix, left }));
  return out;
}
