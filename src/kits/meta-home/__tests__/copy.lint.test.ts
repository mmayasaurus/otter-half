import { describe, expect, it } from 'vitest';
import { lintCopy } from '@/core/copy';
import { bottleCopy, fill, TOUCH_ORDER } from '../logic';
import { NOTICE_KEYS, STRINGS } from '../strings';
import type { StringKey } from '../strings';

const VARS = { me: 'Juniper', partner: 'Wren', n: 3, list: '2 chirps and a coo', date: 'Friday', label: 'Chat', raft: 'Driftwood', touch: 'coo', time: '9:40 PM' };

describe('every string of the Float', () => {
  it('the lint itself is awake', () => {
    expect(lintCopy({ x: 'Wren forgot you, hurry up!!!' }, { names: ['Wren'] })).not.toEqual([]);
  });
  it.each(Object.keys(STRINGS) as StringKey[])('%s passes the copy rules', (key) => {
    const text = fill(STRINGS[key], VARS);
    expect(text).not.toMatch(/[{}]/);
    expect(lintCopy({ [key]: text }, { names: ['Juniper', 'Wren'], nudge: NOTICE_KEYS.includes(key) })).toEqual([]);
  });
  it('bottle notices pass the stricter rules for text that leaves the phone', () => {
    for (const touch of TOUCH_ORDER) {
      const { title, titleMany } = bottleCopy(touch, '2026-06-10', { me: 'Juniper' });
      expect(lintCopy({ title }, { nudge: true, names: ['Juniper'] })).toEqual([]);
      expect(lintCopy({ titleMany: titleMany.replace('{n}', '3') }, { nudge: true, names: ['Juniper'] })).toEqual([]);
    }
  });
  it('never counts, chases or measures time away', () => {
    for (const text of Object.values(STRINGS)) expect(text).not.toMatch(/waiting on|hasn't|missed|\bdays away\b|streak/i);
  });
});
