import { expect, it } from 'vitest';
import { bucketOf, hash32 } from './hash';

/** The function as the design writes it down, so that a change to the real one is caught. */
function reference(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

it('is frozen: a change would reshuffle every deck', () => {
  for (const s of ['', 'a', 'otter', 'space-1:party-rather.dilemmas|1|rr-0001', 'żółw 🦦']) expect(hash32(s)).toBe(reference(s));
  expect(['', 'a', 'otter', 'space-1|m-aaa|fence'].map(hash32)).toMatchInlineSnapshot(`
    [
      2872998923,
      444641715,
      100818881,
      2068785406,
    ]
  `);
});

it('spreads ids over the buckets', () => {
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 1000; i++) counts[bucketOf(`tt-${String(i).padStart(4, '0')}`, 4)]++;
  for (const c of counts) expect(c).toBeGreaterThan(180);
  expect(bucketOf('anything', 1)).toBe(0);
});
