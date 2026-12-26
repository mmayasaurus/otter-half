import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'table-code-breaker',
  title: 'Code Breaker',
  tagline: 'Hide four sea things. Can they work it out?',
  icon: '🐚',
  load: () => import('./App'),
  keywords: ['code', 'logic', 'deduction', 'guess', 'puzzle', 'daily'],
  order: 40,
  needsPartner: false, // the daily code works alone
  shelf: 'puzzle',
  models: ['versus', 'async-turns'],
  minutes: [3, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['classic', 'hidden', 'logic'],
  description:
    'Tuck four little sea things under four limpet shells and leave them for your partner with a cheeky note. They crack it whenever they like, then hide four for you. The Tide leaves a fresh code for you both every day.',
  quickActions: [{ id: 'daily', label: "Today's code", icon: '🐚', link: '/f/table-code-breaker/daily' }],
});
