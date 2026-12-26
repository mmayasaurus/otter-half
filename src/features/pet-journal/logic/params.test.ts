import { describe, expect, it } from 'vitest';
import { carry, isEntry, parseFrom, parseItem, resolveEntry } from './params';

const q = (s: string): URLSearchParams => new URLSearchParams(s);
const go = (s: string, openRound = false): string => resolveEntry(q(s), { hasPrompt: (id) => id === 'lift-worked', openRound });

describe('entry links', () => {
  it('opens the promised screens', () => {
    expect(go('new=1')).toBe('/free');
    expect(go('tool=one')).toBe('/one');
    expect(go('tool=gratitude', true)).toBe('/tides/write');
    expect(go('tool=gratitude')).toBe('/one');
    expect(go('tool=prompt&id=lift-worked')).toBe('/write/lift-worked');
    expect(go('tool=prompt&id=nope&shelf=settle')).toBe('/shelves/settle');
    expect(go('tool=prompt&shelf=nope')).toBe('/');
    expect([go('tool=rinse'), go('tool=pebble'), go('')]).toEqual(['/', '/', '/']);
    expect([isEntry(q('new=1')), isEntry(q('tool=x')), isEntry(q('from=pet-goals'))]).toEqual([true, true, false]);
  });
  it('carries where it came from and what it counts for', () => {
    expect(go('new=1&item=abc123&from=pet-goals')).toBe('/free?from=pet-goals&item=abc123');
    expect(carry('/page/p1?saved=1', q('from=pet-goals&item=a+b&other=1'))).toBe('/page/p1?saved=1&from=pet-goals');
    expect(carry('/one', q('from=https://example.com'))).toBe('/one');
  });
});
describe('where "Done" returns', () => {
  it('accepts a module or a path inside one, encoded or not', () => {
    expect(parseFrom('pet-goals')).toEqual({ module: 'pet-goals', path: '/' });
    expect(parseFrom('/f/pet-calm?shelf=lee')).toEqual({ module: 'pet-calm', path: '/?shelf=lee' });
    expect(parseFrom('%2Ff%2Fpet-goals%2Fitem%2F1')).toEqual({ module: 'pet-goals', path: '/item/1' });
  });
  it('drops everything else', () => {
    for (const bad of [null, '', 'https://example.com', '//example.com', '/settings', '%', 'javascript:alert(1)', '/f/']) expect(parseFrom(bad)).toBeNull();
    expect([parseItem('ok_1.2'), parseItem('no spaces'), parseItem('')]).toEqual(['ok_1.2', undefined, undefined]);
  });
});
