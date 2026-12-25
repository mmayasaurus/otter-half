// Keystones of the recaps: data only, read by the Logbook.
import type { KeepsakesManifest } from '@/core/keepsakes';

export default {
  keystones: [
    {
      id: 'meta-recap.shelf', moduleId: 'meta-recap', title: 'A Shelf of Tides', icon: '🍾', scope: 'raft',
      blurb: 'Tide Reports the two of you chose to keep in the Logbook.', source: { stat: 'meta-recap.kept' },
      tiers: [4, 12, 52], pace: 1, unit: ['report', 'reports'], link: '/report',
    },
    {
      id: 'meta-recap.months', moduleId: 'meta-recap', title: 'Month by Month', icon: '🚩', scope: 'raft',
      blurb: 'Raft Days the two of you have reached.', source: { stat: 'meta-recap.raftdays' },
      tiers: [1, 3, 12], pace: 0.25, unit: ['Raft Day', 'Raft Days'], link: '/report',
    },
  ],
} satisfies KeepsakesManifest;
