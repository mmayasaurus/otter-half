import { expect, it } from 'vitest';
import { checkKeepsakes } from '@/core/keepsakes';
import keepsakes from './keepsakes';
import { NOTES_STAT } from './rules';

it('the Logbook accepts the Keystone, and it counts what the notes count', () => {
  expect(checkKeepsakes(keepsakes).filter((i) => i.level === 'error')).toEqual([]);
  expect(keepsakes.keystones[0].source.stat).toBe(NOTES_STAT);
});
