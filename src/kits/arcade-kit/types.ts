// Every public type of the Arcade Kit (spec section 3). No runtime code, no platform imports beyond types.
import type { ReactNode } from 'react';
import type { Member } from '@/core/sdk';

// ---------------------------------------------------------------- 3.1 catalog
export type MemberId = string;

export type ArcadeGameId =
  | 'arcade-tidestack' | 'arcade-seaglass-voyage' | 'arcade-seaglass-duel' | 'arcade-raftwright'
  | 'arcade-urchin-hunt' | 'arcade-sand-sketches' | 'arcade-memory-mosaic' | 'arcade-hold-paws'
  | 'arcade-tide-tables' | 'arcade-tidepool-drop' | 'arcade-bubble-reef' | 'arcade-splash-duels'
  | 'arcade-glass-jars' | 'arcade-clam-clatter' | 'arcade-pearl-volley' | 'arcade-pup-parade'
  | 'arcade-cairn';

export type PlayModel =
  | 'solo' | 'async-duel' | 'async-turns' | 'async-coop' | 'live-versus' | 'live-coop' | 'same-phone';

export interface ScoreSpec {
  unit: 'points' | 'ms' | 'moves' | 'meters' | 'rows' | 'stones';
  better: 'higher' | 'lower';
  /** Overrides the default unit words: ['pour', 'pours']. */
  unitLabel?: readonly [singular: string, plural: string];
}

export interface VariantMeta {
  id: string;
  title: string;
  score: ScoreSpec;
  /** Shown as "about 2 min"; display only. */
  approxSeconds: number;
  daily: boolean;
  duel: boolean;
  ghost: boolean;
  /** Gentle and great scores, used only by the daily pair score. */
  par: { floor: number; target: number };
}

/** One emoji, the same one the feature manifest uses. */
export type GameIconId = string;

export interface ArcadeGameMeta {
  id: ArcadeGameId; title: string; genre: string; pitch: string; icon: GameIconId;
  models: PlayModel[]; variants: VariantMeta[];
}

// ---------------------------------------------------------------- 3.2 seeds
/** uint32 */
export type Seed = number;

// ---------------------------------------------------------------- 3.3 comfort
export type ComfortLevel = 'calm' | 'rolling' | 'choppy';

// ---------------------------------------------------------------- 3.5 runs
export type RunContext =
  | { kind: 'free' }
  | { kind: 'daily'; raftDay: string }
  | { kind: 'challenge'; challengeId: string };

export interface GhostBlob {
  v: 1; seed: Seed; rulesVersion: number; score: number;
  /** base64url, no padding; decoded size at most 8192 bytes. */
  inputs: string;
}

export interface RunResult {
  gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  /** Integer, 0 .. 2_147_483_647. */
  score: number;
  /** Active play time, pauses excluded. */
  durationMs: number;
  /** The level the run STARTED with. */
  comfort: ComfortLevel;
  context: RunContext;
  /** At most 6 keys, values at most 24 chars. */
  detail?: Record<string, number | string>;
  ghost?: GhostBlob;
  /** newId() made when the run starts; the same id submitted twice counts once. */
  runId?: string;
}

export type ArcadeMoment =
  | 'run.first-of-day' | 'run.personal-best' | 'daily.done' | 'daily.both'
  | 'challenge.both-played' | 'versus.played' | 'coop.win' | 'coop.milestone' | 'gift.solved';

export interface RewardGrant { moment: ArcadeMoment; shells: number; pearls: number; xp: number; }

export interface RunOutcome {
  personalBest: boolean;
  raftBest: boolean;
  previousBest?: number;
  /** My personal grants from this run, after daily caps. */
  rewards: RewardGrant[];
  /** Snapshot; keep reading useChallenge for live updates. */
  challenge?: ChallengeView;
  daily?: DailyView;
  /** 'free' when the context could not be honoured. */
  countedAs: 'free' | 'daily' | 'challenge';
}

export interface BestEntry { memberId: MemberId; score: number; at: number; comfort: ComfortLevel; }

export interface Rivalry { myWins: number; partnerWins: number; ties: number; coopWins: number; }

export interface RunDraft { elapsedMs: number; blob: string; savedAt: number; }

// ---------------------------------------------------------------- 3.6 sealed pairs
export interface SealedPair<T> {
  mine?: T;
  /** Undefined until the pair is open, and when their side is void. */
  theirs?: T;
  /** The partner has written (value or void). */
  theirsIn: boolean;
  /** Both sides exist and are readable. */
  open: boolean;
  /** Write-once; throws SealedPairError('already-put'). */
  put(value: T): Promise<void>;
  /** Writes my void if I have no value. */
  forceOpen(): Promise<void>;
}

// ---------------------------------------------------------------- 3.7 challenges
export type ChallengeStyle = 'blind' | 'chase';
export type ChallengeStatus = 'open' | 'revealed' | 'drifted';
export type CloseReason = 'expired' | 'version' | 'withdrawn';

export interface ChallengeEntry {
  score: number; durationMs: number; comfort: ComfortLevel; at: number;
  /** Daily entries only: submitted while the dipper's own day was still that Raft day. */
  onDay?: boolean;
}

export interface ChallengeInput {
  gameId: ArcadeGameId; variantId: string; seed?: Seed; rulesVersion: number;
  style: ChallengeStyle;
  /** Trimmed, at most 80 chars. */
  note?: string;
  first?: { score: number; durationMs: number; comfort: ComfortLevel; ghost?: GhostBlob };
}

export interface ChallengeView {
  id: string; gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  style: ChallengeStyle; status: ChallengeStatus; closeReason?: CloseReason;
  createdBy: MemberId; createdAt: number;
  /** createdAt + 259_200_000 */
  expiresAt: number;
  note?: string;
  /** My role; the setter is createdBy. */
  role: 'setter' | 'answerer';
  /** My best entry so far. */
  mine?: ChallengeEntry;
  /** Hidden while sealed. */
  theirs?: ChallengeEntry;
  theirsIn: boolean;
  /** Only when status is 'revealed'. */
  winner?: MemberId | 'tie';
  /** Mine; 0 once closed. */
  attemptsLeft: number;
  /** Open, attemptsLeft > 0, pace exists if I chase. */
  canPlay: boolean;
  /** I have watched the reveal or drift notice. */
  seen: boolean;
  /** Written at reveal, same for both. */
  payout?: { shellsEach: number; pearls: number; xp: number };
}

// ---------------------------------------------------------------- 3.8 daily
export interface DailyView {
  raftDay: string; gameId: ArcadeGameId; variantId: string; seed: Seed;
  /** Version of the first entry of the day; 0 until someone has dipped. */
  rulesVersion: number;
  mine?: ChallengeEntry; theirs?: ChallengeEntry; theirsIn: boolean;
  revealed: boolean;
  /** 0-100, only when both really dipped. */
  pairScore?: number;
  /** The day is over on this phone. */
  closed: boolean;
  /** Today, I have not dipped, the game is installed. */
  canPlay: boolean;
  /** The two entries are for different picks (build skew). */
  split?: boolean;
  /** Both dipped, on different rules versions: show both results, name nobody as ahead. */
  mixedRules?: boolean;
  /** Both results are in and I have not opened them yet. For the last three days only; older days never say so. */
  unopened?: boolean;
}

export type PairBand = 'ripple' | 'swell' | 'wave' | 'spring-tide';
export interface ShorelineDay { raftDay: string; gameId: ArcadeGameId; pairScore?: number; }

// ---------------------------------------------------------------- 3.4 launch
export type ArcadeLaunch = { clear(): void } & (
  | { kind: 'lobby' }
  | { kind: 'mode'; modeId: string }
  | { kind: 'match'; matchId: string }
  | { kind: 'daily'; daily: DailyView; state: 'play' | 'done' | 'other-game' | 'past' }
  | { kind: 'challenge'; challenge?: ChallengeView;
      state: 'loading' | 'play' | 'waiting-for-pace' | 'done' | 'closed' | 'update-needed' | 'not-found' }
);

// ---------------------------------------------------------------- 3.10 Kelp Tug
export interface KelpTugWeek {
  /** day.weekKey(), 'YYYY-Www' */
  week: string;
  myKnots: number; partnerKnots: number; together: number;
  /** clamp(myKnots - partnerKnots, -7, 7); positive is toward me. */
  pull: number;
  togetherGoal: 7; togetherFull: boolean;
  captainLastWeek?: MemberId | 'tie';
}

export interface OutcomeInput {
  gameId: ArcadeGameId; kind: 'versus' | 'coop'; winner?: MemberId | 'tie';
  /** Match id, series id, board id: unique per finished contest. */
  key: string;
}

// ---------------------------------------------------------------- 3.12 live versus link
export type LinkStatus = 'idle' | 'waiting' | 'countdown' | 'playing' | 'partner-away' | 'ended';
export type Unsub = () => void;

export interface VersusLink<E, V> {
  status: LinkStatus;
  awayReason?: 'silent' | 'left' | 'round-void';
  /** Seed of the current round. */
  seed: Seed;
  /** Shared-clock time of 'go'. */
  startAt?: number;
  /** now() from the SDK. */
  sharedNow(): number;
  setReady(ready: boolean): void;
  /** Reliable, ordered, exactly once per round. */
  send(event: E): void;
  onEvent(cb: (event: E) => void): Unsub;
  /** Throttled to one message per 333 ms, latest wins. */
  publishView(view: V): void;
  partnerView?: V;
  /** Set as soon as the partner finishes the round. */
  partnerResult?: { score: number; survived: boolean };
  finishRound(mine: { score: number; survived: boolean }): void;
  rounds: Array<{ winner?: MemberId | 'tie'; void?: boolean }>;
  series: { myWins: number; partnerWins: number; need: number; winner?: MemberId | 'tie' };
  rematch(): void;
  /** Step out. Mid-round this voids the round; a series with finished rounds stays open for 12 hours. */
  leave(): void;
  /** True after "Continue solo": the board keeps going as a free run and finishRound() submits it as one. */
  solo?: boolean;
}

export interface VersusLinkOpts {
  gameId: ArcadeGameId; variantId: string; bestOf?: 1 | 3 | 5; rulesVersion?: number;
  /**
   * false: a round that floats free, or is finished alone, leaves no run behind and none is offered. For a live round
   * that is not a whole run of `variantId`. Default true. Optional addition.
   */
  soloRuns?: boolean;
}

// ---------------------------------------------------------------- 3.14 components
export interface ModeCard {
  id: string; title: string; blurb: string; model: PlayModel;
  /** Shows "Best 12,400 · Jo 11,900" on the card. */
  variantId?: string;
  /** Short tag: 'New', 'Your turn'. */
  badge?: string;
  /** PartnerGate until paired (default: true for every model except 'solo'). */
  needsPartner?: boolean;
  /** Presence dot; if the partner is away a sheet offers a nudge and a solo mode. */
  needsPartnerOnline?: boolean;
  /** The card stays visible, greyed, with this line. */
  disabledReason?: string;
  onSelect: () => void;
}

export interface HowToStep { title: string; body: string; art?: ReactNode; }

export interface ArcadeLobbyProps {
  gameId: ArcadeGameId;
  modes: ModeCard[];
  hero?: ReactNode;
  extras?: ReactNode;
  howTo?: HowToStep[];
  describeComfort?: (level: ComfortLevel) => string[];
}

export interface ArcadeShellProps {
  gameId: ArcadeGameId;
  hud: ReactNode;
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
  onQuit: () => void;
  howTo: HowToStep[];
  settings?: ReactNode;
  /** Default false. */
  wakeLock?: boolean;
  context?: RunContext;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  link?: VersusLink<any, any>;
  /** Default false. */
  resumeCountdown?: boolean;
  /** The board saves itself: leaving asks nothing, and a comfort change applies at once. Default false. Optional addition. */
  saved?: boolean;
  /** "Dip again" row of the pause sheet (free runs only). Optional addition to the spec. */
  onRestart?: () => void;
  /**
   * Live rounds: called after the kit has voided the round. Default: the board simply resumes as a free run. Not called
   * when my own board was already done: the link then goes to 'ended' and the score is kept as a free run.
   */
  onContinueSolo?: () => void;
  /** Live rounds: called after the kit has put the series away. Default: onQuit. */
  onSaveForLater?: () => void;
  children?: ReactNode;
}

export interface HudProps {
  score?: number;
  best?: number;
  timerMs?: number;
  timerMode?: 'up' | 'down';
  moves?: number;
  objective?: ReactNode;
  spec?: ScoreSpec;
}

export interface ResultsScreenProps {
  result: RunResult;
  outcome: RunOutcome | undefined;
  onRetry: () => void;
  onExit: () => void;
  /** Default true. */
  canChallenge?: boolean;
  extra?: ReactNode;
}

export interface ResultCardProps {
  gameId: ArcadeGameId;
  variantId: string;
  score?: number;
  detail?: Record<string, number | string>;
  outcome?: RunOutcome;
  sealed?: boolean;
  who?: MemberId;
}

export interface ChallengeButtonProps {
  gameId: ArcadeGameId;
  variantId: string;
  rulesVersion: number;
  seed?: Seed;
  fromRun?: RunResult;
  onCreated?: (view: ChallengeView) => void;
  onPlayNow?: (view: ChallengeView) => void;
}

export interface ChallengeBannerProps { view: ChallengeView; }
export interface ChallengeRevealProps { view: ChallengeView; onDone: () => void; }
export interface OpenChallengesListProps { gameId?: ArcadeGameId; }
export interface LaunchNoticeProps {
  launch: ArcadeLaunch;
  onBack: () => void;
  onFreeRun?: (seed?: Seed) => void;
}
export interface ComfortPickerProps { gameId: ArcadeGameId; describe: (level: ComfortLevel) => string[]; }
export interface LiveLobbyProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  link: VersusLink<any, any>;
  onSolo?: () => void;
  /** What the game calls its live mode. Default: the variant's title. Optional addition. */
  subtitle?: string;
}
export interface PartnerPaneProps { status: LinkStatus; label?: string; children?: ReactNode; }
export interface SeriesScoreProps {
  rounds: Array<{ winner?: MemberId | 'tie'; void?: boolean }>;
  me: Member;
  partner: Member;
}
export interface SplitScreenProps { top: ReactNode; bottom: ReactNode; divider?: ReactNode; }
export interface HoldingYourSpotProps {
  status: LinkStatus;
  awayReason?: 'silent' | 'left' | 'round-void';
  /** Default 45 000. */
  graceMs?: number;
  /** My own board is done, so there is nothing to continue: the second button counts my score as a run of my own. */
  finished?: boolean;
  /** false: a finished score cannot be counted as a run, so that button is left out. Default true. */
  soloRuns?: boolean;
  onKeepWaiting: () => void;
  onContinueSolo: () => void;
  onSaveForLater: () => void;
}
export interface GhostBadgeProps { who: MemberId; score: number; spec?: ScoreSpec; }
export interface KelpRopeProps { week: KelpTugWeek; compact?: boolean; animateKnot?: 'mine' | 'theirs'; }
export interface GameIconProps { gameId: ArcadeGameId; size?: number; }

export interface InputEvent { step: number; code: number; }
export interface InputLog {
  push(step: number, code: number): void;
  /** Undefined when the log is larger than 8 KB. */
  toGhost(meta: { seed: Seed; rulesVersion: number; score: number }): GhostBlob | undefined;
}
export interface GhostCursor { take(step: number): number[]; done(): boolean; lastStep: number; }
