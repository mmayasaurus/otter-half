import { describe, expect, it } from 'vitest';
import { IllegalMoveError, catalogEntry, defaultRules, fuzzSelfPlay, type Seat } from '@/kits/table-core-kit';
import { COACH, PAGES, WHY } from './content';
import { coachLine } from './coach';
import { PRESET_LIST, RULE_SPECS } from './presets';
import { featsOf, finishing, foursMade, freshFour, game, hasRoom, linesThrough, ownerOf, phaseOf, pointName, windows, type GomokuMove, type GomokuState } from './rules';
import { EXACT, OPEN, QUICK, SWAP, after, line, pattern, start } from './testkit';

const G1 = '82 95 83 96 84 97 85 98 86';
const G7 = '81 107 82 109 83 111 85 113 86 115 84';
const G11 = '84 85 98 l 71 70 72 69 73 30 74 32 75';
const G16 = '5 0 8 1 11 2 15 3 16 6 19 7 22 9 23 10 26 12 29 13 30 14 32 17 33 18 34 20 36 21 37 24 39 25 40 27 43 28 44 31 45 35 47 38 48 41 51 42 52 46 54 49 55 50 56 53 58 57 59 60 62 61 65 63 66 64 70 67 72 68 73 69 76 71 77 74 78 75 80 79 4';
const won = (winner: Seat, ...lines: number[][]) => ({ kind: 'win', winner, lines });
const ids = (s: GomokuState): string[] => featsOf(s).map((f) => f.id);

/** The sentence a refused move is answered with; both ways of asking must agree. */
function refusal(s: GomokuState, move: unknown, seat: Seat = s.turn): string {
  const said = game.explainIllegal!(s, move, seat);
  try {
    game.apply(s, move as GomokuMove, seat);
  } catch (err) {
    expect(err).toBeInstanceOf(IllegalMoveError);
    expect((err as IllegalMoveError).reason).toBe(said);
    return said!;
  }
  throw new Error('the move was accepted');
}

describe('five in a line', () => {
  it.each([
    ['G1 across', G1, 0, [82, 83, 84, 85, 86]],
    ['G2 down', '32 33 45 46 58 59 71 72 84', 0, [32, 45, 58, 71, 84]],
    ['G3 falling', '56 57 70 71 84 85 98 99 112', 0, [56, 70, 84, 98, 112]],
    ['G4 rising', '60 61 72 73 84 85 96 97 108', 0, [60, 72, 84, 96, 108]],
    ['G5 second seat', '0 82 2 83 4 84 6 85 8 86', 1, [82, 83, 84, 85, 86]],
  ] as const)('%s', (_name, codes, winner, cells) => {
    const s = after(OPEN, codes);
    expect(s.over).toEqual(won(winner, [...cells]));
    expect(game.outcome(s)).toEqual({ kind: 'win', winner, reason: 'five' });
    expect(game.toMove(s)).toBeNull();
    // the same match from the other side of the table
    expect(after(OPEN, codes, 1).over).toEqual(won(winner === 0 ? 1 : 0, [...cells]));
  });
  it('G6 does not wrap round an edge', () => {
    const s = after(OPEN, '9 30 10 32 11 34 12 36 13');
    expect(s.over).toBeNull();
    expect(game.toMove(s)).toBe(1);
  });
  it('G7 to G9: six is fine, unless only five will do', () => {
    const six = after(OPEN, G7);
    expect(six.over).toEqual(won(0, [81, 82, 83, 84, 85, 86]));
    expect(featsOf(six).find((f) => f.id === 'and-one-more')?.line).toBe('Six in a row, for good measure');
    const s = after(EXACT, G7);
    expect(s.over).toBeNull();
    expect(s.turn).toBe(1);
    expect(after(EXACT, `${G7} 117 72 119 60 121 96 123 108`).over).toEqual(won(0, [60, 72, 84, 96, 108]));
    expect(after(EXACT, '81 0 82 2 83 4 85 6 86 8 58 10 71 12 97 150 110 152 84').over).toEqual(won(0, [58, 71, 84, 97, 110]));
  });
  it('G10 finds two lines at once, in the order across, down, falling, rising', () => {
    const s = after(OPEN, '82 0 83 2 84 4 85 6 60 8 73 10 99 12 112 14 86');
    expect(s.over).toEqual(won(0, [82, 83, 84, 85, 86], [60, 73, 86, 99, 112]));
    expect(ids(s)).toEqual(['two-lines', 'double-threat']);
  });
  it('G13 sees a double threat', () => {
    const s = after(OPEN, '84 0 85 2 86 10 72 12 98 24 87');
    expect(finishing(s.cells, 13, false)[0]).toEqual([83, 88]);
    expect(ids(after(OPEN, '84 0 85 2 86 10 72 12 98 24 87 88 83'))).toEqual(['double-threat']);
  });
  it('is silent about an open point', () => expect(linesThrough(start(OPEN).cells, 13, 84, false)).toEqual([]));
});

describe('the opening', () => {
  it('G11: the chooser takes light and goes on', () => {
    const three = after(SWAP, '84 85 98');
    expect([phaseOf(three), three.turn, three.dark]).toEqual(['choice', 1, null]);
    const chosen = after(SWAP, '84 85 98 l');
    expect([phaseOf(chosen), chosen.turn, chosen.dark]).toEqual(['play', 1, 0]);
    expect(chosen.cells).toEqual(three.cells);
    const s = after(SWAP, G11);
    expect(s.log).toHaveLength(12);
    expect(s.over).toEqual(won(1, [71, 72, 73, 74, 75]));
    expect(featsOf(s)).toEqual([]);
  });
  it('G12: the chooser takes dark, and with it the two dark stones', () => {
    const chosen = after(SWAP, '84 0 85 d');
    expect([chosen.turn, chosen.dark, ownerOf(chosen, 1), ownerOf(chosen, 2)]).toEqual([0, 1, 1, 0]);
    expect(after(SWAP, '84 0 85 d 1 86 2 87 3 88').over).toEqual(won(1, [84, 85, 86, 87, 88]));
  });
  it('is the opener’s for three stones', () => {
    for (const first of [0, 1] as const) {
      for (const codes of ['', '84', '84 85']) expect(after(SWAP, codes, first).turn).toBe(first);
      expect(after(SWAP, '84 85 98', first).turn).not.toBe(first);
    }
  });
  it('is not there when the rule is off', () => {
    const s = start(OPEN, 1);
    expect([phaseOf(s), s.dark, s.turn]).toEqual(['play', 1, 1]);
  });
});

describe('a draw', () => {
  it.each([[QUICK, 78], [OPEN, 166]] as const)('G14, G15: ends once nobody can make five (%j)', (rules, stones) => {
    const order = pattern(rules.size);
    const s = after(rules, order.slice(0, stones).join(' '));
    expect(s.over).toEqual({ kind: 'draw', full: false });
    expect(game.outcome(s)).toEqual({ kind: 'draw', reason: 'no-room' });
    expect(after(rules, order.slice(0, stones - 1).join(' ')).over).toBeNull();
    for (const cell of order.slice(stones)) expect(refusal(s, { t: 'stone', cell }, s.turn)).toBe(WHY.over);
    expect(ids(s)).toEqual(['no-room', 'long-game']);
    expect(featsOf(s)[1]!.line).toBe(`${stones} stones before it was settled`);
  });
  it('G16: or on the very last stone', () => {
    const codes = G16.split(' ');
    expect(codes).toHaveLength(81);
    expect(after(QUICK, codes.slice(0, -1).join(' ')).over).toBeNull();
    const s = after(QUICK, G16);
    expect(s.over).toEqual({ kind: 'draw', full: true });
    expect(game.outcome(s)).toEqual({ kind: 'draw', reason: 'full' });
  });
  it('is never called on an open board', () => expect(hasRoom(start(QUICK).cells, 9)).toBe(true));
});

describe('refused moves', () => {
  it('get the sentence of the first thing that is wrong', () => {
    expect(refusal(after(OPEN, '84'), { t: 'stone', cell: 84 })).toBe(WHY.taken);
    expect(refusal(after(SWAP, '84 85 98'), { t: 'stone', cell: 0 })).toBe(WHY.choose);
    expect(refusal(after(SWAP, '84 85 98'), { t: 'stone', cell: 84 })).toBe(WHY.choose);
    expect(refusal(after(SWAP, '84'), { t: 'take', tone: 'light' })).toBe(WHY.take);
    expect(refusal(after(SWAP, '84 85 98 l'), { t: 'take', tone: 'light' })).toBe(WHY.take);
    expect(refusal(after(SWAP, '84 85 98'), { t: 'take', tone: 'pink' })).toBe(WHY.take);
    expect(refusal(start(OPEN), { t: 'take', tone: 'dark' })).toBe(WHY.take);
    for (const cell of [169, -1, 1.5]) expect(refusal(start(OPEN), { t: 'stone', cell })).toBe(WHY.off);
    expect(refusal(start(QUICK), { t: 'stone', cell: 81 })).toBe(WHY.off);
    expect(refusal(start(OPEN), { t: 'stone', cell: 999 }, 1)).toBe(WHY.turn);
    expect(refusal(after(OPEN, G1), { t: 'stone', cell: 0 }, 1)).toBe(WHY.over);
  });
  it('are exactly those that are not legal', () => {
    for (const s of [start(SWAP), after(SWAP, '84 85 98'), after(SWAP, '84 85 98 d'), after(OPEN, G1)]) {
      const legal = new Set(game.legalMoves(s, s.turn).map(game.encode!));
      const all: GomokuMove[] = [{ t: 'take', tone: 'dark' }, { t: 'take', tone: 'light' }, ...s.cells.map((_, cell): GomokuMove => ({ t: 'stone', cell }))];
      for (const m of all) expect(game.explainIllegal!(s, m, s.turn) === null).toBe(legal.has(game.encode!(m)));
    }
  });
  it('codes that are no moves are turned away', () => {
    for (const code of ['x', '', '-3', '1.5', '007', 'dl', '1234']) expect(() => game.decode!(code)).toThrow();
  });
});

describe('finishing points', () => {
  const points = (codes: string, exact = false): [number[], number[]] => finishing(after(exact ? EXACT : OPEN, codes).cells, 13, exact);
  it('are found for both tones', () => {
    expect(points('82 95 83 96 84 97 85 98')).toEqual([[81, 86], [94, 99]]);
    expect(points('78 0 79 2 80 4 81')).toEqual([[82], []]); // against the edge
  });
  it('leave out a six when only five will do', () => {
    expect(points('81 0 82 2 83 4 85 6 86')[0]).toEqual([84]);
    expect(points('81 0 82 2 83 4 85 6 86', true)[0]).toEqual([]);
  });
  it('there are 396 windows on the big board and 140 on the small one', () => {
    expect(windows(13)).toHaveLength(396);
    expect(windows(9)).toHaveLength(140);
  });
  it('a new four names its stones once', () => {
    const { before, state } = line(OPEN, '82 95 83 96 84 97 85');
    expect(freshFour(before.cells, state.cells, 13, false, 1)).toEqual([82, 83, 84, 85]);
    const next = line(OPEN, '82 95 83 96 84 97 85 0 40'); // a dark stone far away
    expect(freshFour(next.before.cells, next.state.cells, 13, false, 1)).toEqual([]);
  });
  it('count the fours each side made', () => {
    expect(foursMade(after(OPEN, G1))).toEqual([1, 1]);
    expect(foursMade(after(SWAP, G11))).toEqual([0, 1]);
  });
});

describe('the contract', () => {
  const variants = ([13, 9] as const).flatMap((size) => [true, false].flatMap((exact) => [true, false].map((swap) => ({ size, exact, swap }))));
  it.each(variants)('random games of %j end, and keep to the rules', (rules) => {
    const r = fuzzSelfPlay(game, {
      games: 200, rules, seed: 'gomoku', maxCommits: rules.size ** 2 + 1,
      invariant(s) {
        const dark = s.cells.filter((c) => c === 1).length;
        const light = s.cells.filter((c) => c === 2).length;
        if (dark - light !== s.log.length % 2 || dark + light !== s.log.length) throw new Error('stones do not add up');
        const last = s.log.at(-1);
        const lined = last !== undefined && linesThrough(s.cells, s.size, last, s.exact).length > 0;
        if (lined !== (s.over?.kind === 'win')) throw new Error('a line without a win, or a win without a line');
        if (s.dark === null && s.over) throw new Error('over before the choice');
      },
    });
    expect(r.finished).toBe(200);
  }, 240_000);
  it('leaves a frozen state alone', () => {
    const s = after(SWAP, '84 85 98');
    Object.freeze(s.cells);
    Object.freeze(s.log);
    Object.freeze(s);
    expect(game.apply(s, { t: 'take', tone: 'dark' }, 1).state.dark).toBe(1);
    const next = Object.freeze(after(SWAP, '84 85 98 l'));
    Object.freeze(next.cells);
    expect(game.apply(next, { t: 'stone', cell: 0 }, 1).state.log).toHaveLength(4);
  });
  it('puts up with old or odd rules', () => {
    const s = game.setup({ size: 15 } as never, { seed: 'x', n: 0 }, { firstSeat: 0 });
    expect([s.size, s.exact, phaseOf(s)]).toEqual([13, false, 'opening']);
  });
  it('fits easily into a document', () => {
    const s = after(OPEN, pattern(13).slice(0, 166).join(' '));
    expect(JSON.stringify(s).length).toBeLessThan(1100);
  });
});

describe('words', () => {
  const names: [string, string] = ['Sam', 'Robin'];
  const said = (codes: string, rules = SWAP): string[] => line(rules, codes).events.map((e) => game.describe(e, names));
  it('names points like a map', () => {
    expect([0, 84, 156, 42, 126].map((c) => pointName(13, c))).toEqual(['a13', 'g7', 'a1', 'd10', 'j4']);
    expect(pointName(9, 40)).toBe('e5');
  });
  it('tell every commit', () => {
    expect(said('84')).toEqual(['Sam puts a dark stone on g7.']);
    expect(said('84 85 98 l')).toEqual(['Robin takes light.']);
    expect(said(G11)).toEqual(['Robin puts a light stone on k8.', 'Robin has five in a row.']);
    expect(said(pattern(9).slice(0, 78).join(' '), QUICK).at(-1)).toBe('Nobody can make five any more. A draw.');
    expect(said(G16, QUICK).at(-1)).toBe('The board is full. Nobody made five.');
  });
  it('coach the opening and the first few rows, then rest', () => {
    const at = (codes: string): string | null => coachLine(after(SWAP, codes));
    expect([at(''), at('84'), at('84 0'), at('84 0 85')]).toEqual([COACH.first, COACH.second, COACH.third, COACH.choice]);
    expect(at('84 0 85 d')).toBeNull();
    expect(at('84 0 85 d 1')).toBe(COACH.close);
    expect(at('84 0 85 d 1 60 3')).toBe(COACH.three);
    expect(at('84 0 85 d 1 60 3 62 5 64 7')).toBe(COACH.twice);
    expect(coachLine(after(OPEN, G1))).toBeNull();
  });
  it('fit the rules sheet', () => {
    expect(PAGES).toHaveLength(5);
    for (const p of PAGES) {
      expect(p.title.length).toBeLessThanOrEqual(32);
      expect(p.body.length).toBeLessThanOrEqual(320);
    }
  });
});

it('presets match the catalog, and the default rules are Classic', () => {
  expect(PRESET_LIST.map((p) => p.id)).toEqual(catalogEntry('table-gomoku').presets.map((p) => p.id));
  expect(PRESET_LIST.map((p) => p.kind)).toEqual(catalogEntry('table-gomoku').presets.map((p) => p.kind));
  expect(defaultRules(RULE_SPECS)).toEqual(PRESET_LIST[0]!.rules);
});
