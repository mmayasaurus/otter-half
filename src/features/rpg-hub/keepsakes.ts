// The Adventure's Keystones and number lines: data only, read by the Logbook. rpg-save counts every one of these for the pair.
// Two more are written in the spec (6.7) for catches and meals; they join the list when their features can move them.
import type { KeepsakesManifest } from '@/core/keepsakes';

export default {
  keystones: [
    {
      id: 'rpg-hub.walker', moduleId: 'rpg-hub', title: 'Line Walkers', icon: '👣', scope: 'raft',
      blurb: 'Stops played along the lines, in any weather.', source: { stat: 'rpg.nodes' },
      tiers: [10, 50, 200], pace: 8, unit: ['stop', 'stops'], link: '/',
    },
    {
      id: 'rpg-hub.settlers', moduleId: 'rpg-hub', title: 'Settlers of Small Things', icon: '🧦', scope: 'raft',
      blurb: 'Loose Ends settled. Politely.', source: { stat: 'rpg.settled' },
      tiers: [25, 100, 400], pace: 12, unit: ['Loose End', 'Loose Ends'], link: '/',
    },
    {
      id: 'rpg-hub.two-ends', moduleId: 'rpg-hub', title: 'Two Ends Held', icon: '🪢', scope: 'raft',
      blurb: 'Stops where you each held an end.', source: { stat: 'rpg.together' },
      tiers: [5, 25, 100], pace: 3, unit: ['stop', 'stops'], link: '/',
    },
    {
      id: 'rpg-hub.spliced', moduleId: 'rpg-hub', title: 'Nicely Spliced', icon: '🧵', scope: 'raft',
      blurb: 'One opened, the other finished.', source: { stat: 'rpg.splices' },
      tiers: [5, 25, 100], pace: 3, unit: ['Splice', 'Splices'], link: '/',
    },
    {
      id: 'rpg-hub.great-minds', moduleId: 'rpg-hub', title: 'Great Minds', icon: '🗳️', scope: 'raft',
      blurb: 'Sealed votes that opened the same.', source: { stat: 'rpg.insync' },
      tiers: [3, 10, 30], pace: 1, unit: ['vote', 'votes'], link: '/',
    },
    {
      id: 'rpg-hub.flourish', moduleId: 'rpg-hub', title: 'With a Flourish', icon: '🎲', scope: 'raft',
      blurb: 'Twelve or better on the dice.', source: { stat: 'rpg.flourishes' },
      tiers: [3, 10, 30], pace: 1, unit: ['flourish', 'flourishes'], link: '/',
    },
    {
      id: 'rpg-hub.moorings', moduleId: 'rpg-hub', title: 'Moorings Tied', icon: '🏝️', scope: 'raft',
      blurb: 'Islands snug on the line again.', source: { stat: 'rpg.chapters' },
      tiers: [1, 5, 10], pace: 0.4, unit: ['island', 'islands'], link: '/',
    },
    {
      id: 'rpg-hub.kettle', moduleId: 'rpg-hub', title: 'Kettle Regulars', icon: '🫖', scope: 'raft',
      blurb: 'Questions answered over tea, both of you.', source: { stat: 'rpg.kettle' },
      tiers: [3, 15, 40], pace: 1, unit: ['question', 'questions'], link: '/',
    },
  ],
  numbers: [
    { id: 'rpg-hub.stops', moduleId: 'rpg-hub', label: 'Stops walked', icon: '👣', source: { stat: 'rpg.nodes' }, order: 10 },
    { id: 'rpg-hub.settled', moduleId: 'rpg-hub', label: 'Loose Ends settled', icon: '🧦', source: { stat: 'rpg.settled' }, order: 11 },
    { id: 'rpg-hub.islands', moduleId: 'rpg-hub', label: 'Islands tied', icon: '🏝️', source: { stat: 'rpg.chapters' }, order: 12 },
  ],
} satisfies KeepsakesManifest;
