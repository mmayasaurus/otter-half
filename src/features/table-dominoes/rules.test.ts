import { describe, expect, it } from 'vitest';
import { HIDDEN, IllegalMoveError, fork, fuzzSelfPlay, nextInt, otherSeat } from '@/kits/table-core-kit';
import type { Seat, TurnRecord } from '@/kits/table-core-kit';
import {
  CAP, CLASSIC, FLOOR, HEAD_START_ID, canDraw, ends, featsOf, fitsAt, game, luck, scoreLines, shorterArm, step,
} from './rules';
import type { DominoEvent, DominoMove, DominoRules, DominoState, LineTile, RoundRecord } from './rules';
import { TILES, TILE_COUNT, has, idOf, isDouble, pipSum, tileName, tileWords } from './tiles';

const ONE: DominoRules = { ...CLASSIC, target: 1 };
const NAMES: [string, string] = ['Sam', 'Robin'];
const start = (seed: string, rules: DominoRules = ONE, firstSeat: Seat = 0, forSeat?: Seat): DominoState =>
  game.setup(rules, { seed, n: 0 }, { firstSeat, ...(forSeat === undefined ? {} : { headStart: { forSeat, optionId: HEAD_START_ID } }) } as never);

interface Played { state: DominoState; text: string; turns: TurnRecord<DominoMove, DominoEvent>[]; states: DominoState[] }
/**
 * Plays the vectors of spec 11.4 to the end of the match, or of the first round.
 *
 * Their "first legal move" is the first tile that fits in the order a hand was RECEIVED: as dealt (by id), then as
 * drawn. The program behind the vectors kept its hands that way. Ours stay sorted by id, as 4.3 and 4.4 say, so
 * `legalMoves(s, seat)[0]` is another tile once somebody has drawn. The order is therefore tracked here, and only here.
 */
function first(s: DominoState, o: { oneRound?: boolean } = {}): Played {
  let held = [[...s.hands[0]], [...s.hands[1]]];
  const codes: string[] = [];
  const turns: TurnRecord<DominoMove, DominoEvent>[] = [];
  const states = [s];
  for (let n = 1; game.toMove(s) !== null && n <= 3000; n++) {
    if (o.oneRound && s.phase === 'between') break;
    const seat = game.toMove(s) as Seat;
    const legal = game.legalMoves(s, seat);
    const tile = held[seat]!.find((id) => fitsAt(s, id) !== '');
    const move = legal.find((m) => m.t === 'play' && m.tile === tile) ?? legal[0]!;
    const done = game.apply(s, move, seat);
    codes.push(`${seat}${game.encode!(move)}`);
    turns.push({ n, seat, move, events: done.events } as TurnRecord<DominoMove, DominoEvent>);
    s = done.state;
    if (move.t === 'play') held[seat] = held[seat]!.filter((id) => id !== move.tile);
    for (const e of done.events) if (e.t === 'draw') held[seat]!.push(...e.secret!.tiles);
    if (move.t === 'deal') held = [[...s.hands[0]], [...s.hands[1]]];
    states.push(s);
  }
  return { state: s, text: codes.join(' '), turns, states };
}
/** Tiles given as [left, right], laid end to end. */
const chain = (...halves: [number, number][]): LineTile[] => halves.map(([l, r]) => ({ id: idOf(Math.max(l, r), Math.min(l, r)), l, r }));
const at = (patch: Partial<DominoState>): DominoState => ({ ...start('otter', CLASSIC), ...patch });

/** Like `toEqual`, but cheap enough for every step of whole games. */
const same = (got: unknown, wanted: unknown): void => {
  if (JSON.stringify(got) !== JSON.stringify(wanted)) expect(got).toEqual(wanted);
};

describe('the set', () => {
  it('numbers 28 tiles as the spec does', () => {
    expect(TILES).toHaveLength(TILE_COUNT);
    TILES.forEach((t, id) => expect(idOf(t.hi, t.lo)).toBe(id));
    expect([tileName(9), tileName(24), tileName(27)]).toEqual(['3-1', '6-4', '6-6']);
    expect([tileWords(24), tileWords(25), tileWords(0), tileWords(4)]).toEqual(['six-four', 'double five', 'double blank', 'four-blank']);
    expect(pipSum(TILES.map((_, id) => id))).toBe(168);
  });
});

describe('golden vectors', () => {
  it('V1: the deal and a whole stuck round', () => {
    const s = start('otter');
    expect(s.line).toEqual([{ id: 27, l: 6, r: 6 }]);
    expect(s.hands).toEqual([[6, 7, 19, 22, 25, 26], [1, 9, 11, 12, 13, 18, 24]]);
    expect(s.bones).toEqual([15, 2, 16, 10, 17, 23, 4, 0, 21, 5, 14, 8, 20, 3]);
    expect([s.lead, s.turn, s.last]).toEqual([0, 1, { seat: 0, end: 'R' }]);
    const end = first(s);
    expect(end.text).toBe('112L 06R 11L 0d 02L 113L 015L 124L 026L 111L 07L 19L 019L 1d 110L 0d 04R 1d 18L 022R 116L 025L 15L 023R 10L');
    expect(end.state.line.map((t) => `${t.l}${t.r}`).join(' ')).toBe('00 05 55 52 21 14 43 31 11 15 56 64 42 22 20 01 16 66 60 04 44 45');
    expect(end.state.start).toBe(17);
    expect(end.state.rounds).toEqual([expect.objectContaining({ w: 0, how: 'stuck', pips: [8, 20], pts: 12, drew: [5, 7] })]);
    expect(game.outcome(end.state)).toEqual({ kind: 'win', winner: 0, reason: 'target', margin: 12 });
  });
  it('V1: the second deal', () => {
    const s = first(start('otter', CLASSIC), { oneRound: true }).state;
    expect([s.phase, s.turn]).toEqual(['between', 0]);
    const next = game.apply(s, { t: 'deal' }, 0).state;
    expect(next.hands).toEqual([[2, 7, 10, 16, 18, 20, 24], [1, 4, 5, 15, 17, 19, 26]]);
    expect([next.round, next.lead, next.turn, next.line, next.cur]).toEqual([2, 0, 0, [], s.cur]);
  });
  it('V2: a whole match to 50', () => {
    const { state, turns } = first(start('otter', { ...CLASSIC, target: 50 }));
    expect(turns).toHaveLength(83);
    expect(state.rounds.map((r) => `${r.w} ${r.how} ${r.pts}`)).toEqual(['0 stuck 12', '1 out 14', '0 out 12', '0 closed 28']);
    expect(state.scores).toEqual([52, 14]);
  });
  it('V3: no double dealt', () => {
    const s = start('shell469');
    expect(s.hands[0].map(tileName)).toEqual(['1-0', '2-0', '4-1', '5-1', '4-2', '6-2', '5-4']);
    expect(s.hands[1].map(tileName)).toEqual(['3-0', '5-0', '6-0', '2-1', '4-3', '6-3']);
    expect([tileName(s.line[0]!.id), s.lead, s.turn]).toEqual(['6-4', 1, 0]);
  });
  it('V4: closed with tiles left to draw', () => {
    const { state, text } = first(start('shell187'));
    expect(text).toBe('06L 126R 03L 19L 011L 1d 116L 015L 119L 020L 1d 125L 023L 14L 0d 05L');
    expect(ends(state)).toEqual([5, 5]);
    expect(state.bones).toHaveLength(5);
    expect(state.rounds[0]).toMatchObject({ w: 1, how: 'closed', pips: [34, 14], pts: 20 });
  });
  it('V5: out on a double', () => {
    const { state, text, turns } = first(start('shell88'));
    expect(text).toBe('15L 02L 114L 09L 112L 06L 14L 016R 117R 023L 120L 018L');
    expect(state.rounds[0]).toMatchObject({ w: 0, how: 'out', pts: 10, dbl: true, drew: [0, 0], left: [[], [idOf(6, 4)]] });
    expect(featsOf(state, turns)).toContainEqual({ id: 'double-out', line: 'Finished on the double three', seat: 0, feed: true });
    expect(featsOf(state, []).find((f) => f.id === 'double-out')?.line).toBe('Finished on a double');
  });
  it('V6: drawn to the floor, then a pass', () => {
    const { state, text, states } = first(start('shell1'));
    expect(text).toBe('124L 06R 12R 08R 1d 115L 09R 13R 0d 01R 113L 011R 120R 0d 016L 118R 026L 1d 119R 012L 1d 14R 07L 1d 10R 0d 010L 1d 123L 0d 0p 125L');
    expect(ends(states[5]!)).toEqual([4, 1]);
    expect(states[5]!.voids).toEqual([0, 18]);
    expect(state.bones).toHaveLength(FLOOR);
    expect(state.rounds[0]).toMatchObject({ w: 1, how: 'stuck', pips: [16, 5], pts: 11 });
  });
  it('V7: a level jam scores nothing, and the other seat leads', () => {
    const s = first(start('shell174'), { oneRound: true }).state;
    expect(s.rounds[0]).toMatchObject({ w: null, how: 'stuck', pips: [12, 12], pts: 0 });
    expect([s.phase, s.scores, s.turn]).toEqual(['between', [0, 0], 1]);
    expect(s.lead).toBe(0);
    expect(game.apply(s, { t: 'deal' }, 1).state.lead).toBe(1);
  });
  it('V8: one pip in it', () => {
    const { state, text, turns } = first(start('shell3714'));
    expect(text).toBe('026L 16R 00R 13R 014R 113R 023L 115L 0d 02L 1d 18R 04L 112R 0d 024L 1d');
    expect(state.rounds[0]).toMatchObject({ w: 1, how: 'stuck', pips: [35, 34], pts: 1 });
    expect(featsOf(state, turns)).toEqual([{ id: 'one-pip', line: 'Won a jammed round by a single pip', seat: 1, feed: true }]);
  });
  it('V9: a Block round nobody could start is dealt again', () => {
    const s = start('shell107', { ...CLASSIC, variant: 'block', target: 50 });
    expect([tileName(s.line[0]!.id), s.lead]).toEqual(['4-4', 0]);
    expect(tileName(start('shell107').line[0]!.id)).toBe('5-5');
  });
});

describe('moves', () => {
  it('keeps a hand sorted, and offers its tiles in that order', () => {
    const s = at({ line: chain([5, 5]), start: 0, hands: [[1, idOf(6, 6)], [2]], turn: 0, bones: [idOf(4, 4), idOf(5, 0), 3, 4] });
    const { hands } = game.apply(s, { t: 'draw' }, 0).state;
    expect(hands[0]).toEqual([1, idOf(5, 0), idOf(4, 4), idOf(6, 6)]);
  });
  it('offers both ends, left first', () => {
    const s = at({ line: chain([5, 5], [5, 2]), start: 0, hands: [[1], [idOf(5, 0), idOf(5, 2)]], turn: 1 });
    expect(game.legalMoves(s, 1)).toEqual([
      { t: 'play', tile: idOf(5, 0), end: 'L' }, { t: 'play', tile: idOf(5, 2), end: 'L' }, { t: 'play', tile: idOf(5, 2), end: 'R' },
    ]);
    expect(game.legalMoves(s, 0)).toEqual([]);
    expect(fitsAt(s, idOf(5, 2))).toBe('LR');
    expect(shorterArm(s)).toBe('L');
    expect(shorterArm({ line: s.line.slice(0, 1), start: 0 })).toBe('R');
  });
  it('explains itself', () => {
    const s = at({ line: chain([5, 5], [5, 2]), start: 0, hands: [[1], [idOf(5, 0), idOf(6, 6)]], turn: 1 });
    const why = (a: unknown, seat: Seat = 1, from = s): string | null => game.explainIllegal!(from, a as DominoMove, seat);
    expect(why(idOf(6, 6))).toBe('That one needs a 5 or a 2.');
    expect(why({ t: 'play', tile: idOf(6, 6), end: 'L' })).toBe('That one needs a 5 or a 2.');
    expect(why(idOf(6, 6), 1, { ...s, line: chain([5, 5]) })).toBe('That one needs a 5.');
    expect(why({ t: 'play', tile: idOf(5, 0), end: 'R' })).toBe('It fits the other end.');
    expect(why({ t: 'draw' })).toBe("You've got one that fits, so no drawing yet.");
    const none = { ...s, hands: [[1], [idOf(6, 6)]] as [number[], number[]] };
    expect(why(idOf(6, 6), 1, none)).toBe('Nothing fits. Draw until something does.');
    expect(why({ t: 'draw' }, 1, none)).toBeNull();
    const floor = { ...none, bones: [3, 4] };
    expect(canDraw(floor)).toBe(false);
    expect(why({ t: 'draw' }, 1, floor)).toBe('The last two stay where they are.');
    expect(why({ t: 'pass' }, 1, floor)).toBeNull();
    expect(why(1, 0)).toBe('Not your go yet.');
    for (const junk of [null, {}, { t: 'play' }, 'x', { t: 'deal' }]) expect(why(junk)).toEqual(expect.any(String));
    expect(() => game.apply(s, { t: 'draw' }, 1)).toThrow(IllegalMoveError);
  });
  it('forces only a pass', () => {
    const base = { line: chain([5, 5]), start: 0, hands: [[1], [idOf(6, 6)]] as [number[], number[]], turn: 1 as Seat };
    expect(game.forced!(at(base), 1)).toBeNull();
    expect(game.forced!(at({ ...base, bones: [3, 4] }), 1)).toEqual({ t: 'pass' });
    expect(game.forced!(at({ phase: 'between', turn: 1 }), 1)).toBeNull();
  });
  it('reads back what it wrote, and nothing else', () => {
    for (const text of ['24L', '6R', '0L', 'd', 'p', 'n']) expect(game.encode!(game.decode!(text))).toBe(text);
    for (const text of ['', '28L', '6', 'L', '06R', '6X', 'dd', '-1L']) expect(() => game.decode!(text)).toThrow();
  });
  it('tells the log one line per event', () => {
    const say = (e: DominoEvent): string => game.describe(e, NAMES);
    expect(say({ t: 'lay', seat: 0, tile: idOf(6, 4), end: 'L' })).toBe('Sam lays the 6-4 on the left.');
    expect(say({ t: 'draw', seat: 1, count: 3, left: 8, fits: true })).toBe('Robin draws 3. 8 left.');
    expect(say({ t: 'draw', seat: 1, count: 4, left: 2, fits: false })).toBe('Robin draws 4 and still nothing fits.');
    expect(say({ t: 'pass', seat: 0 })).toBe('Sam passes.');
    expect(say({ t: 'round', seat: 1, winner: 1, how: 'out', pts: 14, pips: [14, 0] })).toBe('Robin goes out. 14 points.');
    expect(say({ t: 'round', seat: 1, winner: 0, how: 'stuck', pts: 12, pips: [8, 20] })).toBe('The line jams. Sam holds fewer: 12 points.');
    expect(say({ t: 'round', seat: 1, winner: null, how: 'stuck', pts: 0, pips: [8, 8] })).toBe('The line jams, dead level. Nobody scores.');
    expect(say({ t: 'deal', seat: 0, round: 4 })).toBe('Sam deals round 4.');
  });
});

describe('rounds and matches', () => {
  it('lets whoever starts lead when Our Rules say so', () => {
    const s = start('otter', { ...CLASSIC, opening: 'seat' }, 1);
    expect([s.line, s.turn, s.lead, s.hands.map((h) => h.length)]).toEqual([[], 1, 1, [7, 7]]);
    expect(game.legalMoves(s, 1).map((m) => game.encode!(m))).toEqual(s.hands[1].map((id) => `${id}R`));
    expect(game.apply(s, game.legalMoves(s, 1)[0]!, 1).events[0]).toMatchObject({ t: 'lay', first: true });
  });
  it('gives the deal to the winner', () => {
    const s = at({ line: chain([5, 5]), start: 0, hands: [[idOf(5, 1)], [idOf(6, 6)]], turn: 0, lead: 1 });
    const { state, events } = game.apply(s, { t: 'play', tile: idOf(5, 1), end: 'R' }, 0);
    expect(events.map((e) => e.t)).toEqual(['lay', 'round']);
    expect([state.phase, state.turn, state.scores]).toEqual(['between', 0, [12, 0]]);
    expect(game.explainIllegal!(state, { t: 'deal' }, 1)).toBe('The other side of the table deals this one.');
  });
  it('scores everything when a jam counts in full', () => {
    const s = start('otter', { ...ONE, blocked: 'total' });
    expect(first(s).state.rounds[0]).toMatchObject({ pips: [8, 20], pts: 20 });
  });
  it('ends a single round even on nought', () => {
    const s = at({ rules: ONE, line: chain([5, 5]), start: 0, hands: [[idOf(5, 1)], [0]], turn: 0 });
    const { state } = game.apply(s, { t: 'play', tile: idOf(5, 1), end: 'R' }, 0);
    expect(game.outcome(state)).toEqual({ kind: 'win', winner: 0, reason: 'target', margin: 0 });
    const level = first(start('shell174'));
    expect(level.state.rounds.length).toBeGreaterThan(1);
    expect(game.outcome(level.state)?.kind).toBe('win');
  });
  it('stops after thirty rounds', () => {
    const old: RoundRecord = { w: 0, how: 'out', pts: 1, pips: [0, 1], dbl: false, drew: [0, 0], left: [[], [1]] };
    const base = { line: chain([5, 5]), start: 0, hands: [[idOf(5, 1)], [1]] as [number[], number[]], turn: 0 as Seat, rounds: Array.from({ length: CAP - 1 }, () => old) };
    const go = (scores: [number, number]): DominoState => game.apply(at({ ...base, scores }), { t: 'play', tile: idOf(5, 1), end: 'L' }, 0).state;
    expect(game.outcome(go([29, 30]))).toEqual({ kind: 'draw', reason: 'cap' });
    expect(game.outcome(go([29, 50]))).toEqual({ kind: 'win', winner: 1, reason: 'cap', margin: 20 });
  });
  it('gives a Head Start to fit the length', () => {
    expect(start('otter', CLASSIC, 0, 1).scores).toEqual([0, 20]);
    expect(start('otter', { ...CLASSIC, target: 150 }, 0, 0).scores).toEqual([20, 0]);
    expect(start('otter', { ...CLASSIC, target: 50 }, 0, 1).scores).toEqual([0, 10]);
    const s = start('otter', ONE, 0, 0);
    expect(s.scores).toEqual([0, 0]);
    // the seventh tile dealt to seat 0 left its hand before anybody opened
    expect(s.bones).toHaveLength(15);
    expect(s.hands[0].length + (s.lead === 0 ? 1 : 0)).toBe(6);
    expect(s.hands[1].length + (s.lead === 1 ? 1 : 0)).toBe(7);
  });
});

describe('hidden hands', () => {
  it('stays consistent at every step, and shows each seat only what it may know', () => {
    for (let g = 0; g < 60; g++) {
      const rules: DominoRules = g % 3 === 2 ? { ...CLASSIC, variant: 'block', target: 50 } : { ...CLASSIC, target: g % 3 ? 50 : 1 };
      let s = start(`seat${g}`, rules);
      let cur = fork({ seed: 'pick', n: 0 }, String(g));
      while (game.toMove(s) !== null) {
        const seat = game.toMove(s) as Seat;
        const all = [...s.hands[0], ...s.hands[1], ...s.bones, ...s.line.map((t) => t.id)].sort((a, b) => a - b);
        same(all, TILES.map((_, id) => id));
        s.line.slice(1).forEach((t, i) => same(t.l, s.line[i]!.r));
        if (s.phase === 'play') {
          const waiting = otherSeat(seat);
          same(s.hands[waiting].some((id) => [0, 1, 2, 3, 4, 5, 6].some((n) => (s.voids[waiting] & (1 << n)) !== 0 && has(id, n))), false);
        }
        const legal = game.legalMoves(s, seat);
        const view = game.viewFor!(s, seat);
        same(game.legalMoves(view, seat), legal);
        same(game.viewFor!(view, seat), view);
        if (s.phase === 'play') {
          same(view.hands[otherSeat(seat)].every((id) => id === HIDDEN), true);
          same(view.bones.every((id) => id === HIDDEN), true);
          same(game.viewFor!(s, 'spectator').hands.flat().every((id) => id === HIDDEN), true);
        }
        const [i, next] = nextInt(cur, legal.length);
        cur = next;
        const move = legal[i]!;
        const { state, events } = game.apply(s, move, seat);
        same(game.reveals!(s, move), move.t !== 'play' || state.phase !== 'play');
        if (game.reveals!(view, move)) same(game.reveals!(s, move), true);
        for (const e of events) {
          same(e.seat, seat);
          if (e.t === 'draw') same(Object.keys(e).sort(), ['count', 'fits', 'left', 'seat', 'secret', 't']);
        }
        // playback: the masked view moves on by events alone and lands on the next view
        if (move.t !== 'deal') {
          const shown = events.reduce(step, view);
          const after = game.viewFor!(state, seat);
          same(shown.line, after.line);
          same([...shown.hands[seat]].sort((a, b) => a - b), after.hands[seat]);
          same(shown.bones.length, after.bones.length);
        }
        s = state;
      }
    }
  }, 60_000);
  it('remembers older missing numbers only while the hand has not grown by a stranger', () => {
    const s = at({ line: chain([5, 5]), start: 0, hands: [[idOf(6, 6)], [1]], turn: 0, voids: [1 << 3, 0], bones: [idOf(5, 1), 3, 4, 9] });
    expect(game.apply(s, { t: 'draw' }, 0).state.voids[0]).toBe((1 << 3) | (1 << 5));
    expect(game.apply({ ...s, bones: [idOf(4, 3), idOf(5, 1), 3, 4, 9] }, { t: 'draw' }, 0).state.voids[0]).toBe(1 << 5);
  });
  it('knows on a masked view that the last tile ends the round', () => {
    const s = at({ line: chain([5, 5]), start: 0, hands: [[idOf(5, 1)], [HIDDEN, HIDDEN]], turn: 0 });
    expect(game.reveals!(s, { t: 'play', tile: idOf(5, 1), end: 'L' })).toBe(true);
    expect(game.reveals!({ ...s, hands: [[idOf(5, 1), 1], [HIDDEN]] }, { t: 'play', tile: idOf(5, 1), end: 'L' })).toBe(false);
  });
});

describe('after the match', () => {
  it('counts rounds, jams, draws and leads', () => {
    const { state, turns } = first(start('otter', { ...CLASSIC, target: 50 }));
    expect(scoreLines(state)).toEqual([
      { label: 'Points', values: [52, 14] }, { label: 'Rounds won', values: [3, 1] }, { label: 'Rounds won by jamming', values: [2, 0] },
    ]);
    const report = luck(turns, state, NAMES)!;
    const drew = state.rounds.reduce((sum, r) => [sum[0]! + r.drew[0], sum[1]! + r.drew[1]], [0, 0]);
    expect(report.headline).toMatch(/^(Sam|Robin) drew \d+ tiles? to (Sam|Robin)'s \d+\.$/);
    expect(report.lines).toEqual([
      { label: 'Tiles drawn', values: drew.map(String) }, { label: 'Biggest round', values: ['28', '14'] }, { label: 'Rounds led', values: ['3', '1'] },
    ]);
    expect(luck([], state, NAMES)!.lines.map((l) => l.label)).not.toContain('Rounds led');
    expect(luck([], { ...state, rules: { ...state.rules, variant: 'block' } }, NAMES)).toBeNull();
  });
  it('knows a comeback and a big haul', () => {
    const r = (w: Seat, pts: number): RoundRecord => ({ w, how: 'out', pts, pips: [0, 0], dbl: false, drew: [1, 1], left: [[], []] });
    const s = at({ phase: 'over', winner: 1, scores: [45, 101], rounds: [r(0, 45), r(1, 41), r(1, 60)] });
    expect(featsOf(s, []).map((f) => [f.id, f.seat, f.line])).toEqual([
      ['comeback', 1, 'Came back from 45 points down'], ['big-haul', 1, 'A 60-point round'],
    ]);
  });
});

describe('random play', () => {
  const cases: [string, DominoRules, { forSeat: Seat; optionId: string }?][] = [
    ['Classic', CLASSIC],
    ['Block to 50', { ...CLASSIC, variant: 'block', target: 50 }],
    ['one round', ONE],
    ['one round with a Head Start', ONE, { forSeat: 1, optionId: HEAD_START_ID }],
  ];
  it.each(cases)('%s always ends, and breaks none of the engine rules', (_, rules, headStart) => {
    const report = fuzzSelfPlay(game, {
      games: headStart ? 100 : 300, rules, seed: 'fuzz', maxCommits: 2200, ...(headStart ? { headStart } : {}),
    });
    expect(report.finished).toBe(headStart ? 100 : 300);
    expect(Math.min(...report.wins)).toBeGreaterThan(20);
  }, 240_000);
});

it('has doubles only where both halves agree', () => {
  expect(TILES.map((_, id) => id).filter(isDouble)).toEqual([0, 7, 13, 18, 22, 25, 27]);
});
