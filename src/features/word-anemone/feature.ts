import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'word-anemone',
  title: 'Anemone',
  tagline: 'Seven letters, one shared list, all day',
  icon: '🌺',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  keywords: ['word', 'letters', 'ring', 'daily', 'co-op', 'together'],
  order: 40,
  needsPartner: false,
  shelf: 'word',
  models: ['coop', 'shared-state'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['daily', 'words', 'cozy'],
  description:
    'A sea anemone opens each morning with one heart letter and six petals. Feed it words whenever you have a minute: every find lands on one shared list, and together you lift the tide through seven ranks.',
});
