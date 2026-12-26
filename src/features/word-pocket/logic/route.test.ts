import { describe, expect, it } from 'vitest';
import { filterPath, routeOf, wordPath } from './route';

describe('routeOf', () => {
  it.each([
    ['/', { at: 'finds', filter: { by: 'all' } }],
    ['/starred', { at: 'finds', filter: { by: 'starred' } }],
    ['/blank', { at: 'finds', filter: { by: 'blank' } }],
    ['/letter/q', { at: 'finds', filter: { by: 'letter', letter: 'q' } }],
    ['/vouches', { at: 'vouches', proposing: false }],
    ['/vouches/new', { at: 'vouches', proposing: true }],
    ['/league', { at: 'league' }],
    ['/today', { at: 'today' }],
    ['/w/quop', { at: 'word', word: 'quop', editing: false }],
    ['/w/quop/edit', { at: 'word', word: 'quop', editing: true }],
  ])('%s', (path, route) => expect(routeOf(path)).toEqual(route));

  it.each(['/w', '/letter', '/letter/Q', '/letter/qu', '/letter/7', '/w/Quop', '/w/a', '/w/abcdefghijklmnop', '/w/no-way', '/w/quop/x', '/nope'])(
    '%s is no address', (path) => expect(routeOf(path)).toBeNull());

  it('writes what it reads', () => {
    for (const filter of [{ by: 'all' }, { by: 'starred' }, { by: 'blank' }, { by: 'letter', letter: 'z' }] as const) {
      expect(routeOf(filterPath(filter))).toEqual({ at: 'finds', filter });
    }
    expect(routeOf(wordPath('quop', true))).toEqual({ at: 'word', word: 'quop', editing: true });
  });
});
