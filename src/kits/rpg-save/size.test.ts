import { describe, expect, it } from 'vitest';
import { COLLECTIONS, COLLECTION_KEYS, DOC_CAP } from './constants';
import { yearOfPlay } from './fixtures/synthetic/yearOfPlay';
import { isValid } from './guards';

const bytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v)).length;

describe('a year of play', () => {
  it('keeps every document inside its cap, and the whole year small', { timeout: 60_000 }, async () => {
    const y = await yearOfPlay('year-1');
    let total = 0;
    const largest: Record<string, number> = {};
    for (const key of COLLECTION_KEYS) {
      for (const d of y.server.docs(COLLECTIONS[key])) {
        const size = bytes(d.data);
        total += size;
        largest[key] = Math.max(largest[key] ?? 0, size);
        expect(isValid[key](d.data), `${key}/${d.id} ${JSON.stringify(d.data).slice(0, 300)}`).toBe(true);
      }
    }
    for (const [key, size] of Object.entries(largest)) expect(size, key).toBeLessThanOrEqual(DOC_CAP[key as keyof typeof DOC_CAP]);
    expect(y.nodes).toBe(1000);
    // the year walks the Far Lines, which are swept; story maps stay, about one a week.
    // Measured on the real chapters: 1,687 to 2,045 bytes of map (1,880 on average) and about 435 around it.
    total += 52 * 2400;
    expect(total, 'bytes in a year').toBeLessThan(700 * 1024);
  });
});
