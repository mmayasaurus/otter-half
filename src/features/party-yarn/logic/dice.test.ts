import { describe, expect, it } from 'vitest';
import { claims, diceForTurn, fallbackTitle, pickDice, toggleDie } from './dice';

const ids = Array.from({ length: 60 }, (_, i) => `yd-${String(i + 1).padStart(4, '0')}`);

describe('dice', () => {
  it('deals two different dice to every turn, the same on both phones', () => {
    for (const length of [4, 12, 20]) {
      const dice = pickDice(ids, 'seed', length);
      expect(dice).toHaveLength(2 * length);
      expect(new Set(dice).size).toBe(2 * length);
      expect(pickDice([...ids].reverse(), 'seed', length)).toEqual(dice);
    }
    expect(pickDice(ids, 'other', 12)).not.toEqual(pickDice(ids, 'seed', 12));
  });
  it('repeats only when too few are allowed', () => {
    const dice = pickDice(ids.slice(0, 10), 'seed', 8);
    expect(dice).toHaveLength(16);
    expect(new Set(dice.slice(0, 10)).size).toBe(10);
    expect(dice.slice(10)).toEqual(dice.slice(0, 6));
    expect(pickDice([], 'seed', 8)).toEqual([]);
  });
  it('finds the pair of a turn', () => {
    expect([diceForTurn(['a', 'b', 'c', 'd'], 1), diceForTurn(['a', 'b', 'c', 'd'], 2), diceForTurn([], 1)]).toEqual([['a', 'b'], ['c', 'd'], ['', '']]);
  });
  it('toggles each die on its own', () => {
    expect([toggleDie(undefined, 0), toggleDie('a', 1), toggleDie('ab', 0), toggleDie('b', 1), toggleDie('n', 0)]).toEqual(['a', 'ab', 'b', undefined, 'a']);
    expect([claims('ab', 1), claims('n', 0), claims(undefined, 0), claims('b', 1)]).toEqual([true, false, false, true]);
  });
  it('names a story after its first dice', () => {
    expect(fallbackTitle(['lantern', 'treasure chest'])).toBe('The Lantern and the Treasure Chest');
    expect([fallbackTitle([undefined, 'crab']), fallbackTitle([])]).toEqual(['The Crab', 'A Yarn Without a Name']);
  });
});
