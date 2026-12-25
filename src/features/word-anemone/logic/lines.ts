// Seeded choice of authored lines: the same day reads the same on both phones. Pure.
import { hashSeed } from '@/kits/word-kit';
import { fillLine } from '../data/copy';
import { BRIMMING_CLOSING, CHATTER, CLOSING, SOUNDINGS_SUFFIX } from '../data/lines';
import { RANKS } from '../data/ranks';
import type { Rank } from '../types';

export const seededPick = <T,>(items: readonly T[], ...seed: string[]): T => items[hashSeed('word-anemone', ...seed) % items.length];

export const rankLine = (rank: Rank, ringKey: string): string => seededPick(RANKS[rank].lines, ringKey, 'rank', String(rank));
export const chatterLine = (ringKey: string, turn: number): string => seededPick(CHATTER, ringKey, 'chatter', String(turn));

export function closingLine(input: {
  dayKey: string;
  rank: Rank;
  left: number | null;
  longest: string | null;
  names: readonly string[];
  soundings: boolean;
}): string {
  const { dayKey, rank, left, longest, names } = input;
  let line: string;
  if (rank === 6 && left === 0) line = BRIMMING_CLOSING;
  else {
    // Lines about the words left or the longest find only when there are some to speak of.
    const usable = CLOSING[rank].filter(
      (l) => (!l.includes('{n}') || (left !== null && left > 1)) && (!l.includes('{word}') || longest !== null) && (!l.includes('{b}') || names.length === 2),
    );
    line = seededPick(usable, dayKey, 'closing');
  }
  const filled = fillLine(line, { a: names[0] ?? '', b: names[1] ?? '', n: left ?? 0, word: (longest ?? '').toUpperCase() });
  return input.soundings ? `${filled} ${SOUNDINGS_SUFFIX}` : filled;
}
