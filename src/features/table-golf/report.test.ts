import { describe, expect, it } from 'vitest';
import type { Seat, TurnRecord } from '@/kits/table-core-kit';
import { parseCards } from '@/kits/table-cards-kit';
import { COACH, HOLE_LINES } from './content';
import { coachLine, featsOf, holeCase, holeLine, luckOf, scoreLines } from './report';
import { CLASSIC, game, gridStrokes } from './rules';
import type { GolfEvent, GolfMove, GolfRules, GolfState, HoleRecord } from './rules';

const NAMES: [string, string] = ['Sam', 'Robin'];

function play(seed: string, script: string, rules: Partial<GolfRules> = {}): { end: GolfState; turns: TurnRecord<GolfMove, GolfEvent>[] } {
  let s = game.setup({ ...CLASSIC, ...rules }, { seed, n: 0 }, { firstSeat: 0 });
  const turns = script.split(' ').map((step, i) => {
    const seat = Number(step[0]) as Seat;
    const move = game.decode!(step.slice(2));
    const done = game.apply(s, move, seat);
    s = done.state;
    return { n: i + 1, seat, by: 'x', move, events: done.events, at: 0 };
  });
  return { end: s, turns };
}
const G1 = '0:u12 1:u34 0:d 0:s0 1:d 1:s5 0:d 0:s2 1:d 1:s5 0:t3 1:d 1:s2 0:t5 1:d 1:x 0:d 0:s4 1:t1';
const G2 = '0:u03 1:u15 0:d 0:x2 1:d 1:x3 0:t1 1:d 1:s3 0:d 0:s5 1:d 1:s4 0:d 0:s1 1:t0 0:d 0:s4 1:d 1:s2';

const hole = (a: string, b: string, more: Partial<HoleRecord> = {}): HoleRecord => {
  const grids: HoleRecord['grids'] = [parseCards(a), parseCards(b)];
  return { grids, strokes: [gridStrokes(grids[0]), gridStrokes(grids[1])], closer: 0, starter: 0, turns: 12, risk: null, ...more };
};
const over = (holes: HoleRecord[], bonus: [number, number] = [0, 0]): GolfState => ({
  ...game.setup({ ...CLASSIC, holes: holes.length as 1 | 3 }, { seed: 'r', n: 0 }, { firstSeat: 0 }), holes, bonus, over: true,
});
const PLAIN = '5S 6H 3D 4C 7S AH'; // 26
const HEAVY = '9S 8H JD QC 7S TH'; // 54
const EIGHT = 'AS 6H 2D KC 3S KH'; // 8
const SPOTLESS = '5S 6H 9D 5C 6S 9H';
const BELOW = '2S 2H KD KS KH 2D';

describe('the line on the hole card', () => {
  it.each([
    ['spotless', 0, hole(SPOTLESS, BELOW)], ['below', 1, hole(PLAIN, BELOW)], ['zero', 0, hole('2S AS KD AH KH KC', PLAIN)], ['level', 0, hole(PLAIN, PLAIN)],
    ['answered', 0, hole(PLAIN, EIGHT)], ['one', 0, hole(EIGHT, 'AS 7H 2D KC 3S KH')], ['rough', 0, hole(PLAIN, HEAVY)],
    ['sunset', 0, hole(EIGHT, PLAIN, { closer: null })], ['plain', 0, hole(EIGHT, PLAIN)],
  ] as const)('%s, about seat %i', (id, about, h) => {
    expect(holeCase(h)).toEqual({ id, about });
  });
  it('is the same on both phones, names people, and never says you', () => {
    const root = { seed: 'golf-gold-25', n: 0 };
    const h = hole(EIGHT, PLAIN);
    expect(holeLine(root, 1, h, NAMES)).toBe(holeLine({ ...root }, 1, h, NAMES));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => holeLine(root, i, h, NAMES)));
    expect(seen.size).toBe(HOLE_LINES.plain.length);
    const all = Object.values(HOLE_LINES).flat();
    expect(all.length).toBeGreaterThanOrEqual(24);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((l) => /\b(you|your|lost|lose|loser|bad|beat)\b/i.test(l))).toEqual([]);
    expect([...seen].join()).not.toMatch(/[{}]/);
  });
});

describe('the result card', () => {
  it('lists the holes and the Head Start', () => {
    expect(scoreLines(over([hole(EIGHT, BELOW), hole(PLAIN, EIGHT, { strokes: [31, 8], risk: 0 }), hole(EIGHT, EIGHT)], [-5, 0]))).toEqual([
      { label: 'Hole 1', values: ['8', '−6'] }, { label: "Hole 2 (closer's risk)", values: ['31', '8'] }, { label: 'Hole 3', values: ['8', '8'] },
      { label: 'Head Start', values: ['−5', '0'] },
    ]);
  });
  it('finds each feat', () => {
    const ids = (s: GolfState): string[] => featsOf(s).map((f) => `${f.id}:${f.seat}`);
    expect(ids(over([hole(SPOTLESS, PLAIN)]))).toEqual(['spotless:0']);
    expect(ids(over([hole(PLAIN, BELOW)]))).toEqual(['below-sea-level:1']);
    expect(featsOf(over([hole(PLAIN, BELOW)]))[0]!.line).toBe('Finished a hole below sea level (−6)');
    expect(ids(over([hole('2S AS KD AH KH KC', PLAIN)]))).toEqual(['sea-level:0']);
    expect(ids(over([hole(EIGHT, 'AS 7H 2D KC 3S KH')]))).toEqual(['one-stroke:0']);
    const calm = [hole(EIGHT, PLAIN), hole(PLAIN, PLAIN, { strokes: [1, 26] }), hole(PLAIN, PLAIN, { strokes: [0, 26] })];
    expect(ids(over(calm))).toEqual(['sea-level:0', 'calm-match:0']);
    expect(ids(over(calm, [-5, 0]))).toEqual(['sea-level:0']);
    expect(ids(over([hole(SPOTLESS, PLAIN), hole(SPOTLESS, PLAIN), hole(PLAIN, PLAIN)]))).toEqual(['spotless:0']);
  });
  it('reads the last word from the turn records', () => {
    // before its last turn Robin shows KD 2S 2H KH AH = -3: ahead already, so nothing was turned around
    const g1 = play('golf-gold-25', G1, { holes: 1 });
    expect(featsOf(g1.end, g1.turns).map((f) => f.id)).toEqual([]);
    const shown = [parseCards('5S 6H 3D 4C 7S AH'), parseCards('KD 9S 4H KH 9C JS')] as [number[], number[]];
    const start = game.setup({ ...CLASSIC, holes: 1 }, { seed: 'word', n: 0 }, { firstSeat: 0 });
    const deal = (events: GolfEvent[], i: number): TurnRecord<GolfMove, GolfEvent> => ({ n: i, seat: 0, by: 'x', move: { t: 'draw' }, events, at: 0 });
    // the other side shows 14 plus a lone jack, the closer 11; a four on the jack turns the hole around
    const up: GolfEvent = { t: 'reveal', seat: 1, cells: [0, 1, 2, 3, 4, 5], cards: shown[1] };
    const mine: GolfEvent = { t: 'reveal', seat: 0, cells: [0, 1, 2, 3, 4, 5], cards: parseCards('5S 6H KD 5C 7S KH') };
    const end: GolfState = { ...start, over: true, holes: [hole('5S 6H KD 5C 7S KH', 'KD 9S 4H KH 9C 4S')] };
    expect(featsOf(end, [deal([mine, up, { t: 'close', seat: 0 }], 1)]).map((f) => `${f.id}:${f.seat}`)).toEqual(['spotless:1', 'last-word:1']);
  });
  it('weighs the luck of the draw', () => {
    const g = play('golf-gold-7', G2, { holes: 1 });
    const report = luckOf(g.turns, g.end, NAMES)!;
    expect(report.lines.map((l) => l.label)).toEqual(['Cards drawn', 'Average drawn', 'Kings and twos']);
    // too few draws to say anything
    expect(luckOf(g.turns.slice(0, 6), g.end, NAMES)).toBeNull();
    const draws = (seat: Seat, cards: string): TurnRecord<GolfMove, GolfEvent>[] =>
      parseCards(cards).map((card, i) => ({ n: i, seat, by: 'x', move: { t: 'toss', flip: null }, events: [{ t: 'toss', seat, card }], at: 0 }));
    const turns = [...draws(0, 'KS 2H 3D AC'), ...draws(1, 'QS JH 9D 8C')];
    expect(luckOf(turns, over([hole(EIGHT, PLAIN)]), NAMES)!.headline).toBe('The stock was kind to Sam.');
    expect(luckOf(turns, over([hole(PLAIN, EIGHT)]), NAMES)!.headline).toBe('Robin drew the heavy cards and carried them well.');
    expect(luckOf([...draws(0, 'KS 2H 3D AC'), ...draws(1, 'KD 2S 3C AD')], over([hole(EIGHT, PLAIN)]), NAMES)!.headline).toBe('The deck played fair tonight.');
  });
});

describe('the coach', () => {
  const at = (mine: string, theirs: string, pile: string, more: Partial<GolfState> = {}): GolfState => {
    const grids: GolfState['grids'] = [parseCards(mine), parseCards(theirs)];
    return { ...game.setup(CLASSIC, { seed: 'c', n: 0 }, { firstSeat: 0 }), grids, up: [grids[0].map((c) => c >= 0), grids[1].map((c) => c >= 0)], pile: parseCards(pile), turns: 5, ...more };
  };
  it('starts with the turn-up and stays quiet off turn', () => {
    const s = game.setup(CLASSIC, { seed: 'c', n: 0 }, { firstSeat: 0 });
    expect(coachLine(s, 0)).toBe(COACH.turnUp);
    expect(coachLine(at('QS ?? ?? ?? ?? ??', '5S ?? ?? ?? ?? ??', '9C'), 1)).toBeNull();
  });
  it('points at a match, but not at two twos', () => {
    expect(coachLine(at('QS ?? 4D ?? ?? ??', '5S ?? ?? ?? ?? ??', 'QH'), 0)).toBe(COACH.match('queen of hearts'));
    expect(coachLine(at('2S ?? 4D ?? ?? ??', '5S ?? ?? ?? ?? ??', '2H'), 0)).not.toBe(COACH.match('two of hearts'));
    expect(coachLine(at('QS ?? 4D QD ?? ??', '5S ?? ?? ?? ?? ??', 'QH'), 0)).not.toBe(COACH.match('queen of hearts'));
  });
  it('knows when closing is worth a thought', () => {
    expect(coachLine(at('KS AH 4D 3S ?? 2C', '9S 8H ?? ?? ?? ??', '7H'), 0)).toBe("They're showing 17 with 4 cards still down. Close if you like your chances.");
  });
  it('keeps every line short', () => {
    for (const line of [COACH.turnUp, COACH.average, COACH.match('queen of diamonds'), COACH.close(-12, 6), ...COACH.rotation]) expect(line.length).toBeLessThanOrEqual(90);
  });
});
