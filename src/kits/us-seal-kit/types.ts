// Public and internal types of the Seal Kit. The public ones are re-exported from index.ts.
import type { Json, Member } from '@/core/sdk';
import type { UsRef } from '@/kits/us-common-kit';

export type MemberId = Member['id'];
/** 'YYYY-MM-DD', as produced by day.key() in @/core/services. */
export type LocalDay = string;

export type SealStrength = 'courtesy' | 'strict';

export type RevealRule =
  | { type: 'both-in' } // pairs only: opens when both parts are sealed
  | { type: 'at'; when: number } // server time, epoch ms (pairs and envelopes)
  | { type: 'on-day'; day: LocalDay } // envelopes only: the reader's local day
  | { type: 'reader-choice'; label: string } // envelopes only: "you can't sleep" (no "open when" prefix)
  | { type: 'after'; ref: UsRef } // envelopes only: after a linked thing is marked done
  | { type: 'author' }; // envelopes only: the author hands it over (strict)

export type SealErrorCode =
  | 'offline'
  | 'already-open'
  | 'nothing-sealed'
  | 'removed'
  | 'not-open-yet'
  | 'not-yours'
  | 'bad-rule'
  | 'bad-id'
  | 'too-big'
  | 'busy';

// ---------------------------------------------------------------------------------------------- sealed pair

export type PairRule = { type: 'both-in' } | { type: 'at'; when: number };

export interface PairOptions {
  /** default { type: 'both-in' } */
  rule?: PairRule;
  /** default 72; null = never lapses; ignored for 'at' */
  lapseHours?: number | null;
}

export type PairVia = 'pair' | 'released' | 'lapsed' | 'rule';

export interface PairState<T> {
  /** which pair this is; set by the hooks. SealedPairView starts afresh when it changes */
  pairId?: string;
  /** false for the first few ms while the cache loads */
  ready: boolean;
  status: 'empty' | 'mine-only' | 'theirs-only' | 'both' | 'revealed';
  mine?: {
    /** undefined only when removed */
    body?: T;
    sealedAt: number;
    editedAt?: number;
    teaser?: string;
    /** not yet confirmed by the server */
    pending: boolean;
    openToPartner: false | PairVia;
    /** edit and unsend are no longer possible */
    locked: boolean;
    /** when it will drift over as a letter, if it can */
    lapsesAt?: number;
    removed?: boolean;
  };
  theirs?: {
    exists: true;
    teaser?: string;
    /** present only once I may read it */
    body?: T;
    /** why I may read it */
    via?: PairVia;
    /** via === 'released' */
    releasedEarly?: boolean;
    /** present only once readable */
    sealedAt?: number;
    removed?: boolean;
  };
  /** my private draft */
  draft?: T;
  /** why theirs is not readable yet */
  waiting?: 'partner' | 'rule' | 'sync';
  /** rule 'at': the opening time */
  opensAt?: number;
  /** when theirs became readable to me (derived) */
  revealedAt?: number;
  /** when I first opened theirs */
  seenAt?: number;
}

export interface SealedPair<T> {
  state: PairState<T>;
  /** strict private doc, debounced 600 ms, device-synced */
  saveDraft(body: T): void;
  clearDraft(): void;
  seal(body: T, o?: { teaser?: string }): Promise<void>;
  editBeforeReveal(body: T, o?: { teaser?: string }): Promise<void>;
  unsend(): Promise<void>;
  /** author override: my partner can read mine at once */
  sendMineNow(): Promise<void>;
  /** "delete for both", only after it opened */
  removeMine(): Promise<void>;
  /** idempotent; SealedPairView calls it for you */
  markSeen(): void;
}

export type PairTerms = { rule: PairRule; lapseHours: number | null };

/** id `${pairId}.p.${memberId}`: shared, courtesy-sealed. One per member per pair. */
export interface PairPartDoc<T = Json> {
  v: 1;
  kind: 'part';
  sealed: true;
  pairId: string;
  by: MemberId;
  body?: T;
  teaser?: string;
  sealedAt: number;
  editedAt?: number;
  terms: PairTerms;
  releasedAt?: number;
  removedAt?: number;
}
/** id `${pairId}.g`: shared. The compare-and-set gate; nothing reads its content. */
export interface PairGateDoc {
  v: 1;
  kind: 'gate';
  pairId: string;
  touch: Record<MemberId, number>;
}
/** id `${pairId}.s.${memberId}`: PRIVATE. My slip: draft and my own seen stamp. */
export interface PairSlipDoc<T = Json> {
  v: 1;
  kind: 'slip';
  pairId: string;
  /** Boxed in a one-element list: a merge replaces lists whole, so old fields never bleed into a new draft. */
  draft?: [T];
  draftAt?: number;
  seenAt?: number;
}

// ------------------------------------------------------------------------------------------------ envelope

export interface Envelope<T> {
  id: string;
  from: MemberId;
  /** resolved to the other member's id on read */
  to: MemberId;
  label: string;
  rule: RevealRule;
  strength: SealStrength;
  /** author: always. Reader: only after they opened it */
  body?: T;
  /** small, visible on the outside to both from the start */
  meta?: Record<string, Json>;
  createdAt: number;
  editedAt?: number;
  /** strict: when the author handed it over */
  releasedAt?: number;
  /** reader: always once opened. Author: only if the reader told them */
  openedAt?: number;
  /** before opening: the default for this rule. After: what the reader chose */
  tellSender: boolean;
  /** I am the author */
  mine: boolean;
  /** from the viewer's side */
  state: 'unreleased' | 'sealed' | 'openable' | 'opened';
}

export interface EnvelopeDoc<T = Json> {
  v: 1;
  kind: 'envelope';
  sealed: true;
  from: MemberId;
  to: MemberId | 'partner';
  label: string;
  rule: RevealRule;
  strength: SealStrength;
  body?: T;
  meta?: Record<string, Json>;
  hideUntilOpenable?: boolean;
  /** strict only: whether a body-less stub was shared before release */
  announce?: boolean;
  createdAt: number;
  editedAt?: number;
  releasedAt?: number;
  openedAt?: number;
  deletedAt?: number;
}
export interface OpenStampDoc {
  v: 1;
  kind: 'open-stamp';
  envelopeId: string;
  openedAt: number;
}

export type EnvelopeLook = 'bottle' | 'letter' | 'capsule';
export type EnvelopeBox = 'inbox' | 'sent' | 'opened';

// --------------------------------------------------------------------------------------------- blind match

export type Vote = 'yes' | 'no' | 'later';

export interface MatchYesDoc {
  v: 1;
  kind: 'yes';
  sealed: true;
  deckId: string;
  by: MemberId;
  yes: Record<string, number>;
  doneAt?: number;
}
export interface MatchPrivateDoc {
  v: 1;
  kind: 'mine';
  deckId: string;
  no: Record<string, number>;
  later: Record<string, number>;
  seen: Record<string, number>;
}
export interface MatchLatchDoc {
  v: 1;
  kind: 'matches';
  deckId: string;
  at: Record<string, number>;
}

export interface BlindMatch {
  ready: boolean;
  /** ignored for unknown or already-matched options */
  vote(optionId: string, v: Vote): void;
  /** back to undecided; ignored once matched */
  unvote(optionId: string): void;
  myVotes: Record<string, Vote>;
  /** my remaining options in dealing order */
  queue: string[];
  /** queue.length. Never the partner's count or their noes */
  mineLeft: number;
  /** mutual yes, newest first */
  matches: string[];
  matchedAt: Record<string, number>;
  /** matches I have not acknowledged yet, newest first */
  newMatches: string[];
  /** default: all */
  ackMatches(ids?: string[]): void;
  /** my queue is empty and the deck is not */
  done: boolean;
  /** defined only with shareDone */
  partnerDone?: boolean;
  bothDone?: boolean;
  /** clears my votes; matches stay */
  resetMine(): void;
}

/** ranks are 1-based */
export interface OverlapEntry {
  id: string;
  score: number;
  mutual: boolean;
  a: number | null;
  b: number | null;
}

// ------------------------------------------------------------------------------------ responses, talk-later

export type TalkWhere = 'in-person' | 'raft-check';
export interface TalkLaterItem {
  id: string;
  target: UsRef;
  text: string;
  by: MemberId;
  where: TalkWhere;
  at: number;
  doneAt?: number;
  doneBy?: MemberId;
}
export interface TalkLaterDoc {
  v: 1;
  target: UsRef;
  /** refKey(target), for de-duplication */
  key: string;
  text: string;
  by: MemberId;
  where: TalkWhere;
  at: number;
  doneAt?: number;
  doneBy?: MemberId;
  deletedAt?: number;
}
export interface DoneDoc {
  v: 1;
  ref: UsRef;
  doneAt: number;
  by: MemberId;
}
