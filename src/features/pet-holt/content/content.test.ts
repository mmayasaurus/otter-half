import { describe, expect, it } from 'vitest';
import { BUBBLES, CAPTIONS, PLAN_NAMES } from './lines';
import { provenance } from './provenance';
import { HINT_REASONS, S, ZONE_HOME, andList, hint, planSummary, type HintNames } from './strings';

const BANNED = /\b(streaks?|missed|fail(ed|s)?|lapsed|forgot(ten)?|overdue|lonely|sad|come back|should|must|pets?)\b/i;
const names: HintNames = { otter: 'Pebble', partner: 'Sam', room: 'nook', cap: 8 };

/** Every string in the copy, with functions called on stand-in values. */
function everyLine(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [String((value as (...a: unknown[]) => unknown)('Pebble', 'today')), String((value as (...a: unknown[]) => unknown)(2, 'today'))];
  if (Array.isArray(value)) return value.flatMap(everyLine);
  return value && typeof value === 'object' ? Object.values(value).flatMap(everyLine) : [];
}
const bubbles = Object.values(BUBBLES).flat();
const captions = Object.values(CAPTIONS).flat();

describe('the den’s words', () => {
  it('has the full set, none twice', () => {
    expect(Object.values(CAPTIONS).map((c) => c.length)).toEqual([6, 6, 6, 6]);
    expect(bubbles).toHaveLength(20);
    expect(PLAN_NAMES).toHaveLength(12);
    for (const set of [captions, bubbles, PLAN_NAMES]) expect(new Set(set).size).toBe(set.length);
  });
  it('keeps to its lengths', () => {
    for (const line of captions) expect(line.length, line).toBeLessThanOrEqual(70);
    for (const line of bubbles) expect(line.length, line).toBeLessThanOrEqual(50);
    for (const name of PLAN_NAMES) expect(name.length, name).toBeLessThanOrEqual(24);
  });
  it('explains every refusal in one short line', () => {
    for (const zone of Object.keys(ZONE_HOME) as (keyof typeof ZONE_HOME)[]) {
      for (const reason of [...HINT_REASONS, 'zone-not-here'] as const) expect(hint(reason, names, zone).length).toBeLessThanOrEqual(66);
    }
    expect(hint('room-full', names)).toBe('This nook is happily full (8 pieces). Tuck one away to make room.');
  });
  it('never scolds', () => {
    for (const line of [...everyLine(S), ...captions, ...bubbles, ...PLAN_NAMES, ...Object.values(ZONE_HOME), ...HINT_REASONS.map((r) => hint(r, names))]) {
      expect(line, line).not.toMatch(BANNED);
    }
  });
  it('sums a plan up', () => {
    expect(planSummary({ moved: 7, tucked: 2, busy: 1, gone: 0 })).toBe('Moves 7 pieces, tucks 2 away. 1 piece is busy elsewhere and stays where it is.');
    expect(planSummary({ moved: 0, tucked: 1, busy: 0, gone: 2 })).toBe('Tucks 1 piece away. 2 pieces have moved out of the den.');
    expect(andList(['a', 'b', 'c'])).toBe('a, b and c');
  });
  it('says where things came from', () => {
    expect(provenance({ via: 'gift', note: 'for your windowsill' }, { giver: 'Sam', date: '3 March' })).toBe('A gift from Sam: “for your windowsill”');
    expect(provenance({ via: 'voyage' }, { date: '3 March' })).toBe('Brought home from a voyage · 3 March');
    expect(provenance({ via: 'keystone' }, { date: '3 March' })).toBe('Found its way here · 3 March');
  });
});
