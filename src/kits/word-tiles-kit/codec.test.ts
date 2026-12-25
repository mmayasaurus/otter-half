import { describe, expect, it } from 'vitest';
import { decodeMove, decodeMoves, encodeMove, encodeMoves } from './codec';
import { BOT_LEVELS, REASON_COPY, describeMove } from './copy';
import { TIDE_BOARD, place, rows, stateFromDiagram } from './fixtures';
import type { Move } from './types';
import { checkStructure } from './validate';

describe('codec', () => {
  it('writes the documented codes and reads them back', () => {
    const moves: [Move, string][] = [
      [place('t', 5, 2, 'i', 5, 3, 'd', 5, 4, 'e', 5, 5), 'p1lt1mi1nd1oe'],
      [place('a', 0, 0, 'Q', 10, 10), 'p00a3cQ'],
      [{ kind: 'swap', letters: ['s', 'r', 'n', '?'] }, 'ssrn?'],
      [{ kind: 'pass' }, '-'],
    ];
    for (const [move, code] of moves) {
      expect(encodeMove(move)).toBe(code);
      expect(decodeMove(code)).toEqual(move);
    }
    expect(decodeMoves(encodeMoves(moves.map(([m]) => m)))).toEqual(moves.map(([m]) => m));
  });

  it('orders tiles by cell and drops `blank: false`', () => {
    const move: Move = { kind: 'place', tiles: [{ cell: 60, letter: 'e', blank: false }, { cell: 59, letter: 'd' }] };
    expect(decodeMove(encodeMove(move))).toEqual(place('d', 5, 4, 'e', 5, 5));
  });

  it('refuses everything else, in both directions', () => {
    const bad = [
      '', 'p', 's', '--', 'x', 'p1l', 'p1lt1', 'p3da', 'pzza', 'p1Lt', 'p1l?', 'p1lt1lt', 'p1mt1lt', 'sA', 's1', 'saaaaaaaa',
      `p${'1lt'.repeat(8)}`, 'p1lt\n', 'null',
    ];
    for (const code of bad) expect(() => decodeMove(code), code).toThrow(/Not a Raft Tiles move/);
    expect(() => decodeMove(undefined as unknown as string)).toThrow();
    expect(() => encodeMove({ kind: 'place', tiles: [{ cell: 200, letter: 'a' }] })).toThrow();
    expect(() => encodeMove({ kind: 'place', tiles: [] })).toThrow();
    expect(() => encodeMove({ kind: 'swap', letters: [] })).toThrow();
  });
});

describe('copy', () => {
  const describeOn = (board: string[], rack: string, move: Move): string => {
    const check = checkStructure(stateFromDiagram(board, { racks: [rack, ''] }), move);
    if (!check.ok) throw new Error(check.reason);
    return describeMove(check.scored);
  };

  it('describes moves for a screen reader', () => {
    expect(describeOn(rows({}), 'tide', place('t', 5, 2, 'i', 5, 3, 'd', 5, 4, 'e', 5, 5))).toBe(
      'played TIDE across from row 6, column 3 for 12',
    );
    expect(describeOn(TIDE_BOARD, 'nd', place('n', 6, 5, 'd', 7, 5))).toBe('played END down from row 6, column 6 for 4');
    expect(describeOn(TIDE_BOARD, 'nd', { kind: 'swap', letters: ['n'] })).toBe('swapped 1 tile');
    expect(describeOn(TIDE_BOARD, 'nd', { kind: 'swap', letters: ['n', 'd'] })).toBe('swapped 2 tiles');
    expect(describeOn(TIDE_BOARD, 'nd', { kind: 'pass' })).toBe('passed');
  });

  it('has a sentence for every reason and three named otters', () => {
    expect(Object.keys(REASON_COPY)).toHaveLength(11);
    for (const text of Object.values(REASON_COPY)) expect(text).toMatch(/[.?]$/);
    expect(BOT_LEVELS.map((b) => [b.level, b.id])).toEqual([[1, 'paddler'], [2, 'diver'], [3, 'navigator']]);
  });
});
