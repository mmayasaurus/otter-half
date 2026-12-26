import { describe, expect, it } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { featsOf, scoreLines, tallTales } from './report';
import { CLASSIC, game } from './rules';
import type { LiarState, Tally } from './rules';

const NONE: Tally = { bids: 8, tall: 0, caught: 0, bare: 0, lifts: 0, good: 0, spots: 0, lost: 1, rolled: 12, wild: 3 };
const names: [string, string] = ['Robin', 'Sam'];
function final(a: Partial<Tally>, b: Partial<Tally>, more: Partial<LiarState> = {}): LiarState {
  const s = game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 });
  return { ...s, left: [2, 0], over: { winner: 0 }, tally: [{ ...NONE, ...a }, { ...NONE, ...b }], ...more };
}

describe('tall tales', () => {
  const head = (a: Partial<Tally>, b: Partial<Tally>) => tallTales(final(a, b), names)?.headline;
  it('picks the first headline that fits', () => {
    expect(head({}, {})).toBe('Not one tall bid. Suspicious.');
    expect(head({ tall: 5, caught: 1 }, { tall: 3 })).toBe('Robin got four tall ones past.');
    expect(head({ tall: 3, caught: 3 }, { tall: 1, lifts: 3, good: 3 })).toBe('Sam lifted three times and was right every time.');
    expect(head({ tall: 2 }, { tall: 2, caught: 1 })).toBe('Exactly as tall as each other.');
    expect(head({ tall: 1 }, { tall: 2, caught: 1 })).toBe('Sam told the taller tales.');
    expect(tallTales(final({ bids: 0 }, {}), names)).toBeNull();
  });
  it('lists the numbers of both seats, wild ones only when they were wild', () => {
    const lines = tallTales(final({ tall: 4, caught: 1, bare: 2 }, {}), names)!.lines;
    expect(lines.map((l) => [l.label, ...l.values])).toEqual([
      ['Tall bids', '4 of 8', '0 of 8'], ['Tall ones that slipped past', '3', '0'],
      ["Bids on a face they didn't have", '2', '0'], ['Wild ones rolled', '3 of 12', '3 of 12'],
    ]);
    expect(lines[3]!.expected).toBe('about 1 in 6');
    expect(tallTales(final({}, {}, { wilds: false }), names)!.lines).toHaveLength(3);
  });
  it('sums the match up', () => {
    expect(scoreLines(final({ lifts: 4, good: 2 }, {}))).toEqual([
      { label: 'Dice left', values: [2, 0] }, { label: 'Good lifts', values: ['2 of 4', '0 of 0'] },
    ]);
  });
});

describe('feats', () => {
  const ids = (s: LiarState) => featsOf(s).map((f) => `${f.id}${f.seat}${f.feed ? '!' : ''}`);
  it('gives at most one per seat, the rarest first', () => {
    expect(ids(final({ lost: 0, tall: 0 }, {}, { brink: [3, 0] }))).toEqual(['last-die0!']);
    expect(ids(final({ lost: 0 }, { spots: 1 }))).toEqual(['full-cup0!', 'spot-on1!']);
    expect(ids(final({ lost: 0 }, {}, { start: [3, 3] }))).toEqual(['full-cup0']);
    expect(ids(final({}, {}))).toEqual(['honest0']);
    expect(ids(final({ bids: 4 }, {}))).toEqual([]);
    expect(ids(final({ tall: 1 }, { lost: 0 }, { brink: [2, 5] }))).toEqual([]);
    expect(featsOf(game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 }))).toEqual([]);
  });
  it('gives none for the known quick match', () => {
    let s = game.setup({ ...CLASSIC, dice: 3 }, { seed: 'otter', n: 0 }, { firstSeat: 0 });
    for (const m of ['b2.2', 'b3.5', 'b2.1', 'l', 'b2.5', 'l', 'b2.3', 'b4.2', 'l', 'b2.2', 'l', 'b1.1', 'l']) s = game.apply(s, game.decode!(m), s.turn as Seat).state;
    expect(featsOf(s)).toEqual([]);
  });
});
