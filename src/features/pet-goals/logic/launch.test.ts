import { describe, expect, it } from 'vitest';
import { LAUNCHES } from '../content/launches';
import { appendQuery, launchLabel, launchTargetOf, parseLink, parseQuery, returnPath, withReturn } from './launch';

describe('parseLink', () => {
  it('splits a feature link with a query', () => {
    expect(parseLink('/f/pet-calm/?tool=breath&pattern=even-tide')).toEqual({ feature: 'pet-calm', path: '/?tool=breath&pattern=even-tide' });
  });

  it('gives "/" for a bare feature link', () => {
    expect(parseLink('/f/pet-checkin')).toEqual({ feature: 'pet-checkin', path: '/' });
  });

  it('accepts a query straight after the id and a deeper path', () => {
    expect(parseLink('/f/pet-journal?new=1')).toEqual({ feature: 'pet-journal', path: '/?new=1' });
    expect(parseLink('/f/pet-goals/goal/abc')).toEqual({ feature: 'pet-goals', path: '/goal/abc' });
  });

  it('drops a hash and rejects anything that is not an in-app feature link', () => {
    expect(parseLink('/f/pet-calm/?tool=sound#top')).toEqual({ feature: 'pet-calm', path: '/?tool=sound' });
    expect(parseLink('https://example.org/f/pet-calm')).toBeNull();
    expect(parseLink('/settings')).toBeNull();
    expect(parseLink('/f/')).toBeNull();
    expect(parseLink('/f/Not_A_Feature/x')).toBeNull();
    expect(parseLink(undefined)).toBeNull();
    expect(parseLink('')).toBeNull();
  });
});

describe('withReturn', () => {
  it('appends item and an encoded from to a path that already has a query', () => {
    const out = withReturn({ feature: 'pet-calm', path: '/?tool=grounding' }, 'it1', '/f/pet-goals/?returned=it1');
    expect(out.feature).toBe('pet-calm');
    expect(out.path).toBe('/?tool=grounding&item=it1&from=%2Ff%2Fpet-goals%2F%3Freturned%3Dit1');
    expect(parseQuery(out.path.split('?')[1])).toEqual({ tool: 'grounding', item: 'it1', from: '/f/pet-goals/?returned=it1' });
  });

  it('starts a query when there is none', () => {
    expect(withReturn({ feature: 'pet-checkin', path: '/' }, 'a.b', '/f/pet-goals/?returned=a.b').path)
      .toBe('/?item=a.b&from=%2Ff%2Fpet-goals%2F%3Freturned%3Da.b');
  });

  it('builds the return path', () => {
    expect(returnPath('it 1')).toBe('/?returned=it%201');
  });
});

describe('appendQuery', () => {
  it('copes with trailing separators and no params', () => {
    expect(appendQuery('/x?', { a: '1' })).toBe('/x?a=1');
    expect(appendQuery('/x?b=2&', { a: '1' })).toBe('/x?b=2&a=1');
    expect(appendQuery('/x', {})).toBe('/x');
  });
});

describe('launchTargetOf', () => {
  it('finds every catalog row from its own link', () => {
    for (const l of LAUNCHES) {
      const stored = `/f/${l.module}${l.path === '/' ? '' : l.path}`;
      expect(launchTargetOf(stored)?.id).toBe(l.id);
    }
  });

  it('ignores parameter order and trailing slashes', () => {
    expect(launchTargetOf('/f/pet-calm?pattern=long-ebb&tool=breath')?.id).toBe('breath-ebb');
    expect(launchTargetOf('/f/pet-checkin/new/')?.id).toBe('checkin');
  });

  it('returns nothing for an unknown link and labels it neutrally', () => {
    expect(launchTargetOf('/f/pet-calm/?tool=juggling')).toBeUndefined();
    expect(launchLabel('/f/pet-calm/?tool=juggling')).toBe('An exercise');
    expect(launchLabel('/f/pet-calm/?tool=grounding')).toBe('Grounding');
    expect(launchLabel('nonsense')).toBeUndefined();
  });
});

describe('parseQuery', () => {
  it('decodes pairs and ignores malformed ones', () => {
    expect(parseQuery('?title=Stretch%20my%20back&icon=%F0%9F%90%9A&part=morning')).toEqual({ title: 'Stretch my back', icon: '🐚', part: 'morning' });
    expect(parseQuery('a=1&&b&c=%E0%A4%A')).toEqual({ a: '1', b: '' });
    expect(parseQuery('title=a+b')).toEqual({ title: 'a b' });
    expect(parseQuery('')).toEqual({});
    expect(parseQuery(null)).toEqual({});
  });
});
