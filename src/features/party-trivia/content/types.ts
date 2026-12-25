// The shape of one bank item. Content files import nothing else.
import type { Topic } from '@/kits/party-deck-kit';

export type CategoryId =
  | 'nature' | 'science' | 'geography' | 'food' | 'words' | 'history'
  | 'art' | 'music' | 'screen' | 'games' | 'body' | 'things';

export type Difficulty = 1 | 2 | 3;

export interface TriviaItem {
  /** '<prefix>-<4 digits>'; never renumbered or reused. */
  id: string;
  /** Bump on a wording fix; a change of meaning takes a new id. */
  rev?: number;
  retired?: boolean;
  /** At most 140 characters, ends with '?'. */
  q: string;
  /** At most 36 characters. */
  answer: string;
  distractors: [string, string, string];
  category: CategoryId;
  difficulty: Difficulty;
  /** The payoff line: one sentence, at most 160 characters. */
  explain: string;
  /** 'slow' = re-check yearly. */
  stability: 'timeless' | 'slow';
  /** ISO date of the independent check. Present ONLY when that check really happened (see README). */
  verifiedOn?: string;
  /** The references used, 'A: … | B: …'. Present ONLY when they were really consulted. Never shown. */
  sourceNote?: string;
  /** Numbers file only. */
  numeric?: { value: number; unit?: string };
  topics?: Topic[];
}
