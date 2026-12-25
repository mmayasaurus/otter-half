import { describe, expect, it } from 'vitest';
import { milestones, type KeyDate } from '@/kits/us-common-kit';
import { widgetLine } from './widgetLine';

const TODAY = '2026-12-25';
const date = (day: string, patch: Partial<KeyDate> = {}): KeyDate => ({ id: day, kind: 'countdown', title: 'Lisbon', emoji: '⏳', day, yearly: false, who: 'both', createdBy: 'a', ...patch });

describe('widgetLine', () => {
  it('puts a milestone today first, then a date today', () => {
    const m = milestones('2024-03-30', TODAY, TODAY)[0];
    expect(widgetLine('2024-03-30', TODAY, [date(TODAY)], m)).toEqual({ emoji: '🎉', text: '1,000 days together' });
    expect(widgetLine(undefined, TODAY, [date(TODAY)], undefined)).toEqual({ emoji: '⏳', text: 'Lisbon is today' });
  });
  it('counts the days, with whichever comes sooner', () => {
    expect(widgetLine('2021-03-12', TODAY, [date('2027-01-06')], undefined)).toEqual({ emoji: '📖', text: '2,114 days together', sub: 'Lisbon in 12 days' });
    expect(widgetLine('2021-03-12', TODAY, [date('2026-12-26')], undefined)?.sub).toBe('Lisbon tomorrow');
    expect(widgetLine('2024-04-05', TODAY, [date('2027-01-25')], undefined)?.sub).toBe('1,000 days together in 6 days');
  });
  it('asks when there is no date, and leaves the together-since row out', () => {
    expect(widgetLine(undefined, TODAY, [date('2027-01-06')], undefined)).toBeNull();
    expect(widgetLine(undefined, TODAY, [date(TODAY, { fixed: 'together-since' })], undefined)).toBeNull();
  });
});
