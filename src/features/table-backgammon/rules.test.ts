import { describe as group, expect, it } from 'vitest';
import { IllegalMoveError, defaultRules, fuzzSelfPlay, otherSeat, replay, type Seat } from '@/kits/table-core-kit';
import { collectRolls, describeRoll } from '@/kits/table-dice-kit';
import { COACH, PAGES, RULE_SPECS, WHY, coachLine, describe } from './content';
import { BAR, OFF, hasPlay } from './moves';
import { decode, encode, featsOf, game, legalMoves, newState, whyNot, type BgEvent, type BgMove, type BgRules, type BgState } from './rules';
import { side } from './testkit';

const CLASSIC: BgRules = { start: 'classic' };
const HYPER: BgRules = { start: 'hyper' };
const NAMES: [string, string] = ['Sam', 'Robin'];

const start = (seed: string, rules = CLASSIC): BgState => newState(rules, { seed, n: 0 });
/** Seat 0 to play these dice in a made-up position. */
function position(mine: string, theirs: string, dice: [number, number] | null, more: Partial<BgState> = {}): BgState {
  const s = start('bg-1');
  return { ...s, pts: [side(mine), side(theirs)], phase: dice ? 'move' : 'roll', dice, turn: 0, turnNo: 9, ...more };
}
const code = (s: BgState, text: string): { state: BgState; events: BgEvent[] } => game.apply(s, decode(text), s.turn);
const refusal = (s: BgState, m: BgMove, seat: Seat = 0): string => {
  try {
    game.apply(s, m, seat);
  } catch (err) {
    if (err instanceof IllegalMoveError) return err.reason;
    throw err;
  }
  return 'played';
};

group('the opening', () => {
  it.each([
    ['bg-1', [[3, 2]], 0, [1, 6], 2], ['bg-2', [[6, 5]], 0, [5, 1], 2], ['bg-3', [[4, 6]], 1, [3, 6], 2],
    ['tie-7', [[3, 3], [4, 3]], 0, null, 4], ['tie-82', [[3, 3], [6, 6], [1, 3]], 1, null, 6],
  ] as const)('%s', (seed, opening, starter, next, n) => {
    const s = start(seed);
    expect(s).toMatchObject({ opening, turn: starter, phase: 'move', dice: opening[opening.length - 1], cur: { seed, n }, turnNo: 0 });
    if (next) {
      const played = game.apply(s, legalMoves(s, starter)[0]!, starter).state;
      const rolled = game.apply(played, { t: 'roll' }, otherSeat(starter));
      expect(rolled.events[0]).toEqual({ t: 'roll', seat: otherSeat(starter), dice: next });
    }
  });
  it('ignores who core would let start', () => {
    expect(game.setup(HYPER, { seed: 'bg-3', n: 0 }, { firstSeat: 0 }).turn).toBe(1);
  });
  it('has fifteen or three checkers, as the rule says', () => {
    expect([start('a').total, start('a', HYPER).total, defaultRules(RULE_SPECS)]).toEqual([15, 3, CLASSIC]);
  });
});

group('whole games, always the first play', () => {
  it.each([
    ['bg-1', CLASSIC, 'x3x2 x6x1 u5v4 w3h1 y2p6 t6n6m6m6', 1, 1, 62, [4, 15], 124],
    ['bg-2', CLASSIC, 'x6r5 m5x1 x2v2t2r2 w5x3 p3h1 y3v6', 0, 1, 45, [15, 6], 90],
    ['bg-1', HYPER, 'x3w2 x6w1 v5u4 v3v1 u6q2 u6s6r6o6', 1, 1, 24, [1, 3], 48],
  ] as const)('%s %o', (seed, rules, first, winner, value, turns, off, n) => {
    let s = start(seed, rules);
    const moves: BgMove[] = [];
    while (!s.over) {
      const m = legalMoves(s, s.turn)[0]!;
      moves.push(m);
      s = game.apply(s, m, s.turn).state;
    }
    expect(moves.filter((m) => m.t === 'play').slice(0, 6).map(encode).join(' ')).toBe(first);
    expect([s.over, s.turnNo, game.scores!(s), s.cur.n]).toEqual([{ winner, value }, turns, off, n]);
    expect(replay(game, rules, seed, 0, moves.map((m) => decode(encode(m))))).toEqual(s);
  });
});

group('a turn', () => {
  it('a roll without a play passes the turn in the same commit', () => {
    // every point of seat 1's home is shut, so no roll helps
    const s = position('bar:1 6:14', '6:2 5:2 4:2 3:2 2:2 1:2 8:3', null);
    const { state, events } = code(s, 'r');
    expect(events).toEqual([{ t: 'roll', seat: 0, dice: [1, 6] }, { t: 'blocked', seat: 0, onBar: true }].map((e) => (e.t === 'roll' ? { ...e, dice: state.last!.dice } : e)));
    expect(state).toMatchObject({ phase: 'roll', turn: 1, dice: null, turnNo: 10, last: { seat: 0, steps: [] }, tally: { blocked: [1, 0] } });
    expect(game.reveals!(s, { t: 'roll' })).toBe(true);
  });
  it('a play with a hit: events, tally and the turn', () => {
    const s = position('8:1 6:2 13:2', '20:1 2:2 24:12', [3, 1]);
    const { state, events } = code(s, 'h3m1');
    expect(events).toEqual([
      { t: 'step', seat: 0, from: 8, to: 5, die: 3, hit: true }, { t: 'step', seat: 0, from: 13, to: 12, die: 1, hit: false },
    ]);
    expect(state.pts[1][BAR]).toBe(1);
    expect(state).toMatchObject({ phase: 'roll', turn: 1, turnNo: 10, tally: { hits: [1, 0] }, last: { seat: 0, dice: [3, 1] } });
    expect(events.map((e) => describe(e, NAMES))).toEqual(["Sam moves 8 to 5, and sends one of Robin's back.", 'Sam moves 13 to 12.']);
    expect(game.reveals!(s, decode('h3m1'))).toBe(false);
  });
  it('takes the steps in any legal order', () => {
    const s = start('bg-1');
    expect(code(s, 'm2x3').state.pts).toEqual(code(s, 'x3m2').state.pts);
  });
  it('keeps the largest deficit and a six-point wall', () => {
    const { state } = code(position('2:2 3:2 4:2 5:2 6:2 9:1 10:1 1:3', '24:2 13:13', [3, 2]), 'j3i2');
    expect(state.tally).toMatchObject({ prime: [true, false], trail: [0, 48 + 169 - 57] });
    const gap = code(position('2:2 3:2 4:2 5:2 7:2 9:1 10:1 1:3', '24:2 13:13', [3, 2]), 'j3i2').state;
    expect(gap.tally.prime).toEqual([false, false]);
  });
  it('ends with the last checker and says how big it was', () => {
    const { state, events } = code(position('1:1 off:14', '24:1 1:14', [6, 1]), 'a6');
    expect(events[1]).toEqual({ t: 'end', seat: 0, value: 3 });
    expect([game.outcome(state), game.toMove(state), state.turn]).toEqual([{ kind: 'win', winner: 0, reason: 'backgammon', value: 3 }, null, 0]);
    expect(events.map((e) => describe(e, NAMES))).toEqual(['Sam brings one home from the 1.', 'Sam brings the last one home. A backgammon!']);
  });
  it('plays a single way by itself, never a roll', () => {
    const one = position('13:1 2:2 off:12', '3:2 11:2 17:2 off:9', [6, 5]);
    expect(encode(game.forced!({ ...one }, 0)!)).toBe('m6g5');
    legalMoves(one, 0);
    expect(encode(game.forced!(one, 0)!)).toBe('m6g5');
    expect([game.forced!(one, 1), game.forced!(start('bg-1'), 0), game.forced!({ ...one, phase: 'roll', dice: null }, 0)]).toEqual([null, null, null]);
  });
  it('refuses with a reason', () => {
    const s = start('bg-1');
    expect(refusal(s, { t: 'roll' })).toBe(WHY.rolled);
    expect(refusal(s, decode('x3'))).toBe(WHY.strands(2));
    expect(refusal(s, decode('x3x2x1'))).toBe(WHY.spent(false))
    expect(refusal(s, decode('x5x2'))).toBe(WHY.cannot);
    expect(refusal(s, decode('x3x2'), 1)).toBe(WHY.notYet);
    expect(refusal({ ...s, phase: 'roll', dice: null }, decode('x3x2'))).toBe(WHY.rollFirst);
    expect(refusal(s, { t: 'play', steps: [{ from: 24.5, die: 3 }] })).toBe(WHY.cannot);
    expect(refusal(position('2:2 off:13', '3:2 off:13', [1, 1]), decode('b1b1'))).toBe(WHY.strandsDouble);
  });
});

group('move codes', () => {
  it('round trip', () => {
    for (const text of ['r', 'x6m5', 'y1', 'a6a6a6a6']) expect(encode(decode(text))).toBe(text);
  });
  it.each(['', 'R', 'z1', 'a7', 'a0', 'x6m', 'a1a1a1a1a1', 'rr'])('refuses %j', (text) => expect(() => decode(text)).toThrow(IllegalMoveError));
});

group('random games keep the books straight', () => {
  const invariant = (s: BgState): void => {
    for (const seat of [0, 1] as const) {
      if (s.pts[seat].length !== 26 || s.pts[seat].some((n) => n < 0)) throw new Error('a negative point');
      if (s.pts[seat].reduce((a, b) => a + b, 0) !== s.total) throw new Error('a checker went missing');
    }
    for (let p = 1; p <= 24; p++) if (s.pts[0][p]! > 0 && s.pts[1][25 - p]! > 0) throw new Error(`both sides stand on ${p}`);
    if ((s.dice !== null) !== (s.phase === 'move')) throw new Error('dice without a turn');
    if (s.phase === 'move' && !hasPlay(s.pts, s.turn, s.dice!)) throw new Error('nothing to play');
  };
  it.each([['classic', CLASSIC], ['hyper', HYPER]])('%s', (_, rules) => {
    const report = fuzzSelfPlay(game, { games: 300, rules, seed: 'bg-fuzz', maxCommits: 1500, invariant });
    expect(report.finished).toBe(300);
  }, 120_000);
});

group('why not', () => {
  it.each([
    ['W1', position('bar:1 13:2', '24:2', [6, 5]), '', 13, undefined, WHY.barFirst, [BAR]],
    ['W2', start('bg-1'), 'x3x2', 13, undefined, WHY.spent(false), []],
    ['W2 double', position('24:4 1:2', '1:2', [2, 2]), 'x2x2x2x2', 22, undefined, WHY.spent(true), []],
    ['W3', start('bg-1'), '', 12, undefined, WHY.notYours, []],
    ['W4', position('13:1 6:2', '18:2 21:2', [6, 5]), '', 13, 6, "Robin holds the 7, so this one's stuck for now.", [7]],
    ['W4 both', position('13:1 6:2 24:1', '18:2 17:2', [6, 5]), '', 13, undefined, "Robin holds the 7 and the 8, so this one's stuck for now.", [7, 8]],
    ['W5', position('13:1 9:2 4:2', '1:2', [6, 5]), '', 4, undefined, WHY.notHome, [9, 13]],
    ['W6', position('6:1 3:2', '24:2', [5, 4]), '', 3, 5, WHY.fromBehind(5), [6]],
    ['W7', position('20:1 13:1 off:13', '23:2 16:2 11:2 off:9', [6, 5]), '', 13, 5, WHY.strands(6), [13, 20]],
    ['W8', position('13:1 off:14', '21:2 off:13', [5, 4]), '', 13, 4, WHY.onlyHigher(5), [13]],
  ] as [string, BgState, string, number, number | undefined, string, number[]][])('%s', (_, s, steps, from, die, line, pulse) => {
    const local = steps ? (decode(steps) as { steps: { from: number; die: number }[] }).steps : [];
    expect(whyNot(s, 0, local, from, die, 'Robin')).toEqual({ line, pulse });
  });
  it('off turn, before the roll and after the end', () => {
    const s = start('bg-1');
    expect(whyNot(s, 1, [], 24).line).toBe(WHY.notYet);
    expect(whyNot({ ...s, phase: 'roll', dice: null }, 0, [], 24).line).toBe(WHY.rollFirst);
    expect(whyNot({ ...s, phase: 'over', dice: null, over: { winner: 0, value: 1 } }, 0, [], 24).line).toBe(WHY.over);
  });
});

group('words', () => {
  it('says a roll exactly like the dice kit', () => {
    for (const dice of [[6, 4], [3, 3]] as const) expect(describe({ t: 'roll', seat: 0, dice: [...dice] }, NAMES)).toBe(describeRoll('Sam', dice));
  });
  it('says the rest', () => {
    const say = (e: BgEvent): string => describe(e, NAMES);
    expect(say({ t: 'step', seat: 1, from: 25, to: 20, die: 5, hit: true })).toBe("Robin comes in on the 20, and sends one of Sam's back.");
    expect(say({ t: 'blocked', seat: 1, onBar: true })).toBe('No way in for Robin. The turn passes.');
    expect(say({ t: 'blocked', seat: 1, onBar: false })).toBe('Nothing fits for Robin. The turn passes.');
    expect(say({ t: 'end', seat: 1, value: 1 })).toBe('Robin brings the last one home.');
    expect(say({ t: 'end', seat: 1, value: 2 })).toBe('Robin brings the last one home. A gammon!');
  });
  it('keeps the rules pages within the sheet', () => {
    expect(PAGES).toHaveLength(5);
    for (const { title, body } of PAGES) {
      expect(title.length).toBeLessThanOrEqual(32);
      expect(body.length).toBeLessThanOrEqual(320);
    }
  });
  it('picks a coach line', () => {
    const at = (mine: string, theirs: string, turnNo = 0): string | null => coachLine(position(mine, theirs, [2, 1], { turnNo }), 0);
    expect(coachLine(start('bg-1'), 1)).toBeNull();
    expect(coachLine(position('6:1', '6:1', null), 0)).toBeNull();
    expect(at('9:2', '6:2')).toBe(COACH[9]);
    expect(at('5:2', '6:2')).toBe(COACH[8]);
    expect(at('13:2 1:1', '24:2 13:1')).toBe(COACH[6]);
    expect(at('24:2 13:1', '13:2 1:1')).toBe(COACH[7]);
    expect([0, 1, 2, 11, 12].map((n) => at('24:2', '24:2', n))).toEqual([COACH[0], COACH[0], COACH[1], COACH[5], COACH[0]]);
  });
});

group('feats', () => {
  const won = (more: Partial<BgState>, tally: Partial<BgState['tally']>): string[] => {
    const s = start('bg-1');
    return featsOf({ ...s, phase: 'over', over: { winner: 0, value: 1 }, ...more, tally: { ...s.tally, hits: [2, 2], ...tally } }).map((f) => `${f.id}${f.feed ? '!' : ''}`);
  };
  it('in the order of the list', () => {
    expect(won({ over: { winner: 0, value: 3 } }, { trail: [50, 80], prime: [true, true], hits: [1, 0] })).toEqual(['backgammon!', 'comeback!', 'full-wall', 'unbumped']);
    expect(won({ over: { winner: 0, value: 2 } }, { trail: [49, 0] })).toEqual(['gammon!']);
    expect(won({ over: { winner: 0, value: 2 }, total: 3 }, { trail: [30, 0] })).toEqual(['comeback!']);
    expect(featsOf(start('bg-1'))).toEqual([]);
  });
  it('names the size of the comeback', () => {
    const s = start('bg-1');
    const feats = featsOf({ ...s, over: { winner: 1, value: 1 }, tally: { ...s.tally, hits: [1, 1], trail: [0, 63] } });
    expect(feats).toEqual([{ id: 'comeback', line: 'Came from 63 pips behind.', seat: 1, feed: true }]);
  });
});

group('rolls for the luck report', () => {
  it('the opening dice are not rolls, a blocked roll is', () => {
    const s = position('bar:1 6:14', '6:2 5:2 4:2 3:2 2:2 1:2 8:3', null);
    const { events } = code(s, 'r');
    expect(collectRolls([{ n: 1, seat: 0, events: [] }, { n: 2, seat: 0, events }])).toHaveLength(1);
    expect(events[0]!.t).toBe('roll');
  });
  it('knows off from on', () => expect(game.scores!(position('1:2 off:13', '1:1 off:14', null))).toEqual([13, 14]));
  it('has room for a shelf', () => expect(OFF).toBe(0));
});
