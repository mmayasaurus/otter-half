// The reward table (spec 4.9). "Mine" grants are issued by this phone for me; "couple" grants once by whichever phone
// gets there first (the platform dedupes by key). Winner and loser of any contest get the identical "mine" amount.
import { day, rewards } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { MOMENT_REASON } from '../copy';
import { CHALLENGE_SHELLS, CHALLENGE_XP } from '../logic/challenge';
import type { ArcadeGameId, ArcadeMoment, RewardGrant } from '../types';
import { who } from './io';

export interface GrantSpec { key: string; shells?: number; pearls?: number; xp?: number; }
export interface MomentPlan { mine?: GrantSpec; couple: GrantSpec[]; }
export interface MomentContext {
  gameId: ArcadeGameId; key?: string; big?: boolean;
  /** The day a once-a-day grant counts for. Default: today on this phone. */
  today?: string;
  /** False: the Pearl of the day is known to belong to another duel. */
  pearl?: boolean;
}

const COUPLE_XP = CHALLENGE_XP;
const NEEDS_KEY: readonly ArcadeMoment[] = [
  'daily.done', 'daily.both', 'challenge.both-played', 'versus.played', 'coop.win', 'coop.milestone', 'gift.solved',
];
/** Milestones whose key already names one thing for the whole Raft, whatever game the phone was in. */
export const TOGETHER_PREFIX = 'together:';

/** Pure: which keyed grants a moment consists of. */
export function planMoment(moment: ArcadeMoment, ctx: MomentContext, me: string, today: string): MomentPlan {
  const { gameId } = ctx;
  const key = ctx.key ?? `day-${today}`;
  switch (moment) {
    case 'run.first-of-day': return { mine: { key: `ak:first:${gameId}:${today}:${me}`, shells: 3 }, couple: [] };
    case 'run.personal-best': return { mine: { key: `ak:pb:${gameId}:${today}:${me}`, shells: 3 }, couple: [] };
    case 'daily.done': return { mine: { key: `ak:dip:${key}:${me}`, shells: 10 }, couple: [] };
    case 'daily.both': return { couple: [{ key: `ak:dip-both:${key}`, pearls: 1, xp: 10 }] };
    case 'challenge.both-played': return {
      mine: { key: `ak:ch:${key}:${me}`, shells: CHALLENGE_SHELLS },
      // The Pearl of the day carries no XP of its own, so the couple's total is the table's 6.
      couple: [
        { key: `ak:ch:${key}:xp`, xp: COUPLE_XP },
        ...(ctx.pearl === false ? [] : [{ key: `ak:ch-pearl:${today}`, pearls: 1, xp: 0 }]),
      ],
    };
    case 'versus.played': return { mine: { key: `ak:vs:${key}:${me}`, shells: 5 }, couple: [] };
    case 'coop.win': return {
      mine: { key: `ak:coop:${key}:${me}`, shells: 5 },
      couple: [{ key: `ak:coop:${key}:xp`, xp: COUPLE_XP }, { key: `ak:coop-pearl:${today}`, pearls: 1, xp: 0 }],
    };
    case 'coop.milestone': return {
      couple: [{
        key: key.startsWith(TOGETHER_PREFIX) ? `ak:ms:${key}` : `ak:ms:${gameId}:${key}`,
        pearls: ctx.big ? 3 : 1, xp: 15,
      }],
    };
    case 'gift.solved': return { mine: { key: `ak:gift:${gameId}:${key}:${me}`, shells: 5 }, couple: [] };
  }
}

function pay(moment: ArcadeMoment, gameId: ArcadeGameId, spec: GrantSpec): Promise<GrantReceipt> {
  return rewards.grant({
    feature: gameId, reason: MOMENT_REASON[moment], key: spec.key,
    ...(spec.shells === undefined ? {} : { shells: spec.shells }),
    ...(spec.pearls === undefined ? {} : { pearls: spec.pearls }),
    ...(spec.xp === undefined ? {} : { xp: spec.xp }),
  });
}

function sum(moment: ArcadeMoment, receipts: readonly GrantReceipt[]): RewardGrant {
  return receipts.reduce<RewardGrant>(
    (t, r) => ({ moment, shells: t.shells + r.shells, pearls: t.pearls + r.pearls, xp: t.xp + r.xp }),
    { moment, shells: 0, pearls: 0, xp: 0 },
  );
}

/** My own part of a moment. */
export async function grantMine(moment: ArcadeMoment, ctx: MomentContext): Promise<{ grant: RewardGrant; capped: boolean; duplicate: boolean }> {
  const plan = planMoment(moment, ctx, who().me.id, day.today());
  if (!plan.mine) return { grant: sum(moment, []), capped: false, duplicate: false };
  const receipt = await pay(moment, ctx.gameId, plan.mine);
  return { grant: sum(moment, [receipt]), capped: receipt.capped, duplicate: receipt.duplicate };
}

/** The couple's part of a moment, paid once whichever phone calls first. */
export async function grantCouple(moment: ArcadeMoment, ctx: MomentContext): Promise<RewardGrant> {
  const plan = planMoment(moment, ctx, who().me.id, ctx.today ?? day.today());
  const receipts: GrantReceipt[] = [];
  for (const spec of plan.couple) receipts.push(await pay(moment, ctx.gameId, spec));
  return sum(moment, receipts);
}

const paid = (g: RewardGrant): boolean => g.shells > 0 || g.pearls > 0 || g.xp > 0;

/**
 * Pay a moment. Resolves with one entry when anything was actually granted (after daily caps and duplicate keys),
 * otherwise with an empty array. Every moment except the two `run.*` ones needs a `key`.
 */
export async function rewardMoment(moment: ArcadeMoment, ctx: MomentContext): Promise<RewardGrant[]> {
  if (!ctx.key && NEEDS_KEY.includes(moment)) {
    const message = `arcade-kit: rewardMoment('${moment}') needs a key`;
    if (import.meta.env?.DEV) throw new Error(message);
    console.warn(message);
  }
  const mine = await grantMine(moment, ctx);
  const couple = await grantCouple(moment, ctx);
  const total: RewardGrant = {
    moment, shells: mine.grant.shells + couple.shells, pearls: mine.grant.pearls + couple.pearls, xp: mine.grant.xp + couple.xp,
  };
  return paid(total) ? [total] : [];
}
