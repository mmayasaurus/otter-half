// The arcade catalog: static metadata for all seventeen games and their score variants (spec 6.1).
// Pure data and lookups; the registry filter lives in store/available.ts.
import { ArcadeError } from './errors';
import type { ArcadeGameId, ArcadeGameMeta, PlayModel, ScoreSpec, VariantMeta } from './types';

const POINTS: ScoreSpec = { unit: 'points', better: 'higher' };
const TIME: ScoreSpec = { unit: 'ms', better: 'lower' };

function variant(
  id: string, title: string, score: ScoreSpec, approxSeconds: number,
  flags: { daily: boolean; duel: boolean; ghost: boolean }, floor: number, target: number,
): VariantMeta {
  return { id, title, score, approxSeconds, ...flags, par: { floor, target } };
}

const DAILY_DUEL = { daily: true, duel: true, ghost: false };
const DAILY_DUEL_GHOST = { daily: true, duel: true, ghost: true };
const RECORD_ONLY = { daily: false, duel: false, ghost: false };
const DUEL_ONLY = { daily: false, duel: true, ghost: false };

function game(
  id: ArcadeGameId, title: string, icon: string, genre: string, pitch: string,
  models: PlayModel[], variants: VariantMeta[],
): ArcadeGameMeta {
  return { id, title, genre, pitch, icon, models, variants };
}

const GAMES: ArcadeGameMeta[] = [
  game('arcade-tidestack', 'Tidestack', '🪵', 'stacker',
    'Falling driftwood stacker where the tide lifts your whole stack.',
    ['solo', 'async-duel', 'async-turns', 'live-versus'],
    [
      variant('sprint', 'Sprint', POINTS, 120, DAILY_DUEL_GHOST, 2000, 12000),
      variant('endless', 'Rising Tide', POINTS, 240, DUEL_ONLY, 3000, 30000),
    ]),
  game('arcade-seaglass-voyage', 'Sea Glass Voyage', '⛵', 'swap-match',
    'A swap-match campaign on one map the two of you sail together.',
    ['solo', 'async-coop', 'async-duel'],
    [variant('tide15', 'Fifteen-move tide', POINTS, 150, DAILY_DUEL, 1500, 6000)]),
  game('arcade-seaglass-duel', 'Tug of Tides', '🌊', 'swap-match duel',
    'Pass one sea-glass board back and forth, or race the same tide.',
    ['solo', 'async-turns', 'async-duel', 'live-versus'],
    [variant('same-tide', 'Same tide', POINTS, 120, DUEL_ONLY, 1500, 6000)]),
  game('arcade-raftwright', 'Raftwright', '🛶', 'block-fitting',
    'Relaxed block-fitting on a raft deck with a visible, fair lumber pile.',
    ['solo', 'async-turns', 'async-duel'],
    [
      variant('deck20', 'Deck of twenty', POINTS, 240, DAILY_DUEL, 250, 1100),
      variant('endless', 'Endless', POINTS, 420, DUEL_ONLY, 600, 5000),
    ]),
  game('arcade-urchin-hunt', 'Urchin Hunt', '🌊', 'sweeper',
    'A sweeper for two: sleepy urchins, shared pools and tiny turns.',
    ['solo', 'live-coop', 'async-coop', 'async-turns', 'async-duel'],
    [variant('solo10', 'Quick Dip', TIME, 120, DAILY_DUEL, 300000, 75000)]),
  game('arcade-sand-sketches', 'Sand Sketches', '🏖️', 'picture logic',
    'Picture-logic puzzles of Cove life, solved together or drawn as gifts.',
    ['solo', 'live-coop', 'async-coop', 'async-duel'],
    [variant('pattern10', 'Ten-by-ten pattern', TIME, 240, DAILY_DUEL, 480000, 120000)]),
  game('arcade-memory-mosaic', 'Memory Mosaic', '🧩', 'jigsaw',
    'A persistent jigsaw cut from your own photos, pieced together over days.',
    ['solo', 'live-coop', 'async-coop'],
    []),
  game('arcade-hold-paws', 'Hold Paws', '🦦', 'one-button swimmer',
    'A one-button river swim: chase an echo, or swim side by side holding paws.',
    ['solo', 'live-coop', 'async-coop', 'async-duel'],
    [variant('drift', 'Drift', { unit: 'meters', better: 'higher' }, 60, DAILY_DUEL_GHOST, 100, 1500)]),
  game('arcade-tide-tables', 'Tide Tables', '🔢', 'sudoku',
    'Sudoku in two inks: a shared grid, a territory race and blind time duels.',
    ['solo', 'live-coop', 'async-coop', 'live-versus', 'async-duel'],
    [
      variant('quick6', 'Quick six', TIME, 180, DAILY_DUEL, 480000, 120000),
      variant('full9', 'Full nine', TIME, 900, DUEL_ONLY, 1800000, 480000),
    ]),
  game('arcade-tidepool-drop', 'Tidepool Drop', '🌕', 'drop-merge',
    'Drop and merge up an eleven-step sea ladder in a pool that lasts for days.',
    ['solo', 'async-turns', 'async-coop', 'async-duel'],
    [
      variant('drops30', 'Thirty drops', POINTS, 120, DAILY_DUEL, 600, 2600),
      variant('endless', 'Endless', POINTS, 420, DUEL_ONLY, 500, 6000),
    ]),
  game('arcade-bubble-reef', 'Bubble Reef', '🫧', 'bubble shooter',
    'Two otter launchers on one reef: tandem shots and fewest-shots duels.',
    ['solo', 'async-turns', 'async-duel'],
    [variant('shots', 'Fewest shots', { unit: 'moves', better: 'lower', unitLabel: ['shot', 'shots'] },
      180, DAILY_DUEL, 60, 25)]),
  game('arcade-splash-duels', 'Splash Duels', '💦', 'micro-duels',
    'Quick micro-duels on a synced tide clock: reactions, rhythm and thumb sprints.',
    ['solo', 'live-coop', 'live-versus', 'same-phone', 'async-duel'],
    [variant('gauntlet3', 'Gauntlet of three', POINTS, 90, DAILY_DUEL, 900, 2700)]),
  game('arcade-glass-jars', 'Glass Jars', '🫙', 'sort puzzle',
    'A sea-glass sort puzzle with unlimited undo and fewest-pours duels.',
    ['solo', 'async-turns', 'async-duel'],
    [variant('pours', 'Fewest pours', { unit: 'moves', better: 'lower', unitLabel: ['pour', 'pours'] },
      150, DAILY_DUEL, 55, 28)]),
  game('arcade-clam-clatter', 'Clam Clatter', '🐚', 'breaker',
    'Aim-and-launch breaker on one persistent clam wall you take turns at.',
    ['solo', 'async-turns', 'async-duel'],
    [
      variant('launch15', 'Fifteen launches', POINTS, 150, DAILY_DUEL, 1500, 6000),
      variant('endless', 'Endless', { unit: 'rows', better: 'higher' }, 300, RECORD_ONLY, 10, 45),
    ]),
  game('arcade-pearl-volley', 'Pearl Volley', '🏓', 'paddle duel',
    'A paddle duel across a tide pool where the currents curve the pearl.',
    ['solo', 'live-coop', 'live-versus', 'same-phone'],
    []),
  game('arcade-pup-parade', 'Pup Parade', '🐾', 'snake',
    'Snake as a parade of otter pups, with secret three-move plans for two.',
    ['solo', 'async-turns', 'async-duel'],
    [variant('classic', 'Classic', POINTS, 120, DAILY_DUEL, 80, 600)]),
  game('arcade-cairn', 'Cairn', '🪨', 'stack and timing',
    'One-tap stone stacking on a breathing otter belly.',
    ['solo', 'async-turns', 'async-duel', 'same-phone'],
    [variant('height', 'Height', { unit: 'stones', better: 'higher' }, 60, DAILY_DUEL_GHOST, 5, 30)]),
];

/** All seventeen games, sorted by id. */
export const ARCADE_GAMES: readonly ArcadeGameMeta[] = Object.freeze(
  GAMES.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
);

const BY_ID = new Map<string, ArcadeGameMeta>(ARCADE_GAMES.map((g) => [g.id, g]));

/** The five games in the overview's first build wave that have a daily variant (plus Hold Paws). */
export const PRIORITY_ONE: readonly ArcadeGameId[] = [
  'arcade-hold-paws', 'arcade-raftwright', 'arcade-sand-sketches', 'arcade-seaglass-voyage',
  'arcade-tidestack', 'arcade-urchin-hunt', 'arcade-memory-mosaic',
];

export function isArcadeGameId(id: string): id is ArcadeGameId {
  return BY_ID.has(id);
}

/** Throws ArcadeError('unknown-game'). */
export function getGame(id: ArcadeGameId): ArcadeGameMeta {
  const found = BY_ID.get(id);
  if (!found) throw new ArcadeError('unknown-game', `No arcade game called "${String(id)}"`);
  return found;
}

/** Throws ArcadeError('unknown-game') or ArcadeError('unknown-variant'). */
export function getVariant(id: ArcadeGameId, variantId: string): VariantMeta {
  const found = getGame(id).variants.find((v) => v.id === variantId);
  if (!found) throw new ArcadeError('unknown-variant', `${id} has no variant called "${variantId}"`);
  return found;
}

/** Like getVariant, but undefined instead of throwing. */
export function findVariant(id: string, variantId: string): VariantMeta | undefined {
  return BY_ID.get(id)?.variants.find((v) => v.id === variantId);
}

/** "about 2 min", "about 45 sec", "about 15 min". */
export function approxLabel(seconds: number): string {
  if (seconds < 60) return `about ${Math.max(5, Math.round(seconds / 5) * 5)} sec`;
  return `about ${Math.round(seconds / 60)} min`;
}
