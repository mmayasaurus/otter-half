import { describe, expect, it } from 'vitest';
import { nextInt, type Seat, type SeedCursor } from '@/kits/table-core-kit';
import { TEXT, WHY } from './content';
import { BAR, OFF, playSteps, positionKey } from './moves';
import { decode, game, legalMoves, newState, type BgState } from './rules';
import { side } from './testkit';
import { FRESH, canonicalFor, chooseDie, diceView, look, stepBack, tap, type Local } from './turn';

function position(mine: string, theirs: string, dice: [number, number]): BgState {
  return { ...newState({ start: 'classic' }, { seed: 'bg-1', n: 0 }), pts: [side(mine), side(theirs)], dice, turn: 0 };
}
/** Taps one after another; every one of them has to move something. */
function tapAll(s: BgState, points: number[], from = FRESH): Local {
  return points.reduce((local, at) => {
    const r = tap(s, 0, local, at, 'Robin');
    if (r.t !== 'step') throw new Error(`${at}: ${r.line}`);
    return r.local;
  }, from);
}
const moved = (l: Local): string[] => l.steps.map((s) => `${s.from}/${s.to}`);
const OPEN = position('24:2 13:5 8:3 6:5', '24:2 13:5 8:3 6:5', [2, 6]);

describe('tapping', () => {
  it('T1: the higher die first, T2: then the rest', () => {
    const one = tapAll(OPEN, [24]);
    expect(moved(one)).toEqual(['24/18']);
    expect(look(OPEN, 0, one)).toMatchObject({ rest: [2], lead: 2, complete: false });
    const both = tapAll(OPEN, [18], one);
    expect(moved(both)).toEqual(['24/18', '18/16']);
    expect(look(OPEN, 0, both)).toMatchObject({ rest: [], lead: null, complete: true });
  });
  it('T1: the other die where the higher one does not go', () => {
    expect(moved(tapAll(OPEN, [6]))).toEqual(['6/4']);
  });
  it('T5: the die I picked leads, and only that die', () => {
    const small = chooseDie(FRESH, 2);
    expect(look(OPEN, 0, small).lead).toBe(2);
    expect(moved(tapAll(OPEN, [13, 11], small))).toEqual(['13/11', '11/5']);
    expect(tap(OPEN, 0, chooseDie(FRESH, 6), 6, 'Robin')).toEqual({ t: 'why', line: WHY.notHome, pulse: [8, 13, 24] });
  });
  it('T3: tapping where to land', () => {
    expect(moved(tapAll(OPEN, [7]))).toEqual(['13/7']);
    expect(moved(tapAll(OPEN, [4]))).toEqual(['6/4']);
    const off = position('6:1 2:1 off:13', '24:2', [6, 4]);
    expect(moved(tapAll(off, [2, OFF]))).toEqual(['6/2', '2/0']);
  });
  it('T3: the shelf, with one checker that both dice would take off', () => {
    const last = position('1:1 off:14', '24:2', [5, 3]);
    expect(tapAll(last, [OFF]).steps).toEqual([{ from: 1, die: 5, to: 0, hit: false }]);
  });
  it('T4: asks when two could land there', () => {
    const s = position('10:1 9:1 24:1', '1:2', [4, 3]);
    expect(tap(s, 0, FRESH, 6, 'Robin')).toEqual({ t: 'ask', line: TEXT.ask, pulse: [10, 9] });
    expect(moved(tapAll(s, [6], chooseDie(FRESH, 3)))).toEqual(['9/6']); // the picked die settles it
  });
  it('T6: steps back one at a time', () => {
    const both = tapAll(OPEN, [24, 18]);
    expect(moved(stepBack(both))).toEqual(['24/18']);
    expect(stepBack(stepBack(both))).toEqual(FRESH);
    expect(stepBack(FRESH)).toBe(FRESH);
  });
  it('T8: says why', () => {
    expect(tap(OPEN, 0, FRESH, 12, 'Robin')).toMatchObject({ t: 'why', line: WHY.notYours });
    expect(tap(OPEN, 0, FRESH, OFF, 'Robin')).toMatchObject({ line: WHY.notHome });
    expect(tap(OPEN, 0, tapAll(OPEN, [24, 18]), 13, 'Robin')).toMatchObject({ line: WHY.spent(false) });
  });
  it('the bar first, by tapping it or the landing point', () => {
    const s = position('bar:1 13:2', '24:2', [5, 3]);
    expect(tap(s, 0, FRESH, 13, 'Robin')).toEqual({ t: 'why', line: WHY.barFirst, pulse: [BAR] });
    expect([moved(tapAll(s, [BAR])), moved(tapAll(s, [22]))]).toEqual([['25/20'], ['25/22']]);
  });
  it('a double: the same checker four times, and one step back from the end', () => {
    const s = position('24:1 13:2', '1:2', [2, 2]);
    const all = tapAll(s, [24, 22, 20, 18]);
    expect(look(s, 0, all).complete).toBe(true);
    const back = stepBack(all);
    expect(look(s, 0, back)).toMatchObject({ complete: false, rest: [2], lead: 2 });
    expect(moved(tapAll(s, [13], back))).toEqual(['24/22', '22/20', '20/18', '13/11']);
  });
});

describe('the forced positions of the spec', () => {
  it('G1: the 6 goes first by itself; the 5 has nowhere to land', () => {
    const s = position('13:1 2:2 off:12', '3:2 11:2 17:2 off:9', [6, 5]);
    expect(moved(tapAll(s, [13, 7]))).toEqual(['13/7', '7/2']);
    expect(tap(s, 0, chooseDie(FRESH, 5), 13, 'Robin')).toEqual({ t: 'why', line: WHY.held('Robin', [8]), pulse: [8] });
  });
  it('G2: only the higher die', () => {
    const s = position('13:1 off:14', '21:2 off:13', [5, 4]);
    expect(tap(s, 0, chooseDie(FRESH, 4), 13, 'Robin')).toEqual({ t: 'why', line: 'Only one die fits this turn, so it has to be the 5.', pulse: [13] });
    const done = tapAll(s, [13]);
    expect(look(s, 0, done)).toMatchObject({ complete: true, rest: [4] });
  });
  it('a die that would strand the other', () => {
    const s = position('20:1 13:1 off:13', '23:2 16:2 11:2 off:9', [6, 5]);
    expect(tap(s, 0, chooseDie(FRESH, 5), 13, 'Robin')).toMatchObject({ t: 'why', line: 'That would strand your 6. Both dice have to be played when they can be.' });
  });
});

describe('the row of dice', () => {
  it('in rolled order, one leading', () => {
    expect(diceView([2, 6], [], 6)).toEqual([{ value: 2, used: false, lead: false }, { value: 6, used: false, lead: true }]);
    expect(diceView([2, 6], [{ from: 24, die: 6 }], 2)).toEqual([{ value: 2, used: false, lead: true }, { value: 6, used: true, lead: false }]);
  });
  it('a double lies as four', () => {
    expect(diceView([3, 3], [{ from: 9, die: 3 }], 3).map((d) => `${d.used ? 'x' : ''}${d.lead ? '!' : ''}`)).toEqual(['x', '!', '', '']);
  });
});

it('whatever order it was tapped in, the listed play is found', () => {
  let cur: SeedCursor = { seed: 'taps', n: 0 };
  const draw = (max: number): number => {
    const [v, next] = nextInt(cur, max);
    cur = next;
    return v;
  };
  let s = newState({ start: 'classic' }, { seed: 'taps/0', n: 0 });
  let turns = 0;
  let longWay = 0;
  while (turns < 200) {
    if (s.over) s = newState({ start: turns % 2 ? 'hyper' : 'classic' }, { seed: `taps/${turns}`, n: 0 });
    const seat: Seat = s.turn;
    if (s.phase === 'move') {
      let local = FRESH;
      for (let at = look(s, seat, local); !at.complete; at = look(s, seat, local)) {
        const step = at.playable[draw(at.playable.length)]!;
        local = { steps: [...local.steps, step], chosen: null };
      }
      const legal = legalMoves(s, seat);
      const found = canonicalFor(s, seat, local.steps, legal);
      if (found?.t !== 'play') throw new Error(`no listed play for ${moved(local).join(' ')}`);
      const listed = playSteps(s.pts, seat, found.steps);
      expect(positionKey(listed.pts)).toBe(positionKey(look(s, seat, local).pts));
      if (moved(local).join() !== moved({ steps: listed.landed, chosen: null }).join()) longWay += 1;
      s = game.apply(s, found, seat).state;
      turns += 1;
    } else s = game.apply(s, decode('r'), seat).state;
  }
  expect(longWay).toBeGreaterThan(20);
});
