// Every exported type of the Table Engine, and the shapes of the documents it stores (spec sections 3 and 5).
// Pure: no React, no SDK at run time. The few run-time values here (errors, HIDDEN, otherSeat) are safe in workers.
import type { OtterLook } from '@/core/sdk';

export type MemberId = string;
export type ModuleId = string;
/** Epoch milliseconds from the server-synchronised clock. */
export type ServerTime = number;

// ---- seats, outcomes, events -------------------------------------------------------------------------------

export type Seat = 0 | 1;
export const otherSeat = (s: Seat): Seat => (s === 0 ? 1 : 0);
export type ToMove = Seat | 'both' | null;

export type Outcome =
  | { kind: 'win'; winner: Seat; reason: string; margin?: number; value?: number }
  | { kind: 'draw'; reason: string }
  /** Duet presets: 0 = target missed, 3 = top tier. */
  | { kind: 'together'; reason: string; tier: 0 | 1 | 2 | 3; score?: number };

/** One animation and log unit. */
export interface TableEvent {
  /** Event type, e.g. 'drop', 'flip', 'roll', 'draw'. */
  t: string;
  /** Whose action it was. */
  seat?: Seat;
  /** Visible only to `seat`; the kit strips it for everyone else in games that define `viewFor`. */
  secret?: unknown;
  [k: string]: unknown;
}

export interface Applied<S, E> {
  state: S;
  events: E[];
}

/** Thrown by `TableGame.apply` for a move the rules refuse. `reason` is a friendly sentence. */
export class IllegalMoveError extends Error {
  reason: string;
  constructor(reason: string) {
    super(reason);
    this.name = 'IllegalMoveError';
    this.reason = reason;
  }
}

/** Stands in for a hidden card, die or cell inside a view. */
export const HIDDEN = -1;

/** A masked value. `T` is a phantom type: it only documents what is inside. */
export type Sealed<T> = { $sealed: string };

/** Randomness as data: lives inside the game state and moves forward with every draw. */
export interface SeedCursor {
  seed: string;
  n: number;
}

// ---- the contract every game implements --------------------------------------------------------------------

export interface HeadStart {
  forSeat: Seat;
  optionId: string;
}

export interface SetupContext {
  firstSeat: Seat;
  headStart?: HeadStart;
}

export interface TableGame<S, M, E extends TableEvent = TableEvent, O = Record<string, unknown>> {
  /** Feature id, e.g. 'table-reversi'. */
  id: ModuleId;
  /** Bump whenever S, M or the meaning of a rule changes. */
  version: number;
  setup(rules: O, seed: SeedCursor, ctx: SetupContext): S;
  toMove(s: S): ToMove;
  legalMoves(s: S, seat: Seat): M[];
  /** Pure; throws IllegalMoveError. */
  apply(s: S, m: M, seat: Seat): Applied<S, E>;
  outcome(s: S): Outcome | null;
  /** Public running score by seat. */
  scores?(s: S): [number, number];
  /** Present exactly in hidden-information games. */
  viewFor?(s: S, seat: Seat | 'spectator'): S;
  /** Custom event masking (null drops the event). The default strips `secret`. */
  eventFor?(e: E, viewer: Seat | 'spectator'): E | null;
  /** Does this move show anything new? Judged on the state BEFORE the move. Such moves cannot be undone. */
  reveals?(s: S, m: M): boolean;
  /** The single compulsory move, if there is exactly one and it involves no choice. */
  forced?(s: S, seat: Seat): M | null;
  explainIllegal?(s: S, attempt: unknown, seat: Seat): string | null;
  /** One line for the log and screen readers. */
  describe(e: E, names: [string, string]): string;
  /** Compact history; JSON by default. */
  encode?(m: M): string;
  decode?(t: string): M;
}

// ---- creating and listing matches --------------------------------------------------------------------------

export type TableMode = 'partner' | 'team' | 'solo' | 'tabletop';
export type BotLevel = 'ripple' | 'swell' | 'surge';

export interface NewMatchOptions<O> {
  mode: TableMode;
  rules: O;
  rulesName?: string;
  presetId?: string;
  /** Default 'loser-starts'; random when there is no earlier result. */
  first?: Seat | 'loser-starts' | 'random';
  botLevel?: BotLevel;
  headStart?: HeadStart;
  stake?: string;
  seriesId?: string;
  tags?: Record<string, string>;
}

export type TableErrorReason = 'unpaired' | 'offline' | 'unavailable' | 'setup' | 'conflict';

export class TableError extends Error {
  reason: TableErrorReason;
  constructor(reason: TableErrorReason, message?: string) {
    super(message ?? reason);
    this.name = 'TableError';
    this.reason = reason;
  }
}

/** An open request in a match. */
export interface Ask {
  kind: 'takeback' | 'draw';
  by: MemberId;
  at: ServerTime;
  /** Commit number the request is about. */
  n: number;
}

/** One row for lobbies and the hub. */
export interface MatchSummary {
  matchId: string;
  game: ModuleId;
  mode: 'partner' | 'team';
  status: 'active' | 'finished' | 'called-off';
  shelvedBy?: MemberId;
  myTurn: boolean;
  /** Who can act now. */
  awaiting: MemberId[];
  scores?: [number, number];
  outcome?: Outcome;
  rulesName?: string;
  presetId?: string;
  stake?: string;
  seriesId?: string;
  tags: Record<string, string>;
  startedAt: ServerTime;
  /** Time of the last commit; requests, shelving, seen markers and reactions do not touch it. */
  movedAt: ServerTime;
  finishedAt?: ServerTime;
  /** Active, not shelved, nothing for 14 days. */
  quiet: boolean;
  /** Number of the last commit. */
  commitNo: number;
  /** The open request, if any. */
  ask?: { kind: 'takeback' | 'draw'; by: MemberId };
  /** Tide level of a team match. */
  botLevel?: BotLevel;
}

// ---- sessions ----------------------------------------------------------------------------------------------

export interface SeatInfo {
  seat: Seat;
  who: MemberId | 'tide' | 'us';
  name: string;
  color: string;
  otter: OtterLook | null;
  isMe: boolean;
}

export type ReactionId = 'heart' | 'wow' | 'laugh' | 'clap' | 'ouch' | 'think' | 'cheeky' | 'otter';

export interface TurnRecord<M, E> {
  n: number;
  seat: Seat;
  by: MemberId | 'tide';
  /**
   * The move. In a hidden-information game that is still running this is null for the other seat's moves
   * (a raw move can carry a secret); use `events`, which are masked, for display.
   */
  move: M;
  events: E[];
  at: ServerTime;
  auto?: boolean;
  note?: string;
  reactions?: Record<MemberId, ReactionId>;
}

export type BotChooser<S, M> = (view: S, seat: Seat, level: BotLevel, seed: string) => Promise<M>;

/** "Shut the box!", "Five of a kind". */
export interface Feat {
  id: string;
  line: string;
  seat?: Seat;
  feed: boolean;
}

export type PlayFailReason = 'stale' | 'illegal' | 'offline' | 'not-your-turn' | 'shelved' | 'over' | 'busy';

export type PlayResult<E> =
  | { ok: true; commitNo: number; events: E[]; finished: boolean }
  | { ok: false; reason: PlayFailReason; message: string };

export interface FairSeal {
  /** Four sea words: a fingerprint of the seed for two people to compare. */
  words: string[];
  verify(): Promise<{ ok: boolean; commitsChecked: number; firstBad?: number }>;
  /** The unmasked state, only once the match is over. */
  finalState?: unknown;
}

export interface CatchUpRun<E> {
  key: string;
  /** Number of the first commit in here: the position before it is `stateAt(from - 1)`. */
  from: number;
  seat: Seat;
  by: MemberId | 'tide';
  events: E[];
  lines: string[];
  note?: string;
  /** Arrived while this session was already showing the match. */
  live: boolean;
  truncated: boolean;
}

export type NoticeKind = 'retracted' | 'granted' | 'forced' | 'stale' | 'offline' | 'declined' | 'shelved';

export interface TableNotice {
  key: string;
  kind: NoticeKind;
  text: string;
}

export interface TableSession<S, M, E> {
  phase: 'loading' | 'active' | 'over' | 'shelved' | 'missing' | 'error';
  /** Set when phase is 'error'. */
  errorKind?: 'version' | 'corrupt' | 'engine';
  matchId: string;
  game: ModuleId;
  mode: TableMode;
  rules: unknown;
  rulesName?: string;
  presetId?: string;
  stake?: string;
  headStart?: HeadStart;
  botLevel?: BotLevel;
  tags: Record<string, string>;
  seats: [SeatInfo, SeatInfo];
  /** team: the couple's seat; tabletop: the seat acting now. */
  me: Seat;
  /** Already masked for me; includes my own move while it is in flight, unless that move reveals something. */
  view: S;
  toMove: ToMove;
  myTurn: boolean;
  /** [] unless myTurn. */
  legal: M[];
  /** Number of the last commit. Never goes down: an undo leaves it where it is. */
  commitNo: number;
  scores?: [number, number];
  outcome: Outcome | null;
  /** Ended below the commit floor, no result. */
  calledOff: boolean;
  /** False once the connection is known to be gone; the first seconds of connecting still count as online. */
  online: boolean;
  /** One of my writes is in flight. */
  busy: boolean;

  /** What the other side did since I last looked; null when there is nothing new. */
  catchUp: CatchUpRun<E> | null;
  markSeen(): void;
  /** Animate once per key. */
  justPlayed: { key: string; by: 'me' | 'tide' | 'auto'; events: E[] } | null;

  play(m: M, extra?: { note?: string }): Promise<PlayResult<E>>;
  canUndo: 'free' | 'live' | 'ask' | 'no';
  undo(): Promise<boolean>;
  /** How many moves each seat has been given back in this match. Every session of this kit carries it; optional for hand-made ones. */
  takebacks?: [number, number];
  /** The open request, if any. */
  asking: { kind: 'takeback' | 'draw'; mine: boolean } | null;
  askTakeback(): Promise<void>;
  answerTakeback(grant: boolean): Promise<void>;
  canOfferDraw: boolean;
  offerDraw(): Promise<void>;
  answerDraw(accept: boolean): Promise<void>;
  resign(): Promise<void>;
  shelve(): Promise<void>;
  unshelve(): Promise<void>;
  react(commitNo: number, r: ReactionId | null): Promise<void>;
  /** Masked for me. */
  history(): Promise<TurnRecord<M, E>[]>;
  /** Masked for me. 0 is the starting position. */
  stateAt(commitNo: number): Promise<S>;
  /** `game.describe` with the seat names bound. */
  describe(e: E): string;
  partnerHere: boolean;
  ghost: M | null;
  sendGhost(m: M | null): void;
  notice: TableNotice | null;
  dismissNotice(): void;
  fair: FairSeal;
  /** Set once somebody has started the rematch of this match. */
  rematchId?: string;
  rematch(o?: Partial<NewMatchOptions<unknown>>): Promise<{ matchId: string }>;
}

export interface SessionOptions<S, M, E> {
  /** Needed for solo (and team) sessions. */
  bot?: BotChooser<S, M>;
  /** Notable moments of a finished game; gets the full final state and unmasked turns. */
  feats?(final: S, turns: TurnRecord<M, E>[]): Feat[];
}

export type SoloSession<S, M, E> = TableSession<S, M, E> & {
  restart(o: NewMatchOptions<unknown>): void;
  empty: boolean;
};

// ---- Our Rules, presets, comfort ---------------------------------------------------------------------------

export type RuleSpec<O> =
  | { key: keyof O & string; kind: 'toggle'; label: string; help: string; default: boolean }
  | {
      key: keyof O & string;
      kind: 'choice';
      label: string;
      help: string;
      default: string | number;
      options: { value: string | number; label: string }[];
    };

export type PresetKind = 'classic' | 'quick' | 'twist';

export interface RulePreset<O> {
  id: string;
  title: string;
  blurb: string;
  kind: PresetKind;
  rules: Partial<O>;
}

export interface HeadStartOption<O> {
  id: string;
  label: string;
  apply(rules: O): Partial<O>;
}

export interface Comfort {
  confirm: 'auto' | 'always' | 'never';
  drag: boolean;
  speed: 0.5 | 1 | 2 | 'off';
  autoForced: boolean;
  learnerHints: 'auto' | 'on' | 'off';
  leftHanded: boolean;
  pieceStyle: string;
  boardTheme: string;
  fourColourSuits: boolean;
  largeIndex: boolean;
  cardBack: string;
  diceSkin: string;
}

// ---- catalog, results, series ------------------------------------------------------------------------------

export interface CatalogEntry {
  id: ModuleId;
  title: string;
  blurb: string;
  family: 'board' | 'hands' | 'dice';
  flavour: 'skill' | 'luck' | 'mix' | 'bluff' | 'reflex';
  minutes: [number, number];
  asyncFit: 'A' | 'B' | 'C' | 'live';
  /** Reward tier. */
  weight: 1 | 2 | 3;
  /** Commits each partner must make before a match counts. */
  minCommitsEach: number;
  modes: TableMode[];
  /** The game defines `viewFor`. */
  hidden: boolean;
  /** Only presets the game ships. `weight` and `minCommitsEach` override the row: read them with `payFor`. */
  presets: { id: string; title: string; kind: PresetKind; weight?: 1 | 2 | 3; minCommitsEach?: number; blurb?: string }[];
  /** Which score is the better one. Default 'high'. */
  best?: 'high' | 'low';
}

export interface ResultRecord {
  matchId: string;
  game: ModuleId;
  mode: 'partner' | 'team';
  finishedAt: ServerTime;
  outcome: Outcome;
  seats: [MemberId | 'tide', MemberId | 'tide'];
  firstSeat: Seat;
  scores?: [number, number];
  commits: number;
  presetId?: string;
  rulesName?: string;
  headStart?: HeadStart;
  feats: string[];
  tags: Record<string, string>;
  /** The commit floor was met; fixed when the record is written. */
  rewarded: boolean;
  weight: 1 | 2 | 3;
  stake?: string;
  seriesId?: string;
  /** Ended by "Call it" (never posted to the feed). */
  called?: boolean;
  /** First rewarded partner result of this game. */
  passport?: boolean;
  /** Lines of feed-worthy feats; set by the finishing phone. */
  featLines?: string[];
  featsDone?: boolean;
  /** Tide level of a team match. */
  botLevel?: BotLevel;
  /** Written by recordLiveResult: a real-time game, so no moves and no first seat. */
  live?: true;
  /** Each member's phone marks its own payout done. */
  settled?: Record<MemberId, ServerTime>;
}

export interface HeadToHead {
  played: number;
  wins: Record<MemberId, number>;
  draws: number;
  /** Newest first, at most 10. */
  form: (MemberId | 'draw')[];
  /** Wins by whoever moved first, wins by whoever moved second. */
  byFirstSeat: [number, number];
  /** Matches with a head start, counted apart. */
  headStart: { played: number; wins: Record<MemberId, number>; draws: number };
  /** The partner who is running away with it. */
  lopsided?: MemberId;
}

export interface Series {
  id: string;
  game: ModuleId | 'mixed';
  bestOf: 3 | 5 | 7;
  score: Record<MemberId, number>;
  matchIds: string[];
  winner?: MemberId;
}

export interface LuckReport {
  headline: string;
  lines: { label: string; values: [string, string]; expected?: string }[];
}

export interface BreakdownLine {
  label: string;
  values: [number | string, number | string];
  cards?: number[];
}

// ---- stored documents (spec section 5) ---------------------------------------------------------------------

export interface LastRun {
  seat: Seat;
  by: MemberId | 'tide';
  from: number;
  to: number;
  at: ServerTime;
  events: TableEvent[] | Sealed<TableEvent[]>;
  note?: string;
  truncated?: boolean;
  /** [commit number, events of that commit still in the run], so a phone can replay only what is new to it. */
  steps: [number, number][];
}

export interface BackSnapshot {
  from: number;
  to: number;
  by: MemberId;
  at: ServerTime;
  game: unknown;
  toMove: ToMove;
  turn: ToMove;
  lastRun: LastRun | null;
  liveBy: Record<MemberId, number>;
  scores?: [number, number];
  teamNext?: 0 | 1;
}

export interface TableMatchPayload {
  /** TableGame.version */
  v: number;
  mode: 'partner' | 'team';
  rules: Record<string, unknown>;
  rulesName?: string;
  presetId?: string;
  seed: string;
  firstSeat: Seat;
  /** Full engine state; sealed when the game has viewFor. */
  game: unknown;
  /** Number of the last commit; monotonic, never reused. */
  commitNo: number;
  /** Engine seat(s) to move. */
  toMove: ToMove;
  /** Commits each member made themselves. */
  liveBy: Record<MemberId, number>;
  lastRun: LastRun | null;
  back?: BackSnapshot;
  /** Highest commit number each member has watched. */
  seen: Record<MemberId, number>;
  ask?: Ask;
  drawAsked?: Record<MemberId, number>;
  oops?: Record<MemberId, number>;
  shelvedBy?: MemberId;
  scores?: [number, number];
  stake?: string;
  headStart?: HeadStart;
  botLevel?: BotLevel;
  us?: Seat;
  teamNext?: 0 | 1;
  seriesId?: string;
  tags?: Record<string, string>;
}

export interface EnvelopeResult {
  winner: 0 | 1 | 'draw' | 'both' | 'nobody';
  reason?: string;
  scores?: [number, number];
}

/** `<game>.matches/{matchId}`: a valid Match kit envelope with the table's own payload. */
export interface TableMatchDoc {
  v: 1;
  game: ModuleId;
  /** Stable seat order. */
  players: [MemberId, MemberId];
  /** Public one-liner only; the real state is table.game. */
  state: { line?: string };
  /** Which member(s) may act (index into players). */
  turn: ToMove;
  /** Equals table.commitNo. */
  moveCount: number;
  status: 'active' | 'finished' | 'abandoned';
  result: EnvelopeResult | null;
  config: Record<string, unknown>;
  seed: string;
  aiLevel: 'easy' | 'medium' | 'hard' | null;
  startedAt: number;
  startedBy: MemberId;
  updatedAt: number;
  finishedAt: number | null;
  lastMove: null;
  history: [];
  /** Root match id of the rematch chain. */
  seriesId: string;
  seriesGame: number;
  rematchId: string | null;
  table: TableMatchPayload;
}

/** `<game>.turns/{matchId}.{nnnn}` */
export interface TurnDoc {
  matchId: string;
  n: number;
  seat: Seat;
  by: MemberId | 'tide';
  move: string;
  at: ServerTime;
  auto?: true;
  note?: string;
  reactions?: Record<MemberId, ReactionId>;
}

/** `<game>.solo/{memberId}.{slot}`: private to its author. */
export interface SoloDoc {
  v: number;
  rules: Record<string, unknown>;
  rulesName?: string;
  presetId?: string;
  headStart?: HeadStart;
  seed: string;
  mySeat: Seat;
  firstSeat: Seat;
  game: unknown;
  /** Seat digit, then ':' (chosen) or '!' (played by the table), then the encoded move. */
  moves: string[];
  botLevel: BotLevel;
  over?: Outcome;
  /** Put away before it counted: no result. */
  calledOff?: true;
  /** The result has been looked at: the slot counts as empty. */
  ack?: true;
  updatedAt: ServerTime;
}

/** `table-core-kit.index/{matchId}` */
export interface IndexDoc {
  game: ModuleId;
  mode: 'partner' | 'team';
  players: [MemberId, MemberId];
  awaiting: MemberId[];
  status: 'active' | 'finished' | 'abandoned';
  shelvedBy?: MemberId;
  scores?: [number, number];
  outcome?: Outcome;
  rulesName?: string;
  presetId?: string;
  stake?: string;
  seriesId?: string;
  tags?: Record<string, string>;
  startedAt: ServerTime;
  movedAt: ServerTime;
  finishedAt?: ServerTime;
  keptAt?: ServerTime;
  commitNo: number;
  ask?: { kind: 'takeback' | 'draw'; by: MemberId };
  botLevel?: BotLevel;
  /** Inbox upkeep the writer still has to do. Gone once it is done; its phone catches up on the next visit otherwise. */
  chores?: Chores;
}

/** 'drop-…' withdraws an item, the others send one. */
export type Chore = 'drop-ask' | 'drop-turn' | 'turn' | 'over' | 'ask';

export interface Chores {
  by: MemberId;
  /** The commit they belong to, and when they were noted: together they name one write. */
  n: number;
  at: ServerTime;
  do: Chore[];
}

/** `table-core-kit.rules/{game}` */
export interface OurRulesDoc {
  rules: Record<string, unknown>;
  name?: string;
  presetId?: string;
  updatedBy: MemberId;
  updatedAt: ServerTime;
}

/** `table-core-kit.solo-day/{memberId}`: private. */
export interface SoloDayDoc {
  day: string;
  n: number;
}

export interface TableCaps {
  partner: boolean;
  solo: boolean;
  team: boolean;
  tabletop: boolean;
  notes: boolean;
  reactions: boolean;
  headStart: boolean;
  ghost: boolean;
  oops: boolean;
  series: boolean;
  verify: boolean;
}
