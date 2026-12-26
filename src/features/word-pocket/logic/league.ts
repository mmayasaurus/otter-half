// The League's numbers (spec 4.10): derived from what the word games already keep. Nothing is added up across games.
import type { MemberId, Word } from '@/kits/word-kit';
import type { PocketWord } from './pocket';

/** Fixes the order of the rows and the number of hooks. Games that are not installed are dropped later. */
export const WORD_GAMES = [
  'word-tide-table', 'word-anemone', 'word-tidepool', 'word-raft-tiles', 'word-kelp-code', 'word-flotsam',
  'word-stepping-stones', 'word-quick-catch', 'word-squid-ink', 'word-sea-glass', 'word-cross-currents', 'word-paw-chain',
] as const;
export type WordGame = (typeof WORD_GAMES)[number];

export type Unit = 'percent' | 'points' | 'plain';
export interface BestDef {
  game: WordGame;
  key: string;
  label: string;
  unit: Unit;
}

/** Co-op bests worth a row, in the order of the games. */
export const CO_OP_BESTS: readonly BestDef[] = [
  { game: 'word-anemone', key: 'day-pct', label: 'Fullest ring', unit: 'percent' },
  { game: 'word-anemone', key: 'day-words', label: 'Most words in a day', unit: 'plain' },
  { game: 'word-tidepool', key: 'coop-pct-pool', label: 'Best clear, pool', unit: 'percent' },
  { game: 'word-tidepool', key: 'coop-pct-lagoon', label: 'Best clear, lagoon', unit: 'percent' },
  { game: 'word-tidepool', key: 'echo-joint-pool', label: 'Best Echo total, pool', unit: 'points' },
  { game: 'word-tidepool', key: 'echo-joint-lagoon', label: 'Best Echo total, lagoon', unit: 'points' },
  { game: 'word-raft-tiles', key: 'build', label: 'Best Build', unit: 'points' },
  { game: 'word-flotsam', key: 'echo-joint', label: 'Best Echo total', unit: 'points' },
  { game: 'word-quick-catch', key: 'net', label: 'Most matching answers in a cast', unit: 'plain' },
];

export interface TallyDoc {
  id: string;
  data: unknown;
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/** Distinct dates across every game: two games on one day count once. Documents of any other shape are skipped. */
export function daysBothPlayed(tallies: readonly (readonly TallyDoc[])[]): number {
  const days = new Set<string>();
  for (const doc of tallies.flat()) {
    const year = /^y(\d{4})$/.exec(doc.id)?.[1];
    const marked = year && record(record(doc.data)?.d);
    if (marked) for (const day of Object.keys(marked)) if (/^\d{2}-\d{2}$/.test(day)) days.add(`${year}-${day}`);
  }
  return days.size;
}

/** The Raft's best: the better of what the two phones have stored. Null when nobody has one. */
export function raftBest(docs: readonly TallyDoc[], key: string, members: readonly MemberId[]): number | null {
  const values = members.map((id) => record(record(docs.find((doc) => doc.id === `best.${id}`)?.data)?.b)?.[key]);
  const numbers = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  return numbers.length > 0 ? Math.max(...numbers) : null;
}

export interface PlayCount {
  id: string;
  plays: number;
  lastPlayedAt: number;
}

const ENOUGH_PLAYS = 5;

/** Most plays by the two of you together; of equals the one played later, then list order. */
export function mostPlayed<T extends PlayCount>(games: readonly T[]): T | null {
  const best = games.reduce<T | null>((top, game) => {
    if (!top) return game;
    return game.plays > top.plays || (game.plays === top.plays && game.lastPlayedAt > top.lastPlayedAt) ? game : top;
  }, null);
  return best && best.plays >= ENOUGH_PLAYS ? best : null;
}

/** The longest word in the Pocket, found or vouched for; of equals the one that came first. */
export function longestWord(pocket: ReadonlyMap<Word, PocketWord>): PocketWord | null {
  const since = (item: PocketWord): number => item.find?.foundAt ?? item.vouched?.decidedAt ?? Infinity;
  return [...pocket.values()].reduce<PocketWord | null>((best, item) => {
    if (!best) return item;
    const order = item.word.length - best.word.length || since(best) - since(item) || (item.word < best.word ? 1 : -1);
    return order > 0 ? item : best;
  }, null);
}
