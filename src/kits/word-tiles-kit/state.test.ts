import { describe, expect, it } from 'vitest';
import { mulberry32, shuffledBag } from './bag';
import { TIDE_BOARD, place, rows, stateFromDiagram } from './fixtures';
import { RAFT_RULES } from './rules';
import { TileReplayError, applyMove, finalScores, newGame, reconcileDraft, replay, summarise, visibleRacks } from './state';
import type { Move, Placement, Rng, TileMode, TileState } from './types';
import { checkStructure } from './validate';

const pass: Move = { kind: 'pass' };
const play = (state: TileState, move: Move): TileState => {
  const check = checkStructure(state, move);
  if (!check.ok) throw new Error(check.reason);
  return applyMove(state, check.scored);
};

/** Any structurally legal move: the rules do not care about words, so neither does this playout. */
function randomMove(state: TileState, rng: Rng, idle: number): Move {
  const rack = state.racks[state.turn];
  const roll = rng();
  if (roll < idle) return pass;
  if (roll < idle + 0.07 && state.bagCount >= 7) return { kind: 'swap', letters: rack.slice(0, 1 + Math.floor(rng() * rack.length)) };
  for (let attempt = 0; attempt < 200; attempt++) {
    const step = rng() < 0.5 ? 1 : 11;
    const wanted = 1 + Math.floor(rng() * rack.length);
    let cell = Math.floor(rng() * 121);
    const tiles: Placement[] = [];
    while (tiles.length < wanted && cell < 121) {
      const ch = rack[tiles.length]!;
      if (!state.board[cell]) tiles.push(ch === '?' ? { cell, letter: 'e', blank: true } : { cell, letter: ch });
      if (step === 1 && cell % 11 === 10) break;
      cell += step;
    }
    if (tiles.length === 0) continue;
    const move: Move = { kind: 'place', tiles };
    if (checkStructure(state, move).ok) return move;
  }
  return pass;
}

const multiset = (tiles: readonly string[]): string => [...tiles].sort().join('');

describe('random playouts', () => {
  it('200 games conserve tiles, end with equal turns, and replay to the same state', { timeout: 60_000 }, () => {
    const reasons = new Set<string>();
    const modes: TileMode[] = ['versus', 'coop', 'solo'];
    for (let seed = 1; seed <= 200; seed++) {
      const rng = mulberry32(seed * 7919);
      const all = multiset(shuffledBag(seed, RAFT_RULES));
      let state = newGame(seed, modes[seed % 3]!);
      while (state.phase !== 'over') {
        const before = seed % 20 === 0 ? structuredClone(state) : null;
        const next = play(state, randomMove(state, rng, seed % 4 === 0 ? 0.5 : 0.03));
        if (before) expect(state).toEqual(before);
        state = next;
        const onBoard = state.board.flatMap((t) => (t ? [t.blank ? '?' : t.letter] : []));
        expect(multiset([...onBoard, ...state.racks[0], ...state.racks[1], ...state.bag])).toBe(all);
        expect(state.bagCount).toBe(state.bag.length);
      }
      reasons.add(state.endReason!);
      expect(state.turnsTaken[0]).toBe(state.turnsTaken[1]);
      expect(state.history).toHaveLength(state.moves.length);
      expect(state.history.at(-1)!.totalAfter).toEqual(state.scores);
      expect(replay(seed, state.mode, state.moves)).toEqual(state);
      const final = finalScores(state);
      expect(Math.min(...final.scores)).toBeGreaterThanOrEqual(0);
      expect(checkStructure(state, pass)).toEqual({ ok: false, reason: 'game-over' });
    }
    expect([...reasons].sort()).toEqual(['rack-out', 'stalled']);
  });
});

describe('endings', () => {
  const endgame = (turn: 0 | 1, racks: [string, string]): TileState =>
    stateFromDiagram(TIDE_BOARD, { racks, bagCount: 0, turn });

  it('seat 0 going out gives seat 1 exactly one more turn', () => {
    const out = play(endgame(0, ['s', 'abc']), place('s', 5, 6));
    expect([out.phase, out.turn, out.endReason]).toEqual(['final-turns', 1, 'rack-out']);
    for (const last of [pass, place('a', 5, 7)]) {
      const over = play(out, last);
      expect([over.phase, over.turn, over.endReason]).toEqual(['over', 1, 'rack-out']);
    }
  });

  it('seat 1 going out ends the game at once', () => {
    const over = play(endgame(1, ['abc', 's']), place('s', 5, 6));
    expect([over.phase, over.endReason]).toEqual(['over', 'rack-out']);
  });

  it('an empty rack does not end the game while the bag refills it', () => {
    const on = play(stateFromDiagram(TIDE_BOARD, { racks: ['s', 'abc'], bagCount: 1 }), place('s', 5, 6));
    expect([on.phase, on.turn, on.racks[0]]).toEqual(['play', 1, ['e']]);
  });

  it('four scoreless turns end the game; swaps and 0-point plays count, points reset the count', () => {
    let s = newGame(1, 'versus');
    s = play(s, { kind: 'swap', letters: ['r'] });
    s = play(s, pass);
    s = play(s, pass);
    expect([s.scorelessStreak, s.phase]).toEqual([3, 'play']);
    s = play(s, pass);
    expect([s.phase, s.endReason, s.turnsTaken]).toEqual(['over', 'stalled', [2, 2]]);

    const blanks = play(stateFromDiagram(rows({}), { racks: ['??a', 'a'] }), place('A', 5, 5, 'B', 5, 6));
    expect([blanks.history[0]!.score, blanks.scorelessStreak]).toEqual([0, 1]);

    const scored = play({ ...stateFromDiagram(TIDE_BOARD, { racks: ['s', 'a'] }), scorelessStreak: 3 }, place('s', 5, 6));
    expect([scored.scorelessStreak, scored.phase]).toEqual([0, 'play']);
  });

  it('a stall by seat 0 still gives seat 1 the last turn', () => {
    const s = play({ ...stateFromDiagram(TIDE_BOARD, { racks: ['a', 'b'] }), scorelessStreak: 3 }, pass);
    expect([s.phase, s.turn, s.endReason]).toEqual(['final-turns', 1, 'stalled']);
  });
});

describe('final scores', () => {
  const ended = (mode: TileMode, scores: [number, number], racks: [string, string]): TileState => ({
    ...stateFromDiagram(TIDE_BOARD, { racks, bagCount: 0, mode }), scores, phase: 'over',
  });

  it('deducts leftovers, never goes below zero, and calls a tie a draw', () => {
    expect(finalScores(ended('versus', [50, 30], ['q?a', '']))).toEqual({
      scores: [38, 30], deductions: [12, 0], shared: null, clearBonus: 0, winner: 0,
    });
    expect(finalScores(ended('solo', [5, 0], ['qz', '']))).toMatchObject({ scores: [0, 0], winner: 'draw' });
    expect(finalScores(ended('versus', [20, 30], ['', 'aa']))).toMatchObject({ scores: [20, 28], winner: 1 });
  });

  it('co-op shares one score, has no winner, and adds 25 only for two empty racks', () => {
    expect(finalScores(ended('coop', [100, 90], ['', '']))).toEqual({
      scores: [100, 90], deductions: [0, 0], shared: 215, clearBonus: 25, winner: null,
    });
    expect(finalScores(ended('coop', [100, 90], ['', 'q']))).toMatchObject({ shared: 179, clearBonus: 0, winner: null });
    expect(finalScores(ended('coop', [3, 2], ['q', 'z']))).toMatchObject({ scores: [0, 0], shared: 0 });
  });
});

describe('replay', () => {
  it('names the move that cannot be replayed', () => {
    const moves: Move[] = [pass, place('a', 0, 0)];
    let caught: unknown;
    try {
      replay(1, 'versus', moves);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TileReplayError);
    expect(caught).toMatchObject({ index: 1, reason: 'not-in-rack' });
  });

  it('refuses to apply a move for the wrong seat or after the end', () => {
    const state = newGame(1, 'versus');
    const check = checkStructure(state, pass);
    if (!check.ok) throw new Error('unreachable');
    expect(() => applyMove(state, { ...check.scored, seat: 1 })).toThrow(/seat 0/);
    expect(() => applyMove({ ...state, phase: 'over' }, check.scored)).toThrow(/over/);
  });
});

describe('views', () => {
  it('shows the other rack only in co-op or when the game is over', () => {
    const versus = newGame(1, 'versus');
    expect(visibleRacks(versus, 0)).toEqual({ mine: [...'ran?ret'], theirs: null, theirCount: 7 });
    expect(visibleRacks(versus, 1).mine.join('')).toBe('lsdmnoz');
    expect(visibleRacks(newGame(1, 'solo'), 0).theirs).toBeNull();
    expect(visibleRacks(newGame(1, 'coop'), 1).theirs!.join('')).toBe('ran?ret');
    expect(visibleRacks({ ...versus, phase: 'over' }, 0).theirs!.join('')).toBe('lsdmnoz');
  });

  it('summarises a game', () => {
    expect(summarise(newGame(1, 'versus'))).toEqual({
      turns: 0, tilesPlaced: 0, bestPlay: null, longestWord: null, fullRacks: [0, 0],
    });
    let s = stateFromDiagram(rows({}), { racks: ['seaweed', 'szz'] });
    s = play(s, place('s', 5, 2, 'e', 5, 3, 'a', 5, 4, 'w', 5, 5, 'e', 5, 6, 'e', 5, 7, 'd', 5, 8));
    s = play(s, place('s', 5, 9));
    s = play(s, pass);
    expect(summarise(s)).toEqual({
      turns: 3, tilesPlaced: 8, bestPlay: { seat: 0, word: 'seaweed', score: 65, index: 0 },
      longestWord: { seat: 1, word: 'seaweeds' }, fullRacks: [1, 0],
    });
  });

  it('reconciles a draft, keeping order and extra fields', () => {
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['ab?', 'z'] });
    const draft = [
      { cell: 70, letter: 'b', rackIndex: 1 },
      { cell: 57, letter: 'a', rackIndex: 0 },
      { cell: 69, letter: 'a', rackIndex: 0 },
      { cell: 71, letter: 'a', rackIndex: 5 },
      { cell: 72, letter: 'x', blank: true, rackIndex: 2 },
      { cell: 73, letter: 'z', rackIndex: 3 },
      { cell: 70, letter: 'b', rackIndex: 1 },
    ];
    expect(reconcileDraft(state, 0, draft)).toEqual([draft[0], draft[2], draft[4]]);
    expect(reconcileDraft(state, 1, draft)).toEqual([draft[5]]);
  });
});
