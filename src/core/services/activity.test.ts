import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { activity } from './activity';
import type { ActivityData } from './activity.logic';
import { fake } from './testkit';

const DAY = 86_400_000;
const feed = (month = '2026-12') => fake.all<ActivityData>(`core.activity.${month}`);

beforeEach(() => fake.reset());

describe('activity.post', () => {
  it('stores a moment in the month it happened', async () => {
    const id = await activity.post({ feature: 'table-chess', text: 'won a game of chess', icon: '♟️', link: '/f/table-chess/m/7' });
    expect(id).toBeTruthy();
    expect(feed()).toHaveLength(1);
    expect(feed()[0].data).toEqual({
      by: fake.A.id,
      feature: 'table-chess',
      text: 'won a game of chess',
      icon: '♟️',
      link: '/f/table-chess/m/7',
      together: false,
      at: fake.now(),
      key: null,
    });
    fake.advance(10 * DAY);
    await activity.post({ feature: 'table-chess', text: 'won again' });
    expect(feed('2027-01')).toHaveLength(1);
    expect(feed()).toHaveLength(1);
  });

  it('defaults the link to the feature and tidies the text', async () => {
    await activity.post({ feature: 'us-notes', text: '  left   a note. ' });
    expect(feed()[0].data).toMatchObject({ text: 'left a note', link: '/f/us-notes', icon: null });
  });

  it('posts a keyed moment once, whichever phone gets there first', async () => {
    const first = await activity.post({ feature: 'word-daily', text: 'finished the daily puzzle', together: true, key: 'word-daily:2026-12-25' });
    fake.advance(60_000);
    fake.signIn('B');
    const second = await activity.post({ feature: 'word-daily', text: 'finished the daily puzzle', together: true, key: 'word-daily:2026-12-25' });
    expect(first).toBeTruthy();
    expect(second).toBeNull();
    expect(feed()).toHaveLength(1);
    expect(feed()[0].data.at).toBe(fake.now() - 60_000); // the repeat did not bump it
  });

  it('makes one document even when both phones post at the same moment', async () => {
    // Neither phone has seen the other's post yet: both write — to the same id.
    fake.partnerWrote('core.activity.2026-12', (await activity.post({ feature: 'a-b', text: 'x', key: 'probe' })) as string, {
      by: fake.B.id,
      feature: 'a-b',
      text: 'x',
      icon: null,
      link: null,
      together: true,
      at: fake.now(),
      key: 'probe',
    });
    expect(feed()).toHaveLength(1);
  });

  it('does not double-post when called twice at once', async () => {
    const [a, b] = await Promise.all([
      activity.post({ feature: 'a-b', text: 'did a thing', key: 'k' }),
      activity.post({ feature: 'a-b', text: 'did a thing', key: 'k' }),
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(feed()).toHaveLength(1);
  });

  it('recognises a key posted last month', async () => {
    fake.setNow(Date.parse('2026-12-31T23:00:00Z'));
    await activity.post({ feature: 'a-b', text: 'saw the year out', key: 'nye' });
    fake.advance(2 * 3_600_000);
    expect(await activity.post({ feature: 'a-b', text: 'saw the year out', key: 'nye' })).toBeNull();
    expect(feed('2027-01')).toEqual([]);
  });

  it('insists on a feature and a text', async () => {
    await expect(activity.post({ feature: 'a-b', text: ' ' })).rejects.toThrow();
    await expect(activity.post({ feature: '', text: 'x' })).rejects.toThrow();
  });

  it('removes an item by its key, also after the month has turned', async () => {
    fake.setNow(Date.parse('2026-12-31T23:58:00Z'));
    await activity.post({ feature: 'pet-care', text: 'made the otter glow', key: 'care:9' });
    await activity.post({ feature: 'pet-care', text: 'swept the deck', key: 'care:10' });
    fake.advance(5 * 60_000);
    await activity.remove('care:9');
    await activity.remove('never-posted');
    expect(fake.all<any>('core.activity.2026-12').map((d) => d.data.key)).toEqual(['care:10']);
  });

  it('removes an item', async () => {
    const id = (await activity.post({ feature: 'a-b', text: 'oops' })) as string;
    await activity.remove({ id, at: fake.now() });
    expect(feed()).toEqual([]);
  });
});

describe('activity.describe', () => {
  it('words an item for whoever is signed in', () => {
    const item = { by: fake.A.id, text: 'won Four in a Row', together: false };
    expect(activity.describe(item).text).toBe('You won Four in a Row');
    fake.signIn('B');
    expect(activity.describe(item).text).toBe('Robin won Four in a Row');
    expect(activity.describe({ ...item, together: true }).text).toBe('You two won Four in a Row');
  });
});
