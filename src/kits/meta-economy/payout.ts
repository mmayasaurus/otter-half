// What a grant pays (spec 4.1, 4.2, 4.4). Pure functions over the day's counters.
import { BUCKETS, CAPS, KEY_ALIASES, ONE_OFFS, PAIRS, REWARDS } from './config';
import type { OneOffDef, PairDef, RepeatableDef } from './config';
import type { MemberTally, PairKey, Preview, RaftTally, RepeatableKey, RewardKey } from './types';

const n = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const room = (left: number): number => Math.max(0, left);

export function isRepeatable(key: string): key is RepeatableKey {
  return Object.prototype.hasOwnProperty.call(REWARDS, key);
}
export function isPairKey(key: string): key is PairKey {
  return Object.prototype.hasOwnProperty.call(PAIRS, key);
}
export const canonicalKey = (key: string): string => KEY_ALIASES[key] ?? key;

export function oneOffDef(alias: string): OneOffDef | undefined {
  const key = canonicalKey(alias);
  return Object.prototype.hasOwnProperty.call(ONE_OFFS, key) ? ONE_OFFS[key] : undefined;
}

export interface GrantPayout {
  shells: number;
  bondXp: number;
  resting: boolean;
}

/** A repeatable key: Shell budgets and XP limits are independent, and partial payouts are fine. */
export function computeGrant(def: RepeatableDef, tally: MemberTally | undefined, raft: RaftTally | undefined): GrantPayout {
  const bucketLeft = room(BUCKETS[def.bucket] - n(tally?.[`b_${def.bucket}`]));
  const dayLeft = room(CAPS.shellsPerMemberDay - n(tally?.s));
  const shells = Math.min(def.shells, bucketLeft, dayLeft);
  const xpOpen = def.bondXp > 0 && n(tally?.[`n_${def.group}`]) < def.xpPerDay;
  const bondXp = xpOpen ? Math.min(def.bondXp, room(CAPS.bondXpPerRaftDay - n(raft?.x))) : 0;
  return { shells, bondXp, resting: shells < def.shells };
}

/** The increments a repeatable grant adds to the member's tally (its Bond XP goes on the Raft's `x`). */
export function tallyFields(def: RepeatableDef, pay: GrantPayout): Record<string, number> {
  const out: Record<string, number> = {};
  if (pay.shells > 0) {
    out.s = pay.shells;
    out[`b_${def.bucket}`] = pay.shells;
  }
  if (pay.bondXp > 0) out[`n_${def.group}`] = 1;
  return out;
}

export interface PairPayout {
  pearls: number;
  bondXp: number;
  resting: boolean;
}

export function computePair(def: PairDef, raft: RaftTally | undefined): PairPayout {
  if (def.unlimited) return { pearls: def.pearls, bondXp: def.bondXp, resting: false };
  const pearlOpen = n(raft?.[`k_${def.tag}`]) < def.pearlsPerDay;
  const pearls = pearlOpen ? Math.min(def.pearls, room(CAPS.pearlsPerRaftDay - n(raft?.p))) : 0;
  const xpOpen = n(raft?.[`xk_${def.tag}`]) < def.xpPerDay;
  const bondXp = xpOpen ? Math.min(def.bondXp, room(CAPS.bondXpPerRaftDay - n(raft?.x))) : 0;
  return { pearls, bondXp, resting: pearls < def.pearls };
}

/** The increments a settlement adds to the Raft's tally. Pairs outside the daily limits add nothing. */
export function pairFields(def: PairDef, pay: PairPayout): Record<string, number> {
  const out: Record<string, number> = {};
  if (def.unlimited) return out;
  if (pay.pearls > 0) {
    out.p = pay.pearls;
    out[`k_${def.tag}`] = 1;
  }
  if (pay.bondXp > 0) {
    out.x = pay.bondXp;
    out[`xk_${def.tag}`] = 1;
  }
  return out;
}

export interface OneOffPayout {
  /** Everything that lands in the purse: per-person Shells times the people paid. */
  shells: number;
  pearls: number;
  bondXp: number;
}

export function computeOneOff(def: OneOffDef, recipients: number): OneOffPayout {
  const people = def.to === 'each' ? Math.max(1, recipients) : 1;
  return { shells: def.shells * people, pearls: def.pearls, bondXp: def.bondXp };
}

/** What a key would pay, straight from the config, and how many more full payouts fit into today. */
export function previewFor(
  key: RewardKey | PairKey,
  tally: MemberTally | undefined,
  raft: RaftTally | undefined,
): Preview | null {
  if (isRepeatable(key)) {
    const def = REWARDS[key];
    const left = Math.min(
      room(BUCKETS[def.bucket] - n(tally?.[`b_${def.bucket}`])),
      room(CAPS.shellsPerMemberDay - n(tally?.s)),
    );
    return { shells: def.shells, pearls: 0, bondXp: def.bondXp, leftToday: Math.floor(left / def.shells) };
  }
  if (isPairKey(key)) {
    const def = PAIRS[key];
    const left = def.unlimited
      ? 1
      : Math.min(
          room(def.pearlsPerDay - n(raft?.[`k_${def.tag}`])),
          Math.floor(room(CAPS.pearlsPerRaftDay - n(raft?.p)) / def.pearls),
        );
    return { shells: 0, pearls: def.pearls, bondXp: def.bondXp, leftToday: left };
  }
  const def = oneOffDef(key);
  return def ? { shells: def.shells, pearls: def.pearls, bondXp: def.bondXp, leftToday: 1 } : null;
}
