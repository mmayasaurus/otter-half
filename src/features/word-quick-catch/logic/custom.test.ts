import { expect, it } from 'vitest';
import { checkCustom } from './custom';

it('checks a category of our own', () => {
  expect(checkCustom('  something in   our glovebox ', [], true)).toEqual({ ok: true, text: 'something in our glovebox' });
  expect(checkCustom('ab ', [], true)).toEqual({ ok: false, reason: 'short' });
  expect(checkCustom('The big Lamp!', ['a big lamp'], true)).toEqual({ ok: false, reason: 'double' });
  expect(checkCustom('что-то наше', ['что-то другое'], true)).toMatchObject({ ok: true });
  expect(checkCustom('Наше', ['наше'], true)).toEqual({ ok: false, reason: 'double' });
  const full = Array.from({ length: 200 }, (_, i) => `thing ${i}`);
  expect(checkCustom('one more', full, true)).toEqual({ ok: false, reason: 'full' });
  expect(checkCustom('one more', full, false)).toMatchObject({ ok: true });
  expect(checkCustom('x'.repeat(80), [], true)).toEqual({ ok: true, text: 'x'.repeat(60) });
});
