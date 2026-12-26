import { describe, expect, it } from 'vitest';
import { CATALOG, A, B, T0, drawn, result, wonBy } from './fixtures';
import { stamps, tiltOf, unseenStamps } from './passport';

const FOUR = 'table-four-in-a-row';

describe('the passport', () => {
  it('stamps a game with its first full match together', () => {
    const short = wonBy(A, { rewarded: false });
    const first = wonBy(B, { passport: true });
    const all = stamps([wonBy(A), drawn(), first, short].sort((a, b) => b.finishedAt - a.finishedAt), CATALOG);
    expect(Object.keys(all)).toEqual([FOUR]);
    expect(all[FOUR]!.first.passport ?? false).toBe(all[FOUR]!.first === first);
  });

  it('takes the earliest and counts the rest', () => {
    const [first, second, third] = [wonBy(B, { passport: true }), wonBy(A), drawn()];
    const all = stamps([third!, first!, second!], CATALOG);
    expect(all[FOUR]).toMatchObject({ first, stampedAt: first!.finishedAt, playedSince: 2 });
    expect(all[FOUR]!.first.passport).toBe(true); // the record core paid for
  });

  it('a draw stamps; a short match, a team match or a game off the shelf does not', () => {
    expect(stamps([drawn()], CATALOG)[FOUR]).toBeDefined();
    expect(stamps([wonBy(A, { rewarded: false }), result({ mode: 'team', seats: [A, 'tide'] })], CATALOG)).toEqual({});
    expect(stamps([wonBy(A, { game: 'table-chess' })], CATALOG.filter((e) => e.id !== 'table-chess'))).toEqual({});
  });

  it('unseen ones arrive oldest first', () => {
    const all = stamps([wonBy(A, { game: 'table-go', finishedAt: T0 + 5 }), wonBy(A, { game: 'table-hex', finishedAt: T0 + 1 }), wonBy(A, { game: 'table-chess', finishedAt: T0 })], CATALOG);
    expect(unseenStamps(all, { 'table-chess': 1 }).map((s) => s.game)).toEqual(['table-hex', 'table-go']);
  });

  it('tilts each stamp by a fixed angle within seven degrees, and not all the same way', () => {
    const tilts = CATALOG.map((e) => tiltOf(e.id));
    expect(tilts.every((t) => Number.isInteger(t) && t >= -7 && t <= 7)).toBe(true);
    expect(new Set(tilts).size).toBeGreaterThan(6);
    expect(tilts).toEqual(CATALOG.map((e) => tiltOf(e.id)));
  });
});
