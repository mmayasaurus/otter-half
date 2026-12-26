// The Logbook's line for Squid Ink: data only.
import type { KeepsakesManifest } from '@/core/keepsakes';

export default {
  keystones: [
    {
      id: 'word-squid-ink.ink-trail', moduleId: 'word-squid-ink', title: 'Ink Trail', icon: '🦑', scope: 'raft',
      blurb: 'Notes the two of you have written and worked out.', source: { stat: 'word-squid-ink.notes' },
      tiers: [5, 25, 75], pace: 2, unit: ['note', 'notes'], link: '/',
    },
  ],
} satisfies KeepsakesManifest;
