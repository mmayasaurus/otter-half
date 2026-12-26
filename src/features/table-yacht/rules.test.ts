import { describe, expect, it } from 'vitest';
import { IllegalMoveError, fuzzSelfPlay, otherSeat, replay } from '@/kits/table-core-kit';
import type { Seat, TableGame, TaggedMove } from '@/kits/table-core-kit';
import { BOX_NAMES, WHY } from './content';
import { D1, GOLDEN_SEED, L1, T1, alternate, movesOf } from './golden';
import { BONUS_AT, BOXES, FIVE, FOUR, HOUSE, LONG, SHORT, THREE, bonus, cardTotal, maxLeft, points, upper } from './points';
import type { Box } from './points';
import { REROLLS, after, cardOf, emptyHand, game, openBoxes, totalOf } from './rules';
import type { Hand, YachtEvent, YachtMove, YachtRules, YachtState } from './rules';

const CLASSIC: YachtRules = { card: 'full', play: 'duel' };
const LOWER: YachtRules = { card: 'lower', play: 'duel' };
const DUET: YachtRules = { card: 'full', play: 'duet' };
const fresh = (rules: Partial<YachtRules> = CLASSIC, first: Seat = 0): YachtState => game.setup(rules as YachtRules, { seed: 's', n: 0 }, { firstSeat: first });
const hand = (dice: string, rolls: Hand['rolls'], kept = '00000'): Hand => ({ dice: [...dice].map(Number), rolls, kept });
const digits = (n: string): number[] => [...n].map(Number);
const freeze = <T>(x: T): T => {
  if (typeof x === 'object' && x !== null) Object.values(Object.freeze(x)).forEach(freeze);
  return x;
};
const refusal = (s: YachtState, m: unknown, seat: Seat): string | null => {
  try {
    game.apply(s, m as YachtMove, seat);
    return null;
  } catch (err) {
    expect(err).toBeInstanceOf(IllegalMoveError);
    return (err as IllegalMoveError).reason;
  }
};

describe('points', () => {
  it.each([
    ['11111', [5, 0, 0, 0, 0, 0, 5, 5, 0, 0, 0, 50, 5]],
    ['66655', [0, 0, 0, 0, 10, 18, 28, 0, 25, 0, 0, 0, 28]],
    ['22244', [0, 6, 0, 8, 0, 0, 14, 0, 25, 0, 0, 0, 14]],
    ['22225', [0, 8, 0, 0, 5, 0, 13, 13, 0, 0, 0, 0, 13]],
    ['34561', [1, 0, 3, 4, 5, 6, 0, 0, 0, 30, 0, 0, 19]],
    ['12346', [1, 2, 3, 4, 0, 6, 0, 0, 0, 30, 0, 0, 16]],
    ['33456', [0, 0, 6, 4, 5, 6, 0, 0, 0, 30, 0, 0, 21]],
    ['11234', [2, 2, 3, 4, 0, 0, 0, 0, 0, 30, 0, 0, 11]],
    ['12345', [1, 2, 3, 4, 5, 0, 0, 0, 0, 30, 40, 0, 15]],
    ['23456', [0, 2, 3, 4, 5, 6, 0, 0, 0, 30, 40, 0, 20]],
    ['12356', [1, 2, 3, 0, 5, 6, 0, 0, 0, 0, 0, 0, 17]],
    ['65465', [0, 0, 0, 4, 10, 12, 0, 0, 0, 0, 0, 0, 26]],
  ] as [string, number[]][])('%s', (dice, expected) => {
    expect(BOXES.map((b) => points(digits(dice), b))).toEqual(expected);
  });

  it('holds together over all 7,776 throws', () => {
    const known = new Map<string, string>();
    const wrong: string[] = [];
    for (let n = 0; n < 6 ** 5; n++) {
      const dice = [0, 1, 2, 3, 4].map((i) => (Math.floor(n / 6 ** i) % 6) + 1);
      const all = BOXES.map((b) => points(dice, b));
      const key = [...dice].sort().join('');
      if ((known.get(key) ?? all.join()) !== all.join()) wrong.push(`${dice} depends on the order`);
      known.set(key, all.join());
      if (all[LONG] && !all[SHORT]) wrong.push(`${dice} long but not short`);
      if ((all[FIVE] && !all[FOUR]) || (all[FOUR] && !all[THREE])) wrong.push(`${dice} alike`);
      if (all[HOUSE] && all[FIVE]) wrong.push(`${dice} house and five`);
    }
    expect(wrong).toEqual([]);
    expect(known.size).toBe(252);
  });

  it('pays the bonus at 63 and not at 62', () => {
    const card = (six: number): (number | null)[] => [3, 6, 9, 12, 15, six, null, null, null, null, null, null, null];
    expect([upper(card(18)), bonus(card(18)), cardTotal(card(18))]).toEqual([BONUS_AT, 35, 98]);
    expect([upper(card(17)), bonus(card(17)), cardTotal(card(17))]).toEqual([62, 0, 62]);
  });

  it('knows the most a card can still bring', () => {
    expect(maxLeft(fresh().cards[0]!, BOXES)).toBe(375);
    expect(maxLeft(fresh(LOWER).cards[0]!, openBoxes(fresh(LOWER), 0))).toBe(235);
    const hopeless = BOXES.map((b) => (b === 5 ? null : 0));
    expect(maxLeft(hopeless, [5])).toBe(30);
  });
});

describe('setup', () => {
  it('fills in missing rules and starts both seats on their own stream', () => {
    const s = fresh({}, 1);
    expect(s).toMatchObject({ v: 1, card: 'full', play: 'duel', pace: 'free', first: 1, extra: [0, 0], log: [] });
    expect(s.cur[0].seed).not.toBe(s.cur[1].seed);
    expect(s.cards.map((c) => c.length)).toEqual([13, 13]);
    expect(fresh(DUET).cards).toHaveLength(1);
  });

  it('adds a Head Start in a Duel only, outside the bonus', () => {
    const at = (rules: YachtRules): YachtState => game.setup(rules, { seed: 's', n: 0 }, { firstSeat: 0, headStart: { forSeat: 1, optionId: 'plus-20' } });
    expect(at(CLASSIC).extra).toEqual([0, 20]);
    expect(game.scores!(at(CLASSIC))).toEqual([0, 20]);
    expect(upper(cardOf(at(CLASSIC), 1))).toBe(0);
    expect(at(DUET).extra).toEqual([0, 0]);
  });
});

describe('golden games', () => {
  const dealt = (seat: Seat): string => {
    let cur = game.setup(CLASSIC, { seed: GOLDEN_SEED, n: 0 }, { firstSeat: 0 });
    const out: string[] = [];
    for (let i = 0; i < 2; i++) {
      for (const keep of ['00000', '00000', ...(i === 0 ? ['00000'] : [])]) {
        cur = game.apply(cur, { t: 'roll', keep }, seat).state;
        out.push(cur.hands[seat].dice.join(''));
      }
      cur = game.apply(cur, { t: 'score', box: (i + 5) as Box }, seat).state;
    }
    return out.join(' ');
  };
  it('deals the written streams', () => {
    expect(dealt(0)).toBe('26126 55133 65122 23166 14131');
    expect(dealt(1)).toBe('53163 23361 66656 14526 51441');
  });

  it('D1, a Classic Duel', () => {
    const moves = alternate(D1);
    expect(moves).toHaveLength(99);
    const s = replay(game, CLASSIC, GOLDEN_SEED, 0, moves);
    expect(s.cards).toEqual([[1, 6, 6, 8, 10, 12, 25, 0, 25, 30, 40, 0, 25], [4, 4, 12, 12, 20, 18, 17, 28, 25, 30, 40, 0, 24]]);
    expect(s.log.filter(([seat]) => seat === 0).map((e) => e[2])).toEqual([56536, 32122, 66231, 23142, 36443, 54264, 35355, 65635, 53642, 56614, 65345, 16666, 13336]);
    expect(s.log.filter(([seat]) => seat === 1).map((e) => e[2])).toEqual([63333, 66664, 56252, 44452, 43424, 11441, 25555, 22431, 16466, 11112, 54326, 46554, 44666]);
    expect(game.scores!(s)).toEqual([188, 269]);
    expect(game.outcome(s)).toEqual({ kind: 'win', winner: 1, reason: 'points', margin: 81, value: 269 });
    expect(s.cur.map((c) => c.n)).toEqual([134, 114]);
    expect(JSON.stringify(s).length).toBeLessThan(1100);
  });

  it('D1 lands the bonus on turn nine, once', () => {
    let s = game.setup(CLASSIC, { seed: GOLDEN_SEED, n: 0 }, { firstSeat: 0 });
    const landed: YachtEvent[] = [];
    for (const { seat, move } of alternate(D1)) {
      const step = game.apply(s, move, seat);
      s = step.state;
      landed.push(...step.events.filter((e) => e.t === 'score' && e.bonus));
    }
    expect(landed).toEqual([{ t: 'score', seat: 1, box: 5, dice: [1, 6, 4, 6, 6], points: 18, bonus: true }]);
  });

  it('D1 with a Head Start for seat 0', () => {
    expect(game.scores!(replay(game, CLASSIC, GOLDEN_SEED, 0, alternate(D1), { forSeat: 0, optionId: 'plus-20' }))).toEqual([208, 269]);
  });

  it('D1 comes out the same in any order the partners play it', () => {
    const steady = replay(game, CLASSIC, GOLDEN_SEED, 0, alternate(D1));
    const queue = [0, 1].map((seat) => D1[seat as Seat].flatMap((turn) => movesOf(seat as Seat, turn)));
    let noise = 7;
    const next = (): number => (noise = (noise * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 50; i++) {
      const left = queue.map((q) => [...q]);
      const mixed: TaggedMove<YachtMove>[] = [];
      while (left[0]!.length + left[1]!.length > 0) {
        const pick = left[0]!.length === 0 ? 1 : left[1]!.length === 0 ? 0 : next() < 0.5 ? 0 : 1;
        mixed.push(left[pick]!.shift()!);
      }
      const s = replay(game, CLASSIC, GOLDEN_SEED, 0, mixed);
      expect([s.cards, s.cur, game.scores!(s)]).toEqual([steady.cards, steady.cur, game.scores!(steady)]);
    }
  });

  it('L1, a Lower Deck Duel', () => {
    const moves = alternate(L1);
    expect(moves).toHaveLength(55);
    const s = replay(game, LOWER, GOLDEN_SEED, 0, moves);
    expect(s.cards.map((c) => c.slice(6))).toEqual([[25, 0, 0, 30, 0, 0, 25], [18, 28, 25, 30, 0, 0, 21]]);
    expect(game.scores!(s)).toEqual([80, 122]);
    expect(game.outcome(s)).toMatchObject({ kind: 'win', winner: 1 });
  });

  it('T1, a Duet', () => {
    const moves = T1.flatMap((turn, i) => movesOf(i % 2 === 0 ? 1 : 0, turn));
    expect(moves).toHaveLength(51);
    const s = replay(game, DUET, GOLDEN_SEED, 1, moves);
    expect(s.cards).toEqual([[0, 6, 12, 12, 15, 12, 17, 28, 0, 30, 40, 0, 25]]);
    expect(game.scores!(s)).toEqual([197, 197]);
    expect(game.outcome(s)).toEqual({ kind: 'together', reason: 'points', score: 197, tier: 0 });
  });
});

describe('whose move it is', () => {
  const play = (s: YachtState, seat: Seat): YachtState => {
    const rolled = game.apply(s, { t: 'roll', keep: '00000' }, seat).state;
    return game.apply(rolled, { t: 'score', box: openBoxes(rolled, seat)[0]! }, seat).state;
  };

  it('Duel at your own pace: both, then whoever is left, then nobody', () => {
    for (const early of [0, 1] as const) {
      let s = fresh();
      for (let i = 0; i < 13; i++) {
        expect(game.toMove(s)).toBe('both');
        s = play(s, early);
      }
      expect(game.outcome(s)).toBeNull();
      for (let i = 0; i < 13; i++) {
        expect(game.toMove(s)).toBe(otherSeat(early));
        s = play(s, otherSeat(early));
      }
      expect(game.toMove(s)).toBeNull();
      expect(game.outcome(s)).not.toBeNull();
    }
  });

  it('taking turns: whoever has fewer, and the first seat when level', () => {
    for (const first of [0, 1] as const) {
      let s = game.apply(fresh(CLASSIC, first), { t: 'turns' }, 0).state;
      for (let i = 0; i < 26; i++) {
        const turn = i % 2 === 0 ? first : otherSeat(first);
        expect(game.toMove(s)).toBe(turn);
        s = play(s, turn);
      }
      expect(game.toMove(s)).toBeNull();
    }
  });

  it('agreeing on turns late lets the one behind catch up first', () => {
    const ahead = play(play(fresh(CLASSIC, 0), 0), 0);
    let s = game.apply(ahead, { t: 'turns' }, 1).state;
    expect(game.toMove(s)).toBe(1);
    s = play(play(s, 1), 1);
    expect(game.toMove(s)).toBe(0);
  });

  it('Duet: turn about on one card', () => {
    let s = fresh(DUET, 1);
    for (let i = 0; i < 13; i++) {
      const turn = i % 2 === 0 ? 1 : 0;
      expect(game.toMove(s)).toBe(turn);
      s = play(s, turn);
    }
    expect(game.toMove(s)).toBeNull();
  });
});

describe('moves', () => {
  it('offers exactly the moves there are', () => {
    const count = (s: YachtState, seat: Seat = 0): number => game.legalMoves(s, seat).length;
    expect(count(fresh())).toBe(2);
    expect(count(fresh(DUET))).toBe(1);
    expect(count(fresh(DUET), 1)).toBe(0);
    const turns = game.apply(fresh(), { t: 'turns' }, 1).state;
    expect([count(turns), count(turns, 1)]).toEqual([1, 0]);
    const one: YachtState = { ...fresh(), hands: [hand('66655', 1), emptyHand()] };
    expect(game.legalMoves(one, 0).slice(0, 2)).toEqual([{ t: 'roll', keep: '00000' }, { t: 'roll', keep: '00001' }]);
    expect(count(one)).toBe(31 + 13);
    expect(count({ ...one, hands: [hand('66655', 2), emptyHand()], cards: [[3, ...one.cards[0]!.slice(1)], one.cards[1]!] })).toBe(31 + 12);
    expect(game.legalMoves({ ...one, hands: [hand('66655', 3), emptyHand()] }, 0)).toEqual(BOXES.map((box) => ({ t: 'score', box })));
    expect(count({ ...fresh(LOWER), hands: [hand('66655', 3), emptyHand()] })).toBe(7);
  });

  it('refuses everything else with a friendly line, and explains the same one', () => {
    const at = (dice: string, rolls: Hand['rolls'], patch: Partial<YachtState> = {}): YachtState => ({ ...fresh(), hands: [hand(dice, rolls), emptyHand()], ...patch });
    const filled = fresh().cards.map((c) => c.map((_, b) => (b === 3 ? 12 : null)));
    const full = [BOXES.map(() => 0), BOXES.map(() => null)];
    const turns = game.apply(fresh(), { t: 'turns' }, 0).state;
    const table: [YachtState, unknown, string][] = [
      [fresh(), { t: 'roll', keep: '10000' }, WHY.nothingKept],
      [at('66655', 1), { t: 'roll', keep: '11111' }, WHY.allKept],
      [at('66655', 3), { t: 'roll', keep: '11100' }, WHY.noRolls],
      [fresh(), { t: 'score', box: 3 }, WHY.rollFirst],
      [at('66655', 1, { cards: filled }), { t: 'score', box: 3 }, WHY.filled],
      [at('66655', 1, { card: 'lower' }), { t: 'score', box: 3 }, WHY.lowerOnly],
      [at('66655', 1), { t: 'turns' }, WHY.turns],
      [turns, { t: 'turns' }, WHY.turns],
      [fresh(DUET), { t: 'turns' }, WHY.turns],
      [{ ...fresh(), cards: full }, { t: 'roll', keep: '00000' }, WHY.cardFull],
      [{ ...turns, first: 1 }, { t: 'roll', keep: '00000' }, WHY.notYou],
      [at('66655', 1), { t: 'roll', keep: '111' }, WHY.odd],
      [at('66655', 1), { t: 'score', box: 13 }, WHY.odd],
      [at('66655', 1), null, WHY.odd],
      [at('66655', 1), { t: 'score', box: 3 }, null as unknown as string],
    ];
    for (const [s, m, line] of table) {
      if (line !== null) expect(refusal(s, m, 0)).toBe(line);
      expect(game.explainIllegal!(s, m, 0)).toBe(line);
    }
  });

  it('rolls only the loose dice, left to right, and never touches the other seat', () => {
    const s = freeze({ ...fresh(), hands: [hand('66655', 1), hand('12345', 2)] as [Hand, Hand] });
    const { state, events } = game.apply(s, { t: 'roll', keep: '10100' }, 0);
    expect([state.hands[0].dice[0], state.hands[0].dice[2]]).toEqual([6, 6]);
    expect(state.hands[0]).toMatchObject({ rolls: 2, kept: '10100' });
    expect(state.cur[0].n).toBeGreaterThan(s.cur[0].n);
    expect([state.hands[1], state.cur[1], state.cards]).toEqual([s.hands[1], s.cur[1], s.cards]);
    expect(events).toEqual([{ t: 'roll', seat: 0, dice: state.hands[0].dice, kept: [true, false, true, false, false] }]);
    expect(game.apply(freeze(fresh()), { t: 'roll', keep: '00000' }, 0).events[0]).not.toHaveProperty('kept');
  });

  it('gives the same fresh values whatever is held', () => {
    const s: YachtState = { ...fresh(), hands: [hand('66655', 1), emptyHand()] };
    const all = game.apply(s, { t: 'roll', keep: '00000' }, 0).state.hands[0].dice;
    for (const keep of REROLLS) {
      const dice = game.apply(s, { t: 'roll', keep }, 0).state.hands[0].dice;
      expect(dice.filter((_, i) => keep[i] === '0')).toEqual(all.slice(0, [...keep].filter((c) => c === '0').length));
    }
  });

  it('turns changes the pace and nothing else', () => {
    for (const seat of [0, 1] as const) {
      const s = freeze(fresh());
      const { state, events } = game.apply(s, { t: 'turns' }, seat);
      expect(state).toEqual({ ...s, pace: 'turns' });
      expect(events).toEqual([{ t: 'turns', seat }]);
    }
  });

  it('writes and reads every move', () => {
    const all: YachtMove[] = [...REROLLS, '11111'].map((keep): YachtMove => ({ t: 'roll', keep }));
    all.push(...BOXES.map((box): YachtMove => ({ t: 'score', box })), { t: 'turns' });
    for (const m of all) expect(game.decode!(game.encode!(m))).toEqual(m);
    expect([game.encode!({ t: 'roll', keep: '01101' }), game.encode!({ t: 'score', box: 12 }), game.encode!({ t: 'turns' })]).toEqual(['r01101', 's12', 't']);
    for (const bad of ['', 'r0110', 'r11112', 's13', 'x']) expect(() => game.decode!(bad)).toThrow();
  });

  it('reveals something only when it rolls', () => {
    const s = fresh();
    expect([game.reveals!(s, { t: 'roll', keep: '00000' }), game.reveals!(s, { t: 'score', box: 1 }), game.reveals!(s, { t: 'turns' })]).toEqual([true, false, false]);
    expect(game.forced).toBeUndefined();
  });

  it('describes every event', () => {
    const names: [string, string] = ['Sam', 'Robin'];
    const say = (e: YachtEvent): string => game.describe(e, names);
    expect(say({ t: 'roll', seat: 0, dice: [6, 6, 4, 1, 5], kept: [true, true, false, false, false] })).toBe('Sam kept 6 and 6, and rolled 4, 1 and 5.');
    expect(say({ t: 'score', seat: 0, box: 8, dice: [6, 6, 6, 5, 5], points: 25 })).toBe('Sam put 25 in Full house.');
    expect(say({ t: 'score', seat: 0, box: 10, dice: [6, 6, 6, 5, 5], points: 0 })).toBe('Sam gave up Long run.');
    expect(say({ t: 'score', seat: 0, box: 5, dice: [6, 6, 6, 6, 5], points: 24, bonus: true })).toBe('Sam put 24 in Sixes and landed the bonus.');
    expect(say({ t: 'full', seat: 1, total: 188 })).toBe("Robin's card is full: 188.");
    expect(say({ t: 'full', seat: 1, total: 197, shared: true })).toBe('The card is full: 197.');
    expect(game.describe({ t: 'turns', seat: 1 }, ['Sam', 'The Tide'])).toBe('The Tide suggests taking turns, one each.');
    expect(BOX_NAMES).toHaveLength(13);
  });
});

describe('random play', () => {
  const invariant = (s: YachtState): void => {
    if (s.cards.flat().filter((v) => v !== null).length !== s.log.length) throw new Error('a drawer without an entry');
    for (const seat of [0, 1] as const) {
      const own = s.log.filter(([who]) => s.play === 'duet' || who === seat).reduce((sum, e) => sum + e[3], 0);
      if (totalOf(s, seat) !== own + bonus(cardOf(s, seat)) + s.extra[seat]) throw new Error('a total that does not add up');
    }
  };
  const free: TableGame<YachtState, YachtMove, YachtEvent, YachtRules> = { ...game, legalMoves: (s, seat) => game.legalMoves(s, seat).filter((m) => m.t !== 'turns') };
  it.each([
    ['Classic Duel', game, CLASSIC, 105], ['Classic at your own pace', free, CLASSIC, 105], ['Lower Deck', game, LOWER, 57], ['Duet', game, DUET, 52],
  ] as const)('%s keeps every law of the table', (_name, rules, options, maxCommits) => {
    expect(fuzzSelfPlay(rules, { games: 200, rules: options, seed: 'fuzz', maxCommits, invariant }).finished).toBe(200);
  }, 120_000);
});

describe('one commit, step by step', () => {
  it('every event of a match leads to the state the rules reached', () => {
    for (let g = 0; g < 6; g++) {
      let s = game.setup({ card: g % 2 ? 'lower' : 'full', play: g < 4 ? 'duel' : 'duet' }, { seed: `after-${g}`, n: 0 }, { firstSeat: 0 });
      for (let n = 0; n < 120 && !game.outcome(s); n++) {
        const seat = (game.legalMoves(s, 0).length > 0 && (n % 3 !== 0 || game.legalMoves(s, 1).length === 0) ? 0 : 1) as Seat;
        const moves = game.legalMoves(s, seat);
        const { state, events } = game.apply(s, moves[(n * 7) % moves.length]!, seat);
        const played = events.reduce(after, s);
        expect({ ...played, cur: null }).toEqual({ ...state, cur: null });
        s = state;
      }
    }
  });
});
