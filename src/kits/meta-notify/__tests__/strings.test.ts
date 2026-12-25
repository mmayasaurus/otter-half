import { describe, expect, it } from 'vitest';
import { lintCopy, lintShape } from '@/core/copy';
import { lintNotice } from '../logic/validate';
import { NUDGE_STRINGS, SEALED_LINES } from '../nudgeStrings';
import { SCREEN_STRINGS } from '../strings';
import { note } from './fixtures';

const CLASS_D = [
  'Sam is waiting for you', "You haven't answered today's question", "Don't lose your Tide Chart", 'Your otter misses you',
  'Last chance to play today', "It's been 3 days since your last visit", "Sam hasn't opened your note", 'Only 2 hours left',
];

describe('the voice', () => {
  it('every screen string passes the copy lint', () => {
    expect(lintCopy(SCREEN_STRINGS)).toEqual([]);
    expect(lintShape(SCREEN_STRINGS)).toEqual([]);
    expect(Object.keys(SCREEN_STRINGS).filter((k) => k in NUDGE_STRINGS)).toEqual([]);
  });
  it('every toast and lock-screen line passes in nudge mode', () => {
    const lines = Object.fromEntries(SEALED_LINES.map((line, i) => [`sealed.${i}`, line]));
    expect(lintCopy({ ...NUDGE_STRINGS, ...lines }, { nudge: true })).toEqual([]);
    expect(SEALED_LINES).toHaveLength(8);
    expect(new Set(SEALED_LINES).size).toBe(8);
  });
  it.each(CLASS_D)('refuses "%s"', (title) => {
    expect(lintNotice(note({ title }), ['Sam', 'Kit'])).not.toEqual([]);
  });
  it('the partner\'s own words are left alone', () => {
    expect(lintNotice(note({ body: 'Your otter misses you', bodyIsUserText: true }), ['Sam'])).toEqual([]);
    expect(lintNotice(note({ body: 'Your otter misses you' }), ['Sam'])).not.toEqual([]);
  });
});
