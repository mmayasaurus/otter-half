import { describe, expect, it } from 'vitest';
import { lintStrings } from '@/core/copy';
import { ALWAYS_SHARED, MAP_STRINGS, NEVER_SHARED, NOBODY_ELSE, topicLine } from './privacy/map-lines';
import { SHARE_ORDER, TOPICS } from './privacy/levels';
import { COPY_ALLOW, STRINGS } from './strings';

describe('copy', () => {
  it('passes the copy lint', () => {
    expect(lintStrings(STRINGS, COPY_ALLOW)).toEqual([]);
    expect(lintStrings(MAP_STRINGS)).toEqual([]);
  });

  it('has the whole map: 18 topic lines, 8 always, 6 only you, 3 nobody else', () => {
    const lines = TOPICS.flatMap((t) => SHARE_ORDER.map((l) => topicLine(t, l, 'Sam')));
    expect(new Set(lines).size).toBe(18);
    expect(lines.filter((l) => /[{}]/.test(l))).toEqual([]);
    expect([ALWAYS_SHARED.length, NEVER_SHARED.length, NOBODY_ELSE.length]).toEqual([8, 6, 3]);
  });

  it('never prints a hole when there is no partner yet', () => {
    for (const t of TOPICS) for (const l of SHARE_ORDER) expect(topicLine(t, l, null)).not.toMatch(/\{|null|undefined|\{partner\}/);
  });

  it('keeps every two-key title within 28 characters and blurb within 140', () => {
    for (const k of ['switch.spicy', 'switch.holidays'] as const) {
      expect(STRINGS[`${k}.title`].length).toBeLessThanOrEqual(28);
      expect(STRINGS[`${k}.blurb`].length).toBeLessThanOrEqual(140);
    }
  });
});
