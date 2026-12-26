import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'party-emoji',
  title: 'Otterglyphs',
  tagline: 'Say it in emoji. Three guesses.',
  icon: '🗿',
  load: () => import('./App'),
  shelf: 'party',
  models: ['coop', 'async-turns', 'realtime'],
  minutes: [1, 10],
  soloPlay: 'prepare',
  needsPartner: false,
  tags: ['emoji', 'guessing', 'words'],
  keywords: ['emoji', 'charades', 'guess', 'phrase', 'picture', 'message'],
  description: 'Spell a phrase with a handful of emoji and let it float. Your partner gets the emoji, a row of blanks and three guesses. One shared run, a shelf of old glyphs, and trades when you are both here.',
  quickActions: [{ id: 'make', label: 'Make a glyph', icon: '🗿', link: '/f/party-emoji/make' }],
});
