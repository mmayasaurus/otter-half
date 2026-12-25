// Public types of the Launch Day kit. No runtime code and no imports from other modules, so every dependent
// (and the Worker, for the tide-code helpers) can import these without pulling anything in.
import type { ReactElement, ReactNode } from 'react';

export type MemberId = string;
export type RaftId = string;
/** An absolute in-app path, e.g. '/together' or '/f/us-lists'. */
export type DeepLink = string;
/** Member-local date label 'YYYY-MM-DD' (04:00 rollover, owned by meta-rhythm). */
export type DayKey = string;

// ---- pairing ------------------------------------------------------------------------------------------

export type PairState = 'no-raft' | 'solo-float' | 'awaiting-confirm' | 'paired';
export type JoinFailure = 'unknown' | 'expired' | 'full' | 'offline' | 'slow-down';

/** What the app may show about a Raft before the joiner commits. */
export interface RaftPeek {
  raftName: string;
  inviter: { name: string; color: string; otter: unknown };
  expiresAt: number;
}

export type JoinResult = { ok: true } | { ok: false; reason: JoinFailure };
/** `peek: null` means the server cannot say who is behind a code yet; the code itself looks right (see README). */
export type PeekResult = { ok: true; peek: RaftPeek | null } | { ok: false; reason: JoinFailure };
export type ShareOutcome = 'shared' | 'copied' | 'dismissed';

export interface Pairing {
  state: PairState;
  /** Raw code symbols (no separator); present only in solo float with a live code. */
  code?: string;
  /** Old code dies. Throws OfflineError (from '@/core/sdk') when there is no network. */
  regenerate(): Promise<string>;
  join(code: string): Promise<JoinResult>;
  confirmPartner(isMyPerson: boolean): Promise<void>;
  /** Server ms. */
  codeExpiresAt?: number;
  /** Who started the Raft (asked to confirm); undefined when there is no Raft. */
  firstAboard?: MemberId;
  /** state === 'awaiting-confirm' && me === firstAboard */
  askMeToConfirm: boolean;
  peek(code: string): Promise<PeekResult>;
  /** Must be called inside a tap handler. */
  share(): Promise<ShareOutcome>;
}

// ---- journey ------------------------------------------------------------------------------------------

export type CrateDay = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export interface Crate {
  /** v1 uses 1..7; 0 is reserved. */
  day: CrateDay;
  id: string;
  title: string;
  /** The crate's resolved primary action. */
  link: DeepLink;
  openedBy: MemberId[];
  /** day <= journeyDay. Only a visual state: any crate can be opened at any time. */
  ready: boolean;
  /** The one crate offered to me today (at most one is true). */
  spotlight: boolean;
  /** Both members have opened it. */
  paired: boolean;
}

export type PlankId = 'installed' | 'otter' | 'nudges' | 'first-touch' | 'raft-key';
export interface Plank {
  id: PlankId;
  mine: boolean;
  theirs: boolean;
}

export interface Journey {
  crates: Crate[];
  open(id: string): Promise<void>;
  openAll(): Promise<void>;
  /** Applicable planks only (a plank laid automatically for both members is left out). */
  planks: Plank[];
  /** 0 on the day the Raft was created, in my local days. */
  journeyDay: number;
  /** I already opened today's spotlight. */
  todayDone: boolean;
  /** Mine are all open. */
  allOpened: boolean;
  /** Every applicable plank laid by both. */
  raftBuilt: boolean;
  /** Server ms of "Yes, that's my person"; undefined until then. Raft Day and the recap read it. */
  pairedAt?: number;
}

// ---- install ------------------------------------------------------------------------------------------

export type Platform =
  | 'ios-safari' | 'ios-other' | 'ios-inapp'
  | 'android-chromium' | 'android-other' | 'android-inapp' | 'desktop';

export type PromptOutcome = 'accepted' | 'dismissed' | 'unavailable';
export interface InstallState {
  platform: Platform;
  standalone: boolean;
  /** A stashed beforeinstallprompt exists. */
  canPrompt: boolean;
  prompt(): Promise<PromptOutcome>;
  /** appinstalled fired in this tab. */
  installedNow: boolean;
  /** Device-local "carry on in the browser". */
  skipped: boolean;
  skip(): void;
}

// ---- routing ------------------------------------------------------------------------------------------

export interface GateCtx {
  path: string;
  search: string;
  standalone: boolean;
  platform: Platform;
  hasSession: boolean;
  /** The server says this member no longer exists. */
  removed: boolean;
  installSkipped: boolean;
  pendingCode?: string;
  /** The device draft has `joining` set (the solo-to-join switch). Optional; default false. */
  joining?: boolean;
}
export type GateDecision = { kind: 'allow' } | { kind: 'redirect'; to: string };

// ---- basket and first question ------------------------------------------------------------------------

export type WelcomeGiftId = string;
export type BasketKind = 'note' | 'gift' | 'answer';
export type ItemState = 'draft' | 'tucked';
export interface Basket {
  note?: { text: string; state: ItemState };
  gift?: { giftId: WelcomeGiftId; tag?: string; state: ItemState };
  answer?: { questionId: string; text: string; state: ItemState };
  tuckedCount: number;
  openedAt?: number;
}
export type TuckResult = { ok: true } | { ok: false; reason: 'opened' | 'empty' };
export interface BasketApi {
  basket: Basket;
  from?: MemberId;
  /** I am the packer and it is not opened yet. */
  canPack: boolean;
  /**
   * note: a string. gift: `{ giftId, tag? }` (or just the gift id). answer: `{ questionId, text }`.
   * Saving over a tucked item changes it in place (fails quietly once the basket is opened).
   */
  saveDraft(kind: BasketKind, value: unknown): Promise<void>;
  tuck(kind: BasketKind): Promise<TuckResult>;
  untuck(kind: BasketKind): Promise<boolean>;
  /** Receiver only. */
  open(): Promise<void>;
}

export interface FirstQuestion {
  id: string;
  text: string;
}

/** Structurally the RewardReceipt of '@/core/rewards' (meta-economy). */
export interface RewardReceipt {
  grantId: string;
  shells: number;
  pearls: number;
  bondXp: number;
  duplicate: boolean;
  resting: boolean;
  levelUp?: { from: number; to: number };
}

export interface FirstQuestionApi {
  question: FirstQuestion | null;
  /** Three offered until one is chosen. */
  offered: FirstQuestion[];
  mine?: string;
  /** Undefined until mine exists (soft seal). */
  theirs?: string;
  /** Partner has answered, mine has not. */
  theirsWaiting: boolean;
  /** First write wins: resolves with the question that actually got chosen. */
  choose(questionId: string): Promise<FirstQuestion>;
  answer(text: string): Promise<RewardReceipt>;
}

// ---- one concept at a time ----------------------------------------------------------------------------

export type Concept = 'shells' | 'pearls' | 'bond';
export interface ConceptIntro {
  due: boolean;
  line: string;
  done(): void;
}

// ---- slots --------------------------------------------------------------------------------------------

export type OtterPose = 'sit' | 'wave' | 'float' | 'cheer' | 'hold-left' | 'hold-right';
export type PushSlotState = 'unsupported' | 'needs-install' | 'not-asked' | 'denied' | 'subscribed' | 'lapsed';
export interface OnboardingSlots {
  OtterCreator?: (p: { value: unknown; onChange(next: unknown): void; compact?: boolean }) => ReactElement;
  OtterFigure?: (p: { memberId?: MemberId; look?: unknown; pose?: OtterPose; size?: number; mood?: 'happy' | 'calm' | 'excited' | 'love' }) => ReactElement;
  /** Why this otter cannot set out yet (no name, say), in words for the screen. */
  otterProblem?: (value: unknown) => string | undefined;
  /** Last touch on Next: whatever the creator shows for `value`, ready to keep. */
  finishOtter?: (value: unknown) => unknown;
  /** Pet catalog: gifts and charms. */
  grantItem?: (itemRef: string, to: MemberId) => Promise<void>;
  push?: {
    state(): PushSlotState;
    Explainer: (p: { moment: 'first-turn' | 'paired' | 'settings'; onDone(s: string): void }) => ReactElement;
  };
}

// ---- home integration ---------------------------------------------------------------------------------

/** A card for the home screen. Mirrors the HomeCard sketch of the overview (section 6.6). */
export interface HomeCard {
  id: string;
  priority: number;
  dismissible?: boolean;
  render(): ReactElement;
}

export type GateProps = { children: ReactNode };
