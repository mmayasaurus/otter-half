// Seasons, hidden coves, the satchel, and every link into the goods catalog.
import { describe, expect, it } from 'vitest';
import { CATALOG } from '@/kits/pet-goods-kit';
import { HIDDEN_COVES, evaluateCoves } from './coves';
import { DESTINATIONS } from './destinations';
import { allLinks } from './goodsLinks';
import { neighbour, neighbourLine } from './neighbours';
import { SHAPES } from './fixtures';
import { PACK } from './pack/content';
import { SATCHEL_ITEMS, availableSatchelItems, crewMember } from './satchel';
import { SEASONS, currentSeasonDef, seasonProgress } from './seasons';

describe('seasons', () => {
  it('has one track per season with six steps', () => {
    expect(new Set(SEASONS.map((s) => s.season)).size).toBe(4);
    for (const s of SEASONS) {
      expect(s.steps.map((x) => x.at)).toEqual([2, 5, 9, 14, 20, 27]);
      expect(s.steps.map((x) => x.shells)).toEqual([10, undefined, 15, undefined, 20, undefined]);
      expect(s.steps.filter((x) => x.itemId)).toHaveLength(3);
      expect(s.steps.at(-1)!.pearls).toBe(1);
    }
    expect(currentSeasonDef(new Date(Date.UTC(2026, 11, 25)), 'north').id).toBe('lantern-float');
    expect(currentSeasonDef(new Date(Date.UTC(2026, 11, 25)), 'south').id).toBe('high-canopy');
  });

  it('counts whole points', () => {
    const def = SEASONS[0]!;
    expect(seasonProgress(def, 0)).toEqual({ reached: 0, next: { at: 2, toGo: 2 } });
    expect(seasonProgress(def, 5.5)).toEqual({ reached: 2, next: { at: 9, toGo: 4 } });
    expect(seasonProgress(def, 27)).toEqual({ reached: 6 });
    expect(seasonProgress(def, Number.NaN).reached).toBe(0);
    expect(seasonProgress(def, -3).reached).toBe(0);
  });
});

describe('hidden coves', () => {
  const none = { coupleTides: 0, discoveries: 0, sketches: 0 };
  const plenty = { coupleTides: 999, discoveries: 64, sketches: 99 };
  const states = (revived: number, found = 0) => HIDDEN_COVES.map((c, i) => ({ id: c.id, state: i < revived ? 'revived' as const : i < revived + found ? 'found' as const : 'unknown' as const }));

  it('hears of the first at ten tides, and of the next only after a revival', () => {
    expect(evaluateCoves([], none)).toEqual({ toFind: [], ready: [] });
    expect(evaluateCoves([], { ...none, coupleTides: 9 }).toFind).toEqual([]);
    expect(evaluateCoves([], { ...none, coupleTides: 10 })).toEqual({ toFind: ['thimble-cove'], ready: [] });
    expect(evaluateCoves(states(0, 1), plenty)).toEqual({ toFind: [], ready: ['thimble-cove'] });
    expect(evaluateCoves(states(1), plenty)).toEqual({ toFind: ['lantern-notch'], ready: [] });
    expect(evaluateCoves(states(1), none).toFind).toEqual(['lantern-notch']);
  });

  it('waits for every need, and stops after chapter one', () => {
    expect(evaluateCoves(states(2, 1), { coupleTides: 45, discoveries: 31, sketches: 0 }).ready).toEqual([]);
    expect(evaluateCoves(states(2, 1), { coupleTides: 45, discoveries: 32, sketches: 0 }).ready).toEqual(['kettle-bay']);
    expect(evaluateCoves(states(3), plenty)).toEqual({ toFind: [], ready: [] });
    expect(HIDDEN_COVES.map((c) => c.order)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    expect(HIDDEN_COVES.filter((c) => c.chapter === 1).every((c) => c.itemSet.length >= 1 && c.need.sketches === undefined)).toBe(true);
  });
});

describe('satchel', () => {
  it('opens with tides together', () => {
    expect(availableSatchelItems(0).map((s) => s.id)).toEqual(['spare-pebble', 'bulb-lantern', 'reed-whistle', 'shared-snack']);
    expect(availableSatchelItems(12)).toHaveLength(8);
    expect(availableSatchelItems(30)).toHaveLength(12);
    expect(availableSatchelItems(Number.NaN)).toHaveLength(4);
    expect(SATCHEL_ITEMS.map((s) => s.fromCoupleTides)).toEqual([0, 0, 0, 0, 5, 5, 10, 10, 15, 20, 25, 30]);
  });

  it('makes a crew member from a profile', () => {
    const profile = { memberId: 'm', name: 'Maple', pronouns: { subject: 'she', object: 'her', possessive: 'her' }, stage: 'fluff' };
    expect(crewMember(profile, 'paddling')).toEqual({ memberId: 'm', name: 'Maple', pronouns: profile.pronouns, aboard: 'paddling' });
    expect(crewMember(profile, 'riding-along', 'moss-pad').packed).toBe('moss-pad');
  });
});

describe('neighbour lines', () => {
  it('are ready to show, with or without a crew', () => {
    expect(neighbourLine('bramble', 'float', 'd1')).toBe(neighbourLine('bramble', 'float', 'd1'));
    for (const key of ['greet', 'encounter', 'gift', 'farewell', 'float'] as const) {
      for (let i = 0; i < 12; i++) expect(neighbourLine('pilfer', key, `s${i}`)).not.toMatch(/[{}]/);
    }
    const said = Array.from({ length: 30 }, (_, i) => neighbourLine('bramble', 'encounter', `x${i}`, SHAPES['solo she'])).join(' ');
    expect(said).toContain('Maple');
    expect(() => neighbour('nobody')).toThrow(/nobody/);
  });
});

describe('links into the goods catalog', () => {
  it('all exist, with the kind each place expects', () => {
    const links = allLinks();
    expect(links.length).toBeGreaterThan(50);
    expect(links.filter((l) => !CATALOG[l.id]).map((l) => `${l.from}: ${l.id}`)).toEqual([]);
    const linked = new Set(PACK.discoveries.flatMap((d) => d.keepsakeItemId ?? []));
    for (const id of linked) expect(CATALOG[id]!.kind, id).toBe('keepsake');
    for (const d of DESTINATIONS) {
      expect(CATALOG[d.postcardItemId!]?.kind, d.id).toBe('postcard');
      expect(d.sideFinds.length, d.id).toBeGreaterThanOrEqual(3);
      for (const id of d.sideFinds) expect(CATALOG[id]!.kind, id).toBe('keepsake');
    }
  });
});
