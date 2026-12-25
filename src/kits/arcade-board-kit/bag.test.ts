import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { makeBag } from './bag';
import { SHAPE_SETS } from './shapes';

const scripted = (values: number[]) => {
  let i = 0;
  return { next: () => { if (i >= values.length) throw new Error('drew too much'); return values[i++]!; }, used: () => i };
};
const take = <T,>(bag: { next(): T }, n: number) => Array.from({ length: n }, () => bag.next());
const LISTS: Array<readonly string[]> = [['solo'], [...'abcdefg'], SHAPE_SETS.stacker, [...'aabbccddeeffgghhii']];

describe('makeBag', () => {
  it('matches the pinned shuffle vector and uses n - 1 numbers', () => {
    const source = scripted([0.1, 0.75, 0.5, 0.99, 0.01, 0.33]);
    expect(take(makeBag([0, 1, 2, 3, 4, 5, 6], source), 7)).toEqual([1, 5, 6, 3, 2, 4, 0]);
    expect(source.used()).toBe(6);
  });

  it('needs no numbers for a single item', () => {
    expect(take(makeBag(['x'], scripted([])), 5)).toEqual(['x', 'x', 'x', 'x', 'x']);
  });

  it('deals every entry exactly once per cycle, duplicates included', () => {
    for (const items of LISTS) {
      const bag = makeBag(items, rng('cycles'));
      expect(bag.cycleSize).toBe(items.length);
      for (let c = 0; c < 50; c++) expect(take(bag, items.length).sort()).toEqual([...items].sort());
      expect(bag.drawn).toBe(items.length * 50);
    }
  });

  it('gives the same order for the same seed, and a different one for another', () => {
    const run = (seed: string) => take(makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces')), 90);
    expect(run('raft')).toEqual(run('raft'));
    expect(run('raft')).not.toEqual(run('reef'));
  });

  it('is not disturbed by peeking', () => {
    const plain = take(makeBag(SHAPE_SETS.stacker, rng(7)), 100);
    const peeked = makeBag(SHAPE_SETS.stacker, rng(7));
    for (let i = 0; i < 60; i++) {
      expect(peeked.peek(i % 31)).toEqual(plain.slice(i, i + (i % 31)));
      peeked.remaining();
      expect(peeked.next()).toBe(plain[i]);
    }
    expect(peeked.peek(0)).toEqual([]);
    expect(peeked.peek(-2)).toEqual([]);
  });

  it('restores from a draw count', () => {
    const n = SHAPE_SETS.stacker.length;
    for (const k of [0, 1, n - 1, n, n + 1, 1000]) {
      const walked = makeBag(SHAPE_SETS.stacker, rng(3));
      take(walked, k);
      const restored = makeBag(SHAPE_SETS.stacker, rng(3), { skip: k });
      expect(restored.drawn).toBe(k);
      expect(restored.remaining()).toEqual(walked.remaining());
      expect(take(restored, 40)).toEqual(take(walked, 40));
    }
  });

  it('shows what is left in the original order, and a full pile right after a cycle', () => {
    const items = [...'abcdefg'];
    const bag = makeBag(items, rng('pile'));
    const left = new Set(items);
    for (let i = 0; i < 6; i++) {
      left.delete(bag.next());
      expect(bag.remaining()).toEqual(items.filter((x) => left.has(x)));
    }
    bag.next();
    expect(bag.remaining()).toEqual(items);
  });

  it('copies its items and rejects an empty list or a bad skip', () => {
    const items = ['a', 'b'];
    const bag = makeBag(items, rng(1));
    items.push('c');
    expect(take(bag, 2).sort()).toEqual(['a', 'b']);
    expect(() => makeBag([], rng(1))).toThrow(RangeError);
    expect(() => makeBag(['a'], rng(1), { skip: -1 })).toThrow(RangeError);
  });
});
