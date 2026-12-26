import { expect, it } from 'vitest';
import { NOTHING_SEEN, markSeen, seenOn } from './seen';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

it('opening the newest reaction leaves older ones on other entries new', () => {
  const seen = markSeen(NOTHING_SEEN, 'new', NOW - 1000, NOW);
  expect(seenOn(seen, 'new')).toBe(NOW - 1000);
  expect(seenOn(seen, 'old')).toBeLessThan(NOW - 5000);
});
it('keeps what the single marker of the first version had seen', () => {
  const seen = { shareId: 's', reactAt: 500 };
  expect(seenOn(seen, 'any')).toBe(500);
  expect(markSeen(seen, 'any', 400, NOW)).toBe(seen);
  expect(markSeen(seen, 'any', 600, NOW)).toEqual({ shareId: 's', reactAt: 500, by: { any: 600 } });
});
it('never goes backwards, and forgets entries that can no longer be shared', () => {
  const seen = { ...NOTHING_SEEN, by: { gone: NOW - 63 * DAY, here: NOW - 59 * DAY } };
  expect(markSeen(seen, 'here', NOW - 60 * DAY, NOW)).toBe(seen);
  expect(markSeen(seen, 'fresh', NOW, NOW).by).toEqual({ here: NOW - 59 * DAY, fresh: NOW });
});
