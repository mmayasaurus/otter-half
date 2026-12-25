import { describe, expect, it } from 'vitest';
import { normalizeFeature } from '@/core/registry';
import { badgeLabel, badgesByCategory, badgesByFeature, isShowing, safeLink, targetOf, waitingForYou, waitingHeadline, type InboxLike } from './inbox';

const load = () => Promise.resolve({ default: () => null });
const features = ['us-lists', 'table-four', 'word-ladder', 'pet-cove', 'meta-thing'].map((id) =>
  normalizeFeature({ id, title: id, tagline: '', icon: '🎲', load }),
);
const item = (p: Partial<InboxLike> & { id: string; feature: string }): InboxLike => ({ title: 't', ...p });

describe('inbox derivations', () => {
  const items: InboxLike[] = [
    item({ id: '1', feature: 'table-four', kind: 'turn', at: 10, link: '/f/table-four/m/a' }),
    item({ id: '2', feature: 'table-four', kind: 'turn', at: 20, link: '/f/table-four/m/a' }),
    item({ id: '3', feature: 'us-lists', kind: 'info', at: 30 }),
    item({ id: '4', feature: 'us-lists', kind: 'info', at: 5, readAt: 99 }),
    item({ id: '5', feature: 'word-ladder', kind: 'nudge', at: 40 }),
    item({ id: '6', feature: 'gone-feature', kind: 'gift', at: 50 }),
    item({ id: '7', feature: 'meta-thing', at: 60 }),
  ];

  it('counts unread per feature', () => {
    const b = badgesByFeature(items);
    expect(b.get('table-four')).toBe(2);
    expect(b.get('us-lists')).toBe(1);
    expect(b.get('word-ladder')).toBe(1);
  });
  it('rolls badges up to tabs', () => {
    const c = badgesByCategory(badgesByFeature(items), features);
    expect(c).toEqual({ cove: 0, together: 1, play: 3, adventure: 0, system: 1 });
  });
  it('labels badges', () => {
    expect(badgeLabel(0)).toBeNull();
    expect(badgeLabel(-2)).toBeNull();
    expect(badgeLabel(3)).toBe('3');
    expect(badgeLabel(12)).toBe('9+');
    expect(badgeLabel(Number.NaN)).toBeNull();
  });
  it('builds the waiting tray: turns first, grouped, newest first', () => {
    const rows = waitingForYou(items, 10);
    expect(rows[0].item.id).toBe('2');
    expect(rows[0].more).toBe(1);
    expect(rows[1].item.id).toBe('6');
    expect(rows[2].item.id).toBe('5');
    expect(rows.map((r) => r.item.id)).toEqual(['2', '6', '5', '7', '3']);
    expect(waitingForYou(items, 2)).toHaveLength(2);
    expect(waitingForYou([])).toEqual([]);
  });
  it('writes a headline without blame', () => {
    expect(waitingHeadline(0, 0)).toBe('Nothing is waiting');
    expect(waitingHeadline(1, 0)).toBe('Your move in one game');
    expect(waitingHeadline(3, 0)).toBe('Your move in 3 games');
    expect(waitingHeadline(0, 1)).toBe('One thing washed up for you');
    expect(waitingHeadline(2, 2)).toBe('Your move in 2 games, and 2 more');
  });
  it('only follows in-app links', () => {
    expect(safeLink('/f/us-lists/abc')).toBe('/f/us-lists/abc');
    expect(safeLink('https://example.com')).toBeNull();
    expect(safeLink('//example.com')).toBeNull();
    expect(safeLink('/\\example.com')).toBeNull();
    expect(safeLink(null)).toBeNull();
    expect(safeLink('')).toBeNull();
  });
});

describe('inbox targets', () => {
  it('knows when the person is already there', () => {
    expect(isShowing('/f/table-four/m/a', '/f/table-four')).toBe(true);
    expect(isShowing('/f/table-fours', '/f/table-four')).toBe(false);
    expect(isShowing('/f/us-lists/', '/f/us-lists?add=1')).toBe(true);
    expect(isShowing('/play', '/')).toBe(false);
    expect(isShowing('/', '/')).toBe(true);
  });
  it('falls back from link to feature to inbox', () => {
    expect(targetOf(item({ id: '1', feature: 'us-lists', link: '/f/us-lists/list/a' }), features)).toBe('/f/us-lists/list/a');
    expect(targetOf(item({ id: '1', feature: 'us-lists', link: 'https://x.y' }), features)).toBe('/f/us-lists');
    expect(targetOf(item({ id: '1', feature: 'gone-feature' }), features)).toBe('/inbox');
  });
});
