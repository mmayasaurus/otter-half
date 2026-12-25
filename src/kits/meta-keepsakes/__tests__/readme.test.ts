// The examples in README.md, run as written.
import { expect, it } from 'vitest';
import { FakeRaft } from '../dev/fakeRaft';
import { checkKeepsakes } from '../rules';
import type { KeepsakesManifest } from '../types';

const manifest = {
  keystones: [{
    id: 'word-dive.deep-divers', moduleId: 'word-dive', title: 'Deep Divers', icon: '🤿',
    blurb: 'Dives the two of you have finished, in any order.', scope: 'raft',
    source: { stat: 'word-dive.plays' }, tiers: [5, 30, 100], pace: 3, unit: ['dive', 'dives'],
  }],
  numbers: [
    { id: 'word-dive.n-words', moduleId: 'word-dive', label: 'Words found', icon: '🔤', source: { stat: 'word-dive.words' } },
    { id: 'word-dive.n-h2h', moduleId: 'word-dive', label: 'Word Dive duels', icon: '🤿', source: { h2h: 'word-dive' } },
  ],
} satisfies KeepsakesManifest;

it('the manifest is sound', () => {
  expect(checkKeepsakes(manifest).filter((i) => i.level === 'error')).toEqual([]);
});
it('the counters count what they say', async () => {
  const { book } = new FakeRaft().phone('ann', [manifest]);
  await book.core.load();
  book.bumpStat('word-dive.words', 12);
  book.bumpStat('word-dive.together', 1, { for: 'raft' });
  book.maxStat('word-dive.depth', 40);
  book.maxStat('word-dive.depth', 30);
  book.markOnce('word-dive.reefs', 'kelp-forest');
  book.markOnce('word-dive.reefs', 'kelp-forest');
  book.bumpStat('us-calm.breaths', 1, { private: true });
  expect([
    book.viewOf('word-dive.words', 'mine'), book.viewOf('word-dive.together', 'raft'), book.viewOf('word-dive.depth', 'best'),
    book.viewOf('word-dive.reefs', 'raft'), book.viewOf('us-calm.breaths', 'mine'),
  ]).toEqual([12, 1, 40, 1, 1]);
});
it('the card can be pressed', async () => {
  const { book } = new FakeRaft().phone('ann', [manifest]);
  await book.keepsakes.saveCard({
    kind: 'rpg.chapter', id: 'c1', day: '2027-01-01', title: 'The Lighthouse', art: '🏮',
    lines: ['Chapter one, survived with both hats on.'], link: '/f/rpg-coast', moduleId: 'rpg-coast',
  });
  expect(book.core.world()!.cards.map((c) => c.card.title)).toEqual(['The Lighthouse']);
});
