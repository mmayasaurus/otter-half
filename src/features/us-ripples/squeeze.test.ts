import { describe, expect, it } from 'vitest';
import { HOLD_STALE_MS, MAX_HOLD_SECS, PAW_TAP_COOLDOWN_MS, WARM_MS } from './constants';
import {
  anchorZone, freshHold, holdClock, holdSecs, inTheWater, milestoneAt, milestonesCrossed, myOpenPrints, pipsFilled, pressMoment,
  printView, printsForMe, printsToEvict, shouldPawTap, squeezeView,
} from './squeeze';
import type { PawPrint, Row } from './types';

const T = 1_800_000_000_000;
const none = new Set<string>();
const view = (mine: number | null, theirs: number | null, now: number, done: ReadonlySet<string> = none) =>
  squeezeView({ mine, theirs, now, done });

describe('freshHold', () => {
  it('reads a fresh heartbeat', () => {
    expect(freshHold({ t0: T, beat: T + 500 }, true, T + 1000)).toBe(T);
  });
  it('is null when absent, malformed, offline or stale', () => {
    expect(freshHold(null, true, T)).toBeNull();
    expect(freshHold(undefined, true, T)).toBeNull();
    expect(freshHold('hold', true, T)).toBeNull();
    expect(freshHold({ t0: 'x', beat: T }, true, T)).toBeNull();
    expect(freshHold({ t0: Number.NaN, beat: T }, true, T)).toBeNull();
    expect(freshHold({ t0: T, beat: T }, false, T)).toBeNull();
    expect(freshHold({ t0: T, beat: T }, true, T + HOLD_STALE_MS)).toBe(T);
    expect(freshHold({ t0: T, beat: T }, true, T + HOLD_STALE_MS + 1)).toBeNull();
  });
});

describe('squeezeView', () => {
  it('walks idle → theirs → alone → linked → complete', () => {
    expect(view(null, null, T).phase).toBe('idle');
    expect(view(null, T, T).phase).toBe('theirs');
    expect(view(T, null, T + 100)).toMatchObject({ phase: 'alone', aloneMs: 100, warmed: false, sid: null, beat: -1 });
    expect(view(T, T + 200, T + 300).phase).toBe('linked');
    expect(view(T, T + 200, T + 3200).phase).toBe('complete');
  });
  it('warms a print after two seconds alone', () => {
    expect(view(T, null, T + WARM_MS - 1).warmed).toBe(false);
    expect(view(T, null, T + WARM_MS).warmed).toBe(true);
  });
  it('gives both phones the same link and id', () => {
    const a = view(T, T + 740, T + 1500);
    const b = view(T + 740, T, T + 1500);
    expect(a).toEqual(b);
    expect(a.linkAt).toBe(T + 740);
    expect(a.sid).toBe(`sq-${T + 740}`);
  });
  it.each([[0, 0], [999, 0], [1000, 1], [2999, 2], [3000, 3]])('at %i ms the beat is %i', (ms, beat) => {
    expect(view(T, T, T + ms).beat).toBe(beat);
  });
  it('completes early when the other phone has already recorded it', () => {
    expect(view(T, T, T + 2990, new Set([`sq-${T}`])).phase).toBe('complete');
  });
  it('falls back when a paw lifts, and starts again from zero', () => {
    expect(view(T, null, T + 2500).phase).toBe('alone');
    const again = view(T, T + 2600, T + 2700);
    expect(again).toMatchObject({ phase: 'linked', linkAt: T + 2600, beat: 0 });
  });
  it('never goes negative when clocks disagree', () => {
    expect(view(T, T + 50, T)).toMatchObject({ phase: 'linked', progress: 0, beat: 0 });
  });
});

describe('printView', () => {
  it('runs the same three beats against a paw left earlier', () => {
    expect(printView({ mine: null, printId: 'p1', now: T, done: none }).phase).toBe('theirs');
    expect(printView({ mine: T, printId: 'p1', now: T + 1000, done: none })).toMatchObject({ phase: 'linked', beat: 1, sid: 'pp-p1' });
    expect(printView({ mine: T, printId: 'p1', now: T + 3000, done: none }).phase).toBe('complete');
  });
});

describe('small numbers', () => {
  it('counts whole seconds up to the cap', () => {
    expect(holdSecs(T, T + 7400)).toBe(7);
    expect(holdSecs(T, T + 10 ** 9)).toBe(MAX_HOLD_SECS);
    expect(holdSecs(T, T - 5)).toBe(0);
  });
  it('writes a clock', () => {
    expect(holdClock(7)).toBe('0:07');
    expect(holdClock(75.9)).toBe('1:15');
  });
  it('fills one pip per beat', () => {
    expect(pipsFilled({ phase: 'alone', beat: -1 })).toBe(0);
    expect(pipsFilled({ phase: 'linked', beat: 0 })).toBe(0);
    expect(pipsFilled({ phase: 'linked', beat: 2 })).toBe(2);
    expect(pipsFilled({ phase: 'complete', beat: 40 })).toBe(3);
  });
  it('knows its milestones', () => {
    expect(milestoneAt(10)).toBe(10);
    expect(milestoneAt(11)).toBeNull();
    expect(milestonesCrossed(0, 1)).toEqual([1]);
    expect(milestonesCrossed(9, 11)).toEqual([10]);
    expect(milestonesCrossed(10, 11)).toEqual([]);
  });
});

describe('paw prints', () => {
  const print = (id: string, from: string, leftAt: number, pressedAt?: number): Row<PawPrint> => ({
    id, data: { from, to: from === 'a' ? 'b' : 'a', leftAt, day: '2027-01-15', ...(pressedAt ? { pressedAt } : {}) },
  });
  const rows = [print('p2', 'a', 20), print('p1', 'a', 10), print('p3', 'a', 30), print('done', 'a', 1, 5), print('q1', 'b', 15), print('q2', 'b', 25)];
  it('lists mine oldest first and theirs newest first, unpressed only', () => {
    expect(myOpenPrints(rows, 'a').map((r) => r.id)).toEqual(['p1', 'p2', 'p3']);
    expect(printsForMe(rows, 'a').map((r) => r.id)).toEqual(['q2', 'q1']);
  });
  it('washes out the oldest unpressed print when a fourth is left', () => {
    expect(printsToEvict(rows, 'a')).toEqual(['p1']);
    expect(printsToEvict(rows, 'b')).toEqual([]);
  });
  it('skips prints that were taken back or washed out', () => {
    const gone = { ...print('gone', 'a', 5) };
    gone.data = { ...gone.data, takenBack: 6 };
    expect(myOpenPrints([gone, ...rows], 'a').map((r) => r.id)).toEqual(['p1', 'p2', 'p3']);
    expect(printsForMe([gone], 'b')).toEqual([]);
    expect(printsToEvict([gone, ...rows], 'a')).toEqual(['p1']);
  });
  it('counts a same-day press as together', () => {
    expect(pressMoment('2027-01-15', '2027-01-15')).toBe('together');
    expect(pressMoment('2027-01-14', '2027-01-15')).toBe('answered');
  });
});

describe('zones, taps and presence', () => {
  it('anchors the day to the smaller id on both phones', () => {
    const places = { a: { tz: 'Asia/Tokyo' }, b: { tz: 'Europe/Lisbon' } };
    expect(anchorZone(['b', 'a'], places, 'UTC')).toBe('Asia/Tokyo');
    expect(anchorZone(['a', 'b'], places, 'UTC')).toBe('Asia/Tokyo');
    expect(anchorZone(['a', 'b'], undefined, 'UTC')).toBe('UTC');
  });
  it('taps a partner who is online elsewhere, once an hour', () => {
    const base = { aloneMs: 1500, partnerOnline: true, partnerAt: '/f/us-chat', lastTapAt: 0, now: T };
    expect(shouldPawTap(base)).toBe(true);
    expect(shouldPawTap({ ...base, aloneMs: 1499 })).toBe(false);
    expect(shouldPawTap({ ...base, partnerOnline: false })).toBe(false);
    expect(shouldPawTap({ ...base, partnerAt: '/f/us-ripples/squeeze' })).toBe(false);
    expect(shouldPawTap({ ...base, lastTapAt: T - PAW_TAP_COOLDOWN_MS })).toBe(false);
    expect(shouldPawTap({ ...base, lastTapAt: T - PAW_TAP_COOLDOWN_MS - 1 })).toBe(true);
  });
  it('is in the water only on a screen of this feature', () => {
    expect(inTheWater({ online: true, at: '/f/us-ripples' })).toBe(true);
    expect(inTheWater({ online: true, at: null })).toBe(false);
    expect(inTheWater({ online: false, at: '/f/us-ripples' })).toBe(false);
  });
});
