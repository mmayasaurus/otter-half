// Rows in, items out. A row is: number, difficulty, stem, answer, three distractors, payoff line, extras.
import type { Topic } from '@/kits/party-deck-kit';
import type { CategoryId, Difficulty, TriviaItem } from './types';

export interface Extra {
  topics?: Topic[];
  /** Worth re-checking yearly: a measured height, a rule that a federation could change. */
  slow?: true;
  rev?: number;
  retired?: true;
  /** The two references really used and the day they were compared: ['A: … | B: …', '2026-…']. */
  checked?: [string, string];
}
export type Row = [n: number, d: Difficulty, q: string, answer: string, x: string, y: string, z: string, explain: string, extra?: Extra];

const idOf = (prefix: string, n: number): string => `${prefix}-${String(n).padStart(4, '0')}`;

function base(prefix: string, category: CategoryId, row: Row): TriviaItem {
  const [n, difficulty, q, answer, x, y, z, explain, extra = {}] = row;
  return {
    id: idOf(prefix, n), category, difficulty, q, answer, distractors: [x, y, z], explain,
    stability: extra.slow ? 'slow' : 'timeless',
    ...(extra.topics ? { topics: extra.topics } : {}),
    ...(extra.rev ? { rev: extra.rev } : {}),
    ...(extra.retired ? { retired: true } : {}),
    ...(extra.checked ? { sourceNote: extra.checked[0], verifiedOn: extra.checked[1] } : {}),
  };
}

export const items = (prefix: string, category: CategoryId, rows: Row[]): TriviaItem[] =>
  rows.map((row) => base(prefix, category, row));

/** A tide-breaker: number, category, stem, value, unit, three other values, payoff line, extras. */
export type NumberRow = [n: number, category: CategoryId, q: string, value: number, unit: string, x: number, y: number, z: number,
  explain: string, extra?: Extra];
const text = (value: number): string => String(value).replace(/\B(?=(\d{3})+$)/g, ',');

export const numbers = (rows: NumberRow[]): TriviaItem[] =>
  rows.map(([n, category, q, value, unit, x, y, z, explain, extra]) => ({
    ...base('tnu', category, [n, 2, q, text(value), text(x), text(y), text(z), explain, extra]),
    numeric: { value, unit },
  }));
