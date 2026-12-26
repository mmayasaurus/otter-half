// Joint records on the wall (spec 6.4). `key` is what the game passes to submitCoopRecord; a key with no stored
// value renders nothing. Collected from section 7 of each written game spec, at most three per game.

export interface CoopRecordLabel {
  key: string;
  label: string;
  unit: 'points' | 'ms' | 'moves' | 'meters' | 'rows' | 'stones';
  /** Written after a plain number instead of the unit's own formatting. */
  suffix?: string;
}

export const COOP_RECORDS: Readonly<Record<string, readonly CoopRecordLabel[]>> = {
  'arcade-tidestack': [
    { key: 'well-stage', label: 'Furthest stage in one shared well', unit: 'points' },
    { key: 'voyage-pieces', label: 'Fewest pieces on a shared voyage', unit: 'points' },
    { key: 'voyage-bails', label: 'Fewest bail-outs on a shared voyage', unit: 'points' },
  ],
  'arcade-seaglass-voyage': [
    { key: 'levels-charted', label: 'Levels charted together', unit: 'points' },
    { key: 'paired-levels', label: 'Levels you have both cleared', unit: 'points' },
  ],
  'arcade-raftwright': [
    { key: 'shared-deck', label: 'Best score on a shared deck', unit: 'points' },
    { key: 'shared-chain', label: 'Longest chain on a shared deck', unit: 'points' },
  ],
  'arcade-urchin-hunt': [
    { key: 'pool-s', label: 'Quickest shared Puddle', unit: 'ms' },
    { key: 'pool-m', label: 'Quickest shared Lagoon', unit: 'ms' },
    { key: 'pool-l', label: 'Quickest shared Deep Pool', unit: 'ms' },
  ],
  'arcade-sand-sketches': [
    { key: 'pictures-together', label: 'Pictures uncovered together', unit: 'points' },
    { key: 'gifts-uncovered', label: 'Gift drawings uncovered', unit: 'points' },
    { key: 'pages-filled', label: 'Sketchbook pages filled', unit: 'points' },
  ],
  'arcade-memory-mosaic': [
    { key: 'finished', label: 'Mosaics finished', unit: 'points' },
  ],
  'arcade-hold-paws': [
    { key: 'live.together', label: 'Best paws-held swim', unit: 'meters' },
    { key: 'echo.together', label: 'Best swim with an echo', unit: 'meters' },
    { key: 'chain', label: 'Longest hold without letting go', unit: 'meters' },
  ],
  'arcade-tidepool-drop': [
    { key: 'pool-score', label: 'Best shared pool', unit: 'points' },
    { key: 'pool-moons', label: 'Most moons in one pool', unit: 'points' },
  ],
  'arcade-bubble-reef': [
    { key: 'journey-stars', label: 'Stars on one journey', unit: 'points' },
    { key: 'biggest-fall', label: 'Biggest fall', unit: 'points', suffix: ' bubbles' },
  ],
  'arcade-glass-jars': [
    { key: 'joint-spare-s', label: 'Most pours to spare, small tray', unit: 'moves' },
    { key: 'joint-spare-m', label: 'Most pours to spare, medium tray', unit: 'moves' },
    { key: 'joint-spare-l', label: 'Most pours to spare, large tray', unit: 'moves' },
  ],
  'arcade-cairn': [
    { key: 'shared-height', label: 'Tallest shared cairn', unit: 'stones' },
    { key: 'pass-height', label: 'Tallest cairn on one phone', unit: 'stones' },
  ],
  'arcade-tide-tables': [
    { key: 'charts', label: 'Shared grids finished', unit: 'points' },
    { key: 'territory6', label: 'Quickest six-by-six in two inks', unit: 'ms' },
    { key: 'territory9', label: 'Quickest nine-by-nine in two inks', unit: 'ms' },
  ],
  'arcade-splash-duels': [
    { key: 'high-five', label: 'Closest high five', unit: 'ms', suffix: ' ms apart' },
  ],
  'arcade-clam-clatter': [
    { key: 'wall-rows', label: 'Longest-lived clam wall', unit: 'rows' },
    { key: 'wall-clatter', label: 'Biggest clatter on a shared wall', unit: 'points' },
  ],
  'arcade-pearl-volley': [
    { key: 'rally', label: 'Longest rally on one phone', unit: 'points' },
    { key: 'rally-live', label: 'Longest rally on two phones', unit: 'points' },
  ],
};
