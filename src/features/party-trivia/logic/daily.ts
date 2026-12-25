// The Daily Six is a calendar, not a deal: a pure function of the bank, the Raft and the day, so both phones
// work out the same six questions without asking anyone.
import { rng } from '@/core/gamekit';
import { DAILY_PATTERN } from '../config';
import type { Difficulty, TriviaItem } from '../content/types';

/** One difficulty's items, read round-robin across shuffled categories. */
function lane(items: TriviaItem[], d: Difficulty, seed: string): TriviaItem[] {
  const r = rng(seed);
  const byCategory = new Map<string, TriviaItem[]>();
  for (const item of items) byCategory.set(item.category, [...(byCategory.get(item.category) ?? []), item]);
  const columns = r.fork(`cats${d}`).shuffle([...byCategory.keys()].sort())
    .map((category) => r.fork(`${category}${d}`).shuffle(byCategory.get(category)!));
  const out: TriviaItem[] = [];
  for (let row = 0; out.length < items.length; row++) {
    for (const column of columns) if (row < column.length) out.push(column[row]!);
  }
  return out;
}

function split(bank: readonly TriviaItem[]): Record<Difficulty, TriviaItem[]> {
  const eligible = bank
    .filter((item) => !item.retired && !item.numeric && !item.topics?.length)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    1: eligible.filter((i) => i.difficulty === 1),
    2: eligible.filter((i) => i.difficulty === 2),
    3: eligible.filter((i) => i.difficulty === 3),
  };
}

/** Days before the calendar reshuffles. */
export function cycleLength(bank: readonly TriviaItem[]): number {
  const by = split(bank);
  return Math.min(Math.floor(by[1].length / 2), Math.floor(by[2].length / 3), by[3].length);
}

/** Exactly six items, easy to hard. */
export function pickDaily(bank: readonly TriviaItem[], raftId: string, dayIndex: number): TriviaItem[] {
  const len = cycleLength(bank);
  if (len < 1) throw new Error('The bank is too small for a Daily Six.');
  const cycle = Math.floor(dayIndex / len);
  const slot = dayIndex - cycle * len;
  const by = split(bank);
  const seed = `${raftId}:daily:${cycle}`;
  const lanes = { 1: lane(by[1], 1, seed), 2: lane(by[2], 2, seed), 3: lane(by[3], 3, seed) };
  let six: TriviaItem[] = [];
  for (let n = 0; n <= slot; n++) {
    six = [];
    const used = new Set<string>();
    for (const d of DAILY_PATTERN) {
      const from = lanes[d];
      const fresh = from.findIndex((item) => !used.has(item.category));
      const [item] = from.splice(Math.max(0, fresh), 1);
      used.add(item!.category);
      six.push(item!);
    }
  }
  return six;
}
