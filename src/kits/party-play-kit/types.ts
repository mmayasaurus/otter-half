// Every public type of Play Kit, and PartyError. Written first: other engineers build against this file.
import type { DealFilter } from '@/kits/party-deck-kit';

export type { DealFilter };

export type MemberId = string;
export type ModuleId = string;
/** Epoch milliseconds from the platform's now(). */
export type ServerTime = number;
/** A local-day key 'YYYY-MM-DD' from day.today(). */
export type LocalDay = string;
/** An absolute in-app path from link(). */
export type DeepLink = string;

export type PartyErrorCode = 'no-provider' | 'invalid' | 'missing' | 'bank-full' | 'too-late' | 'offline'
  | 'not-ready' | 'one-phone-off' | 'queue-full' | 'copy';

export class PartyError extends Error {
  readonly code: PartyErrorCode;
  readonly detail?: string;
  constructor(code: PartyErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'PartyError';
    this.code = code;
    this.detail = detail;
  }
}

// ---- Sessions (spec 3.3) ---------------------------------------------------------------------------------

export type Pace = 'async' | 'live' | 'one-phone';
export type RevealPolicy = 'per-step' | 'per-session';
export type SessionStatus = 'collecting' | 'revealed' | 'finished' | 'archived';

export interface PartyLaunch {
  playlistId: string;
  stepIndex: number;
  returnTo: DeepLink;
  mode?: string;
  rounds?: number;
  filter?: DealFilter;
}
export interface PartyEntry {
  mode?: string;
  rounds?: number;
  filter?: DealFilter;
  launch?: PartyLaunch;
}

/** A set of steps in a document: one key per step, so that crossing writes all count; or a list, written as a whole. */
export type StepSet = number[] | Record<string, true>;

/** The session document (collection party-play-kit.sessions, spec 5.1). */
export interface StoredSession<Cfg = unknown, Step = unknown, Sum = unknown> {
  v: 1;
  moduleId: string;
  mode: string;
  pace: Pace;
  reveal: RevealPolicy;
  setting: 'together' | 'apart';
  seed: string;
  config: Cfg;
  /** immutable after creation */
  steps: Step[];
  quiet?: true;
  autoNotify?: false;
  launch?: PartyLaunch;
  /** each member writes only its own key */
  sealed: Record<string, StepSet>;
  /** each member writes only its own key */
  watched: Record<string, StepSet>;
  finishedAt?: number;
  /** boxed in a one-item array: a merge patch would strip null values out of a bare object */
  summary?: [Sum];
  withdrawnAt?: number;
}

export interface PartySession<Cfg = unknown, Step = unknown, Sum = unknown> {
  id: string;
  moduleId: ModuleId;
  mode: string;
  createdBy: MemberId;
  createdAt: ServerTime;
  updatedAt: ServerTime;
  pace: Pace;
  reveal: RevealPolicy;
  setting: 'together' | 'apart';
  seed: string;
  config: Cfg;
  /** dealt card ids or generated items; written once by the creator */
  steps: readonly Step[];
  /** step indexes each partner has sealed, ascending */
  sealed: Record<MemberId, number[]>;
  /** revealed steps each partner has watched, ascending */
  watched: Record<MemberId, number[]>;
  /** derived, never stored */
  revealedSteps: number[];
  /** derived, never stored */
  status: SessionStatus;
  summary?: Sum;
  finishedAt?: ServerTime;
  /** set when started from Moonpath */
  launch?: PartyLaunch;
  /** heat >= 2 or depth 4: generic notification text, no feed text */
  quiet?: boolean;
}

export interface NewSession<Cfg, Step> {
  moduleId: ModuleId;
  mode: string;
  pace: Pace;
  reveal: RevealPolicy;
  config: Cfg;
  steps: Step[];
  /** default: 'apart' for async, otherwise 'together' */
  setting?: 'together' | 'apart';
  /** default: newId() */
  seed?: string;
  quiet?: boolean;
  launch?: PartyLaunch;
  /** default true; false = the kit sends no waiting/reveal notices */
  autoNotify?: boolean;
  /** deterministic id (handoffs); creation is then compare-and-set */
  id?: string;
}

export type CursorPhase = 'answer' | 'reveal' | 'waiting' | 'done';
/** `step` is -1 for 'waiting' and 'done'. */
export interface Cursor { phase: CursorPhase; step: number }

export interface SessionView<Cfg = unknown, Step = unknown, Sum = unknown> {
  status: 'loading' | 'ready' | 'missing';
  session?: PartySession<Cfg, Step, Sum>;
  /** what I should do next in this session */
  cursor?: Cursor;
  /** creator only, while the partner has sealed nothing (server) */
  withdraw(): Promise<void>;
  /** default: every revealed step */
  markWatched(steps?: number[]): Promise<void>;
}

export interface ModuleSessions {
  /** partner sealed something I have not */
  forMe: PartySession[];
  /** I sealed something the partner has not, and nothing is for me */
  mineWaiting: PartySession[];
  /** a reveal is ready that I have not watched */
  toReveal: PartySession[];
  /** collecting, I can act, in none of the lists above */
  resumable: PartySession[];
  /** finished, newest first, at most 20 */
  recent: PartySession[];
  /** count used by canBank */
  banked: number;
  /** banked < MAX_BANKED */
  canBank: boolean;
}

export interface PartyWaiting {
  /** forMe + toReveal sessions, each session counted once */
  total: number;
  byModule: Record<ModuleId, { forMe: number; toReveal: number; mineWaiting: number }>;
  /** forMe and toReveal, oldest first */
  sessions: PartySession[];
}

export interface Buckets { forMe: boolean; mineWaiting: boolean; toReveal: boolean; resumable: boolean; banked: boolean }

// ---- Sealed entries (spec 3.4) ---------------------------------------------------------------------------

export interface Sealed<A, P = never> {
  step: number;
  memberId: MemberId;
  /** null = skipped */
  answer: A | null;
  prediction?: P;
  /** at most NOTE_MAX code points */
  note?: string;
  sealedAt: ServerTime;
}

export interface SealedStep<A, P = never> {
  status: 'loading' | 'ready' | 'missing';
  mine?: Sealed<A, P>;
  /** defined only once revealed */
  partner?: Sealed<A, P>;
  partnerSealed: boolean;
  revealed: boolean;
  /** I have marked this step watched */
  watched: boolean;
  /** my entry: absent / applied locally only / confirmed by the server */
  delivery: 'none' | 'queued' | 'sent';
  /** mine exists, partner has not sealed, online, delivery 'sent' */
  canUnseal: boolean;
  seal(answer: A | null, extra?: { prediction?: P; note?: string }): Promise<void>;
  /** allowed until the partner seals this step (server) */
  unseal(): Promise<void>;
  markWatched(): Promise<void>;
}

export interface SealedAll<A, P = never> {
  /** every step I have sealed, ascending */
  mine: Sealed<A, P>[];
  /** revealed steps only, ascending */
  partner: Sealed<A, P>[];
  revealedSteps: number[];
  /** every step of the session is revealed */
  allRevealed: boolean;
}

export interface PartnerState {
  state: 'away' | 'here' | 'thinking' | 'sealed';
  /** call on option taps and typing; throttled inside */
  touch(): void;
}

// ---- Scoring (spec 3.5) ----------------------------------------------------------------------------------

export interface PairResult<A> {
  step: number;
  a: A | null;
  b: A | null;
  same: boolean;
  aKnewB?: boolean;
  bKnewA?: boolean;
}
export interface PairTally {
  answered: number;
  same: number;
  insight: { a: number; b: number };
  discoveries: number;
  biggestSplits: number[];
}

// ---- Finishing (spec 3.6) --------------------------------------------------------------------------------

export type RewardTier = 'none' | 'quick' | 'standard' | 'long';
export type Outcome =
  | { kind: 'shared' }
  | { kind: 'coop'; stars: 0 | 1 | 2 | 3; best?: boolean }
  /** 'house' = Barnacle won a solo game */
  | { kind: 'versus'; winner: MemberId | 'draw' | 'house' };

export interface Finishable { id: string; moduleId: ModuleId; launch?: PartyLaunch; quiet?: boolean }

export interface FinishInput<Sum = unknown> {
  tier: RewardTier;
  outcome: Outcome;
  summary?: Sum;
  /** who actually played (1 or 2 member ids) */
  participants: MemberId[];
  /** passed to platform stats */
  mode?: string;
  /** my increments; short keys, the kit namespaces by module */
  stats?: Record<string, number>;
  /** keep-max values */
  bests?: Record<string, number>;
  /** undefined = automatic moments only; null = nothing */
  feed?: { text: string; link?: DeepLink } | null;
  keepsake?: NewKeepsake;
  /** one line returned to Moonpath, at most 80 characters */
  summaryLine?: string;
}
export interface FinishResult { shells: number; pearls: number; bondXp: number; capped: boolean; returnTo?: DeepLink }

export interface HandoffResult { moduleId: ModuleId; summaryLine: string; outcome: Outcome; at: ServerTime }

export interface PartyStats {
  me: Record<string, number>;
  partner: Record<string, number>;
  /** across the two members */
  sum: Record<string, number>;
  max: Record<string, number>;
  /** pair bests (max of both members' bests) */
  best: Record<string, number>;
}

/** party-play-kit.finishes/<targetId> (spec 5.3). */
export interface FinishDoc {
  moduleId: string;
  /** true when the target is a play-kit session */
  session?: true;
  /** anchor: first finisher's local day and time */
  day: string;
  at: number;
  /** shared Pearls actually granted */
  pearls?: { pair?: 1; coop?: 1 };
  members: Record<string, { shells: number; bondXp: number; capped: boolean }>;
  /** the keepsake of this play has been saved once; taking it off the shelf must not bring it back */
  kept?: true;
}

/** party-play-kit.stats/<moduleId | '_party'> (spec 5.6). */
export interface StatsDoc {
  n?: Record<string, Record<string, number>>;
  b?: Record<string, Record<string, number>>;
  decks?: Record<string, Record<string, true>>;
  /** `_party` only: games whose "tried it for the first time" line has been posted, for good */
  tried?: Record<string, true>;
}

// ---- Catalog (spec 3.8) ----------------------------------------------------------------------------------

export interface PartyGame {
  id: ModuleId;
  title: string;
  pitch: string;
  glyph: string;
  family: 'talk' | 'quiz' | 'bluff' | 'create' | 'coop' | 'story' | 'out-and-about';
  minutes: [number, number];
  paces: Pace[];
  best: 'together' | 'apart' | 'both';
  /** the sixty-second door */
  quick?: { label: string; mode: string; rounds: number };
  /** can run as a Moonpath stage */
  embed?: { modes: string[]; defaultRounds: number };
  solo: boolean;
  priority: 1 | 2 | 3;
}

// ---- Keepsakes, story queue, stamps (spec 3.9) -----------------------------------------------------------

export type KeepsakeKind = 'doodle' | 'book' | 'reading' | 'collage' | 'ending' | 'title' | 'glyph'
  | 'discovery' | 'night' | 'card';
export interface Keepsake {
  id: string;
  moduleId: ModuleId;
  kind: KeepsakeKind;
  title: string;
  createdAt: ServerTime;
  by: MemberId[];
  /** drawing: encoded, at most 2 KB */
  preview: { text?: string; drawing?: string; blobId?: string; glyph?: string };
  link: DeepLink;
  hearts?: Record<MemberId, true>;
}
export type NewKeepsake = Omit<Keepsake, 'id' | 'createdAt' | 'hearts'>;

export interface StoryOwed {
  id: string;
  text: string;
  owedBy?: MemberId;
  moduleId: ModuleId;
  createdAt: ServerTime;
  toldAt?: ServerTime;
}
export interface StoryQueue {
  /** untold first (oldest first), then told (newest first) */
  items: StoryOwed[];
  add(text: string, from: { moduleId: ModuleId; owedBy?: MemberId }): Promise<void>;
  markTold(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export type Stamp = 'funniest' | 'sweetest' | 'unhinged';
export interface StampGiven { to: MemberId; stamp: Stamp; label: string; moduleId: ModuleId; at: ServerTime }
/** party-play-kit.stamps/<roundKey>.<fromMemberId> (spec 5.5). */
export interface StampDoc extends StampGiven { from: MemberId }

// ---- Barnacle (spec 3.10) --------------------------------------------------------------------------------

export type LineKind = 'welcome' | 'waiting' | 'twin' | 'split' | 'discovery' | 'deck-done' | 'skip' | 'solo-win'
  | 'solo-loss';
export interface Seeded { next(): number; int(min: number, max: number): number }

// ---- Kit-internal documents -------------------------------------------------------------------------------

/** entries/<sid>.all.<member> */
export interface PackDoc { entries: Sealed<unknown, unknown>[] }
/** entries/<sid>.draft.<member>. Each entry is boxed in a one-item array so a skipped answer (null) survives a merge patch. */
export interface DraftDoc { e: Record<string, [Sealed<unknown, unknown>]> }
/** outbox/<day>.<member> */
export interface OutboxDoc { sent: Record<string, { kind: string; at: number }> }
export type NoticeKind = 'turn' | 'waiting' | 'reveal' | 'invite';
