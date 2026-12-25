import { describe, expect, it } from 'vitest';
import { lintStrings } from '@/core/copy';
import { milestoneCopy } from '../components/MilestoneSheet';
import { COPY_ALLOW, STRINGS, t } from '../strings';

describe('copy', () => {
  it('passes the house lint', () => {
    expect(lintStrings(STRINGS, COPY_ALLOW)).toEqual([]);
  });
  it('never scolds, counts down or keeps score', () => {
    const banned = /\b(streaks?|missed?|lost|forgot|forgotten|hurry|only \d+ (days?|hours?) left|broken|behind|fail(ed)?|waiting for you|don't forget)\b/i;
    for (const [key, text] of Object.entries(STRINGS)) expect(banned.test(text), `${key}: ${text}`).toBe(false);
  });
  it('has the promised amount of copy', () => {
    expect(Object.keys(STRINGS).length).toBeGreaterThanOrEqual(110);
    expect(Object.keys(STRINGS).filter((k) => /^both\.\d+$/.test(k))).toHaveLength(8);
    expect(Object.keys(STRINGS).filter((k) => /^tuck\.line\./.test(k))).toHaveLength(10);
  });
  it('fills every hole of the milestone sheet', () => {
    for (const n of [10, 25, 50, 100, 200, 365, 730, 1095]) {
      const { title, body } = milestoneCopy(n);
      expect(`${title}${body}`).not.toMatch(/[{}]/);
    }
    expect(milestoneCopy(730).title).toBe('2 years of Together Days');
    expect(t('ashore.days', { n: 1 })).toBe('1 day');
    expect(t('ashore.days', { n: 3 })).toBe('3 days');
  });
});
