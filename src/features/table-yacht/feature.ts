import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-yacht',
  title: 'Yacht Dice',
  tagline: 'Five dice, thirteen drawers, your own pace.',
  icon: '🎲',
  load: () => import('./App'),
  keywords: ['dice', 'five', 'roll', 'score', 'run', 'full house'],
  order: 21,
  needsPartner: false, // practice against the Tide works unpaired
  shelf: 'dice',
  models: ['versus', 'async-turns', 'same-room'],
  minutes: [8, 12],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['classic', 'luck', 'thinky'],
  description:
    'A chest of thirteen little drawers and five dice to fill them. You each have your own card, so play one turn in a queue or all of them in bed, and see who sorted their luck better.',
});
