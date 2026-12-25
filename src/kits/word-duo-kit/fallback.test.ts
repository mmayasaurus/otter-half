import { describe, expect, it } from 'vitest';
import { fillActions, type FallbackSource } from './fallback';

const TITLES: Record<string, string> = { 'word-tide-table': 'Tide Table', 'word-anemone': 'Anemone', 'word-pocket': 'Pocket', 'word-ladder': 'Ladder' };
const source = (over: Partial<FallbackSource> = {}): FallbackSource => ({
  moduleId: 'word-tide-table', turn: null, title: (id) => TITLES[id] ?? null, path: (id) => `/f/${id}`, ...over,
});
const labels = (own: { label: string }[], s: FallbackSource): string[] => fillActions(own, s).map((a) => a.label);
const practice = { label: 'Practise' };

describe('waiting panel actions', () => {
  it('puts the game’s own first and never more than three', () => {
    expect(labels([practice], source())).toEqual(['Practise', "Add to today's Anemone", 'Open Pocket']);
    expect(labels(['a', 'b', 'c', 'd'].map((label) => ({ label })), source())).toEqual(['a', 'b', 'c']);
  });
  it('prefers a waiting turn, and does not suggest a game twice', () => {
    expect(fillActions([practice], source({ turn: { feature: 'word-ladder', link: '/f/word-ladder/m/1' } }))[1]).toMatchObject({ label: 'Your turn in Ladder', href: '/f/word-ladder/m/1' });
    expect(labels([practice], source({ turn: { feature: 'word-anemone', link: null } }))).toEqual(['Practise', 'Your turn in Anemone', 'Open Pocket']);
    expect(labels([{ label: 'Ring', ...{ href: '/f/word-anemone' } }], source())).toEqual(['Ring', 'Open Pocket', 'Back to the Word Shore']);
  });
  it('skips games this build does not have, and always has the way home', () => {
    expect(labels([practice], source({ title: () => null }))).toEqual(['Practise', 'Back to the Word Shore']);
    expect(labels([practice, practice], source({ title: () => null }))).toHaveLength(3);
  });
});
