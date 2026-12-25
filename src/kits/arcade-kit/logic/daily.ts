// Daily rotation, pair score and bands (spec 4.5). Pure: takes the space id, day keys and the game list as arguments.
import { dayNumber, rng, seedFrom } from './seeds';
import type { ArcadeGameMeta, ComfortLevel, PairBand, ScoreSpec, Seed, VariantMeta } from '../types';

export interface DailyPick { gameId: string; variantId: string; seed: Seed; }

type GameLike = Pick<ArcadeGameMeta, 'id' | 'variants'>;

function dailyVariants(game: GameLike): VariantMeta[] {
  return game.variants.filter((v) => v.daily).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * The day's game, variant and seed. Deterministic in (spaceId, raftDay, the set of daily-capable games); no game
 * two days running when at least two qualify. `yesterdayGameId` only matters across a change of the game set.
 */
export function pickDaily(
  spaceId: string, raftDay: string, games: readonly GameLike[], yesterdayGameId?: string,
): DailyPick | undefined {
  const byId = new Map<string, GameLike>();
  for (const g of games) if (dailyVariants(g).length > 0) byId.set(g.id, g);
  const cand = [...byId.keys()].sort();
  const G = cand.length;
  if (G === 0) return undefined;
  const n = dayNumber(raftDay);
  let gameId: string;
  if (G === 1) gameId = cand[0]!;
  else if (G === 2) gameId = cand[(n + (seedFrom('dip-flip', spaceId) & 1)) % 2]!;
  else {
    const c = Math.floor(n / G);
    const i = ((n % G) + G) % G;
    const perm = rng(seedFrom('dip-cycle', spaceId, c)).shuffle(cand);
    const prevLast = rng(seedFrom('dip-cycle', spaceId, c - 1)).shuffle(cand)[G - 1]!;
    if (perm[0] === prevLast) {
      const first = perm[0]!;
      perm[0] = perm[1]!;
      perm[1] = first;
    }
    gameId = perm[i]!;
    if (yesterdayGameId !== undefined && gameId === yesterdayGameId) gameId = perm[(i + 1) % G]!;
  }
  const variants = dailyVariants(byId.get(gameId)!);
  const variantId = variants[seedFrom('dip-variant', spaceId, raftDay) % variants.length]!.id;
  return { gameId, variantId, seed: seedFrom('dip', spaceId, raftDay, gameId, variantId) };
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** One partner's 20..100 "tide" for a daily score against the variant's par band. Showing up is worth 20. */
export function tideFor(spec: ScoreSpec, par: { floor: number; target: number }, score: number): number {
  const span = spec.better === 'higher' ? par.target - par.floor : par.floor - par.target;
  if (!(span > 0)) return 20;
  const p = spec.better === 'higher' ? (score - par.floor) / span : (par.floor - score) / span;
  return Math.round(20 + 80 * clamp01(p));
}

/** 0-100 blend of both tides; only meaningful when both really dipped. */
export function pairScoreOf(tideA: number, tideB: number): number {
  return Math.round((tideA + tideB) / 2);
}

export function pairBand(pairScore: number): PairBand {
  if (pairScore >= 80) return 'spring-tide';
  if (pairScore >= 60) return 'wave';
  if (pairScore >= 40) return 'swell';
  return 'ripple';
}

/** The value sealed under scope `d.<raftDay>`. */
export interface DailyEntry {
  score: number; durationMs: number; comfort: ComfortLevel; at: number;
  gameId: string; variantId: string; seed: Seed; rulesVersion: number;
}

/** True when the two entries were played on different picks (build skew, spec 4.5.3). */
export function isSplit(a: DailyEntry, b: DailyEntry): boolean {
  return a.gameId !== b.gameId || a.variantId !== b.variantId || a.seed !== b.seed;
}
