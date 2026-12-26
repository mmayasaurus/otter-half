import { describe, expect, it } from 'vitest';
import { COLLECTIONS, COLLECTION_KEYS, DOC_CAP } from './constants';
import { yearOfPlay } from './fixtures/synthetic/yearOfPlay';
import { isValid } from './guards';
import { createFakeServer, itemSeed, seedCampaign } from './testing';

const bytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v)).length;

describe('a gift', () => {
  it.each([['letters', 'm'], ['emoji', '\u{1F9A6}']])('fits its cap with the longest note, in %s', async (_, one) => {
    const s = createFakeServer();
    const { a } = seedCampaign(s);
    await a.rpg.grant({ items: [itemSeed('fx-coat', { rarity: 3 })] }, 'g', { to: 'm-a' });
    await a.rpg.gift(a.read.items({ ownerId: 'm-a' })[0]!.uid, one.repeat(400));
    const [item] = s.docs(COLLECTIONS.items);
    expect([...(item!.data as { note: string }).note]).toHaveLength(140);
    expect(bytes(item!.data)).toBeLessThanOrEqual(DOC_CAP.items);
  });
});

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
    const lines = y.server.docs(COLLECTIONS.yarn).map((d) => (d.data as { kind: string }).kind);
    expect(lines.filter((k) => k === 'run.regroup').length, 'a year that gets somewhere').toBeLessThan(100);
    // the year walks the Far Lines, which are swept; story maps stay, about one a week.
    // Measured on the real chapters: 1,687 to 2,045 bytes of map (1,880 on average) and about 435 around it.
    total += 52 * 2400;
    expect(total, 'bytes in a year').toBeLessThan(700 * 1024);
  });
});
