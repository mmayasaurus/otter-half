import { describe, expect, it } from 'vitest';
import { IllegalMoveError, fuzzSelfPlay } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { DEMO_SCRIPTS } from './content';
import { CLASSIC, featsOf, game, linesOf, rackGeometry, windowsOf, winsNow } from './rules';
import type { FourEvent, FourMove, FourRules, FourState } from './rules';

const FIVE: FourRules = { shape: 'five', popOut: false };
const POP: FourRules = { shape: 'four', popOut: true };
const NAMES: [string, string] = ['Sam', 'Robin'];
const V6 = '232361421345350156264516616522050440304103';
const V9 = '562124655115512116433225633663230404440000';

const start = (rules: FourRules = CLASSIC, firstSeat: Seat = 0): FourState => game.setup(rules, { seed: 'x', n: 0 }, { firstSeat });
/** '3434' or, with pops, '3 4 p3'. */
const codes = (moves: string): string[] => (moves.includes(' ') ? moves.split(' ') : [...moves]);
function play(moves: string, rules: FourRules = CLASSIC): FourState {
  return codes(moves).reduce((s, m) => game.apply(s, game.decode!(m), s.turn).state, start(rules));
}
const line = (run: () => unknown): string => {
  try {
    run();
  } catch (err) {
    expect(err).toBeInstanceOf(IllegalMoveError);
    return (err as IllegalMoveError).reason;
  }
  throw new Error('nothing was refused');
};
/** A small, fast generator, so that a failing position can be found again. */
function lottery(seed: number): (n: number) => number {
  let x = seed;
  return (n) => {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
    return (x >>> 8) % n;
  };
}
function randomPosition(seed: number, rules: FourRules = CLASSIC): FourState {
  const pick = lottery(seed);
  let s = start(rules, (seed % 2) as Seat);
  for (let left = pick(30); left > 0; left--) {
    const moves = game.legalMoves(s, s.turn);
    const next = game.apply(s, moves[pick(moves.length)]!, s.turn).state;
    if (next.over) break;
    s = next;
  }
  return s;
}

describe('golden games', () => {
  const won = (s: FourState, winner: Seat, ply: number, lines: number[][], reason = 'line'): void => {
    expect(s.ply).toBe(ply);
    expect(s.over).toEqual({ kind: 'win', winner, reason, lines });
    expect(game.outcome(s)).toEqual({ kind: 'win', winner, reason });
  };
  it('V1 upright', () => {
    const s = play('3434343');
    won(s, 0, 7, [[18, 19, 20, 21]]);
    expect(s.made).toEqual([4, 3]);
    expect(s.turn).toBe(0);
  });
  it('V2 across', () => won(play('0011223'), 0, 7, [[0, 6, 12, 18]]));
  it('V3 rising slant', () => won(play('01122323363'), 0, 11, [[0, 7, 14, 21]]));
  it('V4 falling slant', () => won(play('65544343303'), 0, 11, [[21, 26, 31, 36]]));
  it('V5 longer than four', () => won(play('0011224455663'), 0, 13, [[0, 6, 12, 18, 24, 30, 36]]));
  it('V6 full rack', () => {
    const s = play(V6);
    expect(s.ply).toBe(42);
    expect(s.made).toEqual([21, 21]);
    expect(game.outcome(s)).toEqual({ kind: 'draw', reason: 'full' });
    expect([...linesOf(s, 0), ...linesOf(s, 1)]).toEqual([]);
  });
  it('V7 two lines with one disc', () => won(play('3465503444303'), 0, 13, [[18, 19, 20, 21], [21, 26, 31, 36]]));
  it('V8 the second player wins', () => {
    const s = play('01010161');
    won(s, 1, 8, [[6, 7, 8, 9]]);
    expect(s.made).toEqual([4, 4]);
  });
  it('V9 the very last disc', () => won(play(V9), 1, 42, [[5, 10, 15, 20]]));
  it('V10 a full column', () => {
    const s = play('333333');
    expect(s.over).toBeNull();
    expect(game.legalMoves(s, 0)).toEqual([0, 1, 2, 4, 5, 6].map((col) => ({ t: 'drop', col })));
    expect(line(() => game.apply(s, { t: 'drop', col: 3 }, 0))).toBe('Column 4 is full, six discs high. Pick another.');
  });
  it('V11 five needs five', () => {
    const s = play('0011223', FIVE);
    expect(s.over).toBeNull();
    won(['3', '4'].reduce((x, m) => game.apply(x, game.decode!(m), x.turn).state, s), 0, 9, [[0, 6, 12, 18, 24]]);
  });
  it('V12 a pop that lines up both: the popper wins', () => won(play('3 0 0 1 1 2 2 3 3 6 p3', POP), 0, 11, [[1, 7, 13, 19]], 'pop-line'));
  it('V13 a pop that only helps the other side', () => won(play('3 0 5 1 5 2 6 3 p3', POP), 1, 9, [[0, 6, 12, 18]], 'gift'));
  it('V14 only your own disc', () => {
    const own = 'You can only pop your own disc from the bottom row.';
    expect(line(() => play('3 p3', POP))).toBe(own);
    expect(line(() => play('3 4 p4', POP))).toBe(own);
    expect(line(() => play('3 4 p0', POP))).toBe('Nothing to pop in column 1 yet.');
  });
  it('V15 popping is off in Classic', () => expect(line(() => play('3 4 p3'))).toBe("Popping isn't in these rules."));
  it('the demo racks end the way their page says', () => {
    expect(DEMO_SCRIPTS.full[0]).toBe(V6);
    expect(DEMO_SCRIPTS.lines.map((m) => play(m).over?.kind)).toEqual(['win', 'win', 'win', 'win']);
    expect(play(DEMO_SCRIPTS.drop[0]).over).toBeNull();
  });
});

describe('setup and turns', () => {
  it('sizes the rack and seats the first player', () => {
    expect(start()).toMatchObject({ cols: 7, rows: 6, need: 4, first: 0, turn: 0, ply: 0, made: [0, 0], pops: 0, last: null, over: null });
    expect(start().cells).toEqual(new Array(42).fill(0));
    expect(start(FIVE)).toMatchObject({ cols: 9, rows: 6, need: 5 });
    expect(start(CLASSIC, 1)).toMatchObject({ first: 1, turn: 1 });
  });
  it('a Head Start drops first whatever the table proposed', () => {
    const s = game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0, headStart: { forSeat: 1, optionId: 'first-move' } });
    expect(s).toMatchObject({ first: 1, turn: 1 });
  });
  it('matches the example in the spec', () => {
    const s = play('343');
    expect(s.cells.slice(18, 25)).toEqual([1, 1, 0, 0, 0, 0, 2]);
    expect(s).toMatchObject({ turn: 1, first: 0, ply: 3, made: [2, 1], last: { t: 'drop', col: 3, row: 1, seat: 0 } });
  });
  it('refuses the wrong seat, a missing column and anything after the end', () => {
    expect(line(() => game.apply(start(), { t: 'drop', col: 0 }, 1))).toBe('Not your drop yet.');
    expect(line(() => game.apply(start(), { t: 'drop', col: 7 }, 0))).toBe('There is no such column.');
    const over = play('3434343');
    expect(line(() => game.apply(over, { t: 'drop', col: 0 }, 1))).toBe("This one's finished. The rack is resting.");
    expect(game.legalMoves(start(), 1)).toEqual([]);
    expect([...game.legalMoves(over, 0), ...game.legalMoves(over, 1)]).toEqual([]);
    expect(game.toMove(over)).toBeNull();
    expect(game.toMove(start())).toBe(0);
  });
  it('plays the last open column for you, and nothing else', () => {
    expect(game.forced!(start(), 0)).toBeNull();
    const nearlyFull = play(V6.slice(0, -1));
    expect(game.forced!(nearlyFull, nearlyFull.turn)).toEqual({ t: 'drop', col: 3 });
  });
  it('never touches the position it was given', () => {
    const freeze = <T>(x: T): T => {
      if (x && typeof x === 'object') Object.values(Object.freeze(x)).forEach(freeze);
      return x;
    };
    const s = freeze(play('3 4 3 4', POP));
    for (const m of game.legalMoves(s, 0)) {
      const { state } = game.apply(s, m, 0);
      expect(state.cells).not.toBe(s.cells);
      expect(state.made).not.toBe(s.made);
    }
  });
});

describe('events, codes and words', () => {
  /** Rebuilds the cells from the events alone. */
  function foldEvent(cells: number[], e: FourEvent, rows: number): number[] {
    const next = [...cells];
    if (e.t === 'drop') next[e.col * rows + e.row] = e.seat + 1;
    if (e.t === 'pop') {
      next.splice(e.col * rows, 1);
      next.splice(e.col * rows + rows - 1, 0, 0);
    }
    return next;
  }
  it('the events are enough to redraw a move', () => {
    for (let i = 0; i < 200; i++) {
      const s = randomPosition(i, i % 3 ? CLASSIC : POP);
      for (const m of game.legalMoves(s, s.turn)) {
        const { state, events } = game.apply(s, m, s.turn);
        expect(events.reduce((cells, e) => foldEvent(cells, e, s.rows), s.cells)).toEqual(state.cells);
        expect(game.decode!(game.encode!(m))).toEqual(m);
        expect(winsNow(s, m, s.turn)).toBe(state.over?.kind === 'win' && state.over.winner === s.turn);
      }
    }
  });
  it('reads only its own codes', () => {
    expect(game.encode!({ t: 'pop', col: 3 })).toBe('p3');
    for (const bad of ['x', '', '9', '33', 'p']) expect(() => game.decode!(bad)).toThrow();
  });
  it('describes every event', () => {
    const say = (e: FourEvent): string => game.describe(e, NAMES);
    const lines = [[0, 1, 2, 3]];
    expect([
      say({ t: 'drop', seat: 0, col: 3, row: 0 }), say({ t: 'pop', seat: 1, col: 0, fell: 2 }),
      say({ t: 'line', seat: 0, lines, by: 'drop', need: 4 }), say({ t: 'line', seat: 1, lines, by: 'pop', need: 4 }),
      say({ t: 'line', seat: 1, lines, by: 'gift', need: 5 }), say({ t: 'draw', reason: 'full', need: 4 }), say({ t: 'draw', reason: 'full', need: 5 }),
      say({ t: 'draw', reason: 'stuck', need: 4 }), say({ t: 'draw', reason: 'tide', need: 4 }),
    ]).toEqual([
      'Sam drops in column 4.', 'Robin pops the bottom disc out of column 1.',
      "Sam lines up four. That's the match.", "The pop lines up four for Robin. That's the match.",
      'That pop lined up five for Robin. A generous one.', 'The rack is full and nobody has four. A draw, and a proper one.',
      'The rack is full and nobody has five. A draw, and a proper one.', 'No moves left on a full rack. A draw.',
      'Twenty pops and still no line. The tide takes the rack: a draw.',
    ]);
  });
  it('explains exactly what is illegal', () => {
    const why = (s: FourState, m: FourMove, seat: Seat) => game.explainIllegal!(s, m, seat);
    expect(why(start(), { t: 'drop', col: 3 }, 0)).toBeNull();
    expect(why(start(), { t: 'drop', col: 3 }, 1)).toBe('Not your drop yet.');
    expect(why(start(), { t: 'pop', col: 3 }, 0)).toBe("Popping isn't in these rules.");
    expect(why(play('333333'), { t: 'drop', col: 3 }, 0)).toContain('Column 4 is full');
    expect(why(play('3434343'), { t: 'drop', col: 1 }, 0)).toContain('finished');
    expect(why(play('3 4', POP), { t: 'pop', col: 3 }, 0)).toBeNull();
  });
});

describe('feats', () => {
  const ids = (s: FourState): string[] => featsOf(s).map((f) => f.id);
  it('names the moments worth telling', () => {
    expect(ids(play(V9))).toEqual(['last-disc']);
    expect(featsOf(play(V6))).toEqual([{ id: 'full-rack', line: 'Full rack: all 42 spots and no line', feed: true }]);
    expect(featsOf(play('3434343'))).toEqual([{ id: 'quick-win', line: 'Swift four: done in 4 drops', seat: 0, feed: true }]);
    expect(ids(play('3465503444303'))).toEqual(['quick-win', 'two-lines']);
    expect(ids(play('343'))).toEqual([]);
  });
  it('eight drops are no longer swift', () => {
    const s = play('3434343');
    expect(ids({ ...s, made: [8, 7], ply: 15 })).toEqual([]);
  });
});

describe('the rack on screen', () => {
  it('counts from the bottom left', () => {
    const g = rackGeometry(7, 6);
    expect(g).toMatchObject({ width: 700, height: 600 });
    expect(g.cells).toHaveLength(42);
    expect(g.cells[18]).toMatchObject({ id: 18, x: 350, y: 550, label: '4-1' });
    expect(g.cells[23]).toMatchObject({ x: 350, y: 50, label: '4-6' });
    expect(g.neighbours(0).sort((a, b) => a - b)).toEqual([1, 6, 7]);
    expect(g.neighbours(20)).toHaveLength(8);
  });
  it('knows every possible line', () => {
    expect(windowsOf(start())).toHaveLength(69);
    expect(windowsOf(start(FIVE))).toHaveLength(68);
  });
});

describe('random play', () => {
  /** What must hold in every position. */
  function sound(s: FourState): void {
    for (let c = 0; c < s.cols; c++) {
      const column = s.cells.slice(c * s.rows, (c + 1) * s.rows);
      expect(column.lastIndexOf(0) === -1 || column.slice(column.indexOf(0)).every((x) => x === 0)).toBe(true);
    }
    const [mine, theirs] = [linesOf(s, 0), linesOf(s, 1)];
    expect(s.over?.kind === 'win').toBe(mine.length + theirs.length > 0);
    if (s.over?.kind === 'win') {
      const { winner, lines } = s.over;
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.flat().every((c) => s.cells[c] === winner + 1)).toBe(true);
    }
    if (s.popOut) return;
    const count = (disc: number): number => s.cells.filter((x) => x === disc).length;
    expect(count(1) + count(2)).toBe(s.ply);
    expect([0, 1]).toContain(count(s.first + 1) - count(2 - s.first));
  }
  it.each([['classic', CLASSIC, 42, 500], ['five', FIVE, 54, 60], ['pop out', POP, 82, 100]] as const)('%s always ends', (_name, rules, maxCommits, games) => {
    const r = fuzzSelfPlay(game, { games, rules, seed: 'four-fuzz', maxCommits, invariant: sound });
    expect(r.finished).toBe(games);
    expect(r.longest).toBeLessThanOrEqual(maxCommits);
  }, 120_000);
});
