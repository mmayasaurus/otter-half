import { describe, expect, it } from 'vitest';
import { IllegalMoveError, defaultRules, fuzzSelfPlay, otherSeat, type Seat } from '@/kits/table-core-kit';
import { coachLine } from './coach';
import { COACH, PAGES, RULE_SPECS, WHY } from './content';
import {
  canPlace, cellName, cornersOf, counts, featsOf, game, linesFor, middleOf, scoreLines,
  type RvEvent, type RvMove, type RvRules, type RvState, type Size, type Spot,
} from './rules';

const NAMES: [string, string] = ['Sam', 'Robin'];

function moves(text: string, size: Size = 8): RvMove[] {
  return (text.match(/[a-h]\d/g) ?? []).map((name) => ({ cell: (size - Number(name[1])) * size + 'abcdefgh'.indexOf(name[0]!) }));
}
const start = (rules: RvRules = {}, firstSeat: Seat = 0): RvState => game.setup(rules, { seed: 'x', n: 0 }, { firstSeat });
function play(text: string, rules: RvRules = {}, from = start(rules)): { state: RvState; events: RvEvent[]; movers: Seat[] } {
  let state = from;
  let events: RvEvent[] = [];
  const movers: Seat[] = [];
  for (const move of moves(text, state.size)) {
    const seat = game.toMove(state) as Seat;
    movers.push(seat);
    ({ state, events } = game.apply(state, move, seat));
  }
  return { state, events, movers };
}
const names = (s: RvState, seat: Seat): string => game.legalMoves(s, seat).map((m) => cellName(s.size, m.cell)).join(' ');
const feats = (s: RvState): string[] => featsOf(s).map((f) => f.id);
/** A position from rows of D, L and '.', with seat 0 dark. */
function position(rows: string[], turn: Seat = 0): RvState {
  const cells = [...rows.join('')].map((c): Spot => (c === 'D' ? 1 : c === 'L' ? 2 : 0));
  return { ...start({ size: rows.length === 6 ? 6 : 8 }), cells, turn };
}

describe('setup', () => {
  it('starts Classic with two each in the middle and four dots for dark', () => {
    const s = start();
    expect([27, 36].map((c) => s.cells[c])).toEqual([1, 1]);
    expect([28, 35].map((c) => s.cells[c])).toEqual([2, 2]);
    expect(names(s, 0)).toBe('e6 f5 c4 d3');
    expect(game.legalMoves(s, 1)).toEqual([]);
    expect(cellName(8, 0) + cellName(8, 7) + cellName(8, 56) + cellName(8, 63)).toBe('a8h8a1h1');
  });
  it('starts the small board the same way', () => {
    const s = start({ size: 6 });
    expect(middleOf(6).map((c) => cellName(6, c)).join(' ')).toBe('c4 d4 c3 d3');
    expect(names(s, 0)).toBe('d5 e4 b3 c2');
  });
  it('gives dark to whoever starts', () => {
    const s = start({}, 1);
    expect([s.dark, s.turn, s.cells[27], s.cells[28]]).toEqual([1, 1, 2, 1]);
    expect(names(s, 1)).toBe('e6 f5 c4 d3');
  });
  it('fills in missing rules, and the one toggle defaults to off', () => {
    expect(start()).toEqual(start({ size: 8, opening: 'fixed', emptiesToWinner: false }));
    expect(defaultRules(RULE_SPECS)).toEqual({ emptiesToWinner: false });
  });
});

describe('golden games', () => {
  it('stores the first d3 as the spec shows it', () => {
    const { state, events } = play('d3');
    expect(events).toEqual([{ t: 'place', seat: 0, cell: 43, lines: [[35]] }]);
    expect(state).toMatchObject({ turn: 1, ply: 1, made: [1, 0], best: [1, 0], lead: 0, swings: 0, last: { cell: 43, seat: 0, turned: [35] } });
    expect([state.cells[43], state.cells[35]]).toEqual([1, 1]);
  });
  it('R1 opening', () => {
    const { state } = play('d3c3c4');
    expect([counts(state.cells), state.made, state.turn]).toEqual([[5, 2], [2, 1], 1]);
  });
  it('R2 wipe-out', () => {
    const { state, events } = play('e6f4e3f6g5d6e7f5c5');
    expect(state).toMatchObject({ ply: 9, made: [5, 4], over: { winner: 0, reason: 'wipe-out', counts: [13, 0], empties: 51 } });
    expect(events.map((e) => e.t)).toEqual(['place', 'end']);
    expect(feats(state)).toContain('wipe-out');
    expect(game.outcome(state)).toEqual({ kind: 'win', winner: 0, reason: 'wipe-out', margin: 13 });
  });
  it('R3 pass: the skipped seat is named in the same commit', () => {
    const { state, events } = play('d3c3e6d2d1e1b2c1');
    expect([state.ply, counts(state.cells), state.turn, state.passed, state.passes]).toEqual([8, [8, 4], 1, 0, [1, 0]]);
    expect(events.map((e) => e.t)).toEqual(['place', 'pass']);
    expect(events[1]).toEqual({ t: 'pass', seat: 0, next: 1 });
    expect(names(state, 1)).toBe('d6 b4 a3');
  });
  it('R4 stuck with gaps, and the toggle only moves the score', () => {
    const line = 'f5f6e6d6c6g4g5g6g7g8h7e7c3e3g3h5d7c5d3h6f2b2e8c7f7c4a1d2d1d8f8c2h8a2h4e2b5b6a6b7f1a4b1g1h1a5a3c1a7f4c8h3h2e1b4g2f3b3';
    const { state } = play(line);
    expect(state).toMatchObject({ ply: 58, passes: [0, 1], over: { winner: 0, reason: 'stuck', counts: [55, 7], empties: 2 } });
    expect([state.cells[0], state.cells[1]]).toEqual([0, 0]);
    expect(game.scores!(state)).toEqual([55, 7]);
    const kind = play(line, { emptiesToWinner: true }).state;
    expect(game.scores!(kind)).toEqual([57, 7]);
    expect(game.outcome(kind)).toMatchObject({ winner: 0, margin: 50 });
    expect(kind.over).toEqual(state.over);
    expect(scoreLines(state)).toEqual([{ label: 'Pebbles', values: [55, 7] }]);
    expect(scoreLines(kind)).toEqual([{ label: 'Pebbles', values: [55, 7] }, { label: 'Empty spots', values: [2, 0] }]);
  });
  it('R5 early end on the small board', () => {
    const { state } = play('c2b2d5d2a1a2c1d6e6b3d1f6a3', { size: 6 });
    expect(state).toMatchObject({ ply: 13, passes: [0, 0], over: { winner: 0, reason: 'stuck', counts: [14, 3], empties: 19 } });
  });
  it('R6 draws, full and with gaps', () => {
    const full = play('d3c5b6b5e6a7a5b4a3e3d6f5c4e7a6c3c7f4g4b8d8g3a8b3f6h4b2f8e2f3c6d1c8b7f1b1h2f2a4d2g2g7g5h3a2c2g1f7d7g6h6h7e1h1h8e8h5g8c1a1').state;
    expect(full).toMatchObject({ ply: 60, over: { winner: null, reason: 'full', counts: [32, 32] } });
    expect(game.outcome(full)).toEqual({ kind: 'draw', reason: 'level' });
    const gaps = play('e4c5b4a3c6d6e6f4b3d2d5e5d1e3a4c1f3c2b6e2f2a2a1a5f6e1a6f1b2b1', { size: 6, emptiesToWinner: true }).state;
    expect(gaps).toMatchObject({ ply: 30, over: { winner: null, counts: [17, 17], empties: 2 } });
    expect(game.scores!(gaps)).toEqual([17, 17]);
    expect(scoreLines(gaps)).toHaveLength(1);
  });
  it('R7 turns all eight directions, in order, and nothing by chain reaction', () => {
    // light pebbles around d4 (row 4, column 3), dark ones a step beyond
    const s = position(['........', '........', '.D.D.D..', '..LLL...', '.DL.LD..', '..LLL...', '.D.D.D..', '........']);
    const at = 4 * 8 + 3;
    const { state, events } = game.apply(s, { cell: at }, 0);
    expect((events[0] as { lines: number[][] }).lines).toEqual([[27], [28], [36], [44], [43], [42], [34], [26]]);
    expect([counts(state.cells), state.over?.reason]).toEqual([[17, 0], 'wipe-out']);

    // c8 closes the row; the pebble under b8 is now between two dark ones, and stays light
    const chain = game.apply(position(['DL......', '.L......', '.D......', '........', '........', '........', '........', '......LD'], 0), { cell: 2 }, 0).state;
    expect([chain.cells[1], chain.cells[9]]).toEqual([1, 2]);
  });
  it('R8 last pebble', () => {
    const line = 'f5f6e6f4g5g6g3f3e3g4h6e7f7h5c4d2h3f8e8d3d1h2g8c1b1g2h1g7h4d6h7f2c3e2d7b4b3b2e1c5a5d8c7b6a7c2a3a4a2a1b8f1g1c6c8h8b7a8b5a6';
    const { state } = play(line);
    const before = play(line.slice(0, -2)).state;
    expect(state).toMatchObject({ ply: 60, late: [41, 9], over: { winner: 1, counts: [28, 36] } });
    expect([counts(before.cells), state.last?.turned.length]).toEqual([[39, 24], 11]);
    expect(featsOf(state).slice(0, 2)).toEqual([
      { id: 'last-pebble', line: 'Turned it on the very last pebble', seat: 1, feed: true },
      { id: 'comeback', line: 'Came back from 32 behind', seat: 1, feed: true },
    ]);
  });
  it('R9 corner sweep', () => {
    const { state } = play('c4c3d3e3c2b3f6b1f3g3b2f5b4f7f2a2h4h3g7h5d2a3f4g6g5a4a1g2f8e2h1g1f1h6a5c5d1e1c1h7b6g8h8b5a6e7d6d7d8c7h2g4e8b7b8e6a7a8c8c6');
    expect(state).toMatchObject({ ply: 60, passes: [0, 5], swings: 34, over: { winner: 0, counts: [63, 1] } });
    expect(feats(state)).toEqual(expect.arrayContaining(['corners', 'seesaw']));
  });
  it('R10 whisker', () => {
    const { state } = play('d3c3c4c5d6f4g3e7f5g5c6c7d7e6f7g8g4h4b5f8e8g2f3d8c8b3g7b8b7e3c2f6a4a3e2h6h3b6a8c1g6h2a7a6a2h7a5f2g1d2f1e1b2b4h8h1d1a1b1h5');
    expect(state).toMatchObject({ ply: 60, passes: [0, 0], swings: 21, over: { winner: 1, counts: [31, 33] } });
    expect(feats(state)).toEqual(['last-pebble', 'whisker', 'seesaw']);
  });
  it('R11 three in a row', () => {
    const { state, movers } = play('b3b2b1a1e4b4a4a5a3a2b5c1c2c6', { size: 6 });
    expect([state.ply, state.passes, state.turn, movers.slice(-3)]).toEqual([14, [2, 0], 0, [1, 1, 1]]);
  });
  it('R12 open centre', () => {
    const { state } = play('d4d5e4e5', { opening: 'open' });
    expect(moves('d4e4d5e5').map((m) => state.cells[m.cell])).toEqual([1, 1, 2, 2]);
    expect([state.phase, state.turn, state.best, state.late, state.swings, state.made]).toEqual(['play', 0, [0, 0], null, 0, [2, 2]]);
    expect(names(state, 0)).toBe('c6 d6 e6 f6');
  });
});

describe('lines', () => {
  const row = (text: string): Spot[] => position([text, ...Array.from({ length: 7 }, () => '........')]).cells;
  it('stops at gaps and edges and never wraps round', () => {
    expect(linesFor(row('.LLDLD..'), 8, 0, 0)).toEqual([[1, 2]]);
    for (const text of ['LLLLLLL.', '.LL.....', '.DL.....']) {
      const at = text.startsWith('.') ? 0 : 7;
      expect(linesFor(row(text), 8, at, 0)).toEqual([]);
      expect(canPlace(row(text), 8, at, 0)).toBe(false);
    }
    expect(linesFor(row('DLLLLLL.'), 8, 7, 0)).toEqual([[6, 5, 4, 3, 2, 1]]);
    const wrap = position(['......L.', 'D.......', ...Array.from({ length: 6 }, () => '........')]).cells;
    expect(linesFor(wrap, 8, 5, 0)).toEqual([]);
  });
  it('counts the move tree as the reference does', () => {
    const tree = (s: RvState, depth: number): number => {
      if (depth === 0) return 1;
      const seat = game.toMove(s);
      if (seat === null || seat === 'both') return 0;
      return game.legalMoves(s, seat).reduce((sum, m) => sum + tree(game.apply(s, m, seat).state, depth - 1), 0);
    };
    expect([1, 2, 3, 4, 5, 6].map((d) => tree(start(), d))).toEqual([4, 12, 56, 244, 1396, 8200]);
    expect(tree(start(), 7)).toBe(55092);
    expect([1, 2, 3, 4, 5].map((d) => tree(start({ size: 6 }), d))).toEqual([4, 12, 56, 244, 1364]);
  }, 30_000);
});

describe('open centre', () => {
  it('reaches play with four choices for dark in all 24 orders', () => {
    const orders = (left: number[]): number[][] => (left.length ? left.flatMap((c) => orders(left.filter((x) => x !== c)).map((o) => [c, ...o])) : [[]]);
    const all = orders(middleOf(8));
    expect(all).toHaveLength(24);
    for (const o of all) {
      let s = start({ opening: 'open' }, 1);
      for (const cell of o) {
        const step = game.apply(s, { cell }, s.turn);
        expect(step.events.map((e) => e.t)).toEqual(['set']);
        s = step.state;
      }
      expect([s.phase, s.turn, s.passed, game.legalMoves(s, 1).length]).toEqual(['play', 1, null, 4]);
    }
    expect(() => game.apply(start({ opening: 'open' }), { cell: 0 }, 0)).toThrow(WHY.notMiddle);
  });
});

describe('the contract', () => {
  const s = start();
  it('refuses with a friendly sentence', () => {
    const over = play('e6f4e3f6g5d6e7f5c5').state;
    const cases: [RvState, unknown, Seat, string][] = [
      [s, { cell: 20 }, 1, WHY.notYourTurn], [s, { cell: 27 }, 0, WHY.occupied], [s, { cell: 0 }, 0, WHY.nothingNear], [s, { cell: 19 }, 0, WHY.nothingTrapped],
      [s, { cell: 64 }, 0, WHY.offBoard], [s, { cell: -1 }, 0, WHY.offBoard], [s, { cell: 20.5 }, 0, WHY.offBoard], [s, null, 0, WHY.offBoard], [s, {}, 0, WHY.offBoard],
      [over, { cell: 0 }, 0, WHY.over], [over, { cell: 0 }, 1, WHY.over],
    ];
    for (const [state, move, seat, line] of cases) {
      expect(game.explainIllegal!(state, move, seat)).toBe(line);
      expect(() => game.apply(state, move as RvMove, seat)).toThrow(IllegalMoveError);
      expect(() => game.apply(state, move as RvMove, seat)).toThrow(line);
    }
  });
  it('explains exactly the moves it refuses', () => {
    const at = play('d3c3e6d2d1e1b2c1').state;
    const legal = new Set(game.legalMoves(at, 1).map((m) => m.cell));
    for (let cell = 0; cell < 64; cell++) expect(game.explainIllegal!(at, { cell }, 1) === null).toBe(legal.has(cell));
  });
  it('never changes what it is given', () => {
    const freeze = <T>(v: T): T => {
      if (typeof v === 'object' && v !== null) Object.values(Object.freeze(v)).forEach(freeze);
      return v;
    };
    let at = freeze(start());
    for (const m of moves('d3c3e6d2d1e1b2c1')) at = freeze(game.apply(at, m, at.turn).state);
    expect(at.ply).toBe(8);
  });
  it('writes a move as its number and reads nothing else', () => {
    for (let cell = 0; cell < 64; cell++) expect(game.decode!(game.encode!({ cell }))).toEqual({ cell });
    expect(game.encode!({ cell: 43 })).toBe('43');
    for (const text of ['d3', '', '-1', '1.5', '100', ' 4']) expect(() => game.decode!(text)).toThrow();
  });
  it('forces a move only when it is the only one', () => {
    expect(game.forced!(s, 0)).toBeNull();
    const one = position(['DL......', 'D.......', '........', '........', '........', '........', '........', '......LL']);
    expect(game.legalMoves(one, 0)).toEqual([{ cell: 2 }]);
    expect(game.forced!(one, 0)).toEqual({ cell: 2 });
    expect(game.forced!(one, 1)).toBeNull();
  });
  it('has a line for everything that happens', () => {
    const say = (e: RvEvent): string => game.describe(e, NAMES);
    expect(say({ t: 'place', seat: 0, cell: 1, lines: [[2]] })).toBe('Sam turns 1 pebble.');
    expect(say({ t: 'place', seat: 1, cell: 1, lines: [[2, 3], [9]] })).toBe('Robin turns 3 pebbles.');
    expect(say({ t: 'place', seat: 1, cell: 1, lines: [[2, 3, 4, 5, 6], [9, 17, 25, 33, 41]] })).toBe("Robin turns 10 pebbles. That's a wave.");
    expect(say({ t: 'set', seat: 0, cell: 27 })).toBe('Sam sets a pebble in the middle.');
    expect(say({ t: 'pass', seat: 1, next: 0 })).toBe('Robin has nowhere to play. Sam again.');
    expect(say({ t: 'end', reason: 'full', counts: [28, 36], winner: 1 })).toBe("That's the beach. Robin 36, Sam 28.");
    expect(say({ t: 'end', reason: 'wipe-out', counts: [13, 0], winner: 0 })).toBe("Every last pebble is Sam's.");
    expect(say({ t: 'end', reason: 'full', counts: [32, 32], winner: null })).toBe('Dead level, 32 each.');
  });
});

describe('head start', () => {
  const set = (forSeat: Seat, optionId: string, firstSeat: Seat = 0): RvState => game.setup({}, { seed: 'x', n: 0 }, { firstSeat, headStart: { forSeat, optionId } });
  it('hands out corners without changing the opening', () => {
    const s = set(1, 'corners-2');
    expect([s.cells[56], s.cells[7], s.cells[63], s.cells[0]]).toEqual([2, 2, 0, 0]);
    expect([counts(s.cells), names(s, 0), s.given]).toEqual([[2, 4], 'e6 f5 c4 d3', { seat: 1, corners: 2 }]);
    expect(counts(set(0, 'corners-4', 1).cells)).toEqual([6, 2]);
    expect(set(1, 'nonsense').given).toBeNull();
  });
  it('gives no corner feat to whoever was given any', () => {
    const cells = Array.from({ length: 64 }, (): Spot => 2);
    const won: RvState = { ...set(1, 'corners-1'), cells, over: { winner: 1, reason: 'full', counts: [0, 64], empties: 0 } };
    expect(feats(won)).not.toContain('corners');
    expect(feats({ ...won, given: null })).toContain('corners');
  });
});

describe('feats', () => {
  it('has none for a game that was called', () => expect(featsOf(play('d3c3c4').state)).toEqual([]));
  it('gives a tied big turn to the winner, and in a draw to dark', () => {
    const base: RvState = { ...start({}, 1), best: [12, 12], over: { winner: 0, reason: 'full', counts: [40, 24], empties: 0 } };
    expect(featsOf(base).find((f) => f.id === 'big-turn')).toEqual({ id: 'big-turn', line: 'Turned 12 in one go', seat: 0, feed: false });
    expect(featsOf({ ...base, over: { winner: null, reason: 'full', counts: [32, 32], empties: 0 } }).find((f) => f.id === 'big-turn')?.seat).toBe(1);
    expect(feats({ ...base, best: [11, 3] })).not.toContain('big-turn');
  });
  it('tells the feed about a comeback only when it was a real one', () => {
    const base: RvState = { ...start(), late: [20, 30], over: { winner: 0, reason: 'full', counts: [40, 24], empties: 0 } };
    expect(featsOf(base)[0]).toEqual({ id: 'comeback', line: 'Came back from 10 behind', seat: 0, feed: true });
    expect(featsOf({ ...base, late: [21, 29] })[0]).toMatchObject({ id: 'comeback', feed: false });
  });
});

describe('random games', () => {
  function invariant(first: Size, opening: 'fixed' | 'open'): (s: RvState) => void {
    const begin = opening === 'open' ? 0 : 4;
    let before: RvState | null = null;
    return (s) => {
      const [a, b] = counts(s.cells);
      expect(s.size).toBe(first);
      expect(a + b).toBe(begin + s.ply);
      expect(s.made[0] + s.made[1]).toBe(s.ply);
      expect(game.toMove(s) === null).toBe(s.over !== null);
      const can = ([0, 1] as const).map((seat) => s.cells.some((_, cell) => canPlace(s.cells, s.size, cell, seat)));
      if (s.over) expect(can).toEqual([false, false]);
      else if (s.phase === 'play') expect(can[s.turn]).toBe(true);
      if (s.last) for (const cell of [s.last.cell, ...s.last.turned]) expect(s.cells[cell]).toBe(s.last.seat + 1);
      if (before && before.ply + 1 === s.ply) for (const c of cornersOf(s.size)) if (before.cells[c] !== 0) expect(s.cells[c]).toBe(before.cells[c]);
      if (s.passed !== null) expect(s.turn).toBe(otherSeat(s.passed));
      before = s;
    };
  }
  it('Classic: 500 games, all over within 60 commits', () => {
    const r = fuzzSelfPlay(game, { games: 500, rules: defaultRules(RULE_SPECS), seed: 'rv-fuzz', maxCommits: 60, invariant: invariant(8, 'fixed') });
    expect(r.finished).toBe(500);
    expect(r.longest).toBeLessThanOrEqual(60);
  }, 240_000);
  it('small board and open centre: 200 games each', () => {
    expect(fuzzSelfPlay(game, { games: 200, rules: { size: 6 }, seed: 'rv-fuzz', maxCommits: 32, invariant: invariant(6, 'fixed') }).finished).toBe(200);
    expect(fuzzSelfPlay(game, { games: 200, rules: { opening: 'open' }, seed: 'rv-fuzz', maxCommits: 64, invariant: invariant(8, 'open') }).finished).toBe(200);
  }, 240_000);
});

describe('coach', () => {
  it('picks the line that fits the position', () => {
    expect(coachLine(start(), 0)).toBe(COACH.dots);
    const corner = { ...position(['.LD.....', '........', '........', '...LD...', '...DL...', '........', '........', '........']), ply: 6 };
    expect(coachLine(corner, 0)).toBe(COACH.corner);
    const gift = { ...position(['........', '........', '..L.....', '...D....', '........', '........', '........', '........']), ply: 6 };
    expect(coachLine(gift, 0)).toBe(COACH.gift);
    expect(coachLine({ ...start(), ply: 6 }, 0)).toBe(COACH.choices);
    expect(coachLine({ ...start(), ply: 4 }, 0)).toBe(COACH.few);
    expect(coachLine(play('e6f4e3f6g5d6e7f5c5').state, 0)).toBeNull();
  });
});

describe('the rules pages', () => {
  it('fit the sheet', () => {
    expect(PAGES).toHaveLength(5);
    for (const p of PAGES) {
      expect(p.title.length).toBeLessThanOrEqual(32);
      expect(p.body.length).toBeLessThanOrEqual(320);
      expect(new Set(p.picture.rows.map((r) => r.length)).size).toBe(1);
    }
  });
  it('pages 1 and 2 turn exactly what the rules would turn', () => {
    for (const { rows, play: at, turns } of PAGES.slice(0, 2).map((p) => p.picture)) {
      const s = position([...rows, ...Array.from({ length: 8 - rows.length }, () => '')].map((r) => r.padEnd(8, '.')));
      const id = ([r, c]: [number, number]): number => r * 8 + c;
      expect(linesFor(s.cells, 8, id(at!), 0).flat().sort()).toEqual(turns!.map(id).sort());
    }
  });
  it('page 3 shows the real pass, page 4 a real full beach', () => {
    const letters = (s: RvState): string[] => Array.from({ length: 8 }, (_, r) => s.cells.slice(r * 8, r * 8 + 8).map((c) => (c === 0 ? '.' : (c === 1) === (s.dark === 0) ? 'D' : 'L')).join(''));
    const pass = play('d3c3e6d2d1e1b2c1').state;
    expect(PAGES[2]!.picture.rows).toEqual(letters(pass));
    expect(PAGES[2]!.picture.dots!.map(([r, c]) => r * 8 + c)).toEqual(game.legalMoves(pass, 1).map((m) => m.cell));
    const full = play('d3c3c4c5d6f4g3e7f5g5c6c7d7e6f7g8g4h4b5f8e8g2f3d8c8b3g7b8b7e3c2f6a4a3e2h6h3b6a8c1g6h2a7a6a2h7a5f2g1d2f1e1b2b4h8h1d1a1b1h5').state;
    expect(PAGES[3]!.picture.rows).toEqual(letters(full));
  });
});
