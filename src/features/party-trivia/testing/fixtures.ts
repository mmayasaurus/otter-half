// The spec's sample items (6.6) as engine fixtures, and a synthetic bank big enough for calendars.
import type { CategoryId, Difficulty, TriviaItem } from '../content/types';
import type { StepItem } from '../logic/types';

const item = (
  id: string, category: CategoryId, difficulty: Difficulty, q: string, answer: string,
  distractors: [string, string, string], explain: string, numeric?: TriviaItem['numeric'],
): TriviaItem => ({ id, category, difficulty, q, answer, distractors, explain, stability: 'timeless', ...(numeric ? { numeric } : {}) });

export const RAFT = item('tna-0001', 'nature', 1, 'A group of sea otters resting together on the water is called a what?',
  'A raft', ['A pod', 'A school', 'A float'], 'Resting otters often wrap themselves in kelp so the raft does not drift apart.');
export const JUPITER = item('tsc-0001', 'science', 2, 'Which planet in our solar system has the shortest day?', 'Jupiter',
  ['Mercury', 'Mars', 'Neptune'], 'The largest planet is also the fastest spinner, turning once in just under ten hours.');
export const TITTLE = item('two-0002', 'words', 3, 'What is the small dot over a lowercase "i" or "j" called?', 'A tittle',
  ['A serif', 'A macron', 'A cedilla'], 'It may be where "to a T" began, though nobody can prove it.');
export const KEYS = item('tnu-0001', 'music', 2, 'How many keys does a standard modern piano have?', '88', ['76', '85', '92'],
  'Fifty-two of them are white and thirty-six are black.', { value: 88, unit: 'keys' });
export const SAMPLES = [RAFT, JUPITER, TITTLE, KEYS];

export const CATS: CategoryId[] = ['nature', 'science', 'geography', 'food', 'words', 'history', 'art', 'music', 'screen',
  'games', 'body', 'things'];

/** Twelve categories with the v1 mix (14 easy, 22 medium, 9 hard each). */
export function fakeBank(per: [number, number, number] = [14, 22, 9]): TriviaItem[] {
  return CATS.flatMap((category, c) => ([1, 2, 3] as const).flatMap((d) =>
    Array.from({ length: per[d - 1]! }, (_, n) => item(
      `f${String.fromCharCode(97 + c)}x-${d}${String(n).padStart(3, '0')}`, category, d, `Question ${c} ${d} ${n}?`, 'Right',
      ['Left', 'Up', 'Down'], 'Because it is.',
    ))));
}

/** A dealt question with the right answer at `a`. */
export function step(id: string, d: Difficulty = 1, a: 0 | 1 | 2 | 3 = 0, num?: StepItem['num']): StepItem {
  return { id, cat: 'nature', d, q: `${id}?`, opts: ['a', 'b', 'c', 'd'], a, explain: 'So it goes.', ...(num ? { num } : {}) };
}
export const identity = <T>(list: T[]): T[] => list;
