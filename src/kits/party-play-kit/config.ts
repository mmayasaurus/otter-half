// Constants, reward numbers, flags and collection names. The single place numbers live.
import type { RewardTier } from './types';

export const KIT_ID = 'party-play-kit';

/** open banked sessions per module per author */
export const MAX_BANKED = 3;
/** "because" note, in code points */
export const NOTE_MAX = 80;
/** per-session policy */
export const MAX_STEPS = 60;
/** per-step policy */
export const MAX_STEPS_PER_STEP = 20;
/** JSON size of one sealed entry */
export const MAX_ENTRY_BYTES = 1024;
/** untouched collecting session becomes archived */
export const STALE_DAYS = 30;
/** finished or archived sessions are pruned after this */
export const RETAIN_DAYS = 45;
/** JSON size of { config, steps } in a new session */
export const MAX_SESSION_JSON = 16000;
export const HANDOFF_RETAIN_DAYS = 14;
export const STORY_RETAIN_DAYS = 30;
export const OUTBOX_RETAIN_DAYS = 7;
export const STORY_MAX = 120;
export const STORY_QUEUE_MAX = 50;
export const DAY_MS = 86_400_000;

/** Build-time switches. v1: one-phone play is implemented but off until a game ships a pass-the-phone screen. */
export const FLAGS: { readonly onePhone: boolean } = { onePhone: false };

/** 'native' = the SDK's sealed documents (PLATFORM.md section 7); 'honour' = shared documents, blind at the interface. */
export const SEAL_MODE: 'native' | 'honour' = 'native';

export const REWARDS: Readonly<Record<RewardTier, { shells: number; xp: number }>> = Object.freeze({
  none: { shells: 0, xp: 0 },
  quick: { shells: 1, xp: 0 },
  standard: { shells: 4, xp: 2 },
  long: { shells: 8, xp: 5 },
});

/** Notification budget: one per module per local day, three per day for the whole domain. */
export const NOTICES_PER_DAY = 3;

export const COLL = {
  sessions: 'party-play-kit.sessions',
  entries: 'party-play-kit.entries',
  finishes: 'party-play-kit.finishes',
  handoffs: 'party-play-kit.handoffs',
  keepsakes: 'party-play-kit.keepsakes',
  storyQueue: 'party-play-kit.storyQueue',
  stamps: 'party-play-kit.stamps',
  stats: 'party-play-kit.stats',
  outbox: 'party-play-kit.outbox',
} as const;
export const LIVE_CHANNEL = 'party-play-kit.live';
export const PARTY_STATS_ID = '_party';
export const SANDBAR_ID = 'party-sandbar';
/** The Sandbar's switches: one shared document per member, written only by that member (party-sandbar spec 4.11, 5.2). */
export const NOTIFY_PREFS = 'party-sandbar.notifyPrefs';
