import { defineFeature } from '@/core/registry';
import { useRaftCheckToday } from './today';

export default defineFeature({
  id: 'us-raft-check',
  title: 'Raft Check',
  tagline: 'Five minutes on the raft, just you two',
  icon: '🛶',
  load: () => import('./App'),
  keywords: ['check-in', 'talk', 'weekly', 'thank you', 'wish', 'plan', 'listen', 'ritual', 'paddle'],
  order: 60,
  shelf: 'talk',
  models: ['same-room', 'shared-state'],
  minutes: [5, 20],
  soloPlay: 'prepare',
  offlineSolo: true,
  showsConnection: true,
  needsPartner: false,
  tags: ['conversation', 'weekly', 'cozy'],
  description:
    'Once a week or so, pull the raft in and pass a paddle back and forth: a thank-you first, then the week ahead, then one small wish each. Do it side by side on one phone, or fill in your halves in your own time and open them together.',
  quickActions: [{ id: 'prep', label: 'Save a note for the check', icon: '🛶', link: '/f/us-raft-check/prep' }],
  todayItem: useRaftCheckToday,
});
