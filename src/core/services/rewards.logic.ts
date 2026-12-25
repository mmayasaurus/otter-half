// Reward maths: daily caps and default XP. Pure — the service in rewards.ts feeds it the counters.
import type { DayKey } from './day';

export interface RewardCaps {
  /** Shells one member can earn from one feature per local day. */
  shellsPerFeaturePerDay: number;
  /** Shells one member can earn from everything per local day. */
  shellsPerMemberPerDay: number;
}

export const DEFAULT_CAPS: RewardCaps = { shellsPerFeaturePerDay: 60, shellsPerMemberPerDay: 400 };

/** Default Bond XP: 1 per Shell granted, 10 per Pearl granted. */
export const XP_PER_SHELL = 1;
export const XP_PER_PEARL = 10;

/** One member's running Shell totals for one local day (document `core.caps/<memberId>`). */
export interface CapCounter {
  day: DayKey;
  total: number;
  /** Shells earned today per feature id. */
  f: Record<string, number>;
}

export interface GrantAmounts {
  feature: string;
  shells?: number;
  pearls?: number;
  xp?: number;
  /** One-off milestone payouts skip the daily caps and do not count towards them. */
  uncapped?: boolean;
}

export interface GrantPlan {
  shells: number;
  pearls: number;
  xp: number;
  /** True when the daily caps reduced the Shells. */
  capped: boolean;
  /** Shells that count towards today's caps (0 for an uncapped payout). */
  counted: number;
}

/** A whole, non-negative amount; anything odd (NaN, negative, undefined) is 0. */
export function cleanAmount(n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** The counter to use for `today`: yesterday's numbers no longer apply. */
export function counterFor(counter: CapCounter | undefined | null, today: DayKey): CapCounter {
  if (!counter || counter.day !== today) return { day: today, total: 0, f: {} };
  return { day: today, total: cleanAmount(counter.total), f: counter.f ?? {} };
}

/** Shells this member can still earn today: from `feature`, overall, and the smaller of the two. */
export function remainingToday(
  counter: CapCounter | undefined | null,
  today: DayKey,
  feature: string,
  caps: RewardCaps = DEFAULT_CAPS,
): { feature: number; total: number; shells: number } {
  const c = counterFor(counter, today);
  const perFeature = Math.max(0, caps.shellsPerFeaturePerDay - cleanAmount(c.f[feature]));
  const overall = Math.max(0, caps.shellsPerMemberPerDay - c.total);
  return { feature: perFeature, total: overall, shells: Math.min(perFeature, overall) };
}

/** What a grant actually pays once today's caps are applied. Pearls are never capped. */
export function planGrant(
  req: GrantAmounts,
  counter: CapCounter | undefined | null,
  today: DayKey,
  caps: RewardCaps = DEFAULT_CAPS,
): GrantPlan {
  const wantShells = cleanAmount(req.shells);
  const pearls = cleanAmount(req.pearls);
  const room = req.uncapped ? wantShells : remainingToday(counter, today, req.feature, caps).shells;
  const shells = Math.min(wantShells, room);
  const capped = shells < wantShells;

  const earnedBase = shells * XP_PER_SHELL + pearls * XP_PER_PEARL;
  let xp = earnedBase;
  if (req.xp !== undefined) {
    const wantXp = cleanAmount(req.xp);
    const wantBase = wantShells * XP_PER_SHELL + pearls * XP_PER_PEARL;
    // An explicit XP amount shrinks in step with capped Shells, so a capped-out activity cannot be farmed for XP.
    xp = capped && wantBase > 0 ? Math.floor((wantXp * earnedBase) / wantBase) : wantXp;
  }
  return { shells, pearls, xp, capped, counted: req.uncapped ? 0 : shells };
}

/** The counter after `shells` more were earned from `feature` today. */
export function bumpCounter(
  counter: CapCounter | undefined | null,
  today: DayKey,
  feature: string,
  shells: number,
): CapCounter {
  const c = counterFor(counter, today);
  if (shells <= 0) return c;
  return { day: today, total: c.total + shells, f: { ...c.f, [feature]: cleanAmount(c.f[feature]) + shells } };
}
