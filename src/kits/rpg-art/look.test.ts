import { describe, expect, it } from 'vitest';
import type { HeroLook } from '@/kits/rpg-engine';
import { colorDistance } from './color';
import {
  autoTrimmed, describeLook, FUR_PALETTES, KIN, lookFromIdentity, normalizeLook, pairContrast, pairOrder, randomLook, stableStringify,
  suggestTrimSwap, TRIM_SWATCHES, withKin, withPalette,
} from './look';
import type { KinId } from './types';

const plain = normalizeLook(null);
const make = (kin: KinId, fur: string, more: Partial<HeroLook> = {}): HeroLook => ({ ...withPalette(withKin(plain, kin), fur), ...more });
const legal = (l: HeroLook) => {
  const kin = KIN.find((k) => k.id === l.kin)!;
  return kin.available && kin.ears.includes(l.ears) && kin.tails.includes(l.tail) && kin.faces.includes(l.face) && kin.markings.includes(l.markings!);
};

describe('tables', () => {
  it('lists six Kin, three of them drawn', () => {
    expect(KIN.map((k) => k.id)).toEqual(['otter', 'hare', 'stoat', 'heron', 'seal', 'newt']);
    expect(KIN.filter((k) => k.available).map((k) => k.id)).toEqual(['otter', 'hare', 'heron']);
    for (const k of KIN) expect([k.ears.length, k.tails.length, k.faces.length, k.markings.length, k.markings[0]]).toEqual([3, 2, 3, 4, 'none']);
  });
  it('spaces the twelve palettes so any two tell apart', () => {
    expect(FUR_PALETTES).toHaveLength(12);
    let closest = Infinity;
    FUR_PALETTES.forEach((a, i) => FUR_PALETTES.slice(i + 1).forEach((b) => {
      closest = Math.min(closest, colorDistance(a.main, b.main));
      expect(pairContrast(make('otter', a.id), make('otter', b.id)).ok).toBe(true);
    }));
    expect(closest).toBe(9.9);
  });
});

describe('normalizeLook', () => {
  it('turns anything into a complete look', () => {
    for (const raw of [null, undefined, {}, 7, 'otter', [], { palette: 3 }, { kin: 'walrus' }, { kin: 'stoat', ears: 'stoat-button' }]) {
      const l = normalizeLook(raw);
      expect(legal(l)).toBe(true);
      expect(l.kin).toBe('otter');
      expect(l.palette).toEqual({ main: '#7A5236', accent: '#E9D3B4', trim: '#2F7F86' });
    }
  });
  it('keeps what is good and repairs only what is not', () => {
    const l = normalizeLook({ ...make('hare', 'honey', { ears: 'hare-lop', tail: 'nope' }), palette: { main: '#db9a12', accent: 'cream', trim: '#5A4A8A' } });
    expect(l).toMatchObject({ kin: 'hare', ears: 'hare-lop', tail: 'hare-scut', palette: { main: '#DB9A12', accent: '#E9D3B4', trim: '#5A4A8A' } });
    expect(normalizeLook(l)).toEqual(l);
  });
});

describe('making looks', () => {
  it('rolls the same look for the same seed on any phone', () => {
    expect(['a', 'b', 'otter'].map(randomLook)).toMatchInlineSnapshot(`
      [
        {
          "ears": "heron-sleek",
          "face": "heron-bright",
          "fur": "rose-shell",
          "kin": "heron",
          "markings": "streaks",
          "palette": {
            "accent": "#F8E6E0",
            "main": "#DB7A8E",
            "trim": "#3D6A8A",
          },
          "tail": "heron-fan",
        },
        {
          "ears": "otter-tufted",
          "face": "otter-soft",
          "fur": "honey",
          "kin": "otter",
          "markings": "none",
          "palette": {
            "accent": "#FBEFC9",
            "main": "#DB9A12",
            "trim": "#5A4A8A",
          },
          "tail": "otter-curl",
        },
        {
          "ears": "otter-tufted",
          "face": "otter-soft",
          "fur": "ink-blue",
          "kin": "otter",
          "markings": "none",
          "palette": {
            "accent": "#D5E2F0",
            "main": "#34508A",
            "trim": "#E2B13C",
          },
          "tail": "otter-rudder",
        },
      ]
    `);
  });
  it('only rolls Kin that are drawn, and reaches all of them', () => {
    const looks = Array.from({ length: 120 }, (_, i) => randomLook(`seed-${i}`));
    expect(looks.every(legal)).toBe(true);
    expect(new Set(looks.map((l) => l.kin)).size).toBe(3);
    expect(new Set(looks.map((l) => l.fur)).size).toBe(12);
  });
  it('derives colours from an identity colour', () => {
    const of = (color: string) => Object.values(lookFromIdentity({ color }, 's').palette);
    expect(of('#0F5F5C')).toEqual(['#14625F', '#CAF1EE', '#E28DAD']);
    expect(of('#F6C75A')).toEqual(['#DEB966', '#F4E7CA', '#1C5790']);
    expect(of('#FFFFFF')).toEqual(['#BEBEBE', '#E8E8E8', '#255691']);
    expect(of('nonsense')).toEqual(['#7A5236', '#E9D3B4', '#2F7F86']);
    expect(lookFromIdentity({ color: '#0F5F5C' }, 's')).toMatchObject({ kin: 'otter', fur: 'custom' });
    expect(legal(lookFromIdentity({ color: '#0F5F5C' }, 's'))).toBe(true);
  });
  it('keeps positions when the Kin changes', () => {
    const l = make('otter', 'kelp', { ears: 'otter-tufted', tail: 'otter-curl', face: 'otter-soft', markings: 'socks' });
    expect(withKin(l, 'heron')).toEqual({ ...l, kin: 'heron', ears: 'heron-crest', tail: 'heron-train', face: 'heron-soft', markings: 'streaks' });
    expect(withKin(withKin(l, 'hare'), 'otter')).toEqual(l);
    expect(withKin({ ...l, ears: 'unknown' }, 'hare').ears).toBe('hare-tall');
  });
  it('ignores an unknown palette id', () => expect(withPalette(plain, 'neon')).toBe(plain));
});

describe('two heroes', () => {
  it('offers a trim swap only when the pair would blur, and the swap always clears the floor', () => {
    expect(suggestTrimSwap(make('otter', 'honey'), make('otter', 'kelp'))).toBeNull();
    for (const { id } of FUR_PALETTES) {
      const [mine, theirs] = [make('hare', id), make('otter', id)];
      expect(pairContrast(mine, theirs)).toEqual({ main: 0, trim: 0, ok: false });
      const swap = suggestTrimSwap(mine, theirs)!;
      expect(TRIM_SWATCHES).toContain(swap.palette.trim);
      expect(swap).toEqual({ ...mine, palette: { ...mine.palette, trim: swap.palette.trim } });
      expect(pairContrast(swap, theirs).ok).toBe(true);
    }
  });
  it('swaps exactly one of two look-alikes, the same one in either order', () => {
    const l = make('hare', 'honey');
    const [a, b] = autoTrimmed(l, l, ['m1', 'm2']);
    const [c, d] = autoTrimmed(l, l, ['m2', 'm1']);
    expect([a, d]).toEqual([l, l]);
    expect(b.palette.trim).not.toBe(l.palette.trim);
    expect(c).toEqual(b);
    const near = make('otter', 'honey');
    const [e, f] = autoTrimmed(l, near);
    const [h, g] = autoTrimmed(near, l);
    expect([e, f]).toEqual([g, h]);
    expect([e, f].filter((x, i) => x.palette.trim !== [l, near][i]!.palette.trim)).toHaveLength(1);
    expect(autoTrimmed(l, l)[0]).toEqual(l);
  });
  it('orders by seats, then by who joined, then by id', () => {
    const m = (id: string, joinedAt: number) => ({ id, joinedAt });
    const [x, y] = [m('x', 5), m('y', 9)];
    const ids = (...a: Parameters<typeof pairOrder>) => pairOrder(...a).map((q) => q.id).join('');
    expect([ids(x, y), ids(y, x), ids(m('q', 5), x)]).toEqual(['xy', 'xy', 'qx']);
    expect([ids(x, y, { a: 'y', b: 'x' }), ids(y, x, { a: 'y', b: null }), ids(x, y, { a: 'x', b: null })]).toEqual(['yx', 'yx', 'xy']);
    expect(ids(y, x, { a: 'someone', b: 'else' })).toBe('xy');
  });
  it('separates looks by every field when hashing', () => {
    const l = make('otter', 'kelp');
    const keys = [l, { ...l, face: 'otter-wry' }, { ...l, markings: 'bib' }, { ...l, palette: { ...l.palette, trim: '#000000' } }].map(stableStringify);
    expect(new Set(keys).size).toBe(4);
  });
});

describe('describeLook', () => {
  it('writes the alt text the spec promises', () => {
    expect(describeLook(make('otter', 'river-brown'), { name: 'Mo', gearArt: ['gear-scarf-kelp', 'gear-oar-plain'], pose: 'ready' }))
      .toBe('Mo, an otter Tender with river brown fur and teal trim, wearing a kelp scarf, carrying a plain oar; ready to go.');
    expect(describeLook(make('hare', 'honey'), { pose: 'cheer' })).toBe('A hare Tender with honey fur and violet trim; cheering.');
    expect(describeLook(make('heron', 'ink-blue'), { pose: 'guard', gearArt: ['gear-bell-pewter', 'gear-lantern-pole-brass'] }))
      .toBe('A heron Tender with ink blue feathers and gold trim, carrying a brass lantern pole, with a pewter bell; braced.');
    expect(describeLook({ ...withKin(lookFromIdentity({ color: '#0F5F5C' }, 's'), 'hare') }, { gearArt: ['gear-gansey-trim'] }))
      .toBe('A hare Tender with teal fur and pink trim, wearing a matching gansey; standing easy.');
  });
  it('says "an" before a vowel and skips unknown gear', () => {
    expect(describeLook(plain, { gearArt: ['gear-scarf-oat', 'gear-rocket-plain', 'gear-letter-plain'] })).toContain('wearing an oat scarf;');
  });
});
