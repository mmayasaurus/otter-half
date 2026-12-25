import { describe, expect, it } from 'vitest';
import { createFakeDays } from '../fake';

describe('createFakeDays', () => {
  it('follows the same rules as the kit, on a clock you set', async () => {
    const days = createFakeDays({ today: '2026-03-10' });
    const { module: m } = days;
    days.seed(['2026-03-01', '2026-03-02'], 'both');
    await m.stampDay('care', 'pet-home');
    expect(m.marksFor(['2026-03-02', '2026-03-10'])).toEqual(['both', 'one']);
    days.partner.stamp();
    expect(days.events.filter((e) => e.type === 'both-in').at(-1)).toMatchObject({ day: '2026-03-10', togetherDays: 3 });
    days.partner.setAshore(3);
    expect(m.isAshore('partner')).toBe(true);
    expect(m.shouldHoldAppNotice('season.start')).toBe(true);
    days.setToday('2026-03-13');
    expect(days.events.at(-1)).toEqual({ type: 'rollover', day: '2026-03-13' });
    expect(m.sharedLoopsPaused()).toBe(false);
    expect(m.localDay()).toBe('2026-03-13');
    expect(m.myDaysSinceLastStamp()).toBe(3);
    expect((await m.fetchDayRecords('2026-03-09', '2026-03-13')).map((r) => r.mark)).toEqual(['none', 'both', 'ashore', 'ashore', 'none']);
  });
  it('ends an ashore period early without touching the days already spent', () => {
    const days = createFakeDays({ today: '2026-03-10' });
    days.partner.setAshore(5);
    days.setToday('2026-03-12');
    days.partner.setAshore(null);
    expect(days.module.isAshore('partner')).toBe(false);
    expect(days.module.marksFor(['2026-03-11', '2026-03-12', '2026-03-13'])).toEqual(['ashore', 'ashore', 'none']);
  });
});
