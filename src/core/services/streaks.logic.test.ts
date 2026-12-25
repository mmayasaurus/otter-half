import { describe, expect, it } from 'vitest';
import { addDays } from './day';
import { GRACE_COOLDOWN_DAYS, RECENT_DAYS, emptyStreak, markStreak, normalizeStreak, syncTogether, viewStreak } from './streaks.logic';
import type { StreakState } from './streaks.logic';

const D0 = '2026-12-01';
const d = (n: number): string => addDays(D0, n);
const run = (offsets: number[], from: StreakState = emptyStreak()): StreakState =>
  offsets.reduce((s, n) => markStreak(s, d(n)), from);

describe('markStreak', () => {
  it('starts at one and grows on consecutive days', () => {
    expect(run([0])).toMatchObject({ count: 1, best: 1, total: 1, last: d(0) });
    expect(run([0, 1, 2, 3])).toMatchObject({ count: 4, best: 4, total: 4, last: d(3), graceOn: null });
  });

  it('is idempotent within a day', () => {
    const once = run([0, 1]);
    const twice = markStreak(once, d(1));
    expect(twice).toBe(once);
  });

  it('ignores a mark for an earlier day (a phone that travelled west)', () => {
    const s = run([0, 1, 2]);
    expect(markStreak(s, d(1))).toBe(s);
  });

  it('forgives a single missed day', () => {
    const s = run([0, 1, 3]);
    expect(s).toMatchObject({ count: 3, best: 3, total: 3, last: d(3), graceOn: d(2) });
  });

  it('starts over after two missed days, keeping best and total', () => {
    const s = run([0, 1, 2, 5]);
    expect(s).toMatchObject({ count: 1, best: 3, total: 4, last: d(5) });
  });

  it('does not forgive a second missed day in the same week', () => {
    // miss day 2 (forgiven), then miss day 5: only 3 days after the forgiven one
    const s = run([0, 1, 3, 4, 6]);
    expect(s).toMatchObject({ count: 1, best: 4, graceOn: d(2) });
  });

  it('forgives again once a week has passed', () => {
    const offsets = [0, 1, 3, 4, 5, 6, 7, 8];
    const missed = 2 + GRACE_COOLDOWN_DAYS; // day 9
    const s = run([...offsets, missed + 1]);
    expect(s).toMatchObject({ count: offsets.length + 1, graceOn: d(missed) });
  });

  it('cannot be kept alive by marking every other day', () => {
    const s = run([0, 2, 4, 6]);
    expect(s.count).toBe(1);
    expect(s.best).toBe(2);
  });

  it('remembers recent days, oldest first, bounded', () => {
    expect(run([0, 1, 3]).recent).toEqual([d(0), d(1), d(3)]);
    const long = run(Array.from({ length: 40 }, (_, i) => i));
    expect(long.recent).toHaveLength(RECENT_DAYS);
    expect(long.recent[long.recent.length - 1]).toBe(d(39));
    expect(long.recent[0]).toBe(d(40 - RECENT_DAYS));
    expect(long.count).toBe(40);
  });

  it('works across month and year ends', () => {
    let s = markStreak(emptyStreak(), '2026-12-30');
    s = markStreak(s, '2026-12-31');
    s = markStreak(s, '2027-01-01');
    expect(s.count).toBe(3);
  });
});

describe('viewStreak', () => {
  it('shows nothing before the first mark', () => {
    expect(viewStreak(emptyStreak(), d(0))).toEqual({ count: 0, best: 0, total: 0, doneToday: false, resting: false, last: null });
  });

  it('shows the run on the day it was marked and the day after', () => {
    const s = run([0, 1, 2]);
    expect(viewStreak(s, d(2))).toMatchObject({ count: 3, doneToday: true, resting: false });
    expect(viewStreak(s, d(3))).toMatchObject({ count: 3, doneToday: false, resting: false });
  });

  it('keeps the run alive, resting, through one missed day', () => {
    const s = run([0, 1, 2]);
    expect(viewStreak(s, d(4))).toMatchObject({ count: 3, doneToday: false, resting: true });
  });

  it('lets go quietly after that, keeping best and total', () => {
    const s = run([0, 1, 2]);
    expect(viewStreak(s, d(5))).toEqual({ count: 0, best: 3, total: 3, doneToday: false, resting: false, last: d(2) });
  });

  it('does not show a rest it would not grant', () => {
    const s = run([0, 1, 3, 4]); // day 2 already forgiven
    expect(viewStreak(s, d(5))).toMatchObject({ count: 4, resting: false });
    expect(viewStreak(s, d(6))).toMatchObject({ count: 0, resting: false });
  });

  it('agrees with what marking would do', () => {
    const cases: number[][] = [[0], [0, 1], [0, 1, 3], [0, 1, 3, 4], [0, 2], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]];
    for (const offsets of cases) {
      const s = run(offsets);
      const lastDay = offsets[offsets.length - 1];
      for (let ahead = 1; ahead <= 4; ahead++) {
        const view = viewStreak(s, d(lastDay + ahead));
        const marked = markStreak(s, d(lastDay + ahead));
        if (view.count > 0) expect(marked.count).toBe(view.count + 1);
        else expect(marked.count).toBe(1);
      }
    }
  });

  it('treats a day key behind the last mark as the same day', () => {
    const s = run([0, 1, 2]);
    expect(viewStreak(s, d(1))).toMatchObject({ count: 3, doneToday: false });
  });
});

describe('normalizeStreak', () => {
  it('gives an empty streak for nothing or junk', () => {
    expect(normalizeStreak(undefined)).toEqual(emptyStreak());
    expect(normalizeStreak({ count: 5, last: 'yesterday' })).toEqual(emptyStreak());
  });

  it('repairs partial documents', () => {
    const s = normalizeStreak({ count: 4, last: d(3), recent: [d(3), 'x', d(1)] });
    expect(s).toEqual({ count: 4, best: 4, total: 1, last: d(3), graceOn: null, recent: [d(1), d(3)] });
  });
});

describe('normalizeStreak with loose days', () => {
  it('counts days marked before the document had been read on top of it', () => {
    const s = normalizeStreak({ ...run([0, 1, 2]), days: { [d(3)]: 1, [d(4)]: 1 } });
    expect(s).toMatchObject({ count: 5, best: 5, total: 5, last: d(4) });
    expect(s.recent).toEqual([d(0), d(1), d(2), d(3), d(4)]);
  });

  it('ignores loose days it already knows, and junk', () => {
    expect(normalizeStreak({ ...run([0, 1, 2]), days: { [d(1)]: 1, [d(2)]: 1, nope: 1 } })).toEqual(run([0, 1, 2]));
    expect(normalizeStreak({ days: { [d(0)]: 1 } })).toEqual(run([0]));
  });
});

describe('syncTogether', () => {
  it('counts only days both partners marked', () => {
    const t = syncTogether(emptyStreak(), [d(0), d(1), d(2)], [d(1), d(2), d(3)]);
    expect(t).toMatchObject({ count: 2, total: 2, last: d(2) });
  });

  it('is stable when run again, on either phone', () => {
    const mine = [d(0), d(1), d(2)];
    const theirs = [d(0), d(1), d(2)];
    const once = syncTogether(emptyStreak(), mine, theirs);
    expect(syncTogether(once, mine, theirs)).toBe(once);
    expect(syncTogether(emptyStreak(), theirs, mine)).toEqual(once);
  });

  it('continues an existing shared streak from newer common days only', () => {
    const start = syncTogether(emptyStreak(), [d(0), d(1)], [d(0), d(1)]);
    const next = syncTogether(start, [d(0), d(1), d(2), d(3)], [d(1), d(2), d(3)]);
    expect(next).toMatchObject({ count: 4, total: 4, last: d(3) });
  });

  it('gives the pair the same one-day grace', () => {
    const t = syncTogether(emptyStreak(), [d(0), d(1), d(2), d(3)], [d(0), d(1), d(3)]);
    expect(t).toMatchObject({ count: 3, graceOn: d(2), last: d(3) });
  });

  it('starts again after a longer gap without losing best', () => {
    const t = syncTogether(emptyStreak(), [d(0), d(1), d(2), d(6)], [d(0), d(1), d(2), d(6)]);
    expect(t).toMatchObject({ count: 1, best: 3, total: 4 });
  });

  it('catches up after both marked at the same moment and neither phone saw the other', () => {
    // Both marked day 2 simultaneously; the shared streak still ends on day 1 until a phone reconciles.
    const before = syncTogether(emptyStreak(), [d(0), d(1)], [d(0), d(1)]);
    const mine = [d(0), d(1), d(2), d(3)];
    const theirs = [d(0), d(1), d(2)];
    expect(syncTogether(before, mine, theirs)).toMatchObject({ count: 3, last: d(2) });
  });

  it('does nothing when there is no common day', () => {
    const empty = emptyStreak();
    expect(syncTogether(empty, [d(0)], [d(1)])).toBe(empty);
    expect(syncTogether(empty, [], [])).toBe(empty);
  });
});
