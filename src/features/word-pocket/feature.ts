import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-pocket',
  title: 'The Pocket',
  tagline: 'Odd words you found, and what you say they mean',
  icon: '📖',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['words', 'dictionary', 'definitions', 'vouch', 'records', 'league'],
  order: 60,
  shelf: 'word',
  models: ['coop', 'shared-state'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: true,
  featurable: false,
  tags: ['words', 'co-op', 'collection'],
  description:
    'Every odd word either of you digs up in a word game lands here, and so do the made-up ones you vouch for. There are no definitions: the two of you decide what each word means.',
});
