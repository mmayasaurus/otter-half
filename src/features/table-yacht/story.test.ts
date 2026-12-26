import { describe, expect, it } from 'vitest';
import { replay } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { THROWS, COACH } from './content';
import { D1, GOLDEN_SEED, alternate } from './golden';
import { BOXES } from './points';
import type { Box } from './points';
import { game } from './rules';
import type { Entry, YachtRules, YachtState } from './rules';
import { chase, coachLine, featsOf, mergeBest, moment, pace, scoreLines, throwLine, turnLine } from './story';

const CLASSIC: YachtRules = { card: 'full', play: 'duel' };
const NAMES: [string, string] = ['Sam', 'Robin'];
const fresh = (rules: YachtRules = CLASSIC): YachtState => game.setup(rules, { seed: 's', n: 0 }, { firstSeat: 0 });
/** Both cards from lists of `[box, dice, points]`, in turn order. */
const played = (a: [Box, number, number][], b: [Box, number, number][], patch: Partial<YachtState> = {}): YachtState => {
  const s = { ...fresh(), ...patch };
  const log: Entry[] = [];
  const cards = s.cards.map((c) => [...c]);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    ([a[i], b[i]] as const).forEach((e, seat) => {
      if (!e) return;
      log.push([seat as Seat, ...e]);
      cards[seat]![e[0]] = e[2];
    });
  }
  return { ...s, log, cards };
};
/** A full card worth `sum`, all of it in Anything (tests do not care that no dice could do that). */
const full = (sum: number): [Box, number, number][] => BOXES.map((b) => [b, 12356, b === 12 ? sum : 0]);

describe('chase', () => {
  const at = (mine: number, open: Box[]): string | null => {
    const s = played(full(mine).filter(([b]) => !open.includes(b)), full(214));
    return chase(s, 0, NAMES);
  };
  it('has a line for each of the four cases', () => {
    expect(at(220, [0])).toBe("You're past Robin's 214. The rest is gravy.");
    expect(at(214, [0])).toBe("Level with Robin's 214. Any point does it.");
    expect(at(178, [10])).toBe('Robin finished on 214. 37 more puts you in front.');
    expect(at(170, [10])).toBe('Robin finished on 214. See how close you can get.');
  });
  it('waits for a full card, and is quiet when taking turns', () => {
    expect(chase(played([], full(10).slice(1)), 0, NAMES)).toBeNull();
    expect(chase(played(full(10), full(10)), 0, NAMES)).toBeNull();
    expect(chase(played([], full(10), { pace: 'turns' }), 0, NAMES)).toBeNull();
  });
});

describe('pace', () => {
  const card = (...six: (number | null)[]): (number | null)[] => [...six, ...BOXES.slice(6).map(() => null)];
  it.each([
    [[null, null, null, null, null, null], 'on pace'],
    [[3, null, null, null, 15, null], 'on pace'],
    [[3, null, null, 16, null, null], '4 ahead'],
    [[0, null, 6, null, null, null], '6 short'],
    [[0, 0, 0, 0, null, null], 'out of reach'],
    [[3, 6, 9, 12, 15, 18], 'landed'],
    [[2, 6, 9, 12, 15, 18], 'out of reach'],
  ] as [(number | null)[], string][])('%j is %s', (six, word) => {
    expect(pace(card(...six)).word).toBe(word);
  });
});

describe('moment', () => {
  it('1: the same points in the same drawer on the same turn', () => {
    expect(moment(played([[0, 11235, 2], [3, 44412, 12]], [[1, 22345, 4], [3, 44435, 12]]), NAMES)).toBe('Turn 2: great minds. Both of you, Fours, 12.');
    expect(moment(played([[0, 23456, 0]], [[0, 23456, 0]]), NAMES)).toBeNull();
  });
  it('2: five alike', () => {
    expect(moment(played([[0, 11235, 2]], [[11, 44444, 50]]), NAMES)).toBe('Turn 1 was the one: five fours for Robin.');
  });
  it('3: a close one, and a dead heat', () => {
    expect(moment(played(full(100), full(109)), NAMES)).toBe('Nine points in it. One kinder die would have done.');
    expect(moment(played(full(100), full(101)), NAMES)).toBe('One point in it. One kinder die would have done.');
    const level = played(full(100), [[12, 12356, 100], ...full(100).slice(0, 12)]);
    expect(moment(level, NAMES)).toBe('Dead level. What are the odds?');
  });
  it('4: a bonus bigger than the margin, for the one who won', () => {
    const upper: [Box, number, number][] = [[0, 11123, 3], [1, 22213, 6], [2, 33312, 9], [3, 44412, 12], [4, 55512, 15], [5, 66612, 18]];
    const lower = (sum: number): [Box, number, number][] => BOXES.slice(6).map((b) => [b, 12356, b === 12 ? sum : 0]);
    expect(moment(played([...upper, ...lower(20)], full(90)), NAMES)).toBe("Sam's bonus made the difference.");
    // Robin still won, so Sam's bonus did not decide anything
    expect(moment(played([...upper, ...lower(20)], full(140)), NAMES)).toBe('Best drawer of the day: Anything, 140, on turn 13.');
  });
  it('5: the best drawer, the earliest of equals', () => {
    expect(moment(played([[0, 11235, 2], [10, 12345, 40]], [[10, 23456, 40]]), NAMES)).toBe('Best drawer of the day: Long run, 40, on turn 1.');
    expect(moment(fresh(), NAMES)).toBeNull();
  });
  it('is not fooled by a match that was called early', () => {
    expect(moment(played([[9, 12346, 30]], [[8, 22333, 25]]), NAMES)).toBe('Best drawer of the day: Short run, 30, on turn 1.');
  });
});

describe('a line for a throw', () => {
  const s = fresh();
  const say = (dice: string, rolls: number, before: string | null = null, at = s): string | null =>
    throwLine(at, 0, [...dice].map(Number), rolls, before === null ? null : [...before].map(Number))?.line ?? null;
  it('names what has just landed, once', () => {
    expect(say('66655', 1)).toBe(THROWS.house[0]);
    expect(say('66655', 2, '66654')).toBe(THROWS.house[0]);
    expect(say('66655', 2, '66655')).toBeNull();
    expect(say('12345', 1)).toBe(THROWS.long[0]);
    expect(say('12346', 1)).toBe(THROWS.short[0]);
    expect(say('44444', 2, '44446')).toBe(THROWS.five[0]);
    expect(say('66421', 1)).toBeNull();
  });
  it('says nothing about a drawer that is full', () => {
    expect(say('66655', 1, null, played([[8, 22333, 25]], []))).toBeNull();
  });
  it('sighs at an empty last roll, at most twice a card', () => {
    const only = (taken: [Box, number, number][]): YachtState => played([[12, 66654, 27], [6, 66654, 27], ...taken], []);
    expect(say('66421', 2, null, only([]))).toBeNull();
    expect(say('66421', 3, null, only([]))).toBe(THROWS.nothing[2]);
    expect(say('66421', 3, null, only([[0, 11235, 2], [1, 22461, 4]]))).toBeNull();
  });
  it('has four lines for every kind, short enough for one row', () => {
    for (const lines of Object.values(THROWS)) for (const line of lines) expect(line.length).toBeLessThanOrEqual(46);
  });
  it('counts turns', () => {
    expect([turnLine(s, 0), turnLine(played(full(1).slice(1), []), 0)]).toEqual(['Turn 1 of 13', 'Last one.']);
    expect(turnLine(fresh({ card: 'lower', play: 'duel' }), 1)).toBe('Turn 1 of 7');
  });
});

describe('the result', () => {
  const done = replay(game, CLASSIC, GOLDEN_SEED, 0, alternate(D1));
  it('adds up line by line', () => {
    expect(scoreLines(done).map((l) => l.values)).toEqual([[43, 70], [0, 35], [25, 45], [95, 95], [0, 0], [25, 24]]);
    expect(scoreLines({ ...done, extra: [20, 0] }).at(-1)).toEqual({ label: 'Head Start', values: [20, 0] });
    expect(scoreLines({ ...done, card: 'lower' }).map((l) => l.label)).toEqual(['Three and four alike', 'House and runs', 'Five alike', 'Anything']);
  });
  it('knows a feat, the winner first', () => {
    expect(featsOf(done)).toEqual([{ id: 'upper-bonus', line: 'Landed the upper bonus', seat: 1, feed: false }]);
    const big: [Box, number, number][] = [
      [0, 11112, 4], [1, 22221, 8], [2, 33331, 12], [3, 44441, 16], [4, 55551, 20], [5, 66661, 24], [6, 66655, 28], [7, 66665, 29],
      [8, 66655, 25], [9, 12346, 30], [10, 23456, 40], [11, 44444, 50], [12, 66665, 29],
    ];
    const feats = featsOf(played(full(10), big));
    expect(feats.map((f) => [f.id, f.line, f.seat, f.feed])).toEqual([
      ['five-alike', 'Five alike, with fours', 1, true], ['three-hundred', 'A 300-point card', 1, true], ['upper-bonus', 'Landed the upper bonus', 1, false],
    ]);
  });
  it('gives no feats for a card that was not finished', () => {
    expect(featsOf(played([[11, 44444, 50]], full(10)))).toEqual([]);
  });
});

describe('my best card', () => {
  const mine = (best: number): { best: number; at: number; matchId: string } => ({ best, at: 5, matchId: 'm' });
  it('rises only for a higher card, and keeps the other card size', () => {
    const first = mergeBest(undefined, 'full', mine(188))!;
    expect(first).toEqual({ v: 1, full: { ...mine(188), first: true } });
    expect(mergeBest(first, 'full', mine(188))).toBeNull();
    expect(mergeBest(first, 'full', mine(150))).toBeNull();
    expect(mergeBest(first, 'full', mine(200))).toEqual({ v: 1, full: mine(200) });
    expect(mergeBest(first, 'lower', mine(90))).toEqual({ ...first, lower: { ...mine(90), first: true } });
  });
});

describe('coachLine', () => {
  const START = game.setup(CLASSIC, { seed: 's', n: 0 }, { firstSeat: 0 });
  const throwOf = (dice: number[], rolls: 0 | 1 | 2 | 3, card = START.cards[0]!): YachtState => ({ ...START, cards: [card, START.cards[1]!], hands: [{ dice, rolls, kept: '00000' }, START.hands[1]] });

  it('explains holding, then the faint numbers', () => {
    expect(coachLine(START, 0)).toBeNull();
    expect(coachLine(throwOf([1, 2, 3, 5, 6], 1), 0)).toBe(COACH.hold);
    expect(coachLine(throwOf([1, 2, 3, 5, 6], 2), 0)).toBe(COACH.preview);
  });

  it('points at Ones only when nothing else pays and Ones is open', () => {
    const rest = [null, null, null, 4, 5, 6, null, null, null, null, null, null, 20];
    expect(coachLine(throwOf([1, 2, 3, 5, 6], 3), 0)).toBeNull();
    expect(coachLine(throwOf([1, 2, 3, 5, 6], 3, rest), 0)).toBe(COACH.stuck);
    expect(coachLine(throwOf([1, 2, 3, 5, 6], 3, [0, ...rest.slice(1)]), 0)).toBeNull();
  });
});
