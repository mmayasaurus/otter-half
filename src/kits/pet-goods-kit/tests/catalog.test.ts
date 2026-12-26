import { describe, expect, it } from 'vitest';
import { WEARABLES } from '@/kits/pet-otter-kit';
import { DESTINATIONS } from '@/kits/pet-world-kit';
import { SHAPE_BOX, cellViewBox, recipeBounds } from '../art/bounds';
import { PALETTES, PALETTE_IDS } from '../art/palettes';
import { PATTERN_IDS } from '../art/patterns';
import { PRIMITIVES } from '../art/primitives';
import { RECIPES } from '../art/recipes';
import { soundNotes } from '../art/sound';
import { WRAP_LOOKS, blanketWeave, loomWeave, postcardColors, wearMarks } from '../art/special';
import {
  CATALOG, DEFAULT_WRAP, PRICE_BANDS, SETS, STAPLES, STARTER_KIT, findItems, getItem, itemName, pearlShelf, priceOf,
} from '../catalog';
import { POSTCARD_SCENES } from '../catalog/postcards';
import { WEARABLE_ROWS, defaultWearableRow, hasReservedPrefix, joinWearables } from '../catalog/wearables';
import { BRISTLE_ART, BRISTLE_KEEPSAKES } from '../later/bristleFlats';
import { S, theItem } from '../strings';

const ALL = Object.values(CATALOG);
const BANNED = /\b(streak|missed|failed|lapsed|forgot|overdue|lonely|come back|should|must|pet|shark|orca|oil|cage|leash)\b/i;

describe('catalog integrity', () => {
  it('has the promised amounts', () => {
    const n = (kind: string) => ALL.filter((d) => d.kind === kind).length;
    expect(ALL.filter((d) => d.kind === 'decor' && !d.duo)).toHaveLength(42);
    expect(ALL.filter((d) => d.kind === 'decor' && d.duo)).toHaveLength(8);
    expect(n('keepsake')).toBe(73);
    expect(n('postcard')).toBe(8);
    expect(ALL.filter((d) => d.kind === 'postcard').every((d) => d.variants?.length === 2)).toBe(true);
    expect(n('keepstone')).toBe(8);
    expect(n('wrap')).toBe(6);
    expect(n('blanket')).toBe(5);
  });

  it('has the seven welcome gifts, given and never sold', () => {
    const gifts = findItems({ source: 'welcome' });
    expect(gifts.map((d) => d.id)).toEqual([
      'blanket-star-patch', 'bow-kelp-ribbon', 'charm-raft-key', 'decor-lantern-jar', 'decor-tin-kettle', 'keep-driftwood-heart', 'keep-lucky-striped-pebble',
    ]);
    for (const d of gifts) {
      expect([d.sources, d.price, d.multi, d.set], d.id).toEqual([['welcome'], undefined, undefined, undefined]);
      expect(d.rarity, d.id).toBe('uncommon'); // pet-cove hands out a random common keepsake
    }
  });

  it('spreads decor over rarities, zones, tints and sounds', () => {
    const decor = ALL.filter((d) => d.kind === 'decor' && !d.duo);
    const by = (r: string) => decor.filter((d) => d.rarity === r).length;
    expect([by('common'), by('uncommon'), by('rare'), by('treasure')]).toEqual([18, 14, 7, 3]);
    for (const zone of ['floor', 'wall', 'hang', 'water', 'rug', 'shelf'] as const) expect(findItems({ zone }).length, zone).toBeGreaterThanOrEqual(5);
    expect(decor.filter((d) => d.variants?.length === 2)).toHaveLength(10);
    expect(decor.filter((d) => d.decor?.sound)).toHaveLength(3);
    for (const d of ALL.filter((x) => x.decor)) {
      expect(d.decor?.w, d.id).toBeGreaterThanOrEqual(1);
      expect(d.decor?.w, d.id).toBeLessThanOrEqual(4);
      expect(d.decor?.h, d.id).toBeLessThanOrEqual(3);
      if (d.decor?.zone === 'shelf') expect([d.decor.w, d.decor.h]).toEqual([1, 1]);
    }
  });

  it('keeps ids, names and blurbs inside the rules', () => {
    for (const d of ALL) {
      expect(d.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(d.id.length, d.id).toBeLessThanOrEqual(36);
      expect(d.blurb.length, d.id).toBeLessThanOrEqual(80);
      expect(d.blurb.length, d.id).toBeGreaterThan(5);
      expect(`${d.name} ${d.blurb}`, d.id).not.toMatch(BANNED);
      if (d.kind !== 'keepsake' && d.kind !== 'wearable') expect(d.name.split(' ').length, d.name).toBeLessThanOrEqual(4);
      expect(d.sources.length, d.id).toBeGreaterThan(0);
      for (const v of d.variants ?? []) expect(v.id.length).toBeLessThanOrEqual(12);
    }
    // a held lantern and a hanging one share a name on purpose; within a kind names are unique
    expect(new Set(ALL.map((d) => `${d.kind} ${d.name}`)).size).toBe(ALL.length);
    expect(new Set(ALL.map((d) => d.blurb)).size).toBe(ALL.length);
  });

  it('prices everything inside its band, and nothing that has to be found', () => {
    for (const d of ALL) {
      if (d.rarity === 'treasure' || ['keepsake', 'postcard', 'keepstone', 'wrap'].includes(d.kind)) { expect(d.price, d.id).toBeUndefined(); continue; }
      if (d.price?.pearls !== undefined) {
        expect(d.duo, d.id).toBe(true);
        expect(d.price.shells).toBeUndefined();
        expect(d.price.pearls).toBeGreaterThanOrEqual(3);
        expect(d.price.pearls).toBeLessThanOrEqual(20);
      } else if (d.price?.shells !== undefined) {
        const [min, max] = PRICE_BANDS[d.rarity];
        expect(d.price.shells, d.id).toBeGreaterThanOrEqual(min);
        expect(d.price.shells, d.id).toBeLessThanOrEqual(max);
        expect(d.price.shells % 5, d.id).toBe(0);
        expect(d.sources, d.id).toContain('market');
      }
      if (d.sources.includes('market')) expect(d.price?.shells, d.id).toBeTypeOf('number');
    }
  });

  it('gives every destination three common, two uncommon and one rare find', () => {
    const places = Object.keys(POSTCARD_SCENES).map((id) => id.replace('postcard-', ''));
    expect(places).toHaveLength(8);
    for (const place of places) {
      const finds = findItems({ kind: 'keepsake', set: place });
      const by = (r: string) => finds.filter((d) => d.rarity === r).length;
      expect([by('common'), by('uncommon'), by('rare')], place).toEqual([3, 2, 1]);
      expect(finds.every((d) => d.sources.includes('voyage'))).toBe(true);
    }
    const keeps = findItems({ kind: 'keepsake' });
    expect(keeps.filter((d) => d.rarity === 'treasure')).toHaveLength(4);
    expect(keeps.filter((d) => d.rarity === 'common' && d.variants?.length === 1)).toHaveLength(12);
  });

  it('sells and hands out only things from places the world kit has (spec 10.21)', () => {
    const places = DESTINATIONS.map((d) => d.id);
    for (const id of places) expect(getItem(`postcard-${id}`)?.kind, id).toBe('postcard');
    for (const d of findItems({ kind: 'keepsake', source: 'voyage' })) expect(places, d.id).toContain(d.set);
    for (const id of [...ALL.map((d) => d.id), ...SETS.map((s) => s.id)]) expect(id).not.toContain('bristle-flats');
    for (const d of BRISTLE_KEEPSAKES) {
      expect(getItem(d.id), d.id).toBeUndefined();
      expect(BRISTLE_ART[d.id]?.layers.length, d.id).toBeGreaterThan(0);
    }
  });

  it('covers every source other kits draw from', () => {
    for (const source of ['starter', 'market', 'pearl-shelf', 'voyage', 'tide-pool', 'season', 'wrack', 'loom', 'build', 'keystone', 'welcome'] as const) {
      expect(findItems({ source }).length, source).toBeGreaterThan(0);
    }
    expect(findItems({ source: 'season' }).length).toBeGreaterThanOrEqual(12);
    expect(findItems({ source: 'keystone', kind: 'keepsake' })).toHaveLength(6);
    expect(findItems({ source: 'starter', kind: 'keepstone' })).toHaveLength(5);
    expect(STAPLES.length).toBeGreaterThanOrEqual(3);
    for (const id of STAPLES) expect(priceOf(id)?.shells, id).toBeLessThanOrEqual(30);
  });

  it('has only known things in sets, starter kit and default wrap', () => {
    for (const s of SETS) for (const id of s.itemIds) expect(getItem(id)?.set, id).toBe(s.id);
    for (const d of ALL) if (d.set && d.set !== 'wraps') expect(SETS.some((s) => s.id === d.set), `${d.id}: ${d.set}`).toBe(true);
    for (const id of [...STARTER_KIT.member, ...STARTER_KIT.raft]) expect(getItem(id)?.sources, id).toContain('starter');
    expect(getItem(DEFAULT_WRAP)?.kind).toBe('wrap');
  });
});

describe('wearables', () => {
  it('joins every wearable the otter kit draws', () => {
    for (const w of Object.values(WEARABLES)) {
      expect(getItem(w.id)?.wearable).toEqual({ wearableId: w.id, slot: w.slot });
      expect(WEARABLE_ROWS[w.id], `${w.id} has its own row`).toBeDefined();
      expect(hasReservedPrefix(w.id)).toBe(false);
    }
  });
  it('drops rows nobody draws, and invents a steady row for a wearable without one', () => {
    const items = joinWearables({ 'hat-test': { id: 'hat-test', slot: 'head', name: 'Test Hat' } });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 'hat-test', kind: 'wearable', sources: ['market'] });
    expect(defaultWearableRow('hat-test')).toEqual(defaultWearableRow('hat-test'));
    for (let i = 0; i < 300; i++) {
      const r = defaultWearableRow(`w-${i}`);
      const [min, max] = PRICE_BANDS[r.rarity as 'common'];
      expect(r.price?.shells).toBeGreaterThanOrEqual(min);
      expect(r.price?.shells).toBeLessThanOrEqual(max);
    }
  });
});

describe('lookups', () => {
  it('finds, sorts and names', () => {
    expect(getItem('toString')).toBeUndefined();
    expect(pearlShelf().map((d) => d.price?.pearls)).toEqual([...pearlShelf().map((d) => d.price?.pearls)].sort((a, b) => (a ?? 0) - (b ?? 0)));
    const ids = findItems({ forSale: true }).map((d) => d.id);
    expect(ids).toEqual([...ids].sort());
    expect(itemName('decor-anemone-cushion', 'storm')).toBe('Anemone Cushion (Storm)');
    expect(itemName('postcard-tall-green', 'dusk')).toBe('The Tall Green, at dusk');
    expect(itemName('blanket-loom', undefined, { day: '2026-03-07' })).toBe('Blanket of 7 March');
    expect(itemName('blanket-loom', undefined, { day: '2026-03-07', name: 'Our First' })).toBe('Our First');
    expect(itemName('no-such-thing')).toBe('A wrapped something');
    expect(theItem('The Raft Knot')).toBe('the Raft Knot');
    expect(S.ask.yesTitle('Tandem Float')).toBe('The Tandem Float is ours');
    expect(S.buy.done('Mossy Stones')).toBe('The Mossy Stones are home.');
    expect(S.buy.done('Jar of Buttons')).toBe('The Jar of Buttons is home.');
    expect(S.buy.done('Horizon Glass')).toBe('The Horizon Glass is home.');
    expect(S.wishAdd("Climber's Shell")).toBe("Wish for Climber's Shell");
  });
});

describe('when a parcel arrives', () => {
  it('reads like a sentence', () => {
    const now = new Date(2026, 2, 10, 8).getTime();
    const on = (d: number, h: number) => S.gift.sentTimed(new Date(2026, 2, d, h, 30).getTime(), now).replace(/ at .*/, '');
    expect(on(10, 18)).toBe('It will arrive today');
    expect(on(11, 9)).toBe('It will arrive tomorrow');
    expect(on(13, 9)).toBe('It will arrive on Friday');
    expect(on(28, 9)).toMatch(/^It will arrive on (March 28|28 March)$/);
  });
});

describe('art data', () => {
  it('has a drawable recipe for every plain item', () => {
    for (const d of ALL) {
      if (['wearable', 'postcard', 'wrap', 'blanket'].includes(d.kind)) continue;
      const r = RECIPES[d.id];
      expect(r, d.id).toBeDefined();
      expect(PALETTES[r!.pal], d.id).toBeDefined();
      expect(r!.layers.length, d.id).toBeLessThanOrEqual(8);
      for (const l of r!.layers) {
        expect(PRIMITIVES[l.p]?.[l.v ?? 0], `${d.id} ${l.p}${l.v}`).toBeDefined();
        if (l.pat) expect(PATTERN_IDS).toContain(l.pat);
      }
      const [x0, y0, x1, y1] = recipeBounds(r!.layers);
      expect(Math.min(x0, y0), d.id).toBeGreaterThanOrEqual(-8);
      expect(Math.max(x1, y1), d.id).toBeLessThanOrEqual(108);
      for (const v of d.variants ?? []) expect(PALETTE_IDS as string[], v.tint).toContain(v.tint);
    }
    for (const id of Object.keys(RECIPES)) expect(getItem(id), `recipe without an item: ${id}`).toBeDefined();
    for (const w of findItems({ kind: 'wrap' })) expect(WRAP_LOOKS[w.id], w.id).toBeDefined();
  });
  it('has extents for every shape', () => {
    for (const [p, shapes] of Object.entries(PRIMITIVES)) expect(SHAPE_BOX[p as keyof typeof SHAPE_BOX], p).toHaveLength(shapes.length);
  });
  it('fits decor to its cells with the right edge flush', () => {
    const layers = RECIPES['decor-reed-mat']!.layers;
    const floor = cellViewBox(layers, 2, 1, 'floor');
    const [, y0, , y1] = recipeBounds(layers);
    expect(floor.w / floor.h).toBeCloseTo(2);
    expect(floor.y + floor.h).toBeCloseTo(y1);
    expect(cellViewBox(layers, 1, 2, 'hang').y).toBeCloseTo(y0);
  });
  it('paints postcards by the hour and takes a feature’s own colours', () => {
    const scene = POSTCARD_SCENES['postcard-tall-green']!;
    expect(postcardColors(scene, 'day')).toEqual({ sky: '#BFE3C0', water: '#2F6F5E', accent: '#F2D06B' });
    expect(postcardColors(scene, 'dusk').sky).not.toBe('#BFE3C0');
    expect(postcardColors(scene, 'night').water).not.toBe('#2F6F5E');
    expect(postcardColors(scene, 'day', { sky: '#112233', water: 'nonsense' })).toMatchObject({ sky: '#112233', water: '#2F6F5E' });
  });
  it('weaves the same blanket everywhere, twelve rows at most', () => {
    const meta = { seed: 'loom-7', rows: 20 };
    expect(loomWeave(meta)).toEqual(loomWeave(meta));
    expect(loomWeave(meta).rows).toHaveLength(12);
    expect(loomWeave({ seed: 'x', rows: 2 }).rows).toHaveLength(4);
    expect(loomWeave({ seed: 'x', rows: 9 }).rows).toHaveLength(9);
    expect(loomWeave({ seed: 'x' })).not.toEqual(loomWeave({ seed: 'y' }));
    expect(blanketWeave('blanket-kelp-weave').pal).toBe('kelp');
  });
  it('wears a keepstone in its own places', () => {
    expect(wearMarks('a', 3)).toHaveLength(3);
    expect(wearMarks('a', 99)).toHaveLength(5);
    expect(wearMarks('a', undefined)).toHaveLength(0);
    expect(wearMarks('a', 3)).toEqual(wearMarks('a', 3));
    expect(wearMarks('a', 3)).not.toEqual(wearMarks('b', 3));
  });
  it('plays the right notes', () => {
    expect(soundNotes('chimes', 'x').map((n) => n.freq).sort()).toEqual([1047, 1175, 1319, 1568, 1760]);
    const at = soundNotes('chimes', 'x').map((n) => n.delay);
    for (let i = 1; i < at.length; i++) {
      expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(0.088);
      expect(at[i]! - at[i - 1]!).toBeLessThanOrEqual(0.222);
    }
    expect(soundNotes('pebbles', '').map((n) => n.freq)).toEqual([523, 659, 784, 1047]);
    expect(soundNotes('bell', '')).toHaveLength(2);
  });
});
