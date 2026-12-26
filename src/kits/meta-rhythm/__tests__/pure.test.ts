import { describe, expect, it } from 'vitest';
import { countDays as bitsSet, hasDay, orMasks, popcount, setBit, withDay } from '../bits';
import { addDays, dayKeyAt, dayRange, dayStartMs, diffDays, isDayKey, nextRolloverMs, weekdayOf } from '../daykey';
import { EMPTY_RAFT_STATE } from '../docs';
import type { DayDoc, PawState } from '../docs';
import { addWeeks, daysOfIsoWeek, isoWeekOf } from '../isoweek';
import {
  ashoreLength, chartDays, clampAshoreDays, countBothDay, dayPoints, dayRecord, isMilestone, isSharedLoopKind, longerBy, markFor, milestoneKey,
  nextMilestone, nextTideMark, tierFor, weekPoints,
} from '../marks';
import { padView, pawCaption, resolvePress } from '../paw';
import { tallyId, tallyView } from '../tallyview';
import { waterLevel } from '../components/water';

const M = ['a', 'b'] as const;
const both: DayDoc = { day: 'x', stamps: { a: true, b: true } };
const one: DayDoc = { day: 'x', stamps: { a: true } };

describe('day keys', () => {
  // The reference table of the spec, 4.1.
  it.each([
    ['2026-03-10T03:59:59Z', 'Europe/London', '2026-03-09'], ['2026-03-10T04:00:00Z', 'Europe/London', '2026-03-10'],
    ['2026-07-04T07:59:00Z', 'America/New_York', '2026-07-03'], ['2026-07-04T08:00:00Z', 'America/New_York', '2026-07-04'],
    ['2026-12-31T18:59:00Z', 'Asia/Tokyo', '2026-12-31'], ['2026-12-31T19:00:00Z', 'Asia/Tokyo', '2027-01-01'],
    ['2026-03-08T07:59:00Z', 'America/New_York', '2026-03-07'], ['2026-03-08T08:00:00Z', 'America/New_York', '2026-03-08'],
    ['2026-11-01T08:59:00Z', 'America/New_York', '2026-10-31'], ['2026-11-01T09:00:00Z', 'America/New_York', '2026-11-01'],
    ['2026-05-05T22:29:00Z', 'Asia/Kolkata', '2026-05-05'], ['2026-05-05T22:30:00Z', 'Asia/Kolkata', '2026-05-06'],
    // Acceptance 6: apart in real time but the same label, then the same instant and two labels.
    ['2026-01-14T20:00:00Z', 'Asia/Tokyo', '2026-01-15'], ['2026-01-16T03:00:00Z', 'America/New_York', '2026-01-15'],
    ['2026-01-15T20:00:00Z', 'Asia/Tokyo', '2026-01-16'], ['2026-01-15T20:00:00Z', 'America/New_York', '2026-01-15'],
  ])('reference: %s in %s is %s', (iso, zone, day) => expect(dayKeyAt(Date.parse(iso), zone)).toBe(day));
  it.each([
    ['2026-03-09T03:59:59Z', 'UTC', '2026-03-08'],
    ['2026-03-09T04:00:00Z', 'UTC', '2026-03-09'],
    ['2026-03-10T00:30:00Z', 'America/New_York', '2026-03-09'],
    ['2026-03-10T00:30:00Z', 'Asia/Tokyo', '2026-03-10'],
    ['2026-01-01T02:00:00Z', 'Europe/London', '2025-12-31'],
    ['2026-01-01T04:00:00Z', 'Europe/London', '2026-01-01'],
    // Spring forward in New York, 8 March 2026: 03:59 EDT is 07:59Z, 04:00 EDT is 08:00Z
    ['2026-03-08T07:59:00Z', 'America/New_York', '2026-03-07'],
    ['2026-03-08T08:00:00Z', 'America/New_York', '2026-03-08'],
    // Fall back, 1 November 2026: 04:00 EST is 09:00Z
    ['2026-11-01T08:59:00Z', 'America/New_York', '2026-10-31'],
    ['2026-11-01T09:00:00Z', 'America/New_York', '2026-11-01'],
    // Half and quarter hour zones
    ['2026-05-04T22:29:00Z', 'Asia/Kolkata', '2026-05-04'],
    ['2026-05-04T22:30:00Z', 'Asia/Kolkata', '2026-05-05'],
    ['2026-05-04T22:14:00Z', 'Asia/Kathmandu', '2026-05-04'],
    ['2026-05-04T22:15:00Z', 'Asia/Kathmandu', '2026-05-05'],
    // The two ends of the world at one instant
    ['2026-06-15T12:00:00Z', 'Pacific/Kiritimati', '2026-06-15'],
    ['2026-06-15T14:00:00Z', 'Pacific/Kiritimati', '2026-06-16'],
    ['2026-06-15T14:00:00Z', 'Etc/GMT+12', '2026-06-14'],
    ['2028-02-29T12:00:00Z', 'UTC', '2028-02-29'],
  ])('%s in %s is %s', (iso, zone, day) => expect(dayKeyAt(Date.parse(iso), zone)).toBe(day));

  it('reads an unknown zone as UTC instead of failing', () => {
    expect(dayKeyAt(Date.parse('2026-03-09T04:00:00Z'), 'Not/AZone')).toBe('2026-03-09');
  });
  it('starts each day at 04:00 on the wall, daylight saving included', () => {
    expect(new Date(dayStartMs('2026-03-08', 'America/New_York')).toISOString()).toBe('2026-03-08T08:00:00.000Z');
    expect(new Date(dayStartMs('2026-03-07', 'America/New_York')).toISOString()).toBe('2026-03-07T09:00:00.000Z');
    expect(new Date(dayStartMs('2026-11-01', 'America/New_York')).toISOString()).toBe('2026-11-01T09:00:00.000Z');
    expect(new Date(dayStartMs('2026-05-05', 'Asia/Kathmandu')).toISOString()).toBe('2026-05-04T22:15:00.000Z');
  });
  it('gives every hour of two years a label whose start and end enclose it', () => {
    for (const zone of ['America/New_York', 'Australia/Lord_Howe', 'Asia/Kolkata']) {
      for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2028, 0, 1); ms += 31 * 3_600_000) {
        const day = dayKeyAt(ms, zone);
        expect(dayStartMs(day, zone)).toBeLessThanOrEqual(ms);
        expect(nextRolloverMs(ms, zone)).toBeGreaterThan(ms);
        expect(dayKeyAt(nextRolloverMs(ms, zone), zone)).toBe(addDays(day, 1));
      }
    }
  });
  it('does label arithmetic across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(diffDays('2027-01-01', '2026-01-01')).toBe(365);
    expect(dayRange('2026-02-27', '2026-03-02')).toHaveLength(4);
    expect(dayRange('2026-03-02', '2026-02-27')).toEqual([]);
    expect(weekdayOf('2026-03-09')).toBe(0);
    expect(weekdayOf('2026-03-15')).toBe(6);
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-02-28')).toBe(true);
  });
});

describe('ISO weeks', () => {
  it.each([
    ['2026-01-01', '2026-W01'], ['2025-12-29', '2026-W01'], ['2025-12-28', '2025-W52'], ['2026-12-31', '2026-W53'],
    ['2027-01-03', '2026-W53'], ['2027-01-04', '2027-W01'], ['2028-01-01', '2027-W52'], ['2026-03-10', '2026-W11'],
    ['2026-12-27', '2026-W52'], ['2026-12-28', '2026-W53'], ['2024-12-30', '2025-W01'], ['2021-01-03', '2020-W53'],
  ])('%s is in %s', (day, week) => expect(isoWeekOf(day)).toBe(week));
  it('lists Monday to Sunday, and each of those days maps back', () => {
    for (let day = '2025-12-20'; day < '2027-02-01'; day = addDays(day, 5)) {
      const days = daysOfIsoWeek(isoWeekOf(day));
      expect(days).toHaveLength(7);
      expect(days).toContain(day);
      expect(weekdayOf(days[0]!)).toBe(0);
      expect(days.every((d) => isoWeekOf(d) === isoWeekOf(day))).toBe(true);
    }
    expect(addWeeks('2026-W53', 1)).toBe('2027-W01');
    expect(addWeeks('2026-W01', -1)).toBe('2025-W52');
  });
});

describe('month masks', () => {
  it('sets, counts and joins days, bit 31 included', () => {
    expect(popcount(setBit(setBit(0, 31), 1))).toBe(2);
    expect(setBit(0, 31)).toBeGreaterThan(0);
    const m = withDay(withDay(withDay({}, '2026-01-31'), '2026-02-01'), '2026-01-31');
    expect(bitsSet(m)).toBe(2);
    expect(hasDay(m, '2026-01-31')).toBe(true);
    expect(hasDay(m, '2026-01-30')).toBe(false);
    expect(bitsSet(orMasks(m, { '2026-02': 3 }, undefined))).toBe(3);
  });
});

describe('marks', () => {
  it('ranks both over ashore over one over none', () => {
    expect(markFor({ ...both, ashore: { a: true } }, M)).toBe('both');
    expect(markFor({ ...one, ashore: { b: true } }, M)).toBe('ashore');
    expect(markFor({ day: 'x', ashore: { a: true } }, M)).toBe('ashore');
    expect(markFor({ ...one, ashore: { b: false } }, M)).toBe('one');
    expect(markFor(undefined, M)).toBe('none');
  });
  it('never lights a day on a solo float, nor counts a stranger', () => {
    expect(markFor(both, ['a'])).toBe('one');
    expect(markFor({ day: 'x', stamps: { a: true, ghost: true } }, M)).toBe('one');
  });
  it('builds seven entries, oldest first, and knows the days before the Raft', () => {
    const days = chartDays('2026-03-10', (d) => (d === '2026-03-09' ? both : undefined), M, '2026-03-07');
    expect(days.map((d) => d.day)).toEqual(dayRange('2026-03-04', '2026-03-10'));
    expect(days.map((d) => d.before)).toEqual([true, true, true, false, false, false, false]);
    expect(days[5]!.mark).toBe('both');
    expect(days.filter((d) => d.isToday)).toEqual([days[6]]);
  });
  it('hands other kits counts and never ids', () => {
    const record = dayRecord('2026-03-09', { ...one, tucked: { a: true }, pawHold: { at: 1, live: true } }, M);
    expect(record).toEqual({ day: '2026-03-09', stamps: 1, both: false, pawHold: true, game: false, ashore: false, mark: 'one' });
  });
});

describe('Together Days', () => {
  it('counts 40 days once in any order, any number of times', () => {
    const days = dayRange('2026-01-10', addDays('2026-01-10', 39));
    const shuffled = days.map((d, i) => [d, (i * 17) % 40] as const).sort((x, y) => x[1] - y[1]).map(([d]) => d);
    const count = (list: string[]) => list.reduce((s, d) => countBothDay(s, d, 1), EMPTY_RAFT_STATE);
    const inOrder = count(days);
    const mixed = count([...shuffled, ...shuffled, ...days]);
    expect(mixed.togetherDays).toBe(40);
    expect(mixed.both).toEqual(inOrder.both);
    expect(mixed.firstBothDay).toBe(days[0]);
    expect(mixed.lastBothDay).toBe(days[39]);
    expect(Object.keys(mixed.milestones)).toEqual(['10', '25']);
    expect(countBothDay(mixed, days[3]!, 9)).toBe(mixed);
  });
  it('knows its milestones', () => {
    const table: [number, boolean, number][] = [
      [0, false, 10], [9, false, 10], [10, true, 25], [11, false, 25], [200, true, 365], [364, false, 365], [365, true, 730],
      [366, false, 730], [729, false, 730], [730, true, 1095], [731, false, 1095],
    ];
    for (const [n, is, next] of table) expect([n, isMilestone(n), nextMilestone(n)]).toEqual([n, is, next]);
    expect(milestoneKey(25)).toBe('milestone.days.25');
    expect(milestoneKey(730)).toBe('milestone.days.year');
  });
});

describe('Tide Goal', () => {
  const week = '2026-W11';
  const days = daysOfIsoWeek(week);
  const plan = (n: number, doc: DayDoc, extra?: DayDoc) => (d: string) => {
    const i = days.indexOf(d);
    return i < 0 ? undefined : i < n ? (i === 0 && extra ? extra : doc) : undefined;
  };
  it('puts a stamp made before 04:00 on Monday into the week that is ending', () => {
    expect(isoWeekOf(dayKeyAt(Date.parse('2026-03-09T03:50:00Z'), 'UTC'))).toBe('2026-W10');
    expect(isoWeekOf(dayKeyAt(Date.parse('2026-03-09T04:05:00Z'), 'UTC'))).toBe('2026-W11');
  });
  it('gives a day at most four points', () => {
    expect(dayPoints(undefined, M)).toBe(0);
    expect(dayPoints(one, M)).toBe(1);
    expect(dayPoints(both, M)).toBe(3);
    expect(dayPoints({ ...both, game: true }, M)).toBe(4);
    expect(dayPoints({ ...one, game: true }, M)).toBe(2);
  });
  it('is reachable in the ways the spec promises', () => {
    expect(weekPoints(week, plan(4, one), M)).toBe(4); // one of us, four days
    expect(tierFor(weekPoints(week, plan(2, both), M))).toBe(1); // 6
    expect(tierFor(weekPoints(week, plan(3, both), M))).toBe(2); // 9
    expect(tierFor(weekPoints(week, plan(5, both), M))).toBe(2); // 15
    expect(tierFor(weekPoints(week, plan(5, both, { ...both, game: true }), M))).toBe(3); // 16
    expect(tierFor(weekPoints(week, plan(6, both), M))).toBe(3); // 18
    expect(weekPoints(week, () => ({ ...both, game: true }), M)).toBe(28);
  });
  it('names the next mark and none after the third', () => {
    expect([0, 3, 4, 8, 9, 15, 16, 28].map(nextTideMark)).toEqual([4, 4, 9, 9, 16, 16, null, null]);
    expect([3, 4, 8, 9, 15, 16].map(tierFor)).toEqual([0, 1, 1, 2, 2, 3]);
  });
  it('raises the drawn water with every point', () => {
    for (let p = 1; p <= 28; p++) expect(waterLevel(p, [4, 9, 16])).toBeLessThan(waterLevel(p - 1, [4, 9, 16]));
    expect(waterLevel(99, [4, 9, 16])).toBe(waterLevel(28, [4, 9, 16]));
  });
});

describe('Paw Hold reducer', () => {
  const at = 1_000_000;
  const open = (day = '2026-03-10', t0 = at) => resolvePress(null, { by: 'a', day, at: t0 });
  it('opens, then joins live within a minute', () => {
    const first = open();
    expect(first.outcome).toBe('opened');
    const second = resolvePress(first.state, { by: 'b', day: '2026-03-10', at: at + 60_000 });
    expect(second).toMatchObject({ outcome: 'joined', live: true, pairId: 'paw:a:2026-03-10' });
    expect(second.state).toMatchObject({ holds: 1, waiting: null, last: { days: { a: '2026-03-10', b: '2026-03-10' } } });
    expect(resolvePress(first.state, { by: 'b', day: '2026-03-10', at: at + 60_001 }).live).toBe(false);
  });
  it('keeps one waiting print, however long, and warms it', () => {
    const first = open();
    const again = resolvePress(first.state, { by: 'a', day: '2026-03-12', at: at + 200_000_000 });
    expect(again.outcome).toBe('kept');
    expect(again.pairId).toBe(first.pairId);
    expect(again.state.waiting).toMatchObject({ day: '2026-03-10', touchedAt: at + 200_000_000 });
    expect(resolvePress(again.state, { by: 'b', day: '2026-03-12', at: at + 200_030_000 }).live).toBe(true);
  });
  it('gives one hold a day and ignores repeats and older days', () => {
    const first = open();
    for (const day of ['2026-03-10', '2026-03-09']) {
      const repeat = resolvePress(first.state, { by: 'a', day, at: at + 5 });
      expect(repeat.outcome).toBe('already');
      expect(repeat.state).toEqual(first.state);
    }
  });
  it('lets the joiner open a new print the next day', () => {
    const joined = resolvePress(open().state, { by: 'b', day: '2026-03-10', at: at + 9e6 });
    const next = resolvePress(joined.state, { by: 'b', day: '2026-03-11', at: at + 9e7 });
    expect(next.outcome).toBe('opened');
    expect(next.state.holds).toBe(1);
  });

  const ctx = { me: 'a', partner: 'b', today: '2026-03-10', pendingDays: [] as string[], lastMetDay: null as string | null };
  it('shows each state of the pad', () => {
    expect(padView(null, ctx)).toMatchObject({ state: 'open', canPress: true, mine: false });
    const mine = open().state;
    expect(padView(mine, ctx)).toMatchObject({ state: 'mine-waiting', canPress: false, mineFromEarlier: false });
    expect(padView(mine, { ...ctx, today: '2026-03-11' })).toMatchObject({ state: 'mine-waiting', canPress: true, mineFromEarlier: true });
    expect(padView(mine, { ...ctx, me: 'b', partner: 'a' })).toMatchObject({ state: 'theirs-waiting', canPress: true });
    const met = resolvePress(mine, { by: 'b', day: '2026-03-10', at: at + 5 }).state;
    expect(padView(met, { ...ctx, lastMetDay: '2026-03-10' })).toMatchObject({ state: 'complete', complete: true, liveHold: true });
    expect(padView(met, { ...ctx, today: '2026-03-11', lastMetDay: '2026-03-10' })).toMatchObject({ state: 'open', canPress: true });
    // My print from the 10th was joined during my 11th: a pair was found, and today's hold is still mine to use.
    const late = resolvePress(mine, { by: 'b', day: '2026-03-11', at: at + 9e7 }).state;
    expect(padView(late, { ...ctx, today: '2026-03-11', lastMetDay: '2026-03-11' })).toMatchObject({ state: 'open', foundPairToday: true, canPress: true });
    // Met today, and my partner has already left the next print: today stays complete.
    const next = resolvePress(met, { by: 'b', day: '2026-03-11', at: at + 6e7 }).state;
    expect(padView(next, { ...ctx, lastMetDay: '2026-03-10' })).toMatchObject({ state: 'complete', canPress: false, theirs: true });
    expect(padView(null, { ...ctx, pendingDays: ['2026-03-10'] })).toMatchObject({ state: 'mine-waiting', canPress: false });
  });
  it('rests when a westward flight steps my label back to a day already used', () => {
    const used = (state: PawState) => padView(state, { ...ctx, today: '2026-03-09', lastMetDay: '2026-03-10' });
    const mine = open().state;
    expect(used(mine)).toMatchObject({ state: 'mine-waiting', canPress: false, mine: true, mineFromEarlier: false });
    const met = resolvePress(mine, { by: 'b', day: '2026-03-10', at: at + 5 }).state;
    expect(used(met)).toMatchObject({ state: 'complete', canPress: false });
    expect(padView(null, { ...ctx, today: '2026-03-09', pendingDays: ['2026-03-10'] }).canPress).toBe(false);
    // Kept warm on the 10th, joined there with the print's own, earlier label: nothing on the pad, and nothing to hold for.
    const kept = resolvePress(open('2026-03-08').state, { by: 'a', day: '2026-03-10', at: at + 9 }).state;
    const found = used(resolvePress(kept, { by: 'b', day: '2026-03-10', at: at + 9e6 }).state);
    expect(found).toMatchObject({ state: 'open', canPress: false });
    expect(pawCaption(found, { phase: 'idle', tapMode: false, almost: false, live: false, solo: false, saved: false })).toBe('paw.found.earlier');
  });
  it('picks one line for the pad', () => {
    const base = { phase: 'idle', tapMode: false, almost: false, live: false, solo: false, saved: false } as const;
    const say = (state: PawState | null, over: Partial<Parameters<typeof pawCaption>[1]> = {}, view = {}) =>
      pawCaption(padView(state, { ...ctx, ...view }), { ...base, ...over });
    const mine = open().state;
    expect(say(null)).toBe('paw.open');
    expect(say(null, { tapMode: true })).toBe('paw.open.tap');
    expect(say(null, { meeting: true })).toBe('paw.found.earlier');
    expect(say(null, { almost: true })).toBe('paw.almost');
    expect(say(null, { phase: 'holding' })).toBe('paw.filling');
    expect(say(null, { phase: 'filling' })).toBe('paw.filling.tap');
    expect(say(null, { phase: 'holding', live: true })).toBe('paw.together');
    expect(say(mine)).toBe('paw.mine');
    expect(say(mine, { solo: true })).toBe('paw.floating');
    expect(say(mine, { saved: true })).toBe('paw.saved');
    expect(say(mine, {}, { today: '2026-03-11' })).toBe('paw.mine.earlier');
    expect(say(mine, {}, { me: 'b', partner: 'a' })).toBe('paw.theirs');
    expect(say(mine, { joining: true }, { me: 'b', partner: 'a', pendingDays: ['2026-03-10'] })).toBe('paw.mine');
  });
});

describe('gentle tallies', () => {
  it('uses valid ids and refuses a scope that is not one', () => {
    expect(tallyId('us-letters.sent', 'raft', 'm1')).toBe('us-letters.sent.raft');
    expect(tallyId('us-letters.sent', 'me', 'm1')).toBe('us-letters.sent.m1');
    for (const bad of ['a b', 'a:b', 'Us.sent', '', 'x'.repeat(41)]) expect(() => tallyId(bad, 'raft', 'm', true)).toThrow(/not a tally scope/);
    const folded = ['a b', 'a:b', 'x'.repeat(120), `${'x'.repeat(120)}y`].map((scope) => tallyId(scope, 'raft', 'm', false));
    for (const id of folded) expect(id).toMatch(/^[A-Za-z0-9._-]{1,80}$/);
    expect(new Set(folded).size).toBe(4);
  });
  it('counts days taken part, not runs', () => {
    const doc = { total: 9, days: { a: { '2026-03': { '01': 1, '02': 1, '10': 1 } }, b: { '2026-03': { '03': 1, '10': 1 } } } };
    const never = () => false;
    const raft = tallyView(doc, 'raft', 'a', M, '2026-03-10', never);
    expect(raft).toMatchObject({ total: 9, daysTakenPart: 4 });
    expect(raft.last7).toEqual(['none', 'none', 'none', 'none', 'none', 'none', 'both']);
    expect(tallyView(doc, 'me', 'a', M, '2026-03-10', never).daysTakenPart).toBe(3);
    expect(tallyView(undefined, 'raft', 'a', M, '2026-03-10', (_, id) => id === 'b').last7[0]).toBe('ashore');
  });
});

describe('notices and lengths', () => {
  it('holds shared loops only', () => {
    for (const kind of ['rhythm.paw.print', 'tidegoal.tier', 'season.start', 'recap.week']) expect(isSharedLoopKind(kind)).toBe(true);
    for (const kind of ['recap.month', 'turn', 'letter.new']) expect(isSharedLoopKind(kind)).toBe(false);
  });
  it('starts a longer stay past the present date, never short of it', () => {
    expect(ashoreLength('2026-03-16', '2026-03-10')).toBe(7);
    expect([1, 7, 13, 14].map(longerBy)).toEqual([2, 8, 14, 14]);
  });
  it('clamps an ashore length to 1..14 whole days', () => {
    expect([0, -3, 1, 6.9, 14, 99, NaN].map(clampAshoreDays)).toEqual([1, 1, 1, 6, 14, 14, 1]);
  });
});
