import { describe, expect, it, vi } from 'vitest';
import type { FeedItem } from '@/core/feed';

// Only the shape of a Wake item matters here, so the sibling kits stay asleep.
vi.mock('@/core/feed', () => ({ feed: {} }));
vi.mock('@/core/days', () => ({ fetchDayRecords: vi.fn(), localDay: vi.fn() }));
vi.mock('@/core/keepsakes', () => ({ bumpStat: vi.fn(), keepsakes: {} }));
vi.mock('@/core/notify', () => ({ notify: {} }));
vi.mock('@/core/rewards', () => ({ rewards: {} }));

const { normaliseFeedItem } = await import('../sources');

const wake = (over: Partial<FeedItem>): FeedItem => ({
  id: 'f1', at: 1, lastAt: 1, count: 1, kind: 'play.finish', moduleId: 'word-foam', actors: ['m-b', 'm-a'],
  line: '{actors} finished a round', displayLine: 'Ana and Bo finished a round', weight: 1, reactions: {}, ...over,
});

describe('normaliseFeedItem', () => {
  it('sorts the actors and keeps the token in the line', () => {
    expect(normaliseFeedItem(wake({}))).toMatchObject({ actorIds: ['m-a', 'm-b'], raft: false, gated: false, line: '{actors} finished a round' });
    expect(normaliseFeedItem(wake({ actors: 'raft' }))).toMatchObject({ actorIds: [], raft: true, gated: false });
  });
  it('trusts the share gate of the Wake, whatever the kind and whoever is named', () => {
    expect(normaliseFeedItem(wake({ gated: true })).gated).toBe(true);
    expect(normaliseFeedItem(wake({ gated: true, actors: 'raft' })).gated).toBe(true);
  });
  it('still knows a personal topic by its kind', () => {
    expect(normaliseFeedItem(wake({ kind: 'goal.done', actors: ['m-a'] })).gated).toBe(true);
    expect(normaliseFeedItem(wake({ kind: 'goal.done' })).gated).toBe(false);
  });
});
