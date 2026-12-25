import { expect, it } from 'vitest';
import { maskOfArt } from './clues';
import { BOAT } from './testArt';
import { unwrapPayload, wrapPayload } from './wrap';

const mask = maskOfArt(BOAT);
const other = mask.slice();
other[0] = 1;

it.each([
  { t: 'Our tent', n: 'Remember the rain?', c: 'AbC_-9' },
  { t: 'Café à deux', n: 'Très bien, déjà vu', c: 'x', p: 'Something from our week' },
  { t: '🏕️🦦', n: '日本 and 💛', c: '' },
])('wraps and unwraps $t', (payload) => {
  const wrapped = wrapPayload(payload, mask);
  expect(unwrapPayload(wrapped, mask)).toEqual(payload);
  expect(wrapped).toMatch(/^w1\.[A-Za-z0-9_-]+$/);
  for (const word of `${payload.t} ${payload.n}`.split(' ')) if (word.length > 3) expect(wrapped).not.toContain(word);
  expect(atob(wrapped.slice(3).replace(/-/g, '+').replace(/_/g, '/'))).not.toContain('"t"');
  expect(unwrapPayload(wrapped, other)).not.toEqual(payload);
});

it('never throws on a damaged parcel', () => {
  for (const bad of ['', 'w1.', 'w1.!!!', 'w2.abcd', 'nonsense']) expect(unwrapPayload(bad, mask)).toBeNull();
});
