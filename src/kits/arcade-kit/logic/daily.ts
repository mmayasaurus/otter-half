// Daily rotation, pair score and bands (spec 4.5). Pure: takes the space id, day keys and the game list as arguments.
import { unopened } from './bests';
import { dayNumber, rng, seedFrom } from './seeds';
import type { PairView } from './sealed';
import type {
  ArcadeGameId, ArcadeGameMeta, ChallengeEntry, ComfortLevel, DailyView, MemberId, PairBand, ScoreSpec, Seed,
  VariantMeta,
} from '../types';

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
  onDay?: boolean;
}

/** True when the two entries were played on different picks (build skew, spec 4.5.3). */
export function isSplit(a: DailyEntry, b: DailyEntry): boolean {
  return a.gameId !== b.gameId || a.variantId !== b.variantId || a.seed !== b.seed;
}

/** `arcade-kit.daily.<YYYY>/<raftDay>` */
export interface DayDoc {
  gameId: ArcadeGameId; variantId: string; seed: Seed;
  rulesVersion?: number; both?: boolean; pairScore?: number; split?: boolean; mixedRules?: boolean; revealedAt?: number;
  scores?: Record<MemberId, number>;
  /** What else a replay needs once the sealed entries are pruned. */
  kept?: Record<MemberId, KeptDip>;
  /** Who has opened the reveal. Days from before this existed have none. */
  seen?: Record<MemberId, true>;
}

export interface KeptDip { comfort: ComfortLevel; at: number; onDay?: boolean; }
export const keptDip = (e: DailyEntry): KeptDip => ({ comfort: e.comfort, at: e.at, ...(e.onDay === undefined ? {} : { onDay: e.onDay }) });

export const dailyCollection = (raftDay: string): string => `arcade-kit.daily.${raftDay.slice(0, 4)}`;

type VariantLookup = (gameId: string, variantId: string) => VariantMeta | undefined;

/** Each entry is measured against its own variant, so a split day still has a pair score. */
export function pairScoreFor(a: DailyEntry, b: DailyEntry, variant: VariantLookup): number {
  const tide = (e: DailyEntry): number => {
    const v = variant(e.gameId, e.variantId);
    return v ? tideFor(v.score, v.par, e.score) : 20;
  };
  return pairScoreOf(tide(a), tide(b));
}

const toEntry = (e: DailyEntry | undefined): ChallengeEntry | undefined =>
  e ? { score: e.score, durationMs: e.durationMs, comfort: e.comfort, at: e.at, ...(e.onDay === undefined ? {} : { onDay: e.onDay }) } : undefined;

export interface DailyFacts {
  raftDay: string;
  today: string;
  me: MemberId;
  pin: DayDoc | undefined;
  /** This phone's own computation; the pin wins over it. */
  pick: DailyPick | undefined;
  pair: PairView<DailyEntry>;
  installed: (gameId: string) => boolean;
  variant: VariantLookup;
}

export function dailyView(f: DailyFacts): DailyView | undefined {
  const { pin, pair, pick } = f;
  const base = pin ?? pair.mine ?? pick;
  if (!base) return undefined;
  const closed = f.today > f.raftDay;
  const { mine, theirs } = pair;
  const both = pair.open && !!mine && !!theirs;
  // Sealed entries are pruned after a month; the day document keeps the scores of the days both dipped.
  const kept = (id: MemberId | undefined): ChallengeEntry | undefined => {
    const score = id === undefined ? undefined : pin?.scores?.[id];
    if (typeof score !== 'number') return undefined;
    return { durationMs: 0, comfort: 'rolling', at: pin?.revealedAt ?? 0, ...pin?.kept?.[id!], score };
  };
  const otherId = Object.keys(pin?.scores ?? {}).find((id) => id !== f.me);
  const bothKept = pin?.both === true;
  const theirsIn = (pair.theirsIn && !pair.theirsVoid) || (bothKept && !!kept(otherId));
  const myEntry = toEntry(mine) ?? (bothKept ? kept(f.me) : undefined);
  const split = pin?.split ?? (both ? isSplit(mine, theirs) : undefined);
  const mixed = pin?.mixedRules ?? (both ? mine.rulesVersion !== theirs.rulesVersion : undefined);
  const news = unopened({ kind: 'daily', raftDay: f.raftDay }, both || bothKept, { seen: !!pin?.seen?.[f.me], today: f.today, now: 0 });
  return {
    raftDay: f.raftDay, gameId: base.gameId as ArcadeGameId, variantId: base.variantId, seed: base.seed,
    rulesVersion: pin?.rulesVersion ?? mine?.rulesVersion ?? 0,
    mine: myEntry,
    // Each phone prunes its own entry in its own time, so one of the two may be left behind, locked for good.
    theirs: toEntry(theirs) ?? (bothKept ? kept(otherId) : undefined),
    theirsIn,
    revealed: pair.open || (bothKept && !pair.mineIn) || (closed && !theirsIn),
    pairScore: both || bothKept ? (pin?.pairScore ?? (both ? pairScoreFor(mine, theirs, f.variant) : undefined)) : undefined,
    closed,
    canPlay: f.raftDay === f.today && !pair.mineIn && !myEntry && f.installed(base.gameId),
    ...(split ? { split: true } : {}),
    ...(mixed ? { mixedRules: true } : {}),
    ...(news ? { unopened: true } : {}),
  };
}

export type DailyAction =
  | { type: 'void' }
  | { type: 'both'; pairScore: number; split: boolean; mixedRules: boolean; mine: DailyEntry; theirs: DailyEntry }
  | { type: 'keep-score'; score: number };

/** What the sweep should do about one day (spec 4.5.4). */
export function nextDailyAction(f: {
  raftDay: string; today: string; me: MemberId; pin: DayDoc | undefined; pair: PairView<DailyEntry>;
  /** A daily run for this day is still on this phone's screen. */
  mounted: boolean;
  variant: VariantLookup;
}): DailyAction | undefined {
  const { mine, theirs, open } = f.pair;
  if (open && mine && theirs) {
    if (f.pin?.both) return undefined;
    return {
      type: 'both', pairScore: pairScoreFor(mine, theirs, f.variant), split: isSplit(mine, theirs),
      mixedRules: mine.rulesVersion !== theirs.rulesVersion, mine, theirs,
    };
  }
  if (!(f.today > f.raftDay)) return undefined;
  if (!f.pair.mineIn) return f.pair.theirsIn && !f.mounted ? { type: 'void' } : undefined;
  if (mine && f.pin && f.pin.scores?.[f.me] === undefined) return { type: 'keep-score', score: mine.score };
  return undefined;
}

/** May a finished run still count for `raftDay`? Today, or yesterday for a run that crossed midnight. */
export function acceptsEntry(raftDay: string, today: string): boolean {
  const n = dayNumber(today) - dayNumber(raftDay);
  return n === 0 || n === 1;
}

/** The days both dipped, from year lists that run newest year first and hold their days in order. */
export function shoreline(
  years: ReadonlyArray<ReadonlyArray<{ id: string; data: DayDoc | null }>>, limit: number,
): Array<{ raftDay: string; gameId: ArcadeGameId; pairScore?: number }> {
  const out: Array<{ raftDay: string; gameId: ArcadeGameId; pairScore?: number }> = [];
  for (const docs of years) {
    for (let i = docs.length - 1; i >= 0 && out.length < limit; i--) {
      const { id, data } = docs[i]!;
      if (data?.both) out.push({ raftDay: id, gameId: data.gameId, pairScore: data.pairScore });
    }
  }
  return out;
}
