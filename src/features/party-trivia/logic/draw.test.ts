import { describe, expect, it } from 'vitest';
import type { CategoryId, TriviaItem } from '../content/types';
import { drawItem, NoQuestions, type DrawDeck } from './draw';

const item = (id: string, category: CategoryId): TriviaItem =>
  ({ id, category, difficulty: 1, q: '', answer: '', distractors: ['', '', ''], explain: '', stability: 'timeless' });

/** A deck that deals unseen first and repeats when a filter has nothing new, like the real one. */
function deck(list: TriviaItem[], seen = new Set<string>()): DrawDeck & { asked: (CategoryId[] | undefined)[] } {
  const asked: (CategoryId[] | undefined)[] = [];
  const match = (cats?: CategoryId[]): TriviaItem[] => list.filter((i) => !cats || cats.includes(i.category));
  return {
    asked,
    remaining: (cats) => match(cats).filter((i) => !seen.has(i.id)).length,
    deal: async (cats) => {
      asked.push(cats);
      const found = match(cats).find((i) => !seen.has(i.id)) ?? match(cats)[0] ?? null;
      if (found) seen.add(found.id);
      return found;
    },
  };
}
const empty = (): DrawDeck => deck([]);
const on: CategoryId[] = ['art', 'food', 'music'];

describe('drawItem', () => {
  it('takes the wanted category while it has something new', async () => {
    const d = deck([item('a', 'art'), item('f', 'food')]);
    const got = await drawItem({ 1: d, 2: empty(), 3: empty(), n: empty() }, on, { tier: 1, cat: 'food' });
    expect(got.id).toBe('f');
  });
  it('never repeats a question of a dry category while another category is fresh', async () => {
    const d = deck([item('a', 'art'), item('f', 'food')], new Set(['f']));
    const got = await drawItem({ 1: d, 2: empty(), 3: empty(), n: empty() }, on, { tier: 1, cat: 'food' });
    expect(got.id).toBe('a');
    expect(d.asked).toEqual([on]);
  });
  it('leaves out the categories to avoid, and gives them back when nothing else is on', async () => {
    const d = deck([item('a', 'art'), item('f', 'food')]);
    const decks = { 1: d, 2: empty(), 3: empty(), n: empty() };
    expect((await drawItem(decks, on, { tier: 1, avoid: ['art'] })).id).toBe('f');
    expect((await drawItem(decks, ['art'], { tier: 1, avoid: ['art'] })).id).toBe('a');
  });
  it.each([[1, 2], [2, 1], [3, 2]] as const)('borrows from the tier next door: %i to %i', async (tier, from) => {
    const decks = { 1: empty(), 2: empty(), 3: empty(), n: empty() };
    decks[from] = deck([item('x', 'art')]);
    expect((await drawItem(decks, on, { tier })).id).toBe('x');
  });
  it('has no neighbour for the tide-breakers, and says so kindly when everything is empty', async () => {
    const decks = { 1: deck([item('x', 'art')]), 2: empty(), 3: empty(), n: empty() };
    await expect(drawItem(decks, on, { tier: 'n' })).rejects.toBeInstanceOf(NoQuestions);
    await expect(drawItem({ 1: empty(), 2: empty(), 3: empty(), n: empty() }, on, { tier: 3 })).rejects.toBeInstanceOf(NoQuestions);
  });
});
