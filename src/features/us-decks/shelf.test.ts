import { describe, expect, it } from 'vitest';
import { listPacks } from '@/kits/us-prompt-kit';
import { depthRange, sections, tileState } from './shelf';
import type { Availability } from './shelf';

describe('the shelf', () => {
  it('has four kinds of tile', () => {
    expect(tileState({ open: true, playable: 3 })).toBe('open');
    expect(tileState({ open: true, playable: 2 })).toBe('low');
    expect(tileState({ open: false, reason: 'topic', playable: 0 })).toBe('topic');
    expect(tileState({ open: false, reason: 'depth', playable: 9 })).toBe('depth');
  });
  it('puts every deck on exactly one shelf, in the order of the kit', () => {
    const packs = listPacks('deck');
    const say = (id: string): Availability => (id === 'deck-loose-change' ? { open: false, reason: 'topic', playable: 0 }
      : id === 'deck-mischief' ? { open: true, playable: 1 } : { open: true, playable: 20 });
    const { open, closed } = sections(packs, (p) => say(p.id), true);
    expect(closed.map((t) => [t.pack.id, t.state])).toEqual([['deck-mischief', 'low'], ['deck-loose-change', 'topic']]);
    expect(open.map((t) => t.pack.id)).toEqual(packs.map((p) => p.id).filter((id) => id !== 'deck-mischief' && id !== 'deck-loose-change'));
  });
  it('does not call a deck empty before its cards are here', () => {
    const packs = listPacks('deck').slice(0, 2);
    const none = (): Availability => ({ open: true, playable: 0 });
    expect(sections(packs, none, false).open).toHaveLength(2);
    expect(sections(packs, none, true).closed).toHaveLength(2);
  });
  it('says how deep in words', () => {
    expect(depthRange([1, 3])).toBe('Splash to Swim');
    expect(depthRange([2, 2])).toBe('Wade');
  });
});
