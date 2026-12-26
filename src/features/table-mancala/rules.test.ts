import { describe, expect, it } from 'vitest';
import { applyAnim } from '@/kits/table-board-kit';
import type { Token } from '@/kits/table-board-kit';
import { IllegalMoveError, fuzzSelfPlay, otherSeat, replay } from '@/kits/table-core-kit';
import type { HeadStart, Seat } from '@/kits/table-core-kit';
import { COACH, LINES, WHY, landingLabel, previewLine } from './content';
import {
  CLASSIC, HOUSES, coachLine, eyedHouse, featsOf, game, houseOf, isStore, opposite, ownerOf, pit, preview, previews, rowCount, scoreLines, store,
} from './rules';
import type { House, MancalaEvent, MancalaMove, MancalaRules, MancalaState } from './rules';
import { stepsFor } from './steps';

const NAMES: [string, string] = ['Sam', 'Robin'];
const rules = (patch: Partial<MancalaRules> = {}): MancalaRules => ({ ...CLASSIC, ...patch });
const decodeAll = (codes: string): MancalaMove[] => [...codes].map((c) => game.decode!(c));
const fresh = (patch: Partial<MancalaRules> = {}, first: Seat = 0, headStart?: HeadStart): MancalaState =>
  game.setup(rules(patch), { seed: 't', n: 0 }, headStart ? { firstSeat: first, headStart } : { firstSeat: first });

interface Played { state: MancalaState; movers: string; events: MancalaEvent[][] }
function play(codes: string, patch: Partial<MancalaRules> = {}, first: Seat = 0, headStart?: HeadStart): Played {
  let state = fresh(patch, first, headStart);
  let movers = '';
  const events: MancalaEvent[][] = [];
  for (const move of decodeAll(codes)) {
    const seat = game.toMove(state) as Seat;
    movers += seat;
    const done = game.apply(state, move, seat);
    state = done.state;
    events.push(done.events);
  }
  return { state, movers, events };
}

/** '4 4 0 5 5 5 1 · 4 4 4 4 4 4 0' */
const pits = (text: string): number[] => text.split(/[ ·]+/).map(Number);
const position = (text: string, turn: Seat = 0): MancalaState => {
  const p = pits(text);
  const total = p.reduce((a, b) => a + b, 0);
  return { ...fresh({}, turn), pits: p, total, tally: { dropped: [p[6]!, p[13]!], scooped: [0, 0], swept: [0, 0], head: [0, 0] } };
};
const sow = (s: MancalaState, code: string, seat: Seat = 0) => game.apply(s, game.decode!(code), seat);
const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

/** Small deterministic generator for positions. */
function roller(seed: number): (max: number) => number {
  let x = seed;
  return (max) => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return Math.floor((x / 2147483648) * max);
  };
}
function randomPositions(count: number): MancalaState[] {
  const roll = roller(7);
  const out: MancalaState[] = [];
  while (out.length < count) {
    let s = fresh({ seeds: ([3, 4, 6] as const)[roll(3)]!, emptyCapture: roll(4) === 0 }, roll(2) as Seat);
    for (let left = roll(40); left > 0 && !s.over; left--) {
      const legal = game.legalMoves(s, s.turn);
      s = game.apply(s, legal[roll(legal.length)]!, s.turn).state;
    }
    if (!s.over) out.push(s);
  }
  return out;
}

function invariants(s: MancalaState): void {
  expect(s.pits.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
  expect(s.pits.reduce((a, b) => a + b, 0)).toBe(s.total);
  for (const z of [0, 1] as const) {
    expect(s.pits[store(z)]).toBe(s.tally.dropped[z] + s.tally.scooped[z] + s.tally.swept[z] + s.tally.head[z]);
  }
  const rows = [rowCount(s.pits, 0), rowCount(s.pits, 1)];
  expect(s.over !== null).toBe(rows[0] === 0 && rows[1] === 0);
  if (!s.over) expect(Math.min(...rows)).toBeGreaterThan(0);
}

describe('opening sowings', () => {
  it('V1: the last one home goes again', () => {
    const { state } = play('3');
    expect(state.pits).toEqual(pits('4 4 0 5 5 5 1 · 4 4 4 4 4 4 0'));
    expect(state).toMatchObject({ turn: 0, chain: 1, last: { seat: 0, from: 2, to: 6 } });
  });

  it('V2: a scoop', () => {
    const { state, events } = play('511');
    expect(events[2]).toContainEqual({ t: 'capture', seat: 0, pit: 4, opposite: 8, count: 7 });
    expect(state.pits).toEqual(pits('0 5 5 5 0 5 8 · 0 0 5 5 5 5 0'));
    expect(state.turn).toBe(1);
  });

  it('stores exactly the state the data model shows', () => {
    expect(play('511').state).toEqual({
      pits: [0, 5, 5, 5, 0, 5, 8, 0, 0, 5, 5, 5, 5, 0], total: 48, emptyCapture: false, swap: 'off',
      turn: 1, first: 0, ply: 3, sown: [2, 1], chain: 0, bestChain: [0, 0], bestScoop: [7, 0], laps: [0, 0],
      tally: { dropped: [1, 0], scooped: [7, 0], swept: [0, 0], head: [0, 0] }, last: { seat: 0, from: 0, to: 4 }, over: null,
    });
  });

  it('V3: a scoop for the other side', () => {
    const { state, events } = play('1511');
    expect(events[3]).toContainEqual({ t: 'capture', seat: 1, pit: 11, opposite: 1, count: 8 });
    expect(state.pits).toEqual(pits('0 0 5 5 5 4 0 · 0 5 5 5 0 5 9'));
    expect(state.turn).toBe(0);
  });

  it('V4: nothing opposite, nothing happens', () => {
    const { state, events } = play('612');
    expect(events[2]!.map((e) => e.t)).toEqual(['sow']);
    expect(state.pits).toEqual(pits('4 0 5 5 5 1 1 · 0 6 6 5 5 5 0'));
    expect(state.turn).toBe(1);
  });

  it('V5: with empty capture the lone pebble goes home', () => {
    const { state, events } = play('612', { emptyCapture: true });
    expect(events[2]).toContainEqual({ t: 'capture', seat: 0, pit: 5, opposite: 7, count: 1 });
    expect(state.pits).toEqual(pits('4 0 5 5 5 0 2 · 0 6 6 5 5 5 0'));
  });

  it('V6: three extra turns in one visit', () => {
    const { state, movers, events } = play('55325');
    expect(movers).toBe('01000');
    expect(state.pits).toEqual(pits('5 0 1 6 0 8 4 · 5 5 4 4 0 5 1'));
    expect(state).toMatchObject({ turn: 0, chain: 3, bestChain: [3, 0] });
    expect(events.slice(2).map((list) => list[1])).toEqual([1, 2, 3].map((chain) => ({ t: 'again', seat: 0, chain })));
  });

  it("V7: passes the partner's store without dropping one", () => {
    const { state, events } = play('553256');
    expect(events[5]![0]).toEqual({ t: 'sow', seat: 0, from: 5, path: [6, 7, 8, 9, 10, 11, 12, 0] });
    expect(state.pits).toEqual(pits('6 0 1 6 0 0 5 · 6 6 5 5 1 6 1'));
    expect(state).toMatchObject({ turn: 1, chain: 0, bestChain: [3, 0] });
  });
});

describe('whole matches', () => {
  const WHOLE = '63224126231';

  it('V8: 33 to 15', () => {
    const { state, movers } = play(WHOLE);
    expect(movers).toBe('01011001010');
    expect(game.scores!(state)).toEqual([33, 15]);
    expect(game.outcome(state)).toEqual({ kind: 'win', winner: 0, reason: 'most-pebbles', margin: 18 });
    expect(state).toMatchObject({
      sown: [6, 5], bestScoop: [8, 11], tally: { dropped: [2, 4], scooped: [14, 11], swept: [17, 0], head: [0, 0] },
    });
  });

  it('V9: the same match with the other side starting is the mirror image', () => {
    const { state, movers } = play(WHOLE, {}, 1);
    expect(movers).toBe('10100110101');
    expect(game.scores!(state)).toEqual([15, 33]);
    expect(state).toMatchObject({
      sown: [5, 6], bestScoop: [11, 8], tally: { dropped: [4, 2], scooped: [11, 14], swept: [0, 17], head: [0, 0] },
    });
  });

  it('V10: a Head Start adds pebbles and nothing else', () => {
    const { state } = play(WHOLE, {}, 0, { forSeat: 1, optionId: 'plus-4' });
    expect(game.scores!(state)).toEqual([33, 19]);
    expect(state).toMatchObject({ total: 52, tally: { head: [0, 4] } });
    expect(fresh({}, 0, { forSeat: 0, optionId: 'plus-2' })).toMatchObject({ total: 50, tally: { head: [2, 0] } });
    expect(fresh({}, 0, { forSeat: 0, optionId: 'something-else' })).toEqual(fresh());
  });

  it('V11: a draw', () => {
    const { state, events } = play('1421353145536');
    expect(game.scores!(state)).toEqual([24, 24]);
    expect(game.outcome(state)).toEqual({ kind: 'draw', reason: 'level' });
    expect(events.at(-1)!.map((e) => e.t)).toEqual(['sow', 'capture', 'sweep', 'end']);
    expect(events.at(-1)).toContainEqual({ t: 'capture', seat: 0, pit: 0, opposite: 12, count: 13 });
    expect(events.at(-1)).toContainEqual(expect.objectContaining({ t: 'sweep', seat: 1, count: 22 }));
    expect(featsOf(state).map((f) => f.id)).toEqual(['great-scoop', 'level']);
    expect(featsOf(state).at(-1)).toEqual({ id: 'level', line: '24 each. Not a pebble in it.', feed: true });
  });

  it('V12: home, but the row is empty, so no second go', () => {
    const { state, events } = play('412542426256');
    expect(events.at(-1)!.map((e) => e.t)).toEqual(['sow', 'sweep', 'end']);
    expect(events.at(-1)![0]).toMatchObject({ seat: 1, path: [13] });
    expect(events.at(-1)![1]).toMatchObject({ seat: 0, count: 26 });
    expect(game.scores!(state)).toEqual([34, 14]);
    expect(state).toMatchObject({ turn: 1, chain: 0 });
  });

  it('V13: three pebbles', () => {
    const { state, movers } = play('6632235361', { seeds: 3 });
    expect(movers).toBe('0101011010');
    expect(game.scores!(state)).toEqual([27, 9]);
    expect(state.sown).toEqual([5, 5]);
  });

  it('replays from its codes', () => {
    expect(replay(game, rules(), 't', 0, decodeAll(WHOLE))).toEqual(play(WHOLE).state);
  });

  it('starts from the rules a match stores, which leave the twists out', () => {
    const state = game.setup({ seeds: 3 } as MancalaRules, { seed: 't', n: 0 }, { firstSeat: 1 });
    expect(state).toEqual(fresh({ seeds: 3 }, 1));
    expect(JSON.stringify(play(WHOLE).state).length).toBeLessThan(600);
  });
});

describe('corners', () => {
  it('P1: 13 pebbles run round, skip their store and scoop from home', () => {
    const { state, events } = sow(position('13 1 0 2 0 1 5 · 3 2 4 1 0 6 10'), '1');
    expect(state.last!.to).toBe(0);
    expect((events[0] as { path: number[] }).path).not.toContain(13);
    expect(events[1]).toMatchObject({ t: 'capture', count: 8 });
    expect(state.pits).toEqual(pits('0 2 1 3 1 2 14 · 4 3 5 2 1 0 10'));
    expect(state.laps).toEqual([1, 0]);
  });

  it('P2: 14 pebbles end on a house that is no longer empty', () => {
    const { state, events } = sow(position('1 14 0 2 0 1 5 · 3 2 4 1 0 5 10'), '2');
    expect(events.map((e) => e.t)).toEqual(['sow']);
    expect(state.pits).toEqual(pits('2 1 2 3 1 2 6 · 4 3 5 2 1 6 10'));
    expect(state.laps).toEqual([0, 0]);
  });

  it('P3: the lap from the other side', () => {
    const { state, events } = sow(position('3 2 4 1 0 6 10 · 13 1 0 2 0 1 5', 1), '1', 1);
    expect(events[1]).toMatchObject({ t: 'capture', count: 8 });
    expect(state.pits).toEqual(pits('4 3 5 2 1 0 10 · 0 2 1 3 1 2 14'));
  });

  it('P4: a scoop that empties their row ends the match', () => {
    const { state, events } = sow(position('1 0 0 2 0 0 20 · 0 0 0 0 5 0 20'), '1');
    expect(events.slice(1)).toEqual([
      { t: 'capture', seat: 0, pit: 1, opposite: 11, count: 6 }, { t: 'sweep', seat: 0, from: [3], count: 2 }, { t: 'end', totals: [28, 20] },
    ]);
    expect(game.scores!(state)).toEqual([28, 20]);
  });

  it('P5: emptying my own row gives them theirs', () => {
    const { state, events } = sow(position('0 0 0 0 0 3 20 · 0 0 0 0 0 0 25'), '6');
    expect(events[1]).toEqual({ t: 'sweep', seat: 1, from: [7, 8], count: 2 });
    expect(game.scores!(state)).toEqual([21, 27]);
  });

  it('P6: home and empty', () => {
    const { state, events } = sow(position('0 0 0 0 0 1 20 · 2 0 3 0 1 1 20'), '6');
    expect(events.map((e) => e.t)).toEqual(['sow', 'sweep', 'end']);
    expect(events[1]).toMatchObject({ seat: 1, count: 7 });
    expect(game.scores!(state)).toEqual([21, 27]);
    expect(state.turn).toBe(0);
    expect(game.toMove(state)).toBeNull();
  });

  it('an extra turn is exactly (house + pebbles) % 13 === 6', () => {
    for (const house of HOUSES) {
      for (let n = 1; n <= 40; n++) {
        const s = position('1 1 1 1 1 1 0 · 1 1 1 1 1 1 0');
        s.pits[house] = n;
        s.total = s.pits.reduce((a, b) => a + b, 0);
        const again = game.apply(s, { t: 'sow', house }, 0).events.some((e) => e.t === 'again');
        expect(again, `house ${house + 1} with ${n}`).toBe((house + n) % 13 === 6);
      }
    }
  });
});

describe('moves', () => {
  const refuses = (s: MancalaState, m: MancalaMove, seat: Seat, reason: string): void => {
    expect(() => game.apply(s, m, seat)).toThrow(IllegalMoveError);
    expect(game.explainIllegal!(s, m, seat)).toBe(reason);
  };

  it('refuses what the rules refuse, with a friendly line', () => {
    const s = play('3').state;
    refuses(s, { t: 'sow', house: 2 }, 0, 'House 3 is empty. Try one with pebbles in it.');
    refuses(s, { t: 'sow', house: 0 }, 1, WHY.turn);
    refuses(s, { t: 'swap' }, 0, WHY.swap);
    refuses(s, { t: 'sow', house: 6 as House }, 0, WHY.notAHouse);
    refuses(s, { t: 'sow', house: 1.5 as House }, 0, WHY.notAHouse);
    const end = play('63224126231').state;
    for (const seat of [0, 1] as const) refuses(end, { t: 'sow', house: 0 }, seat, WHY.over);
    expect(game.explainIllegal!(s, { t: 'sow', house: 0 }, 0)).toBeNull();
  });

  it('lists houses in order and round-trips every code', () => {
    const s = play('3').state;
    expect(game.legalMoves(s, 0).map((m) => game.encode!(m))).toEqual(['1', '2', '4', '5', '6']);
    expect(game.legalMoves(s, 1)).toEqual([]);
    for (const m of [...game.legalMoves(s, 0), { t: 'swap' } as const]) expect(game.decode!(game.encode!(m))).toEqual(m);
    for (const bad of ['0', '7', '', '11', 'S', ' 1']) expect(() => game.decode!(bad)).toThrow();
  });

  it('never changes the state it is given', () => {
    for (const s of randomPositions(40)) {
      deepFreeze(s);
      for (const m of game.legalMoves(s, s.turn)) expect(() => game.apply(s, m, s.turn)).not.toThrow();
    }
  });

  it('knows the only move', () => {
    expect(game.forced!(position('0 0 3 0 0 0 9 · 1 1 1 1 1 1 9'), 0)).toEqual({ t: 'sow', house: 2 });
    expect(game.forced!(position('0 1 3 0 0 0 9 · 1 1 1 1 1 1 9'), 0)).toBeNull();
    expect(game.forced!(position('0 0 3 0 0 0 9 · 1 1 1 1 1 1 9'), 1)).toBeNull();
  });

  it('swaps the contents, not the seats', () => {
    const { state, events } = play('31s', { swapFirst: true });
    expect(events[2]).toEqual([{ t: 'swap', seat: 1 }]);
    expect(state.pits).toEqual(pits('4 4 4 4 4 4 0 · 0 5 1 6 6 5 1'));
    expect(state).toMatchObject({ turn: 0, swap: 'off', last: null, ply: 3, tally: { dropped: [0, 1] } });
    invariants(state);
    expect(game.legalMoves(play('3', { swapFirst: true }).state, 0)).not.toContainEqual({ t: 'swap' });
    expect(game.legalMoves(play('31', { swapFirst: true }).state, 1).at(-1)).toEqual({ t: 'swap' });
    expect(play('311', { swapFirst: true }).state.swap).toBe('off');
    expect(fresh({ swapFirst: true }, 0, { forSeat: 1, optionId: 'plus-2' }).swap).toBe('off');
  });
});

describe('random games keep the books straight', () => {
  it.each([
    ['three pebbles', { seeds: 3 }, 150], ['classic', { seeds: 4 }, 200], ['six pebbles', { seeds: 6 }, 300], ['empty capture', { emptyCapture: true }, 200],
  ] as const)('%s', (name, patch, maxCommits) => {
    const report = fuzzSelfPlay(game, { games: 500, rules: rules(patch), seed: name, maxCommits, invariant: checkFast });
    expect(report.finished).toBe(500);
    expect(report.wins[0] + report.wins[1] + report.draws).toBe(500);
  }, 120_000);

  it('and so does a Head Start', () => {
    const headStart: HeadStart = { forSeat: 1, optionId: 'plus-4' };
    expect(fuzzSelfPlay(game, { games: 40, rules: rules(), seed: 'head', maxCommits: 200, headStart, invariant: invariants }).finished).toBe(40);
  });
});

/** The invariants without a matcher per pit: they run some hundred thousand times. */
function checkFast(s: MancalaState): void {
  const sum = s.pits.reduce((a, b) => a + b, 0);
  const booked = ([0, 1] as const).every((z) => s.pits[store(z)] === s.tally.dropped[z] + s.tally.scooped[z] + s.tally.swept[z] + s.tally.head[z]);
  const [a, b] = [rowCount(s.pits, 0), rowCount(s.pits, 1)];
  const whole = s.pits.every((n) => Number.isInteger(n) && n >= 0);
  const ended = s.over !== null;
  if (sum !== s.total || !booked || !whole || ended !== (a === 0 && b === 0) || (!ended && (a === 0 || b === 0))) invariants(s);
}

describe('what the board shows', () => {
  const tokens = (s: MancalaState): Token[] => s.pits.map((count, i) => ({ id: `pit${i}`, cell: i, side: 'neutral', kind: 'pebbles', count }));

  it('playing the events over the old counts gives the new counts', () => {
    for (const s of randomPositions(200)) {
      for (const m of game.legalMoves(s, s.turn)) {
        const { state, events } = game.apply(s, m, s.turn);
        const shown = stepsFor(events).reduce((scene, step) => applyAnim(scene, step), tokens(s));
        expect(Array.from({ length: 14 }, (_, i) => shown.find((t) => t.cell === i)?.count ?? 0)).toEqual(state.pits);
      }
    }
  });

  it('a preview is the sowing itself, for both sides', () => {
    for (const s of randomPositions(120)) {
      for (const seat of [0, 1] as const) {
        for (const house of HOUSES) {
          const p = preview(s, house, seat);
          if (s.pits[pit(seat, house)] === 0) {
            expect(p).toBeNull();
            continue;
          }
          const { state, events } = game.apply({ ...s, turn: seat }, { t: 'sow', house }, seat);
          expect(p).toMatchObject({
            from: pit(seat, house), to: state.last!.to, count: s.pits[pit(seat, house)],
            again: state.over === null && state.turn === seat, ends: state.over !== null,
            scoop: state.tally.scooped[seat] - s.tally.scooped[seat],
          });
          if (state.over) expect(p!.totals).toEqual(game.scores!(state));
          expect(events.some((e) => e.t === 'end')).toBe(p!.ends);
        }
      }
    }
  });

  it('previews are by pit', () => {
    const all = previews(fresh());
    expect(all.map((p) => p?.from ?? null)).toEqual([0, 1, 2, 3, 4, 5, null, 7, 8, 9, 10, 11, 12, null]);
    expect(all[2]).toMatchObject({ to: 6, again: true });
    expect(isStore(6) && isStore(13) && !isStore(0)).toBe(true);
    expect([opposite(0), opposite(5), ownerOf(6), ownerOf(7), houseOf(12)]).toEqual([12, 7, 0, 1, 5]);
  });
});

describe('words', () => {
  const say = (e: MancalaEvent): string => game.describe(e, NAMES);

  it('describes every event', () => {
    expect(say({ t: 'sow', seat: 0, from: 2, path: [3, 4, 5, 6] })).toBe('Sam sows 4 from house 3.');
    expect(say({ t: 'sow', seat: 1, from: 12, path: [13] })).toBe('Robin sows 1 from house 6.');
    expect(say({ t: 'capture', seat: 0, pit: 4, opposite: 8, count: 7 })).toBe('Sam scoops 7.');
    expect(say({ t: 'capture', seat: 0, pit: 4, opposite: 8, count: 1 })).toBe('Sam pockets the lone pebble.');
    expect(say({ t: 'again', seat: 1, chain: 1 })).toBe('Last one home. Robin goes again.');
    expect(say({ t: 'again', seat: 1, chain: 2 })).toBe('Last one home. Robin goes again.');
    expect(say({ t: 'again', seat: 1, chain: 3 })).toBe("Home again. That's three in a row for Robin.");
    expect(say({ t: 'sweep', seat: 0, from: [1, 2], count: 17 })).toBe('Sam sweeps up the last 17.');
    expect(say({ t: 'sweep', seat: 0, from: [1], count: 1 })).toBe('Sam picks up the last pebble.');
    expect(say({ t: 'swap', seat: 1 })).toBe('Robin swaps sides.');
    expect(say({ t: 'end', totals: [33, 15] })).toBe('33 to 15, Sam takes it.');
    expect(say({ t: 'end', totals: [9, 27] })).toBe('27 to 9, Robin takes it.');
    expect(say({ t: 'end', totals: [18, 18] })).toBe('18 each. Nobody minds.');
    expect(LINES.end(['Sam', 'The Tide'], [10, 38])).toBe('38 to 10, the Tide takes it.');
  });

  it('says where a sowing ends', () => {
    const line = (s: MancalaState, house: House, seat: Seat, me: Seat): string => previewLine(preview(s, house, seat)!, seat, me, 'Robin');
    const s = play('51').state;
    expect(line(fresh(), 2, 0, 0)).toBe('4 pebbles. The last one lands in your store: go again.');
    expect(line(s, 0, 0, 0)).toBe('4 pebbles. Lands in an empty house and scoops 7.');
    expect(line(fresh(), 1, 0, 0)).toBe('4 pebbles. The last one lands in your house 6.');
    expect(line(fresh(), 3, 0, 0)).toBe("4 pebbles. The last one lands in Robin's house 1.");
    expect(line(play('61').state, 1, 0, 0)).toBe("4 pebbles. Lands in an empty house, but there's nothing opposite.");
    expect(line(play('61', { emptyCapture: true }).state, 1, 0, 0)).toBe('4 pebbles. Lands in an empty house and pockets the lone pebble.');
    const thin = position('0 0 0 0 0 1 20 · 2 0 3 0 1 1 20');
    expect(line(thin, 5, 0, 0)).toBe('1 pebble. That empties your row and ends it, 21 to 27.');
    expect(line(thin, 5, 0, 1)).toBe('If Robin sows this: it empties their row and ends it, 27 to 21.');
    expect(line(position('1 0 0 2 0 0 20 · 0 0 0 0 5 0 20'), 0, 0, 0)).toBe("1 pebble. That empties Robin's row and ends it, 28 to 20.");
    expect(line(position('1 0 0 0 0 0 21 · 0 0 0 0 5 0 21'), 0, 0, 0)).toBe('1 pebble. That clears the board and ends it, 27 to 21.');
    expect(line(position('1 0 0 0 0 0 18 · 0 0 0 0 5 0 24'), 0, 0, 0)).toBe('1 pebble. That clears the board and ends it, 24 each.');
    expect(line(fresh(), 2, 1, 0)).toBe('If Robin sows this: lands in their store, and they go again.');
    expect(line(fresh(), 3, 1, 0)).toBe('If Robin sows this: the last one lands in your house 1.');
    expect(line(fresh(), 1, 1, 0)).toBe("If Robin sows this: the last one lands in Robin's house 6.");
  });

  it('says the same in the spoken labels', () => {
    const label = (s: MancalaState, house: House, seat: Seat): string => landingLabel(preview(s, house, seat)!, seat, 0, 'Robin');
    expect(label(fresh(), 2, 0)).toBe('Ends in your store, go again');
    expect(label(fresh(), 3, 0)).toBe("Ends in Robin's house 1");
    expect(label(play('51').state, 0, 0)).toBe('Ends in an empty house and scoops 7');
    expect(label(play('61').state, 1, 0)).toBe('Ends in an empty house with nothing opposite');
    expect(label(fresh(), 2, 1)).toBe('Would end in their store, and they go again');
    expect(label(position('0 0 0 0 0 1 20 · 2 0 3 0 1 1 20'), 5, 0)).toBe('Ends the match, 21 to 27');
  });

  it('coaches one thing at a time', () => {
    expect(coachLine(fresh(), 0)).toBe(COACH.again);
    expect(coachLine(position('1 0 0 0 0 0 20 · 0 0 0 0 5 1 20'), 0)).toBe(COACH.scoop);
    expect(coachLine(position('0 2 0 0 0 0 20 · 0 0 0 0 5 1 20'), 0)).toBe(COACH.thin);
    expect(coachLine(position('5 6 5 4 5 5 0 · 1 1 1 1 1 1 0'), 0)).toBe(COACH.hold);
    expect(coachLine(play('63224126231').state, 0)).toBeNull();
  });

  it('spots the house the other side is after', () => {
    // seat 1's house 1 holds four and their house 5 is empty, so six on my house 2 are in danger
    expect(eyedHouse(position('0 6 0 0 0 1 0 · 4 0 0 0 0 1 0'), 0)).toBe(1);
    expect(eyedHouse(position('0 3 0 0 0 1 0 · 4 0 0 0 0 1 0'), 0)).toBeNull();
    expect(eyedHouse(fresh(), 0)).toBeNull();
  });
});

describe('after the match', () => {
  const over = (s: MancalaState, patch: Partial<MancalaState>): MancalaState => ({ ...s, over: { kind: 'win', winner: 0, margin: 10 }, ...patch });
  const ids = (s: MancalaState): string[] => featsOf(s).map((f) => f.id);

  it('finds the moments worth keeping', () => {
    expect(ids(over(play('55325').state, {}))).toEqual(['triple-chain']);
    expect(featsOf(over(play('55325').state, {}))[0]).toEqual({ id: 'triple-chain', line: 'Chained three extra turns', seat: 0, feed: false });
    expect(featsOf(play('63224126231').state)).toEqual([{ id: 'big-scoop', line: 'Scooped 11 in one go', seat: 1, feed: false }]);
    expect(featsOf(over(fresh(), { bestChain: [3, 5] }))).toEqual([
      { id: 'long-chain', line: 'Went again five times in one visit', seat: 1, feed: true },
      { id: 'triple-chain', line: 'Chained three extra turns', seat: 0, feed: false },
    ]);
    expect(featsOf(over(fresh(), { laps: [1, 1] }))[0]).toMatchObject({ id: 'round-trip', seat: 0, feed: true });
    expect(featsOf(over(fresh(), { over: { kind: 'win', winner: 1, margin: 1 }, laps: [1, 1] }))).toEqual([
      { id: 'round-trip', line: 'Sowed all the way round and home', seat: 1, feed: true },
      { id: 'by-a-whisker', line: 'Won by a single pebble', seat: 1, feed: false },
    ]);
    expect(featsOf(over(fresh(), { over: { kind: 'win', winner: 1, margin: 2 } }))[0]!.line).toBe('Won by two pebbles');
    expect(featsOf({ ...fresh({}, 1), over: { kind: 'draw' }, bestScoop: [9, 9] })[0]).toMatchObject({ id: 'big-scoop', seat: 1 });
  });

  it('gives a called match none', () => {
    expect(featsOf(play('6322412623').state)).toEqual([]);
  });

  it('shows where each store came from, and it adds up', () => {
    const { state } = play('63224126231', {}, 0, { forSeat: 1, optionId: 'plus-4' });
    const lines = scoreLines(state);
    expect(lines).toEqual([
      { label: 'Sown home', values: [2, 4] }, { label: 'Scooped', values: [14, 11] },
      { label: 'Swept up at the end', values: [17, 0] }, { label: 'Head Start', values: [0, 4] },
    ]);
    for (const z of [0, 1] as const) expect(lines.reduce((sum, l) => sum + Number(l.values[z]), 0)).toBe(state.pits[store(z)]);
    expect(scoreLines(play('63224126231').state).map((l) => l.label)).not.toContain('Head Start');
    expect(otherSeat(0)).toBe(1);
  });
});
