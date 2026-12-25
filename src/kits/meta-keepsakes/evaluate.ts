// From counters to tiers (spec 4.3). Pure.
import type {
  KeystoneDef, KeystoneState, KeystoneView, MemberId, MirrorSource, StatValue, Tier, TierKey,
} from './types';
import { viewStat } from './stats';

export const TIER_KEYS: readonly TierKey[] = ['1', '2', '3'];

export interface EvalContext {
  me: MemberId;
  /** Members aboard, one or two. */
  members: readonly MemberId[];
  read(stat: string): StatValue;
  /** My private counter of the same name. */
  readPrivate(stat: string): number;
}

export interface Evaluated {
  tier: Tier;
  progress: number;
  next?: number;
  fraction: number;
  eachWay: boolean;
}

export function isMirror(source: KeystoneDef['source']): source is MirrorSource {
  return 'mirror' in source;
}

/** Pearls are possible only where both partners had to do something. */
export function needsBoth(def: KeystoneDef): boolean {
  if (def.scope !== 'raft') return false;
  if (isMirror(def.source)) return true;
  return def.source.combine === 'each' || def.needsBoth === true;
}

/** Number of thresholds at or below the value. */
export function tierFor(value: number, tiers: readonly number[]): Tier {
  return tiers.filter((t) => value >= t).length as Tier;
}

/** aX = how often X did the first part, bX = how often X did the second part. */
export function mirrorProgress(p: { aX: number; bX: number; aY: number; bY: number }): { rounds: number; eachWay: number } {
  const d1 = Math.min(p.aX, p.bY);
  const d2 = Math.min(p.aY, p.bX);
  return { rounds: d1 + d2, eachWay: Math.min(d1, d2) };
}

export function mirrorTier(rounds: number, eachWay: number, tiers: readonly number[]): Tier {
  const [t1 = Infinity, t2 = Infinity, t3 = Infinity] = tiers;
  if (eachWay >= t3 && rounds >= t2) return 3;
  if (rounds >= t2) return 2;
  return rounds >= t1 ? 1 : 0;
}

/** What the counters say. `storedTier` keeps a raised tier raised even if a counter ever reads lower. */
export function evaluate(def: KeystoneDef, ctx: EvalContext, storedTier: Tier = 0): Evaluated {
  const tiers: readonly number[] = def.tiers;
  let tier: Tier;
  let value: number;
  let mirror = false;
  let rounds = 0;
  let eachWay = 0;
  if (isMirror(def.source)) {
    mirror = true;
    const [roleA, roleB] = def.source.mirror;
    const [x, y] = ctx.members;
    if (x !== undefined && y !== undefined) {
      const a = ctx.read(roleA);
      const b = ctx.read(roleB);
      ({ rounds, eachWay } = mirrorProgress({ aX: a.m[x] ?? 0, bX: b.m[x] ?? 0, aY: a.m[y] ?? 0, bY: b.m[y] ?? 0 }));
    }
    tier = mirrorTier(rounds, eachWay, tiers);
    value = rounds;
  } else {
    const { stat, combine } = def.source;
    const v = ctx.read(stat);
    value =
      def.scope === 'member'
        ? viewStat(v, 'mine', ctx.members, ctx.me, ctx.readPrivate(stat))
        : viewStat(v, combine ?? 'sum', ctx.members, ctx.me);
    tier = tierFor(value, tiers);
  }
  const shown = Math.min(tiers.length, Math.max(tier, storedTier)) as Tier;
  const next = tiers[shown];
  if (next === undefined) {
    return { tier: shown, progress: tiers[tiers.length - 1] ?? 0, fraction: 1, eachWay: mirror };
  }
  const towardTop = mirror && shown === 2;
  const progress = Math.max(0, Math.min(next, towardTop ? eachWay : value));
  return { tier: shown, progress, next, fraction: Math.min(1, progress / next), eachWay: towardTop };
}

/** The largest tier key present. */
export function storedTier(state: KeystoneState | undefined): Tier {
  let top: Tier = 0;
  for (const key of TIER_KEYS) if (state?.at?.[key]) top = Number(key) as Tier;
  return top;
}

/** Keys missing up to the evaluated tier: a jump from 0 to 2 gives ['1', '2']. */
export function newTiers(state: KeystoneState | undefined, tier: Tier): TierKey[] {
  return TIER_KEYS.filter((key) => Number(key) <= tier && !state?.at?.[key]);
}

export function viewOf(def: KeystoneDef, state: KeystoneState | undefined, ctx: EvalContext): KeystoneView {
  const ev = evaluate(def, ctx, storedTier(state));
  return {
    def,
    tier: ev.tier,
    progress: ev.progress,
    ...(ev.next === undefined ? {} : { next: ev.next }),
    fraction: ev.fraction,
    raisedAt: def.tiers.map((_, i) => state?.at?.[TIER_KEYS[i]!]),
    eachWay: ev.eachWay,
    secret: def.hidden === true && ev.tier === 0,
  };
}
