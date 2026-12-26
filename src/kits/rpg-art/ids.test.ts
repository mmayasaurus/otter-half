import { describe, expect, it } from 'vitest';
import { GEAR_SHAPES, gearInfo, pickGear, TINTS } from './gear-index';
import { ART_IDS, ART_INDEX, ART_V, hasArt } from './ids';
import { GEAR_ART } from './shapes/gear';

describe('art ids', () => {
  it('is a sorted, unique, kebab-case list of the promised size', () => {
    expect(ART_V).toBe(2);
    expect(ART_IDS).toEqual([...new Set(ART_IDS)].sort());
    expect(ART_IDS.every((id) => /^[a-z]+(-[a-z]+)+$/.test(id))).toBe(true);
    expect([ART_INDEX.gear.length, ART_INDEX.skill.length, ART_INDEX.material.length]).toEqual([145, 252, 4]);
    expect(ART_IDS).toHaveLength(145 + 252 + 4 + 6 + 6 + 8 + 7 + 6 + 9);
  });
  it('knows its own ids and no others', () => {
    for (const id of ['gear-oar-plain', 'sk-loop-whipcord', 'sk-belay', 'mat-ember-salt', 'mark-lit', 'crest-rigger', 'node-tieup', 'fx-confetti', 'kin-newt', 'pose-sit']) expect(hasArt(id)).toBe(true);
    for (const id of ['', 'gear-oar', 'gear-oar-brass', 'toString', 'mat-oat-flour']) expect(hasArt(id)).toBe(false);
  });
});

describe('gearInfo', () => {
  it('resolves every gear id to a drawing and a tint', () => {
    expect(Object.keys(GEAR_ART).sort()).toEqual(Object.keys(GEAR_SHAPES).sort());
    for (const id of ART_INDEX.gear) {
      const info = gearInfo(id)!;
      expect(info.id).toBe(id);
      expect(GEAR_ART[info.shape]!.parts.length).toBeGreaterThan(0);
      expect(TINTS[GEAR_SHAPES[info.shape]![2]][info.tint]).toHaveLength(3);
      expect(info.onFigure).toBe(info.slot !== 'memento');
    }
    expect(gearInfo('gear-oar-plain')).toEqual({ id: 'gear-oar-plain', slot: 'tool', shape: 'oar', tint: 'plain', label: 'plain oar', onFigure: true });
    expect(gearInfo('gear-barrel-lid-tarred')?.label).toBe('tarred barrel lid');
    expect(gearInfo('gear-gansey-trim')?.label).toBe('matching gansey');
  });
  it('answers undefined for anything else', () => {
    for (const id of ['', 'oar', 'gear-', 'gear-oar', 'gear-oar-', 'gear-constructor-plain', 'gear-oar-constructor', 'sk-loop']) expect(gearInfo(id)).toBeUndefined();
  });
  it('wears one piece per slot, first wins, mementos never', () => {
    expect(pickGear(['gear-jar-plain', 'gear-oar-plain', 'what', 'gear-ladle-plain', 'gear-pin-brass'])).toEqual({ tool: 'gear-oar-plain', charm: 'gear-pin-brass' });
  });
});
