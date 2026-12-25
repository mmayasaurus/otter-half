import { describe, expect, it } from 'vitest';
import { EXAMPLES, SPICY, UNLISTED } from './__fixtures__/manifests';
import { validateManifest } from './validate';

const good = EXAMPLES[0];
const rules = (over: Record<string, unknown>, ctx?: { folder?: string }) => validateManifest({ ...good, ...over }, ctx).map((i) => i.rule);
const action = { id: 'a', label: 'Add one', icon: '➕', link: '/f/us-lists' };

describe('validateManifest', () => {
  it.each([...EXAMPLES, SPICY, UNLISTED].map((m) => [m.id, m] as const))('has nothing to say about %s', (id, m) => {
    expect(validateManifest(m, { folder: id })).toEqual([]);
  });

  it.each([
    ['id.format', { id: 'Lists' }],
    ['title.length', { title: 'L' }],
    ['title.length', { title: 'x'.repeat(29) }],
    ['tagline.length', { tagline: 'Ends with a stop.' }],
    ['tagline.length', { tagline: 'lower case first' }],
    ['shelf.pillar', { shelf: 'arcade' }],
    ['shelf.pillar', { shelf: 'nowhere' }],
    ['icon.present', { icon: ' ' }],
    ['icon.present', { icon: 'list-check' }],
    ['models.set', { models: [] }],
    ['models.set', { models: ['coop', 'coop'] }],
    ['minutes.range', { minutes: [0, 5] }],
    ['minutes.range', { minutes: [5, 1.5] }],
    ['solo.stated', { soloPlay: undefined }],
    ['offline.stated', { offlineSolo: undefined }],
    ['tags.shape', { tags: ['Two Words'] }],
    ['terms.shape', { keywords: ['x'] }],
    ['terms.generic', { keywords: ['like tetris'] }],
    ['description.length', { description: 'x'.repeat(281) }],
    ['quick.shape', { quickActions: [action, action] }],
    ['quick.shape', { quickActions: [{ ...action, link: 'https://example.com' }] }],
  ])('reports %s', (rule, over) => {
    expect(rules(over)).toEqual([rule]);
  });

  it('checks the folder name and keeps spicy features quiet', () => {
    expect(rules({}, { folder: 'us-list' })).toEqual(['id.folder']);
    const loud = validateManifest({ ...SPICY, featurable: true, todayItem: () => null });
    expect(loud.map((i) => i.rule)).toEqual(['spicy.quiet']);
    expect(loud[0].message).toContain('todayItem, featurable');
  });

  it('does not mistake ordinary words for product names, and survives nonsense', () => {
    expect(rules({ keywords: ['unopened', 'asterisk'] })).toEqual([]);
    expect(validateManifest(null).length).toBeGreaterThan(3);
  });
});
