import { describe, expect, it } from 'vitest';
import type { CareEntry, Schedule } from '@/kits/pet-cove-kit';
import { canopySpans, previewLine, scheduleWords } from './canopy';
import { PAW_WINDOW_MS, SETTLE_MS } from './constants';
import { checkpoint, foldEntries, historyDays, initialStalk, liveStalk, readStalk, stalkView } from './growth';
import type { GrowthEvent, HoldfastMode, StalkDoc } from './types';

const A = 'ma';
const B = 'mb';
const members = [A, B];
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 2, 2, 9);
const dayKey = (n: number): string => new Date(T0 + n * DAY).toISOString().slice(0, 10);

/** An entry `d` days and `m` minutes after the first morning. Ids sort by time, as newId() does. */
function entry(by: string, d: number, m = 0, extra: Partial<CareEntry> = {}): CareEntry {
  const at = T0 + d * DAY + m * 60_000;
  return { id: `e${String(at).padStart(15, '0')}${by}`, by, kind: 'goal', source: 'pet-holdfasts', refId: 'i1', at, day: dayKey(d), warmth: 5, share: 'full', ...extra };
}
const daily: Schedule = { kind: 'daily' };
const plant = (mode: HoldfastMode, schedule: Schedule = daily): StalkDoc => initialStalk({ id: 'i1', mode, schedule }, A, T0, dayKey(0));
const all = (stalk: StalkDoc, entries: CareEntry[], now = T0): { stalk: StalkDoc; events: GrowthEvent[] } =>
  foldEntries({ stalk, entries, members, cutoff: Number.POSITIVE_INFINITY, now });
const kinds = (events: GrowthEvent[]): string[] => events.map((e) => (e.t === 'lantern' ? `lantern:${e.via}` : e.t));

describe('the canopy goal', () => {
  const cases: [Schedule, HoldfastMode, number][] = [
    [daily, 'parallel', 60],
    [daily, 'either', 42],
    [{ kind: 'weekdays', weekdays: [1, 2, 3, 4, 5] }, 'parallel', 60],
    [{ kind: 'times-per-week', times: 3 }, 'parallel', 36],
    [{ kind: 'times-per-week', times: 1 }, 'side-by-side', 12],
    [{ kind: 'every-n-days', n: 14 }, 'side-by-side', 8],
    [{ kind: 'anytime' }, 'parallel', 24],
    [{ kind: 'anytime' }, 'either', 12],
    [{ kind: 'every-n-days', n: 2 }, 'either', 21],
  ];
  it.each(cases)('%j %s → %i', (schedule, mode, goal) => expect(canopySpans(schedule, mode)).toBe(goal));

  it('says how long that is', () => {
    expect(previewLine(daily, 'either')).toBe('About six weeks of a steady rhythm to reach the canopy.');
    expect(previewLine(daily, 'parallel')).toBe('About five weeks of a steady rhythm to reach the canopy.');
    expect(previewLine({ kind: 'every-n-days', n: 30 }, 'either')).toBe('A few months of a steady rhythm to reach the canopy.');
  });

  it('puts a schedule into words', () => {
    expect(scheduleWords({ kind: 'times-per-week', times: 3, part: 'evening' })).toBe('3 times a week, evenings');
    expect(scheduleWords({ kind: 'weekdays', weekdays: [0, 6, 3] })).toBe('Wednesdays, Saturdays and Sundays');
    expect(scheduleWords({ kind: 'weekdays', weekdays: [5, 4, 3, 2, 1], part: 'any' })).toBe('Weekdays');
    expect(scheduleWords({ kind: 'anytime' })).toBe('Whenever');
  });
});

describe('Twin', () => {
  it('grows one span per person per day, however often they tick', () => {
    const r = all(plant('parallel'), [entry(A, 0), entry(A, 0, 5), entry(A, 1), entry(A, 0, 9, { refId: 'other' })]);
    expect(r.stalk).toMatchObject({ spans: 2, lanterns: 0, took: { [A]: true } });
    expect(kinds(r.events)).toEqual(['span', 'span']);
  });

  it('lights exactly one lantern, in every order of arrival', () => {
    const [mine, theirs] = [entry(A, 0), entry(B, 0, 30)];
    const orders: CareEntry[][][] = [[[mine, theirs]], [[mine], [mine, theirs]], [[theirs], [mine, theirs]]];
    for (const passes of orders) {
      let stalk = plant('parallel');
      const events: GrowthEvent[] = [];
      for (const entries of passes) {
        const r = all(stalk, entries);
        stalk = r.stalk;
        events.push(...r.events);
      }
      expect(stalk).toMatchObject({ spans: 2, lanterns: 1, lit: [dayKey(0)] });
      expect(kinds(events).filter((k) => k === 'lantern:pair')).toHaveLength(1);
    }
  });

  it('refolding changes nothing and says nothing', () => {
    const entries = [entry(A, 0), entry(B, 0), entry(A, 3)];
    const once = all(plant('parallel'), entries).stalk;
    const twice = all(once, entries);
    expect(twice.stalk).toBe(once);
    expect(twice.events).toEqual([]);
  });

  it('respects the cutoff, never touches its input and keeps its counters', () => {
    const start = Object.freeze(plant('parallel'));
    const entries = [entry(A, 0), entry(A, 1)];
    const r = foldEntries({ stalk: start, entries, members, cutoff: entries[0].at, now: T0 + 5 * DAY });
    expect(r.stalk.spans).toBe(1);
    expect(start.spans).toBe(0);
    expect(all(r.stalk, []).stalk).toBe(r.stalk);
  });

  it('knows the day its checkpoint reaches back to', () => {
    expect(all(plant('parallel'), [entry(A, 1), entry(A, 6), entry(B, 3)]).stalk.throughDay).toBe(dayKey(3));
    expect(plant('parallel').throughDay).toBe(dayKey(0));
  });

  it('can count a rest day as company', () => {
    const r = foldEntries({ stalk: plant('parallel'), entries: [entry(A, 0)], members, cutoff: Infinity, now: T0, restDays: { [B]: new Set([dayKey(0)]) } });
    expect(kinds(r.events)).toEqual(['span', 'lantern:rest']);
  });
});

describe('Either of us', () => {
  it('grows one span a day whoever does it, and lights nothing', () => {
    const r = all(plant('either'), [entry(A, 0), entry(B, 0, 4), entry(B, 1)]);
    expect(r.stalk).toMatchObject({ spans: 2, lanterns: 0 });
  });
});

describe('Side by side', () => {
  const mark = entry(A, 0, 0, { together: true });
  const paw = entry(B, 0, 45, { together: true, confirms: mark.id });

  it('grows at the mark, and stands by itself after exactly 24 hours', () => {
    const before = all(plant('side-by-side'), [mark], mark.at + PAW_WINDOW_MS - 1);
    expect(before.stalk).toMatchObject({ spans: 1, lanterns: 0 });
    expect(before.stalk.open).toHaveLength(1);
    const after = all(before.stalk, [mark], mark.at + PAW_WINDOW_MS);
    expect(after.stalk).toMatchObject({ spans: 2, lanterns: 1, open: [] });
    expect(kinds(after.events)).toEqual(['lantern:stood']);
  });

  it('a paw lights the lantern once, and time adds nothing more', () => {
    const r = all(plant('side-by-side'), [mark, paw], paw.at);
    expect(r.stalk).toMatchObject({ spans: 2, lanterns: 1, open: [], took: { [A]: true, [B]: true } });
    expect(kinds(r.events)).toEqual(['span', 'span', 'lantern:paw']);
    expect(all(r.stalk, [mark, paw], mark.at + 3 * DAY).stalk).toBe(r.stalk);
  });

  it('a paw that arrives after it stood changes nothing', () => {
    const stood = all(plant('side-by-side'), [mark], mark.at + 2 * DAY).stalk;
    const late = all(stood, [mark, paw], mark.at + 2 * DAY);
    expect(late.stalk).toMatchObject({ spans: 2, lanterns: 1 });
    expect(late.events).toEqual([]);
  });

  it('two marks for the same occasion are one session', () => {
    const r = all(plant('side-by-side'), [mark, entry(B, 0, 20, { together: true })], paw.at);
    expect(r.stalk).toMatchObject({ spans: 2, lanterns: 1, open: [] });
  });

  it('counts only entries made together', () => {
    expect(all(plant('side-by-side'), [entry(A, 0)]).stalk.spans).toBe(0);
  });
});

describe('the canopy', () => {
  const stalk = plant('either', { kind: 'every-n-days', n: 30 });
  const run = (n: number): CareEntry[] => Array.from({ length: n }, (_, d) => entry(A, d));

  it('is reached once, at the goal, and then grows fronds', () => {
    expect(stalk.goal).toBe(8);
    expect(kinds(all(stalk, run(7)).events)).not.toContain('canopy');
    const top = all(stalk, run(8));
    expect(kinds(top.events).filter((k) => k === 'canopy')).toHaveLength(1);
    expect(all(top.stalk, run(15)).stalk.fronds).toBe(0);
    expect(kinds(all(top.stalk, run(16)).events).filter((k) => k === 'frond')).toHaveLength(1);
    expect(all(stalk, run(24)).stalk.fronds).toBe(2);
  });

  it('is stamped at once and survives an undo; the span itself settles later', () => {
    const entries = run(8);
    const now = entries[7].at + 60_000;
    const pass = checkpoint(stalk, { entries, members, now });
    expect(pass.stalk).toMatchObject({ spans: 7, canopyAt: now });
    expect(kinds(pass.events).filter((k) => k === 'canopy')).toHaveLength(1);
    const undone = liveStalk(pass.stalk, { entries: entries.slice(0, 7), members, now });
    expect(undone.spans).toBe(7);
    expect(stalkView(undone, A)).toMatchObject({ stage: 'canopy', fraction: 1 });
    const settled = checkpoint(pass.stalk, { entries, members, now: now + SETTLE_MS });
    expect(settled.stalk.spans).toBe(8);
    expect(kinds(settled.events)).toEqual(['span']);
  });

  it('leaves the stored stalk alone while nothing has settled', () => {
    const e = entry(A, 0);
    expect(checkpoint(stalk, { entries: [e], members, now: e.at + 1000 }).stalk).toBe(stalk);
  });

  it('holds a Twin Pearl until both have grown it', () => {
    const twin = { ...plant('parallel'), goal: 3 };
    const alone = checkpoint(twin, { entries: run(3), members, now: T0 + 5 * DAY });
    expect(kinds(alone.events)).not.toContain('pearl');
    expect(stalkView(alone.stalk, A).pearlWaiting).toBe(true);
    expect(stalkView(alone.stalk, A, false).pearlWaiting).toBe(false);
    const theirs = entry(B, 6);
    const joined = checkpoint(alone.stalk, { entries: [...run(3), theirs], members, now: theirs.at + 1 });
    expect(kinds(joined.events)).toEqual(['pearl']);
    expect(kinds(checkpoint(joined.stalk, { entries: [...run(3), theirs], members, now: theirs.at + 2 }).events)).toEqual([]);
    expect(kinds(checkpoint(twin, { entries: run(3), members: [A], now: T0 + 5 * DAY }).events)).not.toContain('pearl');
  });
});

describe('stalkView', () => {
  const at = (spans: number) => stalkView({ ...plant('parallel'), goal: 100, spans }, A);
  it('names the stages', () => {
    expect([0, 24, 25, 59, 60, 99].map((n) => at(n).stage)).toEqual(['holdfast', 'sprout', 'frond', 'frond', 'tall', 'tall']);
    expect(stalkView({ ...plant('parallel'), goal: 100, spans: 100 }, A).stage).toBe('canopy');
    expect(at(0).heightPct).toBe(0.05);
    expect(at(50).heightPct).toBeCloseTo(0.55);
  });
  it('is the same picture after a month of nothing', () => {
    const s = all(plant('parallel'), [entry(A, 0), entry(B, 0)]).stalk;
    const later = liveStalk(s, { entries: [], members, now: T0 + 30 * DAY });
    expect(later).toBe(s);
  });
});

it('draws history from grown days and lit days only', () => {
  const s = plant('parallel');
  const h = historyDays({ ...s, spans: 40, canopyAt: 5 }, { entries: [entry(A, 0), entry(B, 0), entry(B, 2)], members, now: T0 + 3 * DAY });
  expect([...h.grew]).toEqual([dayKey(0), dayKey(2)]);
  expect([...h.lit]).toEqual([dayKey(0)]);
});

it('reads only stalks', () => {
  expect(readStalk({ v: 1, residents: [], twinBulbs: 0 })).toBeNull();
  expect(readStalk(null)).toBeNull();
  expect(readStalk({ ...plant('either'), recent: null, open: 'x' })).toMatchObject({ recent: {}, open: [], goal: 42 });
});
