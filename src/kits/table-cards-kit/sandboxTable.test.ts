import { describe, expect, it } from 'vitest';
import { HIDDEN, freshDeck, isHidden } from './index';
import { dealTable, moveTable, stepsBetween, viewTable } from './sandboxTable';

describe('the sandbox table', () => {
  const s = dealTable('otter', 0);
  it('deals 7, 7, 1 and 37, and shows each seat only its own hand', () => {
    expect([s.hands[0].length, s.hands[1].length, s.discard.length, s.stock.length]).toEqual([7, 7, 1, 37]);
    expect([...s.hands.flat(), ...s.discard, ...s.stock].sort((a, b) => a - b)).toEqual(freshDeck());
    const v = viewTable(s, 1);
    expect(v.hands[0].every(isHidden) && v.stock.every(isHidden)).toBe(true);
    expect(v.hands[1]).toEqual(s.hands[1]);
  });

  it('allows one draw, then one discard, by the seat whose turn it is', () => {
    expect(moveTable(s, 1, { t: 'draw', from: 'stock' })).toBeNull();
    expect(moveTable(s, 0, { t: 'discard', card: s.hands[0][0]! })).toBeNull();
    const drawn = moveTable(s, 0, { t: 'draw', from: 'stock' })!;
    expect(drawn.hands[0]).toHaveLength(8);
    expect(moveTable(drawn, 0, { t: 'draw', from: 'discard' })).toBeNull();
    expect(moveTable(drawn, 0, { t: 'discard', card: s.hands[1][0]! })).toBeNull();
    const laid = moveTable(drawn, 0, { t: 'discard', card: s.hands[0][2]! })!;
    expect([laid.turn, laid.drew, laid.discard.length]).toEqual([1, false, 2]);
  });

  it('tells the other seat about a draw without the card', () => {
    const drawn = moveTable(s, 0, { t: 'draw', from: 'stock' })!;
    const id = drawn.hands[0].at(-1)!;
    expect(stepsBetween(viewTable(s, 0), viewTable(drawn, 0), 0)).toEqual([{ t: 'draw', card: id, from: 'stock', to: 'hand' }]);
    expect(stepsBetween(viewTable(s, 1), viewTable(drawn, 1), 1)).toEqual([{ t: 'draw', card: HIDDEN, from: 'stock', to: 'opp' }]);
    const laid = moveTable(drawn, 0, { t: 'discard', card: id })!;
    expect(stepsBetween(viewTable(drawn, 1), viewTable(laid, 1), 1)).toEqual([{ t: 'discard', card: id, from: 'opp', to: 'discard' }]);
  });
});
