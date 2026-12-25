import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'pet-goals',
  title: 'Forage',
  tagline: 'Small dives, tiny versions, your own rhythm',
  icon: '🐚',
  load: () => import('./App'),
  order: 20,
  needsPartner: false,
  shelf: 'care',
  minutes: [1, 3],
  soloPlay: 'full',
  offlineSolo: true,
  featurable: false,
  keywords: ['goals', 'habits', 'routine', 'todo'],
  tags: ['care', 'habits', 'private', 'short'],
  description:
    'Your own goals and habits, kept the way an otter keeps shells. Every one can have a tiny version for low-battery days, and it counts exactly the same. Yours alone unless you choose to share the happy end.',
  quickActions: [{ id: 'new-goal', label: 'Add a goal', icon: '🐚', link: '/f/pet-goals/new' }],
});
