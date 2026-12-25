import { describe, expect, it } from 'vitest';
import { carry, parseFrom, parseItem } from './parseFrom';

describe('parseFrom', () => {
  it('reads a module id and both spellings of an in-app path', () => {
    expect(parseFrom('pet-cove')).toEqual({ module: 'pet-cove', path: '/' });
    expect(parseFrom('/f/pet-goals')).toEqual({ module: 'pet-goals', path: '/' });
    expect(parseFrom('/f/pet-goals/list?tab=2')).toEqual({ module: 'pet-goals', path: '/list?tab=2' });
    expect(parseFrom('/f/pet-goals?tab=2')).toEqual({ module: 'pet-goals', path: '/?tab=2' });
    expect(parseFrom('%2Ff%2Fpet-goals%2Flist')).toEqual({ module: 'pet-goals', path: '/list' });
  });
  it('ignores everything else', () => {
    for (const bad of [undefined, null, '', 'https://example.com', '//example.com', '/settings', 'pet', '/f/', '%E0%A4%A', 'javascript:alert(1)']) expect(parseFrom(bad)).toBeNull();
  });
});
describe('carry', () => {
  it('keeps both parameters through the flow and drops what it does not understand', () => {
    const q = new URLSearchParams(carry('/f/pet-goals/list?tab=2', 'c1'));
    expect(q.get('from')).toBe('/f/pet-goals/list?tab=2');
    expect(q.get('item')).toBe('c1');
    expect(carry('nonsense', undefined)).toBe('');
    expect(parseItem('a b/c')).toBeUndefined();
    expect(parseItem('01J-x_9')).toBe('01J-x_9');
  });
});
