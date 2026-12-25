import { describe, expect, it } from 'vitest';
import { palette, pushRecent, summarize, toggle } from './reactions';
import { A, B } from './testkit';

describe('reactions', () => {
  it('summarize gives one chip per distinct emoji', () => {
    expect(summarize(undefined, A)).toEqual([]);
    expect(summarize({ [A]: '❤️' }, A)).toEqual([{ emoji: '❤️', count: 1, mine: true }]);
    expect(summarize({ [A]: '❤️', [B]: '😂' }, A)).toEqual([
      { emoji: '❤️', count: 1, mine: true }, { emoji: '😂', count: 1, mine: false },
    ]);
    expect(summarize({ [B]: '🔥', [A]: '🔥' }, B)).toEqual([{ emoji: '🔥', count: 2, mine: true }]);
  });
  it('both phones draw the chips in the same order', () => {
    const rx = { [B]: '😂', [A]: '❤️' };
    expect(summarize(rx, A).map((c) => c.emoji)).toEqual(summarize(rx, B).map((c) => c.emoji));
  });
  it('toggle sets, switches and removes only mine', () => {
    expect(toggle(undefined, A, '❤️')).toBe('❤️');
    expect(toggle({ [A]: '❤️' }, A, '❤️')).toBeNull();
    expect(toggle({ [A]: '❤️' }, A, '😂')).toBe('😂');
    expect(toggle({ [B]: '❤️' }, A, '❤️')).toBe('❤️');
  });
  it('recent list is most-recent-first, unique, capped', () => {
    expect(pushRecent([], '🦦', 3)).toEqual(['🦦']);
    expect(pushRecent(['a', 'b', 'c'], 'b', 3)).toEqual(['b', 'a', 'c']);
    expect(pushRecent(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
  });
  it('palette puts up to three recents first and stays at six', () => {
    const defaults = ['❤️', '😂', '🥹', '👍', '🫶', '🔥'];
    expect(palette(defaults, [])).toEqual(defaults);
    expect(palette(defaults, ['🦦', '😂'])).toEqual(['🦦', '😂', '❤️', '🥹', '👍', '🫶']);
    expect(palette(defaults, ['1', '2', '3', '4'])).toEqual(['1', '2', '3', '❤️', '😂', '🥹']);
  });
});
