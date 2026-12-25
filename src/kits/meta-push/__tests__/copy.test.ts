import { describe, expect, it } from 'vitest';
import { lintCopy, lintStrings } from '@/core/copy';
import { PUSH_STRINGS, pushLine } from '../pushStrings';
import { STRINGS } from '../strings';

describe('copy', () => {
  it('both files pass the lints', () => {
    expect(lintStrings(PUSH_STRINGS)).toEqual([]);
    expect(lintStrings(STRINGS)).toEqual([]);
  });
  it('lock-screen lines stay short once they are filled', () => {
    const vars = { n: 99, count: 99, partner: 'Maximiliana\u2026' };
    for (const key of Object.keys(PUSH_STRINGS) as (keyof typeof PUSH_STRINGS)[]) {
      const line = pushLine(key, vars);
      expect(line, key).not.toMatch(/[{}]/);
      expect(Array.from(line).length, key).toBeLessThanOrEqual(key.endsWith('.title') ? 36 : 100);
      expect(line, key).not.toMatch(/\b(today|tonight|yesterday|this morning)\b/i);
    }
  });
  it('sheet keys never look like lock-screen keys', () => {
    expect(Object.keys(STRINGS).every((k) => k.startsWith('signal.'))).toBe(true);
    expect(Object.keys(PUSH_STRINGS).every((k) => k.startsWith('push.'))).toBe(true);
  });
  it('says what arrived, never what is pending', () => {
    // The shared lint knows blame and guilt; these are the ways a lock screen in particular turns into a to-do list.
    const pending = /\b(waiting|overdue|unopened|unread|pending|getting full|come back|still|remind\w*|don't forget|miss\w*)\b/i;
    for (const line of Object.values(PUSH_STRINGS)) expect(line).not.toMatch(pending);
    const never = [
      '{partner} is waiting on your move', '3 turns are overdue', 'Your morning tide is getting full', 'Come back to the Cove', 'You have unopened bottles',
    ];
    for (const line of never) expect(line).toMatch(pending);
    for (const line of never.slice(0, 2)) expect(lintCopy({ 'push.never.title': line }), line).not.toEqual([]);
  });
});
