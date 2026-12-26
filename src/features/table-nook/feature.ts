import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-nook',
  title: 'The Driftwood Table',
  tagline: 'Boards, cards and dice for two',
  icon: '🪵',
  load: () => import('./App'),
  order: 1,
  keywords: ['board games', 'cards', 'dice', 'game night', 'tabletop'],
  needsPartner: false,
  shelf: 'board',
  models: ['async-turns', 'versus'],
  featurable: false, // a hub: the games on it are what gets featured
  description:
    'Every table game the two of you have, on one shelf. See whose move it is, bring old matches back from the Back Shelf, look up who won what and collect a stamp for each game you finish together.',
});
