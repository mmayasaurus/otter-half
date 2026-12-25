import { describe, expect, it } from 'vitest';
import { KEYS, fakeBank } from '../testing/fixtures';
import { cycleLength, pickDaily } from './daily';

const bank = fakeBank();
const len = cycleLength(bank);
const ids = (raft: string, day: number, from = bank): string[] => pickDaily(from, raft, day).map((i) => i.id);

describe('pickDaily', () => {
  it('gives six, easy to hard, from six categories', () => {
    for (let day = 0; day < len; day += 7) {
      const six = pickDaily(bank, 'raft', day);
      expect(six.map((i) => i.difficulty)).toEqual([1, 1, 2, 2, 2, 3]);
      expect(new Set(six.map((i) => i.category)).size).toBe(6);
    }
  });
  it('never repeats a question within a cycle', () => {
    expect(len).toBe(84);
    const all = Array.from({ length: len }, (_, day) => ids('raft', day)).flat();
    expect(new Set(all).size).toBe(len * 6);
  });
  it('is the same for both phones, whatever order the bank loaded in', () => {
    expect(ids('raft', 12)).toEqual(ids('raft', 12, [...bank].reverse()));
  });
  it('differs between Rafts and between cycles', () => {
    expect(ids('raft', 3)).not.toEqual(ids('other', 3));
    expect(ids('raft', 3)).not.toEqual(ids('raft', 3 + len));
  });
  it('copes with a day before the Raft was made (two time zones)', () => {
    expect(pickDaily(bank, 'raft', -1)).toHaveLength(6);
  });
  it('leaves out topics, numbers and retired items', () => {
    const extra = [
      { ...KEYS, id: 'tnu-9999' }, { ...bank[0]!, id: 'tzz-0001', retired: true }, { ...bank[0]!, id: 'tzz-0002', topics: ['health' as const] },
    ];
    for (let day = 0; day < len; day += 5) expect(ids('raft', day, [...bank, ...extra])).toEqual(ids('raft', day));
  });
  it('says so when there is nothing to pick from', () => expect(() => pickDaily([], 'raft', 0)).toThrow());
});
