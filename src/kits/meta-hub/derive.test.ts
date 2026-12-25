import { describe, expect, it } from 'vitest';
import { normalizeFeature } from '@/core/registry';
import { BARE, EXAMPLES, UNLISTED, hub, make } from './__fixtures__/manifests';
import { deriveFeature } from './derive';
import { SHELVES } from './shelves';

const load = () => Promise.resolve({ default: () => null });
const bare = (id: string, over = {}) => hub({ id, title: 'Bare', tagline: 'Only the basics', icon: '🦴', load, ...over });

describe('deriveFeature', () => {
  it('keeps everything a full manifest says', () => {
    const f = hub(EXAMPLES[3]);
    expect(f.derived).toEqual([]);
    expect(f).toMatchObject({ pillar: 'play', shelf: 'arcade', models: ['async-turns', 'versus'], minutes: [2, 5], openLabel: 'Play', record: 'versus', inviteLink: '/f/arcade-daily-dip' });
  });

  it.each([
    ['word-x', 'play', 'word', 'async-turns'],
    ['arcade-x', 'play', 'arcade', 'versus'],
    ['table-x', 'play', 'board', 'async-turns'],
    ['party-x', 'play', 'party', 'same-room'],
    ['us-x', 'together', 'plan', 'shared-state'],
    ['pet-x', 'cove', 'care', 'shared-state'],
    ['rpg-x', 'adventure', 'adventure', 'coop'],
  ] as const)('fills in %s', (id, pillar, shelf, model) => {
    const f = bare(id);
    expect(f).toMatchObject({ pillar, shelf, models: [model], minutes: SHELVES[shelf].minutes, soloPlay: 'full', offlineSolo: false, featurable: true, contentTier: 'pg13' });
    expect(f.derived).toEqual(expect.arrayContaining(['shelf', 'models', 'minutes', 'soloPlay', 'offlineSolo', 'description']));
    expect(f.description).toBe(f.tagline);
  });

  it('gives the five required fields a complete feature', () => {
    expect(hub(BARE)).toMatchObject({ shelf: 'board', openLabel: 'Play', listed: true, record: 'none' });
  });

  it('replaces values the hub cannot use', () => {
    const f = bare('us-x', { shelf: 'arcade', minutes: [9, 2], models: [] });
    expect(f).toMatchObject({ shelf: 'plan', minutes: SHELVES.plan.minutes, models: ['shared-state'] });
    expect(make('us-y', { category: 'play' }).shelf).toBe('arcade');
  });

  it('knows prepare, records, hidden and unlisted', () => {
    expect(bare('us-x', { needsPartner: true }).soloPlay).toBe('prepare');
    expect(make('rpg-x').record).toEqual({ coopStat: 'done' });
    expect(hub(UNLISTED)).toMatchObject({ listed: false, hidden: false });
    expect(bare('us-x', { status: 'hidden' })).toMatchObject({ listed: false, hidden: true });
  });

  it('leaves system features out', () => {
    expect(deriveFeature(normalizeFeature({ id: 'meta-x', title: 'X', tagline: 'x', icon: 'x', load }))).toBeNull();
  });
});
