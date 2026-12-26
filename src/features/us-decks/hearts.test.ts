import { describe, expect, it } from 'vitest';
import type { Prompt } from '@/kits/us-prompt-kit';
import { filterHearts, groupHearts, heartId } from './hearts';
import type { HeartDoc } from './session';

const prompt = (id: string, text = id): Prompt => ({
  id, text, depth: 1, form: 'text', topics: [], pack: 'deck-low-tide', secs: 30, apartOk: true, sameRoomOk: true, askMore: [],
});
const heart = (id: string, by: string, at: number, text?: string): HeartDoc => ({ v: 1, promptId: id, by, at, prompt: prompt(id, text) });

describe('hearts', () => {
  it('gives each person their own heart on a card', () => expect(heartId('lt-001', 'ann')).toBe('lt-001.ann'));

  const all = [heart('a', 'ann', 1), heart('b', 'ben', 5), heart('a', 'ben', 9, 'newer words'), heart('c', 'ann', 7), heart('d', 'someone-else', 99)];
  it('groups them by card, newest first, and merges two into Ours', () => {
    const cards = groupHearts(all, 'ann', 'ben');
    expect(cards.map((c) => [c.promptId, c.mine, c.theirs])).toEqual([['a', true, true], ['c', true, false], ['b', false, true]]);
    expect(cards[0]!.prompt.text).toBe('newer words');
    expect(groupHearts(all, 'ben', 'ann').map((c) => [c.promptId, c.mine])).toEqual([['a', true], ['c', false], ['b', true]]);
    expect(groupHearts(all, 'ann', null).map((c) => c.promptId)).toEqual(['c', 'a']);
  });
  it('filters', () => {
    const cards = groupHearts(all, 'ann', 'ben');
    const ids = (f: 'all' | 'ours' | 'mine' | 'theirs'): string[] => filterHearts(cards, f).map((c) => c.promptId);
    expect([ids('all'), ids('ours'), ids('mine'), ids('theirs')]).toEqual([['a', 'c', 'b'], ['a'], ['a', 'c'], ['a', 'b']]);
  });
});
