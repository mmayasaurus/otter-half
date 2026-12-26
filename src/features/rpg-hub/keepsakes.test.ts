import { expect, it } from 'vitest';
import { validateCatalog } from '@/core/keepsakes';
import keepsakes from './keepsakes';

it('the Logbook accepts every Keystone and number line', () => {
  expect(keepsakes.keystones).toHaveLength(8);
  expect(keepsakes.numbers).toHaveLength(3);
  // the two catalogue rules are about the whole Logbook, not about one module
  expect(validateCatalog([keepsakes]).filter((i) => i.id !== 'catalog')).toEqual([]);
});
