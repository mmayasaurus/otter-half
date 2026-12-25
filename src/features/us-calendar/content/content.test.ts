import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '@/kits/us-plan-kit';
import { fromQuickAdd } from '../logic/quick';
import * as copy from './copy';
import { DATE_PRESETS } from './dates';
import { STARTER_IDEAS } from './ideas';
import { PACKING_STARTERS } from './packing';
import { DRESS_CHIPS, HINT_EXAMPLES } from './surprise';

const everyLine = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(everyLine) : v && typeof v === 'object' ? Object.values(v).flatMap(everyLine) : [];

describe('content', () => {
  it('has the full quantity, with no repeats', () => {
    const sets: [readonly string[], number][] = [
      [copy.PLACEHOLDERS, 6], [copy.FLOAT_DAYS, 8], [STARTER_IDEAS.map((i) => i.title), 24], [PACKING_STARTERS, 14], [DRESS_CHIPS, 8], [HINT_EXAMPLES, 8],
    ];
    for (const [list, n] of sets) {
      expect(list).toHaveLength(n);
      expect(new Set(list).size).toBe(n);
    }
    expect(DATE_PRESETS.map((p) => p.kind)).toEqual(['anniversary', 'birthday', 'custom', 'countdown', 'visit']);
  });
  it('fits its limits', () => {
    for (const i of STARTER_IDEAS) expect(i.title.length).toBeLessThanOrEqual(80);
    for (const d of DRESS_CHIPS) expect(d.length).toBeLessThanOrEqual(40);
    for (const h of HINT_EXAMPLES) expect(h.length).toBeLessThanOrEqual(60);
  });
  it('never scolds, and leaves the currency word alone', () => {
    const lines = everyLine([{ ...copy }, STARTER_IDEAS, PACKING_STARTERS, DRESS_CHIPS, HINT_EXAMPLES, DATE_PRESETS]);
    expect(lines.length).toBeGreaterThan(100);
    for (const l of lines) expect(l).not.toMatch(/overdue|missed|forgot|you haven|\blate\b|\bshells?\b/i);
  });
  it('every example in the add bar parses', () => {
    for (const line of copy.PLACEHOLDERS) {
      const r = parseQuickAdd(line, { today: '2026-06-10', me: 'a', partner: 'b', mode: 'event', weekStartsOn: 1, names: { me: 'Ana', partner: 'Ben' } });
      expect(fromQuickAdd(r, { day: '2026-06-10', tz: 'UTC', defaultRemind: 60 }), line).not.toBeNull();
    }
  });
  it('words reminders', () => {
    expect([0, 10, 60, 120, 1440, 10080].map((m) => copy.remindLabel(m, false))).toEqual(['At the start', '10 min before', '1 hour before', '2 hours before', '1 day before', 'A week before']);
    expect([0, 1440, 2880, 10080].map((m) => copy.remindLabel(m, true))).toEqual(['On the day', 'The day before', '2 days before', 'A week before']);
  });
});
