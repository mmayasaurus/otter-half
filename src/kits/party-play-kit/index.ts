// Play Kit: public exports only (spec section 3). Nothing else in this folder is public.
// Reference with examples: ./README.md

// 3.2 shared types, constants, errors
export type { MemberId, ModuleId, ServerTime, LocalDay, DeepLink, PartyErrorCode } from './types';
export { PartyError } from './types';
export {
  MAX_BANKED, NOTE_MAX, MAX_STEPS, MAX_STEPS_PER_STEP, MAX_ENTRY_BYTES, STALE_DAYS, RETAIN_DAYS, FLAGS, REWARDS,
} from './config';
export { PartyProviders } from './context';

// 3.3 sessions
export type {
  Pace, RevealPolicy, SessionStatus, PartySession, NewSession, StoredSession, CursorPhase, Cursor,
} from './types';
export {
  createSession, ensureHandoffSession, useSession, useModuleSessions, usePartyWaiting, sessionLink,
} from './sessions';
export { sessionStatus, revealedStepsOf, cursorOf, bucketsOf, isQuietContent } from './session-logic';

// 3.4 sealed entries
export type { Sealed, SealedStep } from './types';
export { useSealedStep, useSealedAll } from './sealed';
export { usePartnerState } from './presence';

// 3.5 scoring helpers (pure)
export type { PairResult } from './types';
export { comparePairs, tally, matchLine, jsonEqual } from './scoring';
export { normalizeGuess, closeEnough } from './guess';

// 3.6 finishing
export type { RewardTier, Outcome, Finishable, FinishInput, FinishResult } from './types';
export { finishPlay, useFinishReceipt, leaveTo, rewardDeckComplete } from './finish';
export { notifyPartner } from './notices';
export { usePartyStats } from './stats-docs';
export { checkCopy } from './copy-check';

// 3.7 launch handoff
export type { PartyLaunch, PartyEntry, HandoffResult } from './types';
export { partyLink, usePartyEntry, usePartyLaunch, useHandoffResult } from './launch';
export { handoffSessionId, encodeEntry, decodeEntry } from './entry-codec';

// 3.8 catalog
export type { PartyGame } from './types';
export { PARTY_CATALOG, gameTitle } from './catalog-data';
export { useAvailableGames } from './catalog';

// 3.9 keepsakes, story queue, stamps
export type { KeepsakeKind, Keepsake, NewKeepsake, StoryOwed, Stamp } from './types';
export {
  saveKeepsake, useKeepsakes, heartKeepsake, removeKeepsake, useStoryQueue, giveStamp, removeStamp, useStamps,
} from './shelf';
export { STAMP_LABELS } from './strings';

// 3.10 Barnacle
export { barnacle, seeded } from './barnacle';
