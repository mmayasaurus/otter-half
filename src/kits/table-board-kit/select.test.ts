import { describe, expect, it } from 'vitest';
import { decideTap, type SelectRules } from './useSelectMove';

const rules = (r: Partial<SelectRules> = {}): SelectRules => ({ enabled: true, selected: null, locked: null, isTarget: (c) => c === 9, canSelect: (c) => c === 1 || c === 2, ...r });

describe('what a tap means, row by row', () => {
  it('nothing can be selected while disabled, but the tap is explained', () => {
    expect(decideTap(1, rules({ enabled: false, selected: 1 }))).toEqual({ do: 'ask', from: null, clearIfSilent: false });
  });
  it('a target of the selected piece is a move', () => expect(decideTap(9, rules({ selected: 1 }))).toEqual({ do: 'move', from: 1 }));
  it('a target without a selection is not', () => expect(decideTap(9, rules())).toMatchObject({ do: 'ask', from: null }));
  it('a locked piece cannot be put down or swapped', () => {
    const locked = rules({ selected: 1, locked: 1 });
    for (const c of [1, 2, 30]) expect(decideTap(c, locked)).toEqual({ do: 'ask', from: 1, clearIfSilent: false });
    expect(decideTap(9, locked)).toEqual({ do: 'move', from: 1 });
  });
  it('the selected piece again puts it down', () => expect(decideTap(1, rules({ selected: 1 }))).toEqual({ do: 'clear' }));
  it('another piece of mine is selected instead', () => expect(decideTap(2, rules({ selected: 1 }))).toEqual({ do: 'select' }));
  it('anything else asks why, and lets go if there is no answer', () => expect(decideTap(30, rules({ selected: 1 }))).toEqual({ do: 'ask', from: 1, clearIfSilent: true }));
});
