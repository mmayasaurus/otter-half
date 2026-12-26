import { describe, expect, it } from 'vitest';
import { IllegalMoveError, fuzzSelfPlay, otherSeat, replay } from '@/kits/table-core-kit';
import type { HeadStart, Seat, TurnRecord } from '@/kits/table-core-kit';
import { ACTIONS, BASKET, COACH, DEMO, FEATS, HEAD_START, LUCK, PAGES, PRESETS, STATUS, WHY, fmt, plate } from './content';
import {
  BUST_CHANCE, CLASSIC, applyEvent, bankFloor, bestPick, canBank, canScore, diceAfter, featsOf, frameOf, game, luckHeadline, luckOf, nameOfSet,
  scoreLines, scoreSet, shortOf, tapPick, validPicks, whyDie, whyNot,
} from './rules';
import type { TenEvent, TenMove, TenRules, TenState } from './rules';

const NAMES: [string, string] = ['Sam', 'Robin'];
const OPTIONS: TenRules = { ...CLASSIC, fourKind: 'double', threePairs: 500 };
const LONG: TenRules = { ...OPTIONS, target: 10_000, opening: 500 };
const move = (code: string): TenMove => game.decode!(code);
const moves = (codes: string): TenMove[] => codes.split(' ').map(move);
const digits = (text: string): number[] => [...text.replace(/ /g, '')].map(Number);

interface Played { state: TenState; steps: { seat: Seat; before: TenState; state: TenState; events: TenEvent[] }[] }
function play(seed: string, codes: string, rules: Partial<TenRules> = {}, first: Seat = 0): Played {
  let state = game.setup({ ...CLASSIC, ...rules }, { seed, n: 0 }, { firstSeat: first });
  const steps = moves(codes).map((m) => {
    const before = state;
    const seat = state.turn;
    const done = game.apply(state, m, seat);
    state = done.state;
    return { seat, before, state, events: done.events };
  });
  return { state, steps };
}
const asTurns = (p: Played): TurnRecord<TenMove, TenEvent>[] =>
  p.steps.map((s, i) => ({ n: i + 1, seat: s.seat, by: 'x', move: { t: 'roll', keep: [] }, events: s.events, at: 0 }));

/** A position waiting for a pick. `dice` "4 4 1 4 5 2"; a die in brackets was set aside earlier. */
function tray(text: string, patch: Partial<TenState> = {}): TenState {
  const slots = text.split(' ');
  return {
    ...game.setup(CLASSIC, { seed: 'tray', n: 0 }, { firstSeat: 0 }),
    phase: 'pick', rollNo: 1, dice: slots.map((t) => Number(t.replace(/\D/g, ''))), locked: slots.map((t) => t.startsWith('[')), ...patch,
  };
}
const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};
function roller(seed: number): (max: number) => number {
  let x = seed;
  return (max) => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return Math.floor((x / 2147483648) * max);
  };
}
const why = (s: TenState, m: TenMove, seat: Seat = 0): string | null => game.explainIllegal!(s, m, seat);

describe('scoring', () => {
  it.each([
    ['1', 100, 100], ['5', 50, 50], ['1 5', 150, 150], ['1 1 1', 1000, 1000], ['2 2 2', 200, 200], ['6 6 6', 600, 600],
    ['1 1 1 1', 1100, 2000], ['2 2 2 2', 1000, 400], ['5 5 5 5', 1000, 1000], ['1 1 1 1 1', 2000, 2100], ['3 3 3 3 3', 2000, 2000],
    ['1 1 1 5 5', 1100, 1100], ['1 1 1 1 1 1', 3000, 3000], ['4 4 4 4 4 4', 3000, 3000], ['1 2 3 4 5 6', 1500, 1500],
    ['2 2 3 3 4 4', 1500, 500], ['2 2 2 2 3 3', 1500, 500], ['1 1 1 1 5 5', 1500, 2100], ['2 2 2 2 1 1', 1500, 600],
    ['1 1 1 5 5 5', 2500, 2500], ['2 2 2 3 3 3', 2500, 2500], ['2 2 2 2 1 5', 1150, 550], ['5 5 5 5 5 1', 2100, 2100],
  ])('%s is worth %i, or %i with the options', (dice, classic, options) => {
    const values = digits(dice);
    for (const order of [values, [...values].reverse()]) {
      expect(scoreSet(order, CLASSIC)?.points).toBe(classic);
      expect(scoreSet(order, OPTIONS)?.points).toBe(options);
    }
  });

  it.each(['2', '2 2', '1 1 1 2', '1 2 3 4 5', '3 3 4 4', ''])('"%s" uses a die that scores nothing', (dice) => {
    expect(scoreSet(digits(dice), CLASSIC)).toBeNull();
    expect(scoreSet(digits(dice), OPTIONS)).toBeNull();
  });

  it('never scores a blank slot', () => {
    expect(scoreSet([0], CLASSIC)).toBeNull();
    expect(scoreSet([1, 0], CLASSIC)).toBeNull();
  });

  it('names the sets it used, with the fewest that reach the total', () => {
    expect(scoreSet([1, 1, 1, 1], CLASSIC)!.sets.map((s) => s.k)).toEqual(['three', 'one']);
    expect(scoreSet([2, 2, 2, 2, 3, 3], CLASSIC)!.sets).toEqual([{ k: 'pairs', points: 1500 }]);
    expect(scoreSet([5, 5, 5, 5], OPTIONS)!.sets.map((s) => s.k)).toEqual(['four']);
    expect(scoreSet([1, 5, 5], CLASSIC)!.sets.map(nameOfSet)).toEqual(['a 1', 'a 5', 'a 5']);
    expect(plate(nameOfSet({ k: 'triples', points: 2500 }))).toBe('Two triples!');
    expect(plate(nameOfSet({ k: 'straight', points: 1500 }))).toBe('Straight!');
  });
});

describe('odds', () => {
  it.each([1, 2, 3, 4, 5, 6])('the chance that %i dice score nothing is counted over every outcome', (n) => {
    const all = 6 ** n;
    const locked = Array.from({ length: 6 }, (_, i) => i >= n);
    for (const rules of [CLASSIC, OPTIONS]) {
      // sorted dice stand for all their orders, so the slow part runs once per combination
      const seen = new Map<string, boolean>();
      let busts = 0;
      for (let code = 0; code < all; code++) {
        const dice = Array.from({ length: 6 }, (_, i) => (i < n ? (Math.floor(code / 6 ** i) % 6) + 1 : 1));
        const key = dice.slice(0, n).sort().join('');
        if (!seen.has(key)) seen.set(key, validPicks({ dice, locked, rules, phase: 'pick' }).length === 0);
        if (seen.get(key)) busts += 1;
      }
      expect(busts / all).toBeCloseTo(BUST_CHANCE[n]!, 12);
    }
  });
});

describe('golden games', () => {
  it('G1: a last turn that wins, exactly as listed', () => {
    const g = play('tt-game-716', 'r r5 b1234 r r123456 b1345 r r123456 r1 b34 r b13456 r b123456', { target: 2500 });
    const rolls = g.steps.flatMap((s) => s.events.filter((e) => e.t === 'roll').map((e) => (e.t === 'roll' ? e.dice.join('') : '')));
    expect(rolls).toEqual(['233652', '566652', '415444', '563332', '554554', '544632', '525563', '141115', '213465']);
    expect(g.steps.flatMap((s) => s.events.flatMap((e) => (e.t === 'keep' ? [e.points] : [])))).toEqual([50, 650, 1150, 350, 1500, 50, 100, 1150, 1500]);
    expect(g.steps.flatMap((s) => s.events.flatMap((e) => (e.t === 'bank' ? [[e.seat, e.points, e.total]] : [])))).toEqual([
      [0, 700, 700], [1, 1500, 1500], [0, 1650, 2350], [1, 1150, 2650], [0, 1500, 3850],
    ]);
    expect(g.steps.map((s) => s.events.map((e) => e.t).join('+'))).toEqual([
      'roll', 'keep+roll', 'keep+bank', 'roll', 'keep+hot+roll', 'keep+bank', 'roll', 'keep+hot+roll', 'keep+roll', 'keep+bank',
      'roll', 'keep+bank+last', 'roll', 'keep+bank',
    ]);
    const lastTurn = g.steps[12]!.state;
    expect(bankFloor(lastTurn, 0)).toBe(300);
    expect(game.legalMoves(lastTurn, 0).filter((m) => m.t === 'bank')).toEqual([move('b123456')]);
    expect(g.state.over).toEqual({ kind: 'win', winner: 0, reason: 'target', margin: 1200 });
    expect(game.scores!(g.state)).toEqual([3850, 2650]);
    expect(g.state.cur.n).toBe(52);
    expect(g.state.tally.busts).toEqual([0, 0]);
    expect(featsOf(g.state, asTurns(g)).map((f) => f.id)).toEqual(['last-wave']);
    expect(game.toMove(g.state)).toBeNull();
    expect(replay(game, { ...CLASSIC, target: 2500 }, 'tt-game-716', 0, moves('r r5'))).toEqual(g.steps[1]!.state);
  });

  it('G2: two waves', () => {
    const g = play('tt-3', 'r r4 r6 r5 r');
    expect(g.steps.map((s) => s.state.dice.join(''))).toEqual(['344552', '336551', '344551', '262551', '663324']);
    expect(g.steps.flatMap((s) => s.events.flatMap((e) => (e.t === 'bust' ? [[e.seat, e.lost]] : [])))).toEqual([[0, 200], [1, 0]]);
    expect(g.state).toMatchObject({ scores: [0, 0], turn: 0, phase: 'roll', pot: 0, cur: { n: 24 }, turns: [1, 1], last: { seat: 1, t: 'bust', points: 0 } });
    expect(g.state.tally.busts).toEqual([1, 1]);
  });

  it('short vectors: hot dice on both sides, and an opening that is not reached', () => {
    const eight = play('tt-8', 'r r123456 b126 r r123456 b1234');
    expect(eight.state.scores).toEqual([1800, 3100]);
    expect(eight.steps.flatMap((s) => s.events.flatMap((e) => (e.t === 'keep' ? e.sets.map((x) => x.k) : [])))).toEqual(
      expect.arrayContaining(['pairs', 'triples']),
    );
    expect(eight.state.tally.hots).toEqual([1, 1]);
    const inside = eight.steps[1]!.state;
    expect(inside).toMatchObject({ dice: [3, 3, 2, 4, 4, 3], pot: 1500, hot: 1, rollNo: 2, phase: 'pick', cur: { seed: 'tt-8', n: 12 } });
    expect(inside.locked.some(Boolean)).toBe(false);

    expect(play('tt-5', 'r b124 r b2345 r b245').state.scores).toEqual([1500, 600]);

    const two = play('tt-2', 'r', { target: 10_000, opening: 500 }).state;
    expect(two.dice).toEqual([2, 3, 3, 6, 3, 5]);
    expect(shortOf(two, [1, 2, 4, 5])).toBe(150);
    expect(why(two, move('b2356'))).toBe('Your first bank needs 500. 150 to go.');
    expect(() => game.apply(two, move('b2356'), 0)).toThrow(IllegalMoveError);
  });
});

describe('taking a turn', () => {
  it('keeps the input state as it was', () => {
    const s = deepFreeze(play('tt-8', 'r').state);
    expect(() => game.apply(s, move('r123456'), 0)).not.toThrow();
    expect(() => game.apply(s, move('b'), 0)).toThrow(IllegalMoveError);
  });

  it('never joins a new die to one kept from an earlier roll', () => {
    const s = tray('[5] 5 5 2 3 4', { pot: 50 });
    const { events } = game.apply(s, move('b23'), 0);
    expect(events).toMatchObject([{ t: 'keep', points: 100, pot: 150 }, { t: 'bank', points: 150, total: 150 }]);
  });

  it('offers a bank and six fresh dice when all six score, and carries the basket over', () => {
    const s = tray('[1] [5] 2 2 2 5', { pot: 150 });
    const all = [2, 3, 4, 5];
    expect(diceAfter(s, all)).toBe(6);
    expect(game.legalMoves(s, 0)).toEqual(expect.arrayContaining([{ t: 'roll', keep: all }, { t: 'bank', keep: all }]));
    const rolled = game.apply(s, { t: 'roll', keep: all }, 0);
    expect(rolled.events.slice(0, 3)).toMatchObject([{ t: 'keep', pot: 400 }, { t: 'hot', pot: 400 }, { t: 'roll', kept: [false, false, false, false, false, false] }]);
    expect(rolled.state.tally.thrown[0][6]).toBe(1);
    expect(game.apply(s, { t: 'bank', keep: all }, 0).state.scores).toEqual([400, 0]);
  });

  it('starts the next turn with the old throw still on show, then throws all six', () => {
    const after = play('tt-5', 'r b124').state;
    expect(after).toMatchObject({ phase: 'roll', turn: 1, pot: 0 });
    expect(after.locked.filter(Boolean)).toHaveLength(3);
    expect(game.legalMoves(after, 1)).toEqual([{ t: 'roll', keep: [] }]);
    expect(game.legalMoves(after, 0)).toEqual([]);
    expect(game.apply(after, move('r'), 1).events[0]).toMatchObject({ t: 'roll', kept: [false, false, false, false, false, false] });
  });

  it('gives exactly the moves that pass the check', () => {
    for (const s of [tray('4 4 1 4 5 2'), tray('1 2 3 4 5 6'), tray('[1] 5 5 5 [5] 2', { pot: 150 }), tray('1 1 5 5 3 3', { final: 1, scores: [100, 1300] })]) {
      const legal = new Set(game.legalMoves(s, 0).map((m) => game.encode!(m)));
      expect(legal.size).toBeLessThanOrEqual(126);
      for (let mask = 0; mask < 64; mask++) {
        const keep = [0, 1, 2, 3, 4, 5].filter((i) => mask & (1 << i));
        for (const t of ['roll', 'bank'] as const) expect(whyNot(s, { t, keep }, 0) === null).toBe(legal.has(game.encode!({ t, keep })));
      }
    }
  });

  it('reveals only by rolling, forces nothing and hides nothing', () => {
    const s = tray('1 5 2 2 3 4');
    expect(game.reveals!(s, move('r1'))).toBe(true);
    expect(game.reveals!(s, move('b1'))).toBe(false);
    expect(game.forced).toBeUndefined();
    expect(game.viewFor).toBeUndefined();
  });

  it('writes moves briefly and reads them back', () => {
    for (const code of ['r', 'r135', 'b2', 'b123456']) expect(game.encode!(move(code))).toBe(code);
    expect(move('r135')).toEqual({ t: 'roll', keep: [0, 2, 4] });
    for (const bad of ['', 'x1', 'r7', 'r31', 'r11', 'b0', '{}']) expect(() => game.decode!(bad)).toThrow();
  });
});

describe('the last turn and other endings', () => {
  const near = (patch: Partial<TenState>): TenState => tray('[1] 1 5 3 4 6', { pot: 100, final: 1, scores: [4900, 5150], opened: [true, true], ...patch });

  it('gives the other seat exactly one turn once the target is reached', () => {
    const s = tray('1 1 1 2 3 4', { scores: [4000, 4700], opened: [true, true] });
    const { state, events } = game.apply(s, move('b123'), 0);
    expect(events.at(-1)).toEqual({ t: 'last', seat: 1, toBeat: 5000, target: 5000 });
    expect(state).toMatchObject({ final: 0, turn: 1, phase: 'roll', over: null });
  });

  it('refuses a bank that would still trail', () => {
    expect(bankFloor(near({}), 0)).toBe(250);
    expect(canBank(near({}), [1])).toBe(false);
    expect(why(near({}), move('b2'))).toBe("That still leaves you 50 behind. It's the last turn, so roll on.");
    expect(game.legalMoves(near({}), 0)).toContainEqual(move('r2'));
  });

  it('draws at the floor', () => {
    const { state } = game.apply(near({}), move('b23'), 0);
    expect(state).toMatchObject({ phase: 'over', scores: [5150, 5150], over: { kind: 'draw', reason: 'level' } });
    expect(game.legalMoves(state, 0)).toEqual([]);
    expect(whyNot(state, move('r'), 0)).toBe(WHY.over);
    expect(featsOf(state, [])).toEqual([]);
  });

  it('wins above it, without setting up yet another turn', () => {
    const { state, events } = game.apply(near({ pot: 700 }), move('b2'), 0);
    expect(events.map((e) => e.t)).toEqual(['keep', 'bank']);
    expect(state.over).toEqual({ kind: 'win', winner: 0, reason: 'target', margin: 550 });
  });

  it('a bust on the last turn leaves the win where it was', () => {
    for (let k = 0; ; k++) {
      const { state, events } = game.apply(near({ dice: [1, 1, 5, 1, 1, 6], locked: [true, true, false, true, true, true], cur: { seed: `wave-${k}`, n: 0 } }), move('r3'), 0);
      if (events.at(-1)!.t !== 'bust') { // six fresh dice: a bust takes a few seeds to find
        expect(k).toBeLessThan(500);
        continue;
      }
      expect(state).toMatchObject({ scores: [4900, 5150], over: { kind: 'win', winner: 1, reason: 'target', margin: 250 } });
      break;
    }
  });

  it('a Head Start of 500 does not skip the opening', () => {
    const headStart: HeadStart = { forSeat: 1, optionId: 'plus500' };
    const s = game.setup(LONG, { seed: 'h', n: 0 }, { firstSeat: 1, headStart });
    expect(s).toMatchObject({ scores: [0, 500], opened: [false, false], turn: 1, first: 1 });
    expect(bankFloor(s, 1)).toBe(500);
    expect(bankFloor({ ...s, opened: [false, true] }, 1)).toBe(0);
    expect(game.setup({} as TenRules, { seed: 'h', n: 0 }, { firstSeat: 0 }).rules).toEqual(CLASSIC);
  });

  it('stops after fifty turns each', () => {
    const at = (turns: [number, number], scores: [number, number]) => game.apply(tray('1 2 2 3 3 4', { turns, scores }), move('b1'), 0).state;
    expect(at([49, 50], [1000, 900]).over).toEqual({ kind: 'win', winner: 0, reason: 'fifty-turns', margin: 200 });
    expect(at([49, 50], [800, 900]).over).toEqual({ kind: 'draw', reason: 'level' });
    expect(at([49, 49], [800, 900])).toMatchObject({ over: null, turn: 1 });
    expect(at([49, 50], [4900, 900])).toMatchObject({ over: null, final: 0, turn: 1 }); // the target still earns its last turn
  });
});

describe('picking', () => {
  it('grows to the smallest set and shrinks to the best rest', () => {
    const s = tray('4 4 1 4 5 2');
    const fours = tapPick(s, [], 0);
    expect(fours).toEqual([0, 1, 3]);
    expect(tapPick(s, fours, 2)).toEqual([0, 1, 2, 3]);
    expect(tapPick(s, [0, 1, 2, 3], 1)).toEqual([2]);
    expect(tapPick(s, [2], 5)).toEqual([2]);
    const straight = tray('1 2 3 4 5 6');
    expect(tapPick(straight, [], 1)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(tapPick(straight, [], 0)).toEqual([0]);
  });

  it('takes everything worth taking', () => {
    expect(bestPick(tray('4 4 1 4 5 2'))).toEqual([0, 1, 2, 3, 4]);
    expect(bestPick(tray('2 2 2 2 3 3'))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(bestPick(tray('[1] 5 2 3 3 4'))).toEqual([1]);
  });

  it('is always empty or legal, over 2,000 random trays', () => {
    const roll = roller(3);
    for (let k = 0; k < 2000; k++) {
      const n = 1 + roll(6);
      const s = tray('1 1 1 1 1 1', { dice: Array.from({ length: 6 }, () => 1 + roll(6)), locked: Array.from({ length: 6 }, (_, i) => i >= n) });
      const legal = new Set(validPicks(s).map((p) => p.keep.join()));
      const best = bestPick(s);
      expect(best.length === 0 || legal.has(best.join())).toBe(true);
      expect(best.length === 0).toBe(legal.size === 0);
      let pick: number[] = [];
      for (let t = 0; t < 5; t++) {
        const i = roll(n);
        const was = pick.includes(i);
        const next = tapPick(s, pick, i);
        expect(next.length === 0 || legal.has(next.join())).toBe(true);
        if (was) expect(next).not.toContain(i);
        else if (canScore(s, i)) expect([...pick, i].every((j) => next.includes(j))).toBe(true);
        else expect(next).toEqual(pick);
        pick = next;
      }
    }
  });

  it('counts the dice of the next roll', () => {
    const s = tray('[1] 5 5 3 6 2');
    expect(diceAfter(s, [])).toBe(5);
    expect(diceAfter(s, [1, 2])).toBe(3);
    expect(diceAfter({ ...s, phase: 'roll' }, [])).toBe(6);
  });
});

describe('words', () => {
  const line = (e: TenEvent): string => game.describe(e, NAMES);

  it('tells every event in one line', () => {
    expect(line({ t: 'keep', seat: 0, slots: [0, 1, 2], dice: [1, 5, 5], sets: [], points: 200, pot: 200 })).toBe('Sam set aside 1, 5 and 5 for 200.');
    expect(line({ t: 'keep', seat: 1, slots: [0], dice: [5], sets: [], points: 50, pot: 200 })).toBe('Robin set aside a 5 for 50.');
    expect(line({ t: 'hot', seat: 0, pot: 1500 })).toBe('All six scored. Sam gets fresh dice, 1,500 in the basket.');
    expect(line({ t: 'roll', seat: 0, dice: [1, 2, 6, 2, 5, 5], kept: [true, false, false, false, true, true] })).toBe('Sam rolled 2, 6 and 2.');
    expect(line({ t: 'bust', seat: 0, lost: 450 })).toBe("A wave took 450 from Sam's basket.");
    expect(line({ t: 'bust', seat: 0, lost: 0 })).toBe('Nothing in that one for Sam.');
    expect(line({ t: 'bank', seat: 0, points: 650, total: 1350 })).toBe('Sam banked 650. That makes 1,350.');
    expect(line({ t: 'last', seat: 1, toBeat: 5150, target: 5000 })).toBe('Sam is past 5,000. One last turn for Robin, with 5,150 to beat.');
  });

  it('explains every refusal', () => {
    const s = tray('[1] 1 3 4 4 6', { pot: 100 });
    expect(why(s, move('r'))).toBe('Set aside at least one die that scores first.');
    expect(why(s, move('b'))).toBe('Set aside at least one die that scores first.');
    expect(why(s, move('r3'))).toBe("A lone 3 doesn't score. It needs two more 3s from this roll.");
    expect(whyDie(s, 3)).toBe("Two 4s don't score yet. A third from this roll would.");
    expect(why(s, move('b23'))).toBe("One of those isn't scoring. Every die you set aside has to count.");
    expect(why(s, move('b12'))).toBe("That one's already in the basket.");
    expect(whyDie(s, 0)).toBe("That one's already in the basket.");
    expect(whyDie(s, 1)).toBeNull();
    const start = game.setup(CLASSIC, { seed: 'w', n: 0 }, { firstSeat: 0 });
    expect(why(start, move('b'))).toBe("Roll first. The basket's empty.");
    expect(whyDie(start, 0)).toBe("Roll first. The basket's empty.");
    expect(why(start, move('r'))).toBeNull();
    expect(why(start, move('r'), 1)).toBe(WHY.notYou);
    expect(why(tray('5 5 5 2 3 4', { rules: LONG }), move('b1'))).toBe('Your first bank needs 500. 450 to go.');
    for (const keep of [[1, 1], [2, 1], [6], [0.5], 'no']) expect(whyNot(s, { t: 'roll', keep } as TenMove, 0)).toBe(WHY.combination);
  });

  it('prints numbers the same on every phone', () => {
    expect([0, 50, 999, 1000, 12_345, 1_234_567].map(fmt)).toEqual(['0', '50', '999', '1,000', '12,345', '1,234,567']);
  });

  it('speaks of the basket and the sea', () => {
    expect(BASKET.sea(3, 28)).toBe('Rough 28%');
    expect(BASKET.sea(3, null)).toBe('Rough');
    expect(BASKET.aloud(200, 3, false, 28)).toBe('Basket 200. Three dice left, rough, 28 percent.');
    expect(BASKET.sets(['three 5s'], 500)).toBe('Three 5s: 500');
    expect(ACTIONS.roll(1, false)).toBe('Roll 1 die');
    expect(ACTIONS.roll(6, true)).toBe('Roll 6 fresh dice');
    expect(STATUS.bust(450, 1)).toBe('The sea fancied that basket. 450 gone.');
  });

  it('keeps every page and label within its room, and the tone at the table', () => {
    expect(PAGES).toHaveLength(5);
    for (const page of PAGES) {
      expect(page.title.length).toBeLessThanOrEqual(32);
      expect(page.body.length).toBeLessThanOrEqual(320);
    }
    const samples = [0, 1, 2].flatMap((n) => [STATUS.banked(650, n, true), STATUS.bust(450, n), STATUS.bustEmpty(n), STATUS.hot(n)]);
    const all = JSON.stringify([PAGES, PRESETS, HEAD_START, COACH, DEMO, LUCK, FEATS, WHY, STATUS, samples]);
    expect(all).not.toMatch(/\b(bets?|wagers?|gambl\w*|odds-on|unlucky|greedy|loser|fail\w*)\b/i);
    expect(new Set(samples).size).toBe(samples.length);
  });
});

describe('playback', () => {
  it('ends every commit on the picture of its state', () => {
    const games = ['tt-3', 'tt-5', 'tt-8', 'film-1', 'film-2', 'film-3'];
    for (const seed of games) {
      const roll = roller(seed.length + seed.charCodeAt(3));
      let s = game.setup({ ...CLASSIC, target: 2500 }, { seed, n: 0 }, { firstSeat: 0 });
      for (let n = 0; n < 300 && !s.over; n++) {
        const legal = game.legalMoves(s, s.turn);
        const { state, events } = game.apply(s, legal[roll(legal.length)]!, s.turn);
        expect(events.reduce(applyEvent, frameOf(s))).toEqual(frameOf(state));
        s = state;
      }
    }
  });
});

describe('after the match', () => {
  const finished = (patch: Partial<TenState>): TenState =>
    ({ ...tray('1 1 1 1 1 1'), phase: 'over', final: 0, over: { kind: 'win', winner: 0, reason: 'target', margin: 100 }, turns: [4, 4], ...patch });
  const tally = (patch: Partial<TenState['tally']>): TenState['tally'] => ({ ...tray('1 1 1 1 1 1').tally, ...patch });

  it('lists feats, the winner first', () => {
    const final = finished({
      final: 0, over: { kind: 'win', winner: 1, reason: 'target', margin: 50 }, turns: [6, 6], tally: tally({ best: [2000, 2500], topHot: [2, 1], busts: [0, 1] }),
    });
    const six: TenEvent = { t: 'keep', seat: 0, slots: [0, 1, 2, 3, 4, 5], dice: [2, 2, 2, 2, 2, 2], sets: [{ k: 'six', face: 2, points: 3000 }], points: 3000, pot: 3000 };
    const turns: TurnRecord<TenMove, TenEvent>[] = [{ n: 1, seat: 0, by: 'x', move: { t: 'roll', keep: [] }, events: [six], at: 0 }];
    expect(featsOf(final, turns).map((f) => [f.id, f.seat, f.feed])).toEqual([
      ['last-wave', 1, true], ['big-basket', 1, true], ['six-kind', 0, true], ['big-basket', 0, true], ['double-hot', 0, false], ['dry-paws', 0, false],
    ]);
    expect(featsOf(final, turns)[1]!.line).toBe('banked 2,500 in one turn');
    expect(featsOf({ ...final, over: null }, turns)).toEqual([]);
    expect(featsOf(finished({ final: null, over: { kind: 'win', winner: 0, reason: 'fifty-turns', margin: 50 }, tally: tally({ busts: [1, 1] }) }), [])).toEqual([]);
  });

  it('adds up four lines', () => {
    expect(scoreLines(finished({ tally: tally({ best: [650, 700], hots: [1, 0], busts: [2, 3] }) }))).toEqual([
      { label: 'Turns taken', values: [4, 4] }, { label: 'Best turn', values: [650, 700] }, { label: 'Hot dice', values: [1, 0] }, { label: 'Busts', values: [2, 3] },
    ]);
  });

  it('sets the busts beside what the odds promise', () => {
    const final = finished({ tally: tally({ thrown: [[0, 3, 0, 0, 0, 0, 3], [0, 0, 0, 0, 0, 0, 4]], busts: [2, 0] }) });
    expect(luckOf(final)).toEqual({
      headline: LUCK.straight,
      lines: [{ label: 'Rolls', values: ['6', '4'] }, { label: 'Busts', values: ['2', '0'] }, { label: 'Busts by the odds', values: ['2.1', '0.1'] }],
    });
    expect(luckOf(finished({ tally: tally({ thrown: [[0, 0, 0, 0, 0, 0, 5], [0, 0, 0, 0, 0, 0, 4]] }) }))).toBeNull();
  });

  it.each([
    [1.5, 0, LUCK.choosy], [0, 1.5, LUCK.choosy], [0.75, 0.75, LUCK.choppy], [1.4, 0.1, LUCK.choppy], [-0.75, -0.75, LUCK.calm], [0.7, 0.7, LUCK.straight],
    [-0.7, -0.7, LUCK.straight], [0, 0, LUCK.straight],
  ])('%d and %d busts above the odds', (d0, d1, headline) => {
    expect(luckHeadline(d0, d1)).toBe(headline);
  });
});

describe('random games', () => {
  it.each([['Classic', CLASSIC], ['To 2,500', { ...CLASSIC, target: 2500 }], ['the long one with options', LONG]] as const)('%s always ends', (_name, rules) => {
    const report = fuzzSelfPlay(game, {
      games: 400, rules, seed: 'fuzz', maxCommits: 2000,
      invariant(s) {
        for (const n of [...s.scores, s.pot]) if (n < 0 || n % 50 !== 0) throw new Error(`odd points: ${n}`);
        if (s.over && s.over.kind === 'win' && s.scores[s.over.winner] <= s.scores[otherSeat(s.over.winner)]) throw new Error('the lower score won');
      },
    });
    expect(report.finished).toBe(400);
    expect(report.longest).toBeLessThan(700);
  }, 120_000);
});
