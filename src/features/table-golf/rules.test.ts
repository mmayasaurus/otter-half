import { describe, expect, it } from 'vitest';
import { HIDDEN, IllegalMoveError, fuzzSelfPlay, otherSeat, replay } from '@/kits/table-core-kit';
import type { Seat, TurnRecord } from '@/kits/table-core-kit';
import { formatCards, freshDeck, parseCards } from '@/kits/table-cards-kit';
import {
  CLASSIC, COMMITS_PER_HOLE, columnStrokes, downCells, finishedHole, game, gridStrokes, isLastTurn, showing, stepView, wouldClose,
} from './rules';
import type { GolfEvent, GolfMove, GolfRules, GolfState } from './rules';

type Tagged = { seat: Seat; move: GolfMove };
const read = (text: string): Tagged[] => text.trim().split(/\s+/).map((t) => ({ seat: Number(t[0]) as Seat, move: game.decode!(t.slice(2)) }));

/** Plays a script and keeps every position and every commit's events. */
function play(seed: string, script: string, rules: Partial<GolfRules> = {}): { states: GolfState[]; events: GolfEvent[][]; end: GolfState; turns: TurnRecord<GolfMove, GolfEvent>[] } {
  const states = [game.setup({ ...CLASSIC, ...rules }, { seed, n: 0 }, { firstSeat: 0 })];
  const events: GolfEvent[][] = [];
  const turns: TurnRecord<GolfMove, GolfEvent>[] = [];
  for (const { seat, move } of read(script)) {
    const done = game.apply(states[states.length - 1]!, move, seat);
    states.push(done.state);
    events.push(done.events);
    turns.push({ n: states.length - 1, seat, by: 'x', move, events: done.events, at: 0 });
  }
  return { states, events, end: states[states.length - 1]!, turns };
}
const both = (s: GolfState): string[] => s.grids.map((g) => formatCards(g));
const showingBoth = (s: GolfState): number[] => [showing(s.grids[0], s.up[0]), showing(s.grids[1], s.up[1])];

const G1 = '0:u12 1:u34 0:d 0:s0 1:d 1:s5 0:d 0:s2 1:d 1:s5 0:t3 1:d 1:s2 0:t5 1:d 1:x 0:d 0:s4 1:t1';
const G2 = '0:u03 1:u15 0:d 0:x2 1:d 1:x3 0:t1 1:d 1:s3 0:d 0:s5 1:d 1:s4 0:d 0:s1 1:t0 0:d 0:s4 1:d 1:s2';
const G3 = '0:u25 1:u05 0:d 0:s5 1:d 1:s0 0:d 0:s3 1:t3 0:d 0:x1 1:d 1:s1 0:t4 1:d 1:x 0:d 0:s0 1:d 1:x';
const G4 = `0:u01 1:u01 ${Array.from({ length: 36 }, (_, i) => `${i % 2}:d ${i % 2}:x`).join(' ')}`;
const G5 = `0:u01 1:u01 ${Array.from({ length: 37 }, (_, i) => `${i % 2}:d ${i % 2}:x${{ 29: 2, 31: 3, 33: 4, 35: 5 }[i] ?? ''}`).join(' ')}`;
const G6 = '0:u01 1:u01 0:t2 1:t0 0:t3 1:t0 0:t4 1:t0 0:t5 1:t0';

describe('golden traces', () => {
  it('G1: the closer is answered, two columns match', () => {
    const { states, end } = play('golf-gold-25', G1);
    expect(both(states[0]!)).toEqual(['7D 5D QH TH 4C TC', 'KD 8C 8H 2H KH 9D']);
    expect(formatCards(states[0]!.pile)).toBe('9C');
    expect(formatCards(states[0]!.stock.slice(-6).reverse())).toBe('6H 6S 8D AH 2S 4D');
    const script = G1.split(' ');
    const after = (code: string): GolfState => states[script.indexOf(code) + 1]!;
    expect(showingBoth(after('0:s2'))).toEqual([19, 4]);
    expect(showingBoth(after('0:t3'))[0]).toBe(13);
    expect(showingBoth(after('0:t5'))[0]).toBe(5);
    expect(after('0:s4').closer).toBe(0);
    const [hole] = end.holes;
    expect(hole).toMatchObject({ strokes: [5, 1], closer: 0, starter: 0, turns: 10, risk: null });
    expect(hole!.grids.map(formatCards)).toEqual(['6H 5D 8D 6S KS 8H', 'KD 4C 2S 2H KH AH']);
    expect(end).toMatchObject({ hole: 2, starter: 0, turn: 0, closer: null, turns: 0, held: null });
    expect(both(end)).toEqual(['2C TH JH 5D 7D JS', '4H AC 6D QD AD 7S']);
    expect(formatCards(end.pile)).toBe('TD');
    expect(game.scores!(end)).toEqual([5, 1]);
    expect(play('golf-gold-25', G1, { closersRisk: true }).end.holes[0]).toMatchObject({ strokes: [10, 1], risk: 0 });
  });

  it('G2: a level hole', () => {
    const { states, end } = play('golf-gold-7', G2);
    expect(both(states[0]!)).toEqual(['AS 9H 4D 4C 9S 5S', '6S 3C 3D JD 6C 2D']);
    expect(formatCards(states[0]!.pile)).toBe('5C');
    expect(end.holes[0]).toMatchObject({ strokes: [11, 11], closer: 0, turns: 10 });
    expect(end.holes[0]!.grids.map(formatCards)).toEqual(['AS KS 4D 4C AH AC', '5D 3C 4S KH AD 2D']);
    expect(play('golf-gold-7', G2, { closersRisk: true }).end.holes[0]!.strokes).toEqual([16, 11]);
    const single = play('golf-gold-7', G2, { holes: 1 }).end;
    expect(game.toMove(single)).toBeNull();
    expect(game.outcome(single)).toEqual({ kind: 'draw', reason: 'level' });
  });

  it('G3: a match on the way to closing, then a plain throw-back', () => {
    const { states, end } = play('golf-gold-28', G3);
    expect(both(states[0]!)).toEqual(['9H AD AS 7D 9C JC', 'TS AC 8C 6C 9S 8S']);
    expect(formatCards(states[0]!.pile)).toBe('4H');
    expect(end.holes[0]).toMatchObject({ strokes: [1, 14], closer: 0 });
    expect(end.holes[0]!.grids.map(formatCards)).toEqual(['4S AD AS 4D AC KS', '7S 5H 8C 7D 9S 8S']);
    expect(both(end)).toEqual(['JH 3C TS AC 5S 4H', '4D 4S 7C AD TH 9C']);
    expect(formatCards(end.pile)).toBe('TD');
  });

  it('G4: the sun sets after 36 turns', () => {
    const { events, end } = play('golf-gold-25', G4);
    expect(events).toHaveLength(74);
    expect(end.holes[0]).toMatchObject({ closer: null, strokes: [46, 23], turns: 36 });
    expect(end.starter).toBe(0);
    expect(events.at(-1)!.map((e) => e.t)).toEqual(['toss', 'sunset', 'reveal', 'reveal', 'score', 'deal']);
  });

  it('G5: closing on turn 36 still leaves one last turn', () => {
    const { events, end } = play('golf-gold-25', G5);
    expect(events).toHaveLength(COMMITS_PER_HOLE);
    expect(end.holes[0]).toMatchObject({ closer: 1, strokes: [46, 23], turns: 37 });
    expect(end.starter).toBe(1);
  });

  it('G6: the shortest hole', () => {
    const { events, end } = play('golf-gold-28', G6, { holes: 1 });
    expect(events).toHaveLength(10);
    expect(end.holes[0]!.strokes).toEqual([30, 26]);
    expect(game.outcome(end)).toEqual({ kind: 'win', winner: 1, reason: 'fewest', margin: 4, value: 26 });
  });

  it('G7: two jokers in the deck', () => {
    const s = game.setup({ ...CLASSIC, jokers: true }, { seed: 'golf-jokers-1', n: 0 }, { firstSeat: 0 });
    expect(both(s)).toEqual(['KC X2 QD 7D 3D 3C', '7C JD QH AC JH JC']);
    expect(formatCards(s.pile)).toBe('AS');
    expect(s.stock).toHaveLength(41);
  });
});

describe('scoring', () => {
  it.each([
    ['QS QH QD QC 5S 5H', 30], ['2S 5H 9D 2H 5C 9S', 0], ['2S 2H KD KS KH 2D', -6], ['AS 3H TD KC JC QS', 34], ['X1 4H 4D X2 4S KD', 0],
  ])('%s is %i', (cards, strokes) => {
    expect(gridStrokes(parseCards(cards))).toBe(strokes);
  });
  it('washes out equal ranks, twos too, and never jokers', () => {
    const column = (text: string): number => columnStrokes(...(parseCards(text) as [number, number]));
    expect(['2S 2H', 'X1 X2', 'QS QH', 'KS KH', 'JS QS'].map(column)).toEqual([0, -4, 0, 0, 20]);
  });
  it('counts only what is face up', () => {
    const cells = parseCards('QS 5H 2D QC 5C 9S');
    const up = (...on: number[]): boolean[] => [0, 1, 2, 3, 4, 5].map((c) => on.includes(c));
    expect(showing(cells, up())).toBe(0);
    expect(showing(cells, up(0))).toBe(10);
    expect(showing(cells, up(0, 3, 2))).toBe(-2);
  });
});

describe('moves', () => {
  const fresh = (rules: Partial<GolfRules> = {}): GolfState => game.setup({ ...CLASSIC, ...rules }, { seed: 'golf-gold-25', n: 0 }, { firstSeat: 0 });
  const reasonOf = (s: GolfState, move: unknown, seat: Seat): string => {
    try {
      game.apply(s, move as GolfMove, seat);
    } catch (err) {
      expect(err).toBeInstanceOf(IllegalMoveError);
      expect(game.explainIllegal!(s, move, seat)).toBe((err as IllegalMoveError).reason);
      return (err as IllegalMoveError).reason;
    }
    throw new Error('that move should have been refused');
  };

  it('offers what the rules offer', () => {
    const s = fresh();
    expect(game.toMove(s)).toBe('both');
    expect([game.legalMoves(s, 0).length, game.legalMoves(s, 1).length]).toEqual([15, 15]);
    const { states } = play('golf-gold-25', G1);
    expect(game.toMove(states[1]!)).toBe(1);
    expect(game.legalMoves(states[1]!, 0)).toEqual([]);
    expect(game.legalMoves(states[2]!, 0)).toHaveLength(7);
    expect(game.legalMoves(states[3]!, 0)).toHaveLength(7 + 4);
    const last = states[states.length - 2]!;
    expect(isLastTurn(last)).toBe(true);
    expect(game.legalMoves(last, 1)).toHaveLength(7);
    expect(game.legalMoves(game.apply(last, { t: 'draw' }, 1).state, 1).map(game.encode!)).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'x']);
    const strict = play('golf-gold-25', '0:u12 1:u34 0:d', { mustFlip: true }).end;
    expect(game.legalMoves(strict, 0)).toHaveLength(6 + 4);
  });

  it('refuses the rest with a reason', () => {
    const s = fresh();
    const started = play('golf-gold-25', '0:u12 1:u34').end;
    const holding = game.apply(started, { t: 'draw' }, 0).state;
    const reasons = [
      reasonOf(s, { t: 'draw' }, 0), reasonOf(s, { t: 'up', cells: [2, 2] }, 0), reasonOf(started, { t: 'draw' }, 1), reasonOf(started, { t: 'swap', cell: 1 }, 0),
      reasonOf(started, { t: 'take', cell: 6 }, 0), reasonOf(holding, { t: 'draw' }, 0), reasonOf(holding, { t: 'take', cell: 0 }, 0),
      reasonOf(holding, { t: 'toss', flip: 1 }, 0), reasonOf({ ...holding, rules: { ...CLASSIC, mustFlip: true } }, { t: 'toss', flip: null }, 0),
      reasonOf({ ...holding, closer: 1 }, { t: 'toss', flip: 0 }, 0), reasonOf(started, null, 0),
    ];
    expect(reasons.every((r) => r.length > 10)).toBe(true);
  });

  it('lets both turn up in either order', () => {
    const s = fresh();
    const a = game.apply(game.apply(s, { t: 'up', cells: [0, 4] }, 0).state, { t: 'up', cells: [1, 2] }, 1).state;
    const b = game.apply(game.apply(s, { t: 'up', cells: [1, 2] }, 1).state, { t: 'up', cells: [0, 4] }, 0).state;
    expect(a).toEqual(b);
    expect(game.toMove(a)).toBe(0);
  });

  it('writes short codes and reads only those', () => {
    for (const code of ['u14', 'd', 't3', 's0', 'x', 'x5']) expect(game.encode!(game.decode!(code))).toBe(code);
    for (const bad of ['', 'u41', 'u11', 'u16', 't6', 'x55', 'dd', 'U14', ' d', 's']) expect(() => game.decode!(bad)).toThrow(SyntaxError);
  });

  it('knows when a move turns the last card', () => {
    const { states } = play('golf-gold-25', G1);
    const closing = states[G1.split(' ').indexOf('0:s4')]!;
    expect(wouldClose(closing, { t: 'swap', cell: 4 })).toBe(true);
    expect(wouldClose(closing, { t: 'toss', flip: 4 })).toBe(true);
    expect(wouldClose(closing, { t: 'toss', flip: null })).toBe(false);
    expect(wouldClose(closing, { t: 'swap', cell: 1 })).toBe(false);
  });

  it('gives a Head Start of five', () => {
    const s = game.setup(CLASSIC, { seed: 'a', n: 0 }, { firstSeat: 1, headStart: { forSeat: 1, optionId: 'five-under' } });
    expect(game.scores!(s)).toEqual([0, -5]);
  });
});

describe('secrets', () => {
  const { states, events } = play('golf-gold-25', G1);
  it('hides face-down cards from everybody, the stock, and the drawn card from the other side', () => {
    const s = states[3]!;
    expect(s.held).not.toBeNull();
    for (const viewer of [0, 1, 'spectator'] as const) {
      const v = game.viewFor!(s, viewer);
      for (const seat of [0, 1] as const) v.grids[seat].forEach((c, i) => expect(c === HIDDEN).toBe(!s.up[seat][i]));
      expect(v.stock.every((c) => c === HIDDEN)).toBe(true);
      expect(v.stock).toHaveLength(s.stock.length);
      expect(v.held).toBe(viewer === 0 ? s.held : HIDDEN);
      expect(game.viewFor!(v, viewer)).toEqual(v);
    }
  });
  it('judges a move the same from a masked view', () => {
    for (const s of states) {
      for (const seat of [0, 1] as const) {
        const v = game.viewFor!(s, seat);
        expect(game.legalMoves(v, seat)).toEqual(game.legalMoves(s, seat));
        for (const m of game.legalMoves(s, seat)) expect(game.reveals!(v, m)).toBe(game.reveals!(s, m));
      }
    }
  });
  it('asks for a confirmation exactly when something is turned over', () => {
    const start = states[2]!;
    expect(game.reveals!(start, { t: 'draw' })).toBe(true);
    expect(game.reveals!(start, { t: 'take', cell: 1 })).toBe(false);
    expect(game.reveals!(start, { t: 'take', cell: 0 })).toBe(true);
    expect(game.reveals!(states[3]!, { t: 'toss', flip: null })).toBe(false);
    expect(game.reveals!(states[3]!, { t: 'toss', flip: 0 })).toBe(true);
    expect(game.reveals!(states.at(-2)!, { t: 'take', cell: 3 })).toBe(true);
    const sunset = play('golf-gold-25', G4).states.at(-2)!;
    expect(game.reveals!(sunset, { t: 'toss', flip: null })).toBe(true);
  });
  it('never names a drawn card to the other side', () => {
    const draw = events[2]![0]!;
    const { secret: _secret, ...open } = draw as GolfEvent & { secret?: unknown };
    expect(game.describe(draw, ['Sam', 'Robin'])).toBe('Sam drew the six of hearts.');
    expect(game.describe(open as GolfEvent, ['Sam', 'Robin'])).toBe('Sam drew a card.');
  });
  it('says what happened', () => {
    const lines = events.flat().map((e) => game.describe(e, ['Sam', 'Robin']));
    expect(lines).toContain("Sam took the six of spades from the pile and let go of the ten of hearts. That's a matching column.");
    expect(lines).toContain('Sam closed the hole. One last turn for Robin.');
    expect(lines).toContain('Hole 1: Sam 5, Robin 1.');
    expect(lines.at(-1)).toBe("Hole 2. Sam leads once you've both turned up two.");
  });
});

describe('playback', () => {
  const masked = (e: GolfEvent, viewer: Seat): GolfEvent => {
    if (e.t !== 'draw' || e.seat === viewer) return e;
    return { t: 'draw', seat: e.seat };
  };
  it.each([['golf-gold-25', G1], ['golf-gold-7', G2], ['golf-gold-28', G3], ['golf-gold-25', G4], ['golf-gold-25', G5]])('%s: the events lead from view to view', (seed, script) => {
    for (const holes of [1, 3] as const) {
      const { states, events } = play(seed, script, { holes });
      for (const viewer of [0, 1] as const) {
        events.forEach((commit, i) => {
          const after = commit.map((e) => masked(e, viewer)).reduce(stepView, game.viewFor!(states[i]!, viewer));
          const want = game.viewFor!(states[i + 1]!, viewer);
          // a finished match shows its stock as well, which no event does; whose turn it would be means nothing then
          expect(want.over ? { ...after, stock: [], turn: 0 } : after).toEqual(want.over ? { ...want, stock: [], turn: 0 } : want);
        });
      }
    }
  });
  it('can lay a finished hole out again', () => {
    const { end, states } = play('golf-gold-25', G1);
    const back = finishedHole(game.viewFor!(end, 0), 1);
    expect(back.up.flat().every(Boolean)).toBe(true);
    expect(showingBoth(back)).toEqual([5, 1]);
    expect(back.hole).toBe(states[0]!.hole);
  });
});

describe('fuzz', () => {
  const invariant = (s: GolfState): void => {
    const cards = [...s.grids[0], ...s.grids[1], ...s.stock, ...s.pile, ...(s.held === null ? [] : [s.held])].sort((a, b) => a - b);
    expect(cards).toEqual(freshDeck({ jokers: s.rules.jokers ? 2 : 0 }));
    expect(s.stock.length).toBeGreaterThan(0);
    expect(s.turns).toBeLessThanOrEqual(37);
    if (game.toMove(s) === 'both') expect(s.held).toBeNull();
    if (s.closer !== null) expect(downCells(s, s.closer)).toEqual([]);
    for (const h of s.holes) if (h.closer !== null && h.risk !== null) expect(h.strokes[h.closer]).toBeGreaterThan(h.strokes[otherSeat(h.closer)]);
  };
  const runs: [string, Partial<GolfRules>, number][] = [
    ['classic', {}, 300], ['jokers', { jokers: true }, 300], ['house rules', { mustFlip: true, closersRisk: true }, 300], ['nine holes', { holes: 9 }, 100],
  ];
  it.each(runs)('%s', { timeout: 300_000 }, (_name, change, games) => {
    const rules = { ...CLASSIC, ...change };
    const report = fuzzSelfPlay(game, { games, rules: rules as never, seed: 'golf-fuzz', maxCommits: COMMITS_PER_HOLE * rules.holes, invariant });
    expect(report.finished).toBe(games);
    expect(report.wins[0] + report.wins[1] + report.draws).toBe(games);
  });
  it('replays from the seed', () => {
    const { end } = play('golf-gold-25', G1);
    expect(replay(game, CLASSIC, 'golf-gold-25', 0, read(G1))).toEqual(end);
  });
});
