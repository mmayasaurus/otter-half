import { describe, expect, it } from 'vitest';
import { launchPath, links } from './links';

describe('launchPath', () => {
  it('adds the row and the sender to a bare link', () => {
    expect(launchPath('/f/pet-calm', 'c1')).toBe('/f/pet-calm?item=c1&from=pet-cove');
  });
  it('keeps the parameters the link already had', () => {
    expect(launchPath('/f/pet-calm?tool=breath&seconds=60', 'a b')).toBe('/f/pet-calm?tool=breath&seconds=60&item=a+b&from=pet-cove');
  });
});

describe('links', () => {
  it('has no target for a feature that is not installed', () => {
    expect(links.voyages(() => false)).toBeNull();
    expect(links.item(() => true, 'pet-goals', 'x/y')).toEqual({ feature: 'pet-goals', sub: '/?item=x%2Fy&from=pet-cove' });
  });
});
