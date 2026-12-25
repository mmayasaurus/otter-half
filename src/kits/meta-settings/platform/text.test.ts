import { expect, it } from 'vitest';
import { checkName, countCharacters, sameName } from './text';

it('counts names the way people do', () => {
  expect(countCharacters('👩‍👩‍👧é🇳🇱')).toBe(3);
  expect(checkName('  Sam   the  Otter ', 20)).toEqual({ ok: true, name: 'Sam the Otter' });
  expect(checkName('   ', 20)).toEqual({ ok: false, why: 'empty' });
  expect(checkName('🦦'.repeat(20), 20).ok).toBe(true);
  expect(checkName('🦦'.repeat(21), 20)).toEqual({ ok: false, why: 'long' });
  expect(sameName(' SAM ', 'sam')).toBe(true);
});
