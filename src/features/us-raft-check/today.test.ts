import { describe, expect, it, vi } from 'vitest';
import { DAY, HOUR, ME, NOW, WEEK, YOU, own, room } from './logic/fixtures';
import { todayLine } from './today';
import type { TodayInput } from './today';

vi.mock('@/core/sdk', () => ({}));
vi.mock('@/core/services', () => ({}));

const line = (checks: TodayInput['checks'], more: Partial<TodayInput> = {}) => todayLine({
  checks, me: ME, partner: { id: YOU, name: 'Bo' }, opened: null, invite: true, ritualDay: 5, today: '2026-12-25', now: NOW, week: WEEK,
  dayOf: (t) => new Date(t).toISOString().slice(0, 10), ...more,
});
const ready = own('2026-W52-3', NOW - HOUR, NOW);
const theirs = own('2026-W52-4', undefined, NOW - DAY);
const mine = own('2026-W52-5', NOW - HOUR);
const held = room('2026-W52-r1', { endedAt: NOW, endedHow: 'finished', together: true });

describe('todayLine', () => {
  it('goes down the table in order', () => {
    expect(line([ready, theirs, mine, held])).toMatchObject({ label: 'Your Raft Check is ready to open', state: 'open' });
    expect(line([ready, theirs, mine, held], { opened: ready.id })).toMatchObject({ label: 'Bo left their half of the Raft Check', state: 'open', sub: '/check/2026-W52-4' });
    expect(line([mine, held])).toMatchObject({ label: 'Your half is tucked in', state: 'saved-for-partner' });
    expect(line([held])).toMatchObject({ label: 'Raft Check, done together', state: 'done' });
    expect(line([ready], { opened: ready.id })).toMatchObject({ state: 'done' });
    expect(line([])).toMatchObject({ label: 'Fancy a Raft Check?', state: 'open' });
  });
  it('invites once, on the day, and only if you like', () => {
    expect(line([], { invite: false })).toBeNull();
    expect(line([], { ritualDay: 0 })).toBeNull();
    expect(line([], { partner: null })).toBeNull();
    const earlier = room('2026-W52-r1', { endedAt: NOW - 2 * DAY, endedHow: 'finished', together: true });
    expect(line([earlier])).toBeNull();
    expect(line([{ ...earlier, data: { ...earlier.data, deletedAt: NOW } }])).toBeNull();
    expect(line([room('2026-W52-r1', { endedAt: NOW - 2 * DAY, endedHow: 'set-aside' })])).toMatchObject({ label: 'Fancy a Raft Check?' });
  });
  it('lets old things go', () => {
    const quiet = { ritualDay: 0 };
    expect(line([own('2026-W51-1', NOW - 9 * DAY, NOW - 8 * DAY)], quiet)).toBeNull();
    expect(line([own('2026-W51-1', undefined, NOW - 8 * DAY)], quiet)).toBeNull();
    expect(line([own('2026-W52-1', NOW - DAY)], quiet)).toBeNull();
  });
  it('never mentions a topic', () => {
    for (const checks of [[ready], [theirs], [mine], [held], []]) expect(JSON.stringify(line(checks))).not.toMatch(/topic|talk/i);
  });
});
