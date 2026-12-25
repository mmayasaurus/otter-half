import { describe, expect, it } from 'vitest';
import { isNewPlace, visiblePlaces } from './places';
import { links } from './links';

const PLACES = [
  { id: 'forage', module: 'pet-goals', name: 'Forage', blurb: '', icon: '🐚' },
  { id: 'float', module: 'pet-cove', name: 'The Float', blurb: '', icon: '🦦' },
  { id: 'voyages', module: 'pet-voyages', name: 'Voyages', blurb: '', icon: '🛶' },
  { id: 'market', module: 'pet-market', name: 'Market', blurb: '', icon: '🧺' },
  { id: 'loom', module: 'pet-loom', name: 'Loom', blurb: '', icon: '🧶' },
];

describe('visiblePlaces', () => {
  it('keeps installed, non-hidden places in the kit order and never this module', () => {
    const features = [
      { id: 'pet-market', status: 'beta' as const }, { id: 'pet-cove', status: 'ready' as const },
      { id: 'pet-goals', status: 'ready' as const }, { id: 'pet-loom', status: 'hidden' as const },
    ];
    expect(visiblePlaces(PLACES, features).map((p) => p.id)).toEqual(['forage', 'market']);
  });
  it('is empty when only the Float is installed', () => {
    expect(visiblePlaces(PLACES, [{ id: 'pet-cove', status: 'ready' }])).toEqual([]);
    expect(visiblePlaces(PLACES, [])).toEqual([]);
  });
  it('marks places I have not opened from the map', () => {
    expect(isNewPlace(PLACES[0], undefined)).toBe(true);
    expect(isNewPlace(PLACES[0], { 'pet-voyages': '2026-01-01' })).toBe(true);
    expect(isNewPlace(PLACES[0], { 'pet-goals': '2026-01-01' })).toBe(false);
  });
});

describe('links', () => {
  const none = () => false;
  const all = () => true;
  it('returns null for every target that is not installed', () => {
    expect(links.fluffUp(none)).toBeNull();
    expect(links.breath(none)).toBeNull();
    expect(links.voyages(none)).toBeNull();
    expect(links.forage(none)).toBeNull();
    expect(links.forageAdd(none)).toBeNull();
    expect(links.lookingPool(none)).toBeNull();
    expect(links.chirp(none)).toBeNull();
    expect(links.pocket(none)).toBeNull();
    expect(links.item(none, 'pet-goals', 'x')).toBeNull();
  });
  it('carries from=pet-cove so the target can come home', () => {
    expect(links.fluffUp(all)).toEqual({ feature: 'pet-checkin', sub: '/new?from=pet-cove' });
    expect(links.breath(all)).toEqual({ feature: 'pet-calm', sub: '/?tool=breath&pattern=even-tide&seconds=60&from=pet-cove' });
    expect(links.forageAdd(all)).toEqual({ feature: 'pet-goals', sub: '/new?from=pet-cove' });
    expect(links.chirp(all)?.sub).toBe('/?to=chirp&from=pet-cove');
    expect(links.pocket(all)?.sub).toBe('/?to=pocket&from=pet-cove');
    expect(links.item(all, 'pet-goals', 'a b')).toEqual({ feature: 'pet-goals', sub: '/?item=a%20b&from=pet-cove' });
  });
  it('asks only about its own target', () => {
    const only = (id: string) => (f: string) => f === id;
    expect(links.voyages(only('pet-voyages'))).not.toBeNull();
    expect(links.voyages(only('pet-calm'))).toBeNull();
  });
});
