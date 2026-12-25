import { describe, expect, it } from 'vitest';
import type { Seat, TableEvent } from '@/kits/table-core-kit';
import { collectRolls, describeRoll, diceText, rollEvent, rollLabel } from './records';
import { BLANK, HIDDEN } from './types';

describe('rollEvent', () => {
  it('copies its input and leaves out kept when there is none', () => {
    const dice = [1, 2];
    const e = rollEvent(1, dice);
    expect(e).toEqual({ t: 'roll', seat: 1, dice: [1, 2] });
    expect('kept' in e).toBe(false);
    expect(e.dice).not.toBe(dice);
    expect(rollEvent(0, dice, [true, false]).kept).toEqual([true, false]);
  });
});

describe('collectRolls', () => {
  const turn = (n: number, seat: Seat, ...events: TableEvent[]) => ({ n, seat, events });

  it('lists every roll in commit order and skips everything else', () => {
    const rolls = collectRolls([
      turn(3, 1, rollEvent(1, [5, 5], [true, false]), { t: 'score', seat: 1 }),
      turn(1, 0, { t: 'start' }, rollEvent(0, [2, 3]), rollEvent(0, [4, 1])),
      turn(2, 0, { t: 'roll', dice: 'not dice' }, { t: 'roll', dice: [] }),
    ]);
    expect(rolls).toEqual([
      { seat: 0, dice: [2, 3], commitNo: 1 },
      { seat: 0, dice: [4, 1], commitNo: 1 },
      { seat: 1, dice: [5, 5], kept: [true, false], commitNo: 3 },
    ]);
  });

  it('takes the seat from the pick, then the event, then the turn', () => {
    const turns = [turn(1, 0, { t: 'roll', dice: [1] }, { t: 'roll', seat: 1, dice: [2] }, { t: 'throw', seat: 0, die: 3 })];
    expect(collectRolls(turns).map((r) => r.seat)).toEqual([0, 1]);
    const custom = collectRolls(turns, (e) => (e.t === 'throw' ? { seat: 1, dice: [e.die as number] } : null));
    expect(custom).toEqual([{ seat: 1, dice: [3], commitNo: 1 }]);
  });
});

describe('text', () => {
  it('writes dice compactly', () => {
    expect(diceText([6, 6, 3])).toBe('6·6·3');
    expect(diceText([HIDDEN, BLANK, 2], ' ')).toBe('? – 2');
  });

  it('describes a roll in one sentence', () => {
    expect(describeRoll('Sam', [6, 6, 3, 2, 1])).toBe('Sam rolled 6, 6, 3, 2 and 1.');
    expect(describeRoll('Sam', [6, 6, 4, 1, 5], [true, true, false, false, false])).toBe('Sam kept 6 and 6, and rolled 4, 1 and 5.');
    expect(describeRoll('Sam', [4])).toBe('Sam rolled a 4.');
    expect(describeRoll('Sam', [8])).toBe('Sam rolled an 8.');
    expect(describeRoll('Sam', [3, 5])).toBe('Sam rolled 3 and 5.');
    expect(describeRoll('Sam', [3, 5], [true, false])).toBe('Sam kept a 3, and rolled a 5.');
    expect(describeRoll('Sam', [3, 5], [true, true])).toBe('Sam kept 3 and 5.');
  });

  it('never names a face-down die', () => {
    expect(describeRoll('Robin', [HIDDEN, HIDDEN, HIDDEN, HIDDEN, HIDDEN])).toBe('Robin rolled 5 hidden dice.');
    expect(describeRoll('Robin', [HIDDEN])).toBe('Robin rolled 1 hidden die.');
    expect(describeRoll('Robin', [2, HIDDEN, HIDDEN])).toBe('Robin rolled 2 and 2 hidden dice.');
    expect(describeRoll('Robin', [BLANK, BLANK])).toBe('Robin rolled no dice.');
  });

  it('labels the roll button', () => {
    expect(rollLabel()).toBe('Roll');
    expect(rollLabel(2)).toBe('Roll · 2 left');
    expect(rollLabel(0)).toBe('No rolls left');
    expect(rollLabel(1, 'Throw')).toBe('Throw · 1 left');
  });
});
