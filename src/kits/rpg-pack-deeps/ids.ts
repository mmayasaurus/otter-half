/** Stable ids that this kit's own files and tests name. Not exported from `index.ts`; the README lists them for features. */
export const DEEPS = {
  regions: { ch7: 'winterline', ch8: 'belowdecks', ch9: 'the-first-mooring' },
  snarls: { ch7: 'ch7-long-quiet', ch8: 'ch8-unsaid' }, // chapter 9 has none
  pulls: { ch7: 'ch7-across-the-crack', ch8: 'ch8-paper-boat', ch9: 'ch9-first-knot' },
  twins: ['ch7-twin-knobs', 'ch8-twin-labels'],
  storied: ['ch9-st-lantern', 'ch9-st-gansey', 'ch9-st-compass', 'ch9-st-strand'],
  farFair: ['ch9-far-following-wind', 'ch9-far-clear-night', 'ch9-far-slack-tide', 'ch9-far-high-spirits',
    'ch9-far-warm-current', 'ch9-far-kelp-bloom'],
  farFoul: ['ch9-far-head-wind', 'ch9-far-steady-drizzle', 'ch9-far-hard-frost', 'ch9-far-heavy-weather',
    'ch9-far-spring-tide', 'ch9-far-cross-swell'],
  farLoot: { fair: 'ch9-loot-far-fair', foul: 'ch9-loot-far-foul',
    finaleFair: 'ch9-loot-far-finale-fair', finaleFoul: 'ch9-loot-far-finale-foul' },
  unsaid: { tieup: 'ch8-tieup', later: 'ch8-tend-two-pages' },
  finale: { tieup: 'ch9-tieup', epilogue: 'ch9-epilogue' },
} as const;
