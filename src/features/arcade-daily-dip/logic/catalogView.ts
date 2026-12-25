// How the games directory describes a game (spec 4.9). Pure.
import { LENGTH_NOTES } from '../content/lengthNotes';

type PlayModel = 'solo' | 'async-duel' | 'async-turns' | 'async-coop' | 'live-versus' | 'live-coop' | 'same-phone';

/** The parts of the kit's catalog entry these helpers read. */
export interface GameLike {
  id: string;
  models: readonly PlayModel[];
  variants: ReadonlyArray<{ approxSeconds: number; daily: boolean }>;
}
interface SpecLike { unit: string; better: 'higher' | 'lower'; unitLabel?: readonly [string, string] }

export const GAME_FILTERS = ['All', 'Together', 'Versus', 'Live', 'One phone'] as const;
export type GameFilter = (typeof GAME_FILTERS)[number];

const BADGES: ReadonlyArray<readonly [PlayModel, string]> = [
  ['async-coop', 'Co-op'], ['async-turns', 'Turns'], ['async-duel', 'Duel'], ['live-coop', 'Live co-op'],
  ['live-versus', 'Live versus'], ['same-phone', 'One phone'], ['solo', 'Solo'],
];
const MAX_BADGES = 4;

export function secondsLabel(seconds: number): string {
  if (seconds < 45) return 'under a minute';
  if (seconds < 90) return '~1 min';
  if (seconds < 600) return `~${Math.round(seconds / 60)} min`;
  return '10+ min';
}

export function typicalLength(game: GameLike): string {
  if (Object.prototype.hasOwnProperty.call(LENGTH_NOTES, game.id)) return LENGTH_NOTES[game.id]!;
  if (game.variants.length === 0) return '';
  return secondsLabel(Math.min(...game.variants.map((v) => v.approxSeconds)));
}

export function modeBadges(game: GameLike): { shown: string[]; more: number } {
  const all = BADGES.filter(([model]) => game.models.includes(model)).map(([, label]) => label);
  return { shown: all.slice(0, MAX_BADGES), more: Math.max(0, all.length - MAX_BADGES) };
}

export function matchesFilter(game: GameLike, filter: GameFilter): boolean {
  const has = (...models: PlayModel[]): boolean => models.some((m) => game.models.includes(m));
  switch (filter) {
    case 'All': return true;
    case 'Together': return has('async-coop', 'live-coop');
    case 'Versus': return has('async-duel', 'async-turns', 'live-versus');
    case 'Live': return has('live-coop', 'live-versus');
    case 'One phone': return has('same-phone');
  }
}

export function hasDaily(game: GameLike): boolean {
  return game.variants.some((v) => v.daily === true);
}

const UNIT_WORDS: Readonly<Record<string, string>> = {
  points: 'points', moves: 'moves', meters: 'metres', rows: 'rows', stones: 'stones',
};

/** "Most points wins the tide", "Fastest time wins the tide", "Fewest pours wins the tide". */
export function scoringRule(spec: SpecLike): string {
  if (spec.unit === 'ms') return `${spec.better === 'lower' ? 'Fastest' : 'Longest'} time wins the tide`;
  const words = spec.unitLabel?.[1] ?? UNIT_WORDS[spec.unit] ?? 'points';
  return `${spec.better === 'higher' ? 'Most' : 'Fewest'} ${words} wins the tide`;
}
