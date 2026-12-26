import { describe, expect, it } from 'vitest';
import { ARCADE_GAMES, findVariant, getVariant } from '../catalog';
import type { ArcadeGameId } from '../types';
import { acceptsEntry, dailyView, isSplit, nextDailyAction, pairBand, pairScoreFor, pairScoreOf, pickDaily, shoreline, tideFor } from './daily';
import type { DailyEntry, DayDoc } from './daily';
import { pairView } from './sealed';
import { shiftDay } from './seeds';

const six = ['hold-paws', 'raftwright', 'sand-sketches', 'seaglass-voyage', 'tidestack', 'urchin-hunt'].map((n) => `arcade-${n}`);
const games = (ids: readonly string[]) => ARCADE_GAMES.filter((g) => ids.includes(g.id));

describe('rotation', () => {
  it('reproduces the reference table', () => {
    const table = `tidestack urchin-hunt sand-sketches hold-paws raftwright seaglass-voyage sand-sketches
      tidestack raftwright urchin-hunt hold-paws seaglass-voyage tidestack seaglass-voyage`.split(/\s+/);
    table.forEach((name, i) => {
      expect(pickDaily('raft-demo', shiftDay('2026-12-21', i), games(six))?.gameId, `day ${i}`).toBe(`arcade-${name}`);
    });
    expect(pickDaily('raft-demo', '2026-12-25', games(six))).toMatchObject({ variantId: 'deck20' });
  });

  it('handles none, one and two candidates', () => {
    expect(pickDaily('r', '2026-12-25', [])).toBeUndefined();
    expect(pickDaily('r', '2026-12-25', games(['arcade-pearl-volley']))).toBeUndefined(); // no daily variant
    expect(pickDaily('r', '2026-12-25', games(['arcade-cairn']))?.gameId).toBe('arcade-cairn');
    const two = games(['arcade-raftwright', 'arcade-tidestack']);
    expect(pickDaily('raft-demo', '2026-12-25', two)?.gameId).toBe('arcade-tidestack');
    expect(pickDaily('raft-demo', '2026-12-26', two)?.gameId).toBe('arcade-raftwright');
  });

  it('never depends on the order of the games', () => {
    const list = games(six);
    expect(pickDaily('r', '2026-12-25', [...list].reverse())).toEqual(pickDaily('r', '2026-12-25', list));
  });

  it('steps past yesterday\'s game when the installed set changed', () => {
    const today = pickDaily('raft-demo', '2026-12-25', games(six))!;
    const guarded = pickDaily('raft-demo', '2026-12-25', games(six), today.gameId)!;
    expect(guarded.gameId).not.toBe(today.gameId);
    expect(pickDaily('raft-demo', '2026-12-25', games(six), 'arcade-cairn')).toEqual(today);
  });

  it('plays no game two days running over 3000 days, and every game once per cycle', () => {
    const daily = ARCADE_GAMES.filter((g) => g.variants.some((v) => v.daily));
    for (const size of [3, 6, 14]) {
      const set = daily.slice(0, size);
      expect(set).toHaveLength(size);
      let before = '';
      const counts = new Map<string, number>();
      for (let i = 0; i < 3000; i++) {
        const id = pickDaily('prop', shiftDay('2026-01-01', i), set)!.gameId;
        expect(id).not.toBe(before);
        before = id;
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      for (const n of counts.values()) expect(Math.abs(n - 3000 / size)).toBeLessThanOrEqual(1);
    }
  }, 60_000); // a fifth of a second alone, but 9000 days on a crowded machine pass the default limit
});

describe('pair score', () => {
  const sprint = getVariant('arcade-tidestack', 'sprint');
  const urchin = getVariant('arcade-urchin-hunt', 'solo10');

  it('matches the vectors for both directions', () => {
    expect(tideFor(sprint.score, sprint.par, 12400)).toBe(100);
    expect(tideFor(sprint.score, sprint.par, 7000)).toBe(60);
    expect(pairScoreOf(100, 60)).toBe(80);
    expect(tideFor(urchin.score, urchin.par, 131000)).toBe(80);
    expect(tideFor(urchin.score, urchin.par, 402000)).toBe(20);
    expect(tideFor(sprint.score, sprint.par, 0)).toBe(20);
  });

  it('bands at 40, 60 and 80', () => {
    expect([0, 39, 40, 59, 60, 79, 80, 100].map(pairBand)).toEqual([
      'ripple', 'ripple', 'swell', 'swell', 'wave', 'wave', 'spring-tide', 'spring-tide',
    ]);
  });
});

const entry = (score: number, over: Partial<DailyEntry> = {}): DailyEntry => ({
  score, durationMs: 60_000, comfort: 'rolling', at: 1, gameId: 'arcade-tidestack', variantId: 'sprint', seed: 9, rulesVersion: 1, ...over,
});
const openDoc = (v: DailyEntry) => ({ data: { v, at: 1 }, locked: false });
const lockedDoc = { data: null, locked: true };
const pin: DayDoc = { gameId: 'arcade-tidestack', variantId: 'sprint', seed: 9 };

function view(over: { today?: string; mine?: DailyEntry; theirs?: DailyEntry | 'locked'; pin?: DayDoc | null; installed?: boolean }) {
  const theirs = over.theirs === 'locked' ? lockedDoc : over.theirs && openDoc(over.theirs);
  return dailyView({
    raftDay: '2026-12-25', today: over.today ?? '2026-12-25', me: 'me', pin: over.pin === null ? undefined : over.pin ?? pin,
    pick: { gameId: 'arcade-cairn', variantId: 'height', seed: 3 },
    pair: pairView<DailyEntry>(over.mine && openDoc(over.mine), theirs), installed: () => over.installed ?? true, variant: findVariant,
  })!;
}

describe('the view of a day', () => {
  it('follows the pin over the local pick', () => {
    expect(view({}).gameId).toBe('arcade-tidestack');
    expect(view({ pin: null }).gameId).toBe('arcade-cairn');
  });

  it('hides the partner\'s score until both are in', () => {
    const before = view({ theirs: 'locked' });
    expect(before).toMatchObject({ theirsIn: true, revealed: false, canPlay: true });
    expect(before.theirs).toBeUndefined();
    const after = view({ mine: entry(12400), theirs: entry(7000) });
    expect(after).toMatchObject({ revealed: true, pairScore: 80, canPlay: false });
    expect(after.theirs?.score).toBe(7000);
  });

  it('opens a lone dip when the day is over, without a pair score', () => {
    const lone = view({ mine: entry(7000), today: '2026-12-26' });
    expect(lone).toMatchObject({ revealed: true, closed: true, canPlay: false });
    expect(lone.pairScore).toBeUndefined();
  });

  it('cannot be played when the game is missing or the day has passed', () => {
    expect(view({ installed: false }).canPlay).toBe(false);
    expect(view({ today: '2026-12-26' }).canPlay).toBe(false);
  });

  it('still reads after the sealed entries are pruned', () => {
    const old = view({ today: '2027-02-01', pin: { ...pin, both: true, pairScore: 71, scores: { me: 5, you: 6 }, revealedAt: 4 } });
    expect(old).toMatchObject({ revealed: true, pairScore: 71, theirsIn: true });
    expect([old.mine?.score, old.theirs?.score]).toEqual([5, 6]);
  });

  it('keeps both scores, comfort and lateness when only one phone has pruned its entry', () => {
    const kept = { me: { comfort: 'calm' as const, at: 7 }, you: { comfort: 'choppy' as const, at: 9, onDay: false } };
    const both = { ...pin, both: true, pairScore: 71, scores: { me: 5, you: 6 }, revealedAt: 4, kept };
    for (const left of [{ theirs: 'locked' as const }, { mine: entry(5) }]) {
      const old = view({ today: '2027-02-01', pin: both, ...left });
      expect([old.mine?.score, old.theirs?.score, old.theirsIn]).toEqual([5, 6, true]);
    }
    const old = view({ today: '2027-02-01', pin: both });
    expect(old.mine).toEqual({ score: 5, durationMs: 0, comfort: 'calm', at: 7 });
    expect(old.theirs).toEqual({ score: 6, durationMs: 0, comfort: 'choppy', at: 9, onDay: false });
  });

  it('says so until I have opened a day both dipped, and only while it is recent', () => {
    const both = { mine: entry(5), theirs: entry(6) };
    expect(view(both).unopened).toBe(true);
    expect(view({ ...both, pin: { ...pin, both: true, seen: { you: true } } }).unopened).toBe(true);
    expect(view({ ...both, pin: { ...pin, both: true, seen: { me: true } } }).unopened).toBeUndefined();
    expect(view({ ...both, today: '2026-12-28' }).unopened).toBeUndefined(); // days from before `seen` existed
    expect(view({ mine: entry(5), today: '2026-12-26' }).unopened).toBeUndefined();
  });

  it('never fills in a kept score while the pair is only half in', () => {
    const half = view({ theirs: 'locked', pin: { ...pin, scores: { you: 6 } } });
    expect(half.theirs).toBeUndefined();
  });

  it('collects the days both dipped across years, newest first', () => {
    const d = (id: string, both = true) => ({ id, data: { ...pin, both, pairScore: 50 } });
    const years = [[d('2028-01-02'), d('2028-01-05', false), d('2028-01-09')], [], [d('2026-12-30'), d('2026-12-31')]];
    expect(shoreline(years, 9).map((x) => x.raftDay)).toEqual(['2028-01-09', '2028-01-02', '2026-12-31', '2026-12-30']);
    expect(shoreline(years, 3)).toHaveLength(3);
  });

  it('marks different pools and different rules', () => {
    const other = entry(131000, { gameId: 'arcade-urchin-hunt', variantId: 'solo10' });
    expect(isSplit(entry(1), other)).toBe(true);
    expect(pairScoreFor(entry(12400), other, findVariant)).toBe(90);
    expect(view({ mine: entry(12400), theirs: other }).split).toBe(true);
    expect(view({ mine: entry(1), theirs: entry(2, { rulesVersion: 2 }) }).mixedRules).toBe(true);
  });
});

describe('settling a day', () => {
  const act = (o: { today: string; mine?: DailyEntry; theirs?: DailyEntry | 'locked'; pin?: DayDoc; mounted?: boolean }) => nextDailyAction({
    raftDay: '2026-12-25', today: o.today, me: 'me', pin: o.pin ?? pin, mounted: o.mounted ?? false, variant: findVariant,
    pair: pairView<DailyEntry>(o.mine && openDoc(o.mine), o.theirs === 'locked' ? lockedDoc : o.theirs && openDoc(o.theirs)),
  });

  it('settles once when both dipped', () => {
    const both = { today: '2026-12-25', mine: entry(12400), theirs: entry(7000) };
    expect(act(both)).toMatchObject({ type: 'both', pairScore: 80 });
    expect(act({ ...both, pin: { ...pin, both: true } })).toBeUndefined();
  });

  it('voids only a closed day the partner dipped, and never under a mounted run', () => {
    expect(act({ today: '2026-12-25', theirs: 'locked' })).toBeUndefined();
    expect(act({ today: '2026-12-26', theirs: 'locked' })).toEqual({ type: 'void' });
    expect(act({ today: '2026-12-26', theirs: 'locked', mounted: true })).toBeUndefined();
    expect(act({ today: '2026-12-26' })).toBeUndefined();
  });

  it('keeps a lone score once', () => {
    expect(act({ today: '2026-12-26', mine: entry(7) })).toEqual({ type: 'keep-score', score: 7 });
    expect(act({ today: '2026-12-26', mine: entry(7), pin: { ...pin, scores: { me: 7 } } })).toBeUndefined();
  });

  it('accepts a run for today and one that crossed midnight', () => {
    expect(acceptsEntry('2026-12-25', '2026-12-25')).toBe(true);
    expect(acceptsEntry('2026-12-25', '2026-12-26')).toBe(true);
    expect(acceptsEntry('2026-12-25', '2026-12-27')).toBe(false);
    expect(acceptsEntry('2026-12-26', '2026-12-25')).toBe(false);
  });
});

it('every catalog id used here exists', () => {
  const ids: ArcadeGameId[] = ARCADE_GAMES.map((g) => g.id);
  expect(six.every((id) => ids.includes(id as ArcadeGameId))).toBe(true);
});
