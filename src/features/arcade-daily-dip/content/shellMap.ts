// Which shell silhouette a game leaves on the beach, so a glance at the shoreline hints at what was played.
// Unknown ids fall back to 'cockle'.

export type ShellShape = 'cockle' | 'whelk' | 'fan' | 'cone' | 'limpet' | 'sand-dollar';

export const SHELL_SHAPES: readonly ShellShape[] = ['cockle', 'whelk', 'fan', 'cone', 'limpet', 'sand-dollar'];

export const SHELL_NAMES: Readonly<Record<ShellShape, string>> = {
  cockle: 'cockle shell',
  whelk: 'whelk shell',
  fan: 'fan shell',
  cone: 'cone shell',
  limpet: 'limpet shell',
  'sand-dollar': 'sand dollar',
};

export const SHELL_FOR_GAME: Readonly<Record<string, ShellShape>> = {
  // stackers and block-fitting
  'arcade-tidestack': 'cone',
  'arcade-raftwright': 'cone',
  // swap-match and sorting
  'arcade-seaglass-voyage': 'fan',
  'arcade-seaglass-duel': 'fan',
  'arcade-glass-jars': 'fan',
  // sweeper, sudoku, picture logic
  'arcade-urchin-hunt': 'sand-dollar',
  'arcade-tide-tables': 'sand-dollar',
  'arcade-sand-sketches': 'sand-dollar',
  // swimmer and paddle
  'arcade-hold-paws': 'whelk',
  'arcade-pearl-volley': 'whelk',
  // drop-merge, bubbles, breaker
  'arcade-tidepool-drop': 'limpet',
  'arcade-bubble-reef': 'limpet',
  'arcade-clam-clatter': 'limpet',
  // everything else
  'arcade-memory-mosaic': 'cockle',
  'arcade-splash-duels': 'cockle',
  'arcade-pup-parade': 'cockle',
  'arcade-cairn': 'cockle',
};
