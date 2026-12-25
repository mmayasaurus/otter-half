import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';

const ID = 'arcade-sand-sketches';

export default defineFeature({
  id: ID,
  title: 'Sand Sketches',
  tagline: 'Uncover pictures in the sand, together or as gifts',
  icon: '🏖️',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  shelf: 'puzzle',
  keywords: ['picture logic', 'logic', 'grid', 'puzzle', 'draw', 'gift', 'numbers', 'clues', 'pixel'],
  models: ['coop', 'realtime', 'async-turns', 'versus'],
  minutes: [2, 15],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['puzzle', 'no-timer', 'co-op', 'async', 'relaxed', 'creative'],
  description: 'Number clues hide little pictures in the sand. Trace them alone from a book of 120, share one grid from two phones, or draw a picture and send it wrapped as a puzzle only your partner can uncover.',
  quickActions: [
    { id: 'pack', label: 'The Sketchbook', icon: '📖', link: link(ID, '/pack') },
    { id: 'gift', label: 'Draw one', icon: '🎁', link: link(ID, '/draw') },
    { id: 'pattern', label: 'Tide Pattern', icon: '🌊', link: link(ID, '/pattern') },
  ],
});
