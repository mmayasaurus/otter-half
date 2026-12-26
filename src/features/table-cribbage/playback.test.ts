import { describe, expect, it } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { formatCards } from '@/kits/table-cards-kit';
import { advance, earners, hurry, scoreLine, scoresBefore } from './playback';
import { CLASSIC, currentCount, game, type CribEvent } from './rules';

describe('playing a commit event by event', () => {
  it('ends where the next position begins, seen from either seat', () => {
    for (let g = 0; g < 12; g++) {
      let s = game.setup({ target: 61, countIt: g % 3 === 0 }, { seed: `play${g}`, n: 0 }, { firstSeat: (g % 2) as Seat });
      for (let n = g; !s.over; n++) {
        const due = game.toMove(s);
        const seat: Seat = due === 'both' ? ((n % 2) as Seat) : due!;
        const moves = game.legalMoves(s, seat);
        const move = moves[(n * 7) % moves.length]!;
        const away = move.t === 'crib' ? move.slots.map((i) => s.hand[seat][i]!) : [];
        const r = game.apply(s, move, seat);
        for (const me of [0, 1] as const) {
          const before = game.viewFor!(s, me);
          const after = game.viewFor!(r.state, me);
          const events = r.events.flatMap((e) => game.eventFor!(e, me) ?? []);
          const end = events.reduce((t, e) => advance(t, e, me, seat === me ? away : []), before);
          if (before.dealNo !== after.dealNo) continue;
          expect(end.pile).toEqual(after.pile);
          expect(end.hand.map((h) => h.length)).toEqual(after.hand.map((h) => h.length));
          expect(end.laid.map((h) => h.length)).toEqual(after.laid.map((h) => h.length));
          expect(end.hand[me]).toEqual(after.hand[me]);
          expect(end.cut).toEqual(after.cut);
          if (!after.over) expect(currentCount(end)).toBe(currentCount(after));
          if (move.t !== 'count') expect(end.scores).toEqual(after.scores); // a count that is done uncovers the pegs
          expect(hurry(events)).toBeGreaterThan(0.1);
        }
        s = r.state;
      }
    }
  });

  it('says what a card earned, and which cards did', () => {
    const s = { ...game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 }), pile: [6, 7, 8].map((c) => ({ c, by: 0 as Seat })) };
    const run: Extract<CribEvent, { t: 'score' }> = { t: 'score', seat: 0, pts: 3, full: 3, why: 'run', at: 9 };
    expect(scoreLine(run)).toBe('Run of three for 3');
    expect(formatCards(earners(s, run))).toBe('7S 8S 9S');
    expect(scoreLine({ ...run, why: 'pair', full: 6, pts: 6 })).toBe('Three alike for 6');
    expect(earners(s, { ...run, why: 'heels' })).toEqual([]);
    expect(scoresBefore([9, 4], [run])).toEqual([6, 4]);
    expect(scoresBefore([9, 4], null)).toEqual([9, 4]);
  });
});
