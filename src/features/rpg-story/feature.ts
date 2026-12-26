import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'rpg-story',
  title: 'Scenes',
  tagline: 'Short scenes, two votes and one rope',
  icon: '🪢',
  description: 'The story part of the Adventure: characters to listen to, Crossroads to vote on together, and a knot with two ends at the close of every chapter.',
  load: () => import('./App'),
  listed: false,
  featurable: false,
  order: 50,
  status: 'ready',
  needsPartner: false,
  shelf: 'adventure',
  models: ['coop', 'shared-state', 'realtime'],
  minutes: [1, 5],
  soloPlay: 'stand-in',
  offlineSolo: false,
  keywords: ['story', 'scenes', 'crossroads', 'tie-up', 'festival'],
});
