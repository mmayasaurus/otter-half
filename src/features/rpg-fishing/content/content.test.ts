import { describe, expect, it } from 'vitest';
import { loadIndex } from '@/kits/rpg-content';
import { lintText } from '@/kits/rpg-content/testing';
import { REGION_PALETTES } from '@/kits/rpg-art-world';
import { lintTemplate } from '@/kits/rpg-ui';
import type { Zone } from '../model';
import { GONE, LEAD_IN, REMARKS, STATUS, T, TEACH } from './lines';
import { entryOf, ODDITIES, speciesAt, SPECIES, SPOTS } from './index';

const ZONES: Zone[] = ['near', 'middle', 'far'];
const content = await loadIndex([]);

describe('the catalog', () => {
  it('has three spots, eighteen species and three oddities, each id once', () => {
    expect([SPOTS.length, SPECIES.length, ODDITIES.length]).toEqual([3, 18, 3]);
    const ids = [...SPECIES, ...ODDITIES].map((e) => e.id);
    expect(new Set(ids).size).toBe(21);
    for (const e of SPECIES) expect(e.id).toBe(e.name.toLowerCase().replaceAll(' ', '-'));
    for (const e of ODDITIES) expect(e.id).toBe(e.name.toLowerCase().replaceAll(' ', '-'));
    // ids are parts of document ids: {speciesId}.{memberId}, at most 80 characters
    for (const id of ids) expect(id).toMatch(/^[a-z-]{1,40}$/);
  });
  it.each(SPOTS.map((s) => [s.name, s] as const))('%s is well mixed', (_, spot) => {
    const here = speciesAt(spot.id);
    const of = (r: string): number => here.filter((s) => s.rarity === r).length;
    expect([of('common'), of('uncommon'), of('shy')]).toEqual([3, 2, 1]);
    for (const z of ZONES) {
      const inZone = here.filter((s) => s.zone === z);
      expect(inZone.length).toBeGreaterThanOrEqual(1);
      expect(new Set(inZone.map((s) => s.tell)).size, `${spot.id} ${z}`).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(here.map((s) => `${s.zone} ${s.time} ${s.tell}`)).size).toBe(6);
    expect(entryOf(spot.oddity)).toMatchObject({ kind: 'oddity', def: { spot: spot.id } });
    for (const id of spot.bycatch) expect(content.has('material', id), id).toBe(true);
    expect(Object.keys(REGION_PALETTES)).toContain(spot.regionId);
    expect(here.some((s) => s.fight === 1)).toBe(true);
  });
  it('uses every fight, tell and pattern', () => {
    expect(new Set(SPECIES.map((s) => s.fight)).size).toBe(4);
    expect(new Set(SPECIES.map((s) => s.tell)).size).toBe(4);
    expect(new Set(SPECIES.map((s) => s.pattern)).size).toBe(4);
    for (const s of SPECIES) expect(s.mm[0]).toBeLessThan(s.mm[1]);
  });
  it('gives no two species the same body, tail and mark', () => {
    expect(new Set(SPECIES.map(({ art }) => `${art.body} ${art.tail} ${art.mark}`)).size).toBe(18);
  });
});

describe('the words', () => {
  const lines = [...Object.values(GONE).flat(), ...REMARKS.map((r) => r.text), TEACH, LEAD_IN, ...SPOTS.map((s) => s.blurb), ...[...SPECIES, ...ODDITIES].flatMap((e) => [e.desc, e.hint])];
  it('are kind: no banned word anywhere', () => {
    expect(lines.flatMap((t) => lintTemplate(t, []).map((m) => `${t}: ${m}`))).toEqual([]);
    expect(Object.entries(STATUS).flatMap(([k, set]) => set.flatMap((t) => lintTemplate(t, k === 'aim' ? ['zone'] : [])))).toEqual([]);
    expect(Object.values(T).flatMap((x) => lintTemplate(x.t, x.keys))).toEqual([]);
    expect(lines.flatMap((t) => lintText(t, 'line').map((m) => `${t}: ${m}`))).toEqual([]);
    expect(Object.values(T).flatMap((x) => lintText(x.t.replaceAll('\'s}', '}'), 'line', x.keys).map((m) => `${x.t}: ${m}`))).toEqual([]);
    expect([...SPOTS, ...SPECIES, ...ODDITIES].flatMap((e) => lintTemplate(e.name, []))).toEqual([]);
  });
  it('fit their places', () => {
    for (const e of [...SPECIES, ...ODDITIES]) {
      expect(e.name.length, e.name).toBeLessThanOrEqual(22);
      expect(e.desc.length, e.desc).toBeLessThanOrEqual(110);
      expect(e.hint.length, e.hint).toBeLessThanOrEqual(70);
    }
    for (const t of Object.values(STATUS).flat()) expect(t.length, t).toBeLessThanOrEqual(38);
    expect(REMARKS).toHaveLength(8);
    for (const s of SPOTS) expect(s.name).not.toMatch(/['’]/);
  });
  it('never repeat', () => {
    expect(new Set(lines).size).toBe(lines.length);
    for (const set of [...Object.values(STATUS), ...Object.values(GONE)]) expect(new Set(set).size).toBe(set.length);
  });
});
