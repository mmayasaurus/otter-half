import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedItem } from '@/core/feed';

// Only the shape of a Wake item matters here, so the sibling kits stay asleep.
vi.mock('@/core/feed', () => ({ feed: {} }));
const now = vi.hoisted(() => ({ ashore: false, send: vi.fn() }));
vi.mock('@/core/days', () => ({
  fetchDayRecords: vi.fn(), localDay: vi.fn(), sharedLoopsPaused: () => now.ashore,
  shouldHoldAppNotice: (kind: string) => now.ashore && kind.startsWith('season.'),
}));
vi.mock('@/core/keepsakes', () => ({ bumpStat: vi.fn(), keepsakes: {} }));
vi.mock('@/core/notify', () => ({ notify: { send: now.send } }));
vi.mock('@/core/rewards', () => ({ rewards: {} }));

const { liveServices, normaliseFeedItem } = await import('../sources');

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

describe('notice', () => {
  const notice = (kind: string) => liveServices.notice({ kind, title: 'News', link: '/report', tag: 'x', icon: '🍾' });
  beforeEach(() => now.send.mockClear());

  it('goes to both while both are aboard', async () => {
    now.ashore = false;
    await notice('report.ready');
    expect(now.send).toHaveBeenCalledWith(expect.objectContaining({ kind: 'report.ready', to: 'both', cls: 'app' }));
  });
  it('leaves the weekly report without one while somebody is ashore, but not the first season', async () => {
    now.ashore = true;
    await notice('report.ready');
    expect(now.send).not.toHaveBeenCalled();
    await notice('recap.first-season');
    expect(now.send).toHaveBeenCalledTimes(1);
  });
});
