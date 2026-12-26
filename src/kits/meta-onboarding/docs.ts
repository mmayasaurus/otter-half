// Stored documents (collections `meta-onboarding.<name>`) and device preferences. "Owner" = only that member's
// phones write the document.
import type { DayKey, JoinFailure, MemberId, RaftPeek, WelcomeGiftId } from './types';

export const COLL = {
  journey: 'meta-onboarding.journey',
  crates: 'meta-onboarding.crates',
  planks: 'meta-onboarding.planks',
  basket: 'meta-onboarding.basket',
  firstq: 'meta-onboarding.firstq',
  me: 'meta-onboarding.me',
} as const;

/** journey/raft: shared. Created when the Raft is launched. */
export interface JourneyDoc {
  v: 1;
  /** The Raft's createdAt, server ms. */
  startedAt: number;
  /** The Raft was started through Launch Day, so its first member is asked "Is this your person?". */
  launched?: true;
  /** Written only if unset (free to change while solo). */
  firstQuestionId?: string;
  /** Written only if unset, by the confirming phone. */
  pairedAt?: number;
  /** Written only if unset; guards the feed moment. */
  raftBuiltAt?: number;
  /** Written only if unset: both first answers are open, and the Wake has heard. */
  firstOpened?: true;
  /** Crates both have opened, each added once by whichever phone sees it first; guards the count and the feed line. */
  bothOpened?: Record<string, true>;
}
export const JOURNEY_ID = 'raft';
/** journey/confirm: the first member's "yes", kept here until the server has a place for it (README). */
export interface ConfirmDoc { memberId: MemberId; by: MemberId }
export const CONFIRM_ID = 'confirm';

/** crates/{crateId}.{memberId}: shared, owner writes. No timestamp on purpose. */
export interface CrateOpenDoc { crateId: string; memberId: MemberId }
export const crateDocId = (crateId: string, memberId: MemberId): string => `${crateId}.${memberId}`;

/** planks/{memberId}: shared, owner writes; values only ever become true. */
export interface PlanksDoc {
  installed?: true;
  otter?: true;
  nudges?: true;
  firstTouch?: true;
  raftKey?: true;
  /** Laid automatically because they do not apply to this member. */
  auto?: AutoPlank[];
  charm?: true;
}
export type AutoPlank = 'nudges' | 'raft-key';

export interface NoteBody { text: string }
export interface GiftBody { giftId: WelcomeGiftId; tag?: string }
/** basket/note and basket/gift: shared once tucked. basket/note.draft and basket/gift.draft: private drafts. */
export type BasketDoc = { kind: 'note' | 'gift'; from: MemberId; openedAt?: number | null } & Partial<NoteBody & GiftBody>;

/**
 * firstq/{memberId}: created with the seal FIRST_SEAL, so the server opens both answers the moment the second one
 * is written. firstq/{memberId}.draft: the private pre-answer of a basket.
 */
export interface FirstAnswerDoc {
  memberId: MemberId;
  questionId: string;
  text: string;
  viaBasket?: true;
}
export const FIRST_SEAL = 'first-question';
/** An answer as this phone sees it. `locked`: it is there, but nothing of it can be read yet. */
export type AnswerView = FirstAnswerDoc & { locked?: true };
export const draftId = (id: string): string => `${id}.draft`;

/** me/{memberId}: private to the member. */
export interface MyDoc {
  seen?: { shells?: true; pearls?: true; bond?: true };
  lastSpotlightDay?: DayKey;
  /** Local day on which my last crate was opened, and the day I saw the Raft finished. */
  allOpenDay?: DayKey;
  resendSuggested?: true;
  nudgesAnswered?: true;
  hidden?: { planks?: true; keyBanner?: true };
  joinSteps?: { planks?: true; starter?: true; notice?: true };
  // Marks of what I have been given. Each is written after the giving went through, so a failure is tried again.
  /** The rewards of my first answer. */
  answered?: true;
  touchPaid?: true;
  giftGiven?: true;
  charmGiven?: true;
  /** "They left you a first answer" was cleared away, because both are open. */
  leftCleared?: true;
  inviteShares?: number;
  charmsPlayed?: true;
  /** milestone.raft-built. */
  builtPaid?: true;
}

// ---- device preferences (never synced) ----------------------------------------------------------------------

export const PREFS = {
  draft: 'meta-onboarding.draft',
  installSkipped: 'meta-onboarding.installSkipped',
  pendingCode: 'meta-onboarding.pendingCode',
  /** A join that was sent but not answered: the same id gets the same seat back. */
  attempt: 'meta-onboarding.attempt',
  confirmIntent: 'meta-onboarding.confirmIntent',
  /** "Start over" in progress: finished on the next launch if the app closes half way. */
  restart: 'meta-onboarding.restart',
  /** The otter creator's draft and the Raft it was last saved in (live/otter.tsx). */
  otter: 'meta-onboarding.otter',
  otterSavedIn: 'meta-onboarding.otterSavedIn',
  timings: 'meta-onboarding.timings',
  ticket: 'meta-onboarding.ticket',
  /** Raft in which I am aboard but not confirmed yet; explains a sudden sign-out as "set ashore". */
  unconfirmed: 'meta-onboarding.unconfirmed',
  lightsOn: 'meta-onboarding.lightsOn',
  persisted: 'meta-onboarding.persisted',
} as const;

export type WelcomeStep = 'hello' | 'you' | 'otter' | 'raft' | 'join';
export interface WelcomeDraft {
  /** Random; seeds "Pick for me" and the default colour. */
  id: string;
  step: WelcomeStep;
  name?: string;
  color?: string;
  otter?: unknown;
  raftName?: string;
  joining?: { code: string; peek: RaftPeek | null; switching?: true };
  /** The Raft is being made right now (survives the reload the shell does when a session appears). */
  launching?: true;
  /** Why the last join did not work; shown once on the code screen. */
  problem?: { reason: JoinFailure; code: string };
  touchedAt: number;
}
export interface PendingCode { code: string; at: number }
export interface JoinAttempt { code: string; id: string }
export interface ConfirmIntent { memberId: MemberId; yes: true }
export interface Timings { firstTapAt?: number; inviteAt?: number; joinedAt?: number; firstBeatAt?: number }

export const DAY_MS = 86_400_000;
export const DRAFT_RESUME_MS = 30 * 60_000;
export const PENDING_CODE_MS = 7 * DAY_MS;
export const RESEND_AFTER_MS = 72 * 3_600_000;

export const LIMIT = { name: 20, raft: 24, note: 500, answer: 280, tag: 60 } as const;
