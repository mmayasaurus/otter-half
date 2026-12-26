// Public types of word-duo-kit (Duo Patterns). Everything here is re-exported from index.ts.
import type { ReactNode } from 'react';
import type { Json, Member } from '@/core/sdk';

export type MemberId = string;
/** 'YYYY-MM-DD' */
export type DayKey = string;

/**
 * What a feature may store. The same as Json, but it also accepts values typed with an `interface`
 * (TypeScript does not let those pass as Json). The value must still survive JSON.stringify.
 */
export type JsonLike = Json | object;

export type DuoErrorCode =
  | 'invalid' // bad id, key, text or shape
  | 'too-large' // a size limit was exceeded
  | 'closed' // sealed round no longer accepts results
  | 'already-submitted' // sealed result or ghost already exists
  | 'limit' // hint or mail count limit reached
  | 'forbidden' // wrong actor for a mail transition, or recall after opening
  | 'not-ready'; // recorder not started, session not ready

export class DuoError extends Error {
  readonly code: DuoErrorCode;
  constructor(code: DuoErrorCode, message?: string) {
    super(message ?? `word-duo-kit: ${code}`);
    this.name = 'DuoError';
    this.code = code;
  }
}

/** A notice override. `link` comes from link() in @/core/nav. */
export interface DuoNotice {
  title?: string;
  body?: string;
  link?: string;
}
export interface DuoAction {
  label: string;
  hint?: string;
  /** one emoji */
  icon?: string;
  /** absolute in-app path */
  href?: string;
  onPress?: () => void;
}

// ---- Raft day -------------------------------------------------------------------------------------------------
export interface RaftDay {
  /** re-renders at rollover and when the app returns to the foreground */
  dayKey: DayKey;
  /** the Raft zone is known (config document in cache) */
  ready: boolean;
  /** true while the device zone is standing in (first run, offline) */
  provisional: boolean;
  /** IANA zone in use */
  zone: string;
  /** server ms */
  nextRolloverAt: number;
  /** server (compare-and-set) */
  setZone(zone: string): Promise<void>;
}
export interface RaftDayConfig {
  zone: string;
  offsetMin: number;
  rolloverHour: number;
  floorKey?: DayKey;
}

// ---- Stored puzzles -------------------------------------------------------------------------------------------
export interface StoredPuzzle<T> {
  key: string;
  kind: string;
  seed: number;
  payload: T;
  genVersion: number;
  dictVersion: string;
  createdBy: MemberId;
  createdAt: number;
  tease?: { by: MemberId; text: string; at: number };
}
export interface PuzzleOpts {
  /** default 'daily'; use 'practice', 'archive' ... for anything else */
  kind?: string;
  genVersion: number;
  /** Dictionary.version; '' when no dictionary is involved */
  dictVersion: string;
  /** default true; pass false until the dictionary and useRaftDay().ready are ready */
  enabled?: boolean;
  /** 'raft' (default): stored and shared. 'local': generated on this phone, never stored */
  scope?: 'raft' | 'local';
}
export type PuzzleStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error';
export interface PuzzleHandle<T> {
  puzzle: StoredPuzzle<T> | null;
  status: PuzzleStatus;
  createdByMe: boolean;
  /** stored genVersion or dictVersion differs from opts: informational only */
  versionSkew: boolean;
  retry(): void;
  setTease(text: string): Promise<void>;
}

// ---- Sealed compare -------------------------------------------------------------------------------------------
export type Sealing = 'casual' | 'strict';
export type SealedPhase =
  | 'idle' // nobody has submitted
  | 'partner-in' // partner has, I have not
  | 'waiting' // I have, partner has not
  | 'opening' // both have; partner's result not readable yet (strict, waiting for the server)
  | 'ready' // both have; reveal not watched on this device yet
  | 'seen' // both have; reveal watched
  | 'closed'; // round closed with at most one result

export interface SealedRound<R> {
  id: string;
  sealing: Sealing;
  loading: boolean;
  phase: SealedPhase;
  mine: R | null;
  /** null until readable */
  theirs: R | null;
  /** a real result exists */
  myDone: boolean;
  theirDone: boolean;
  /** theirs !== null */
  revealed: boolean;
  closed: boolean;
  mineAt: number | null;
  theirsAt: number | null;
}
export interface SealedOpts {
  /** default 'casual' */
  sealing?: Sealing;
  /** server ms; dailies pass raftDayClose(dayKey). Omit for open-ended rounds */
  closesAt?: number;
  /** "reveal is ready" notice sent by the second finisher; default copy if omitted */
  notify?: DuoNotice | false;
}
export interface SealedHandle<R> {
  round: SealedRound<R>;
  submit(result: R): Promise<{ completedPair: boolean }>;
  /** close the round for both partners now */
  forceReveal(): Promise<void>;
  /** called when the reveal card finishes; clears the inbox item */
  markSeen(): void;
}

export type VerdictTone = 'win' | 'loss' | 'draw' | 'together' | 'neutral';
export interface SealedRevealCardProps {
  title: string;
  /** left = me, right = partner unless members are given */
  left: ReactNode;
  right: ReactNode;
  leftMember?: Member;
  rightMember?: Member;
  verdict?: ReactNode;
  /** default 'neutral' */
  verdictTone?: VerdictTone;
  /** default true; false keeps the curtain shut ("Unsealing") */
  ready?: boolean;
  /** skip curtain and countdown (archive views) */
  instant?: boolean;
  /** slots one above the other, for wide content */
  stack?: boolean;
  footer?: ReactNode;
  onDone: () => void;
}
export interface TeaseValue {
  by: MemberId;
  text: string;
}
export interface SealedWaitingProps {
  round: SealedRound<unknown>;
  moduleId: string;
  /** my own result, shown openly; left out while I have none */
  mine?: ReactNode;
  /** the partner's result, shown only once the round has closed without one of mine */
  theirs?: ReactNode;
  /** 1 to 3 from the feature; the first should be solo practice */
  actions: readonly DuoAction[];
  tease?: { current?: TeaseValue; onSend(text: string): void };
  /** shows "Opens for both of you at 4:30 am at the latest" */
  closesAt?: number;
}
export interface TeaseBannerProps {
  tease: TeaseValue;
}

export type DuoLineKind =
  | 'waiting'
  | 'waiting.sub'
  | 'partner-in'
  | 'unpaired'
  | 'reveal.lead'
  | 'opening'
  | 'draw'
  | 'win-by'
  | 'both-solved'
  | 'closed.mine'
  | 'closed.theirs'
  | 'closed.none'
  | 'tease.prompt'
  | 'tease.label'
  | 'puzzle.loading'
  | 'puzzle.offline'
  | 'puzzle.error'
  | 'ghost.label'
  | 'ghost.done'
  | 'mail.secret.pending';

// ---- Ghost runs -----------------------------------------------------------------------------------------------
export interface GhostEvent {
  t: number;
  k: string;
  v?: string | number;
  s?: number;
}
export interface GhostRun {
  by: MemberId;
  events: GhostEvent[];
  durationMs: number;
  finalScore: number;
  truncated?: boolean;
}
export interface GhostRecorder {
  readonly running: boolean;
  start(): void;
  /** score = cumulative score after this event */
  mark(k: string, v?: string | number, score?: number): void;
  finish(finalScore: number): GhostRun;
}
export interface SaveGhostOpts {
  /** default 'never': the first run stands */
  replace?: 'never' | 'if-better' | 'always';
  /** exempt from pruning */
  keep?: boolean;
  /** "a ghost is waiting" notice; default copy if omitted */
  notify?: DuoNotice | false;
}
export interface GhostBarProps {
  run: GhostRun;
  elapsedMs: number;
  /** default: the partner */
  member?: Member;
  /** default "Robin's ghost" */
  label?: string;
  myScore?: number;
  scale?: number;
  compact?: boolean;
}

// ---- Hint gifts -----------------------------------------------------------------------------------------------
export interface HintGift {
  id: string;
  from: MemberId;
  to: MemberId;
  puzzleKey: string;
  kind: string;
  payload: Json;
  note?: string;
  sentAt: number;
  openedAt?: number;
}
export interface HintGiftsHandle {
  /** oldest first */
  incoming: HintGift[];
  sent: HintGift[];
  /** of incoming */
  unopened: number;
  openedCount: number;
  /** paired and under the per-puzzle limit */
  canSend: boolean;
  send(kind: string, payload: JsonLike, opts?: { note?: string; notify?: DuoNotice | false }): Promise<string>;
  /** recipient only; idempotent */
  open(id: string): Promise<void>;
}
export interface HintGiftSheetProps {
  open: boolean;
  onClose: () => void;
  gifts: readonly HintGift[];
  render: (gift: HintGift) => ReactNode;
  onOpen: (id: string) => void;
  title?: string;
}

// ---- Puzzle mail ----------------------------------------------------------------------------------------------
export type MailStatus = 'sent' | 'opened' | 'solved' | 'gave-up';
export interface PuzzleMail<Pub> {
  id: string;
  from: MemberId;
  to: MemberId;
  kind: string;
  title?: string;
  pub: Pub;
  status: MailStatus;
  hasSecret: boolean;
  /** when the secret opens for the recipient */
  revealOn: 'finished' | 'solved';
  /** the recipient can read the secret */
  secretOpen: boolean;
  sentAt: number;
  openedAt?: number;
  finishedAt?: number;
  result?: Json;
}
export interface MailDraft<Pub, Secret> {
  kind: string;
  title?: string;
  pub: Pub;
  secret?: Secret;
  revealOn?: 'finished' | 'solved';
  notify?: DuoNotice | false;
}
export interface PuzzleMailHandle<Pub, Secret> {
  /** newest first */
  inbox: PuzzleMail<Pub>[];
  sent: PuzzleMail<Pub>[];
  send(mail: MailDraft<Pub, Secret>): Promise<string>;
  /** recipient */
  markOpened(id: string): Promise<void>;
  /** recipient */
  finish(id: string, status: 'solved' | 'gave-up', result?: JsonLike): Promise<void>;
  /** author, only while 'sent'; server */
  recall(id: string): Promise<void>;
  /** author; server; runs automatically */
  revealSecret(id: string): Promise<void>;
  /** author: always; recipient: once revealed */
  secretOf(id: string): Secret | null;
}
export interface MailListProps {
  items: readonly PuzzleMail<unknown>[];
  perspective: 'inbox' | 'sent';
  onOpen: (id: string) => void;
  empty: ReactNode;
  kindLabel?: (kind: string) => string;
}

// ---- Moments and tally ----------------------------------------------------------------------------------------
export type WordEvent =
  | {
      type: 'finished';
      ref: string;
      mode: 'solo' | 'versus' | 'coop';
      outcome?: 'win' | 'loss' | 'draw' | 'clear' | 'miss';
      score?: number;
      vsBot?: boolean;
      /** server ms at which it was completed, for the both-played day; not needed when `ref` is a sealed round id */
      at?: number;
    }
  | { type: 'together'; ref: string; reason: string; feedText?: string; link?: string; /** as above */ at?: number }
  | { type: 'best'; key: string; value: number; higherIsBetter: boolean }
  | { type: 'milestone'; key: string; feedText: string; link?: string; icon?: string; together?: boolean };

export interface MomentResult {
  shells: number;
  pearls: number;
  xp: number;
  /** 'best' only */
  improved?: boolean;
  skipped?: 'duplicate' | 'no-partner';
}
export type MomentReason = 'play.finish' | 'play.win' | 'play.best' | 'pair.play';
export interface MomentPlan {
  grants: { reason: MomentReason; shells?: number; pearls?: number; xp?: number; key: string }[];
  stat?: { result: 'win' | 'loss' | 'draw' | 'done'; score?: number; vs: 'partner' | 'ai' | 'solo'; mode: string };
  feed?: { text: string; link?: string; icon?: string; together?: boolean; key: string };
  tally?: boolean;
  onceKey: string;
}
export interface BothPlayedTally {
  days: number;
  today: boolean;
  markToday(): Promise<void>;
}
