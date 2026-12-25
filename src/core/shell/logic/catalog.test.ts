import { describe, expect, it } from 'vitest';
import { normalizeFeature, type Feature, type FeatureManifest } from '@/core/registry';
import { browsable, groupCounts, inCategory, inGroup, searchFeatures, surprise } from './catalog';

const load = () => Promise.resolve({ default: () => null });
const f = (m: Partial<FeatureManifest> & { id: string; title: string }): Feature =>
  normalizeFeature({ tagline: '', icon: '🎲', load, ...m });

const features: Feature[] = [
  f({ id: 'us-lists', title: 'Lists', tagline: 'Groceries, plans, packing — together', keywords: ['todo', 'shopping'] }),
  f({ id: 'us-notes', title: 'Love Notes', tagline: 'Leave a little something', keywords: ['letter'] }),
  f({ id: 'word-ladder', title: 'Word Ladder', tagline: 'Climb one letter at a time' }),
  f({ id: 'table-four', title: 'Four in a Row', tagline: 'Drop, stack, connect', keywords: ['connect', 'classic'] }),
  f({ id: 'arcade-blocks', title: 'Tide Blocks', tagline: 'Stack falling blocks', status: 'beta' }),
  f({ id: 'party-quiz', title: 'Café Quiz', tagline: 'Trivia for two' }),
  f({ id: 'pet-cove', title: 'Cove', tagline: 'Visit your otters' }),
  f({ id: 'meta-harness-demo', title: 'Harness demo', tagline: 'hidden', status: 'hidden' }),
  f({ id: 'us-lists-item', title: 'List item', tagline: 'sub screen', listed: false }),
];

describe('catalog', () => {
  it('never shows hidden or unlisted features', () => {
    const ids = browsable(features).map((x) => x.id);
    expect(ids).not.toContain('meta-harness-demo');
    expect(ids).not.toContain('us-lists-item');
    expect(ids).toHaveLength(7);
    expect(inCategory(features, 'system')).toHaveLength(0);
    expect(inCategory(features, 'together').map((x) => x.id)).toEqual(['us-lists', 'us-notes']);
  });
  it('groups Play features', () => {
    const play = inCategory(features, 'play');
    expect(groupCounts(play)).toEqual({ word: 1, arcade: 1, table: 1, party: 1 });
    expect(inGroup(play, 'table').map((x) => x.id)).toEqual(['table-four']);
    expect(inGroup(play, null)).toHaveLength(4);
  });
  it('searches title, tagline and keywords', () => {
    const all = browsable(features);
    expect(searchFeatures(all, 'list')[0].id).toBe('us-lists');
    expect(searchFeatures(all, 'shopping').map((x) => x.id)).toEqual(['us-lists']);
    expect(searchFeatures(all, 'trivia').map((x) => x.id)).toEqual(['party-quiz']);
    expect(searchFeatures(all, 'cafe').map((x) => x.id)).toEqual(['party-quiz']);
    expect(searchFeatures(all, 'zzz')).toEqual([]);
    expect(searchFeatures(all, '   ')).toBe(all);
  });
  it('needs every word to match and ranks titles first', () => {
    const all = browsable(features);
    expect(searchFeatures(all, 'word ladder').map((x) => x.id)).toEqual(['word-ladder']);
    expect(searchFeatures(all, 'word shopping')).toEqual([]);
    // "stack" is in two taglines; "connect" is a keyword of one and in its tagline
    expect(searchFeatures(all, 'stack').map((x) => x.id).sort()).toEqual(['arcade-blocks', 'table-four']);
    const r = searchFeatures(all, 'l');
    expect(r[0].id).toBe('us-lists');
  });
  it('picks a surprise, avoiding recent ones', () => {
    const play = inCategory(features, 'play');
    expect(surprise([], [], () => 0)).toBeNull();
    const pick = surprise(play, ['word-ladder', 'table-four', 'arcade-blocks'], () => 0);
    expect(pick?.id).toBe('party-quiz');
    // when everything is recent, still returns something
    expect(surprise(play.slice(0, 1), ['word-ladder'], () => 0.99)?.id).toBe('word-ladder');
    expect(surprise(play, [], () => 0.999)?.id).toBe(play[play.length - 1].id);
  });
});
