import { describe, expect, it } from 'vitest';
import { IllegalMove, type Seat } from '@/core/match/game';
import { createRng } from '@/core/match/rng';
import { replay, testGame } from '@/core/match/testing';
import { bestMoves, chooseMove, emptyCells, game, winningLine, type Cell, type State } from './rules';

const line = (moves: [Seat, number][]) => replay(game, moves.map(([seat, cell]) => [seat, { cell }] as const));

describe('Three in a Row rules', () => {
  it('starts empty with shells to move', () => {
    const m = line([]);
    expect(m.state).toEqual({ cells: Array(9).fill(null), next: 0, winner: null, line: null });
    expect(m.turn).toBe(0);
    expect(game.summary!(m.state)).toBe('Fresh board');
  });

  it('alternates and places marks', () => {
    const m = line([
      [0, 4],
      [1, 0],
    ]);
    expect(m.state.cells[4]).toBe(0);
    expect(m.state.cells[0]).toBe(1);
    expect(m.turn).toBe(0);
    expect(game.summary!(m.state)).toBe('2 of 9 squares taken');
  });

  it('refuses taken squares, squares off the board, the wrong seat and moves after the end', () => {
    expect(() => line([[0, 4], [1, 4]])).toThrow('That square is taken');
    expect(() => line([[0, 9]])).toThrow('Pick a square on the board');
    expect(() => line([[0, 1.5]])).toThrow(IllegalMove);
    expect(() => line([[1, 0]])).toThrow(IllegalMove);
    expect(() => game.move(line([[0, 0]]).state, { cell: 1 }, 0, { rng: createRng('x'), now: 0 })).toThrow('It is not your turn yet');
    const won = line([[0, 0], [1, 3], [0, 1], [1, 4], [0, 2]]);
    expect(() => game.move(won.state, { cell: 8 }, 1, { rng: createRng('x'), now: 0 })).toThrow('This game is already over');
  });

  it('finds every kind of line', () => {
    const board = (cells: number[]): Cell[] => Array.from({ length: 9 }, (_, i) => (cells.includes(i) ? 0 : null));
    expect(winningLine(board([0, 1, 2]))).toEqual([0, 1, 2]);
    expect(winningLine(board([2, 5, 8]))).toEqual([2, 5, 8]);
    expect(winningLine(board([0, 4, 8]))).toEqual([0, 4, 8]);
    expect(winningLine(board([2, 4, 6]))).toEqual([2, 4, 6]);
    expect(winningLine(board([0, 1, 5]))).toBeNull();
  });

  it('ends with a win as soon as a line is complete', () => {
    const m = line([[0, 0], [1, 3], [0, 1], [1, 4], [0, 2]]);
    expect(m).toMatchObject({ status: 'finished', turn: null, result: { winner: 0, reason: 'line' } });
    expect(m.state.line).toEqual([0, 1, 2]);
  });

  it('ends in a draw on a full board without a line', () => {
    const m = line([[0, 0], [1, 1], [0, 2], [1, 4], [0, 3], [1, 5], [0, 7], [1, 6], [0, 8]]);
    expect(m).toMatchObject({ status: 'finished', result: { winner: 'draw', reason: 'full-board' } });
    expect(emptyCells(m.state.cells)).toEqual([]);
  });

  it('holds the kit invariants over random games', () => {
    const report = testGame(game, { randomPlayouts: 300 });
    expect(report.playouts).toBe(300);
    expect(report.wins[0]).toBeGreaterThan(0);
    expect(report.wins[1]).toBeGreaterThan(0);
    expect(report.draws).toBeGreaterThan(0);
    expect(report.shortest).toBeGreaterThanOrEqual(5);
    expect(report.longest).toBeLessThanOrEqual(9);
    expect(report.aiMovesChecked).toBeGreaterThan(100);
  });
});

describe('the otter AI', () => {
  /** Explore every reply of the human against every best move the hard AI could pick: the AI must never lose. */
  function explore(state: State, aiSeat: Seat): { losses: number; games: number } {
    const total = { losses: 0, games: 0 };
    const walk = (s: State) => {
      const result = game.result(s);
      if (result) {
        total.games++;
        if (result.winner !== 'draw' && result.winner !== aiSeat) total.losses++;
        return;
      }
      const seat = game.turn(s) as Seat;
      const options = seat === aiSeat ? bestMoves(s, seat) : game.moves!(s, seat);
      for (const move of options) walk(game.move(s, move, seat, { rng: createRng('x'), now: 0 }));
    };
    walk(state);
    return total;
  }

  it('never loses on hard, moving first or second, whatever the human tries', () => {
    const start = line([]).state;
    const first = explore(start, 0);
    const second = explore(start, 1);
    expect(first.games).toBeGreaterThan(50);
    expect(second.games).toBeGreaterThan(50);
    expect(first.losses).toBe(0);
    expect(second.losses).toBe(0);
  });

  it('takes a win when it has one and blocks when it must (hard and medium)', () => {
    const canWin = line([[0, 0], [1, 3], [0, 1], [1, 4]]).state; // shells finish at 2
    const mustBlock = line([[0, 0], [1, 8], [0, 1]]).state; // stars must take 2
    for (const level of ['medium', 'hard'] as const) {
      for (let i = 0; i < 20; i++) {
        expect(chooseMove(canWin, 0, level, createRng(`w${i}`))).toEqual({ cell: 2 });
        expect(chooseMove(mustBlock, 1, level, createRng(`b${i}`))).toEqual({ cell: 2 });
      }
    }
  });

  it('is beatable on easy and plays legal, repeatable moves', () => {
    const state = line([[0, 4]]).state;
    const picks = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const move = chooseMove(state, 1, 'easy', createRng(`e${i}`));
      expect(state.cells[move.cell]).toBeNull();
      expect(chooseMove(state, 1, 'easy', createRng(`e${i}`))).toEqual(move);
      picks.add(move.cell);
    }
    expect(picks.size).toBeGreaterThan(4); // it wanders, including into the weak edge squares
    // A random human beats easy now and then, and never beats hard.
    const play = (level: 'easy' | 'hard', seed: string): number => {
      let losses = 0;
      for (let g = 0; g < 200; g++) {
        const rng = createRng(`${seed}${g}`);
        let s = line([]).state;
        while (!game.result(s)) {
          const seat = game.turn(s) as Seat;
          const move = seat === 1 ? chooseMove(s, 1, level, rng.fork(`ai${emptyCells(s.cells).length}`)) : rng.pick(game.moves!(s, 0));
          s = game.move(s, move, seat, { rng, now: 0 });
        }
        if (game.result(s)!.winner === 0) losses++;
      }
      return losses;
    };
    expect(play('easy', 'p')).toBeGreaterThan(20);
    expect(play('hard', 'p')).toBe(0);
  });
});
