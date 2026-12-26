import { defineFeature } from '@/core/registry';
import { useTidesToday } from './today';

export default defineFeature({
  id: 'pet-journal',
  title: 'Reed Notes',
  tagline: 'A page that is only yours unless you say so',
  icon: '📓',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  order: 60,
  needsPartner: false,
  shelf: 'care',
  models: ['async-turns', 'shared-state'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: true,
  featurable: false,
  keywords: ['journal', 'diary', 'write', 'writing', 'page', 'notebook', 'reflection', 'gratitude', 'good things', 'questions', 'prompts', 'reeds', 'tides'],
  tags: ['journal', 'private', 'gratitude', 'weekly', 'short'],
  description:
    'A small private notebook among the reeds. Pick a question, answer it in a line or three, and a reed grows. Any page can be handed over, one at a time. Once a week you each set out three good things, one of them about the other, and open them together.',
  quickActions: [{ id: 'free', label: 'Write a page', icon: '📓', link: '/f/pet-journal?new=1' }],
  todayItem: useTidesToday,
  atStart: () => import('./start').then((m) => m.openDueSets()),
});
