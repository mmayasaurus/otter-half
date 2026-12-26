// The one place where the kit touches rewards and the feed, and the device-local notes.
import { beforeEach, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ grant: [] as unknown[], post: [] as unknown[] }));
vi.mock('@/core/services', async (original) => ({
  ...await original<typeof import('@/core/services')>(),
  rewards: { grant: async (g: unknown) => { calls.grant.push(g); } },
  activity: { post: async (p: unknown) => { calls.post.push(p); } },
}));

import { FLAGS_MAX } from './constants';
import { celebrateTide } from './runtime';
import { withFlag, type CardFlag } from './store/flags';

beforeEach(() => { calls.grant = []; calls.post = []; });

it('a finished tide is one grant and one feed line under a key both phones share', () => {
  celebrateTide({ id: 'party-rather.dilemmas', title: 'Would You' }, 2);
  const key = 'party-deck-kit:done:party-rather.dilemmas:2';
  expect(calls.grant).toEqual([{ feature: 'party-rather', reason: 'Finished the Would You deck', xp: 10, key }]);
  expect(calls.post).toEqual([{ feature: 'party-rather', text: 'finished the Would You deck', icon: '🌊', together: true,
    link: expect.stringContaining('party-rather'), key }]);
});

it('notes are kept once per card and reason, newest last, up to the limit', () => {
  const flag = (i: number, why: CardFlag['why'] = 'dull'): CardFlag => ({ deckId: 'd', cardId: `c${i}`, rev: 1, why, at: i });
  let list: CardFlag[] = [];
  for (let i = 0; i < FLAGS_MAX + 5; i++) list = withFlag(list, flag(i));
  expect(list).toHaveLength(FLAGS_MAX);
  expect(list.at(-1)?.cardId).toBe(`c${FLAGS_MAX + 4}`);
  expect(withFlag(list, flag(20))).toHaveLength(FLAGS_MAX);
  expect(withFlag([flag(1)], flag(1, 'wrong'))).toHaveLength(2);
});
