// Every exported type of the Cove Engine. Dependents compile against this file; keep names and shapes stable.
import type { ReactNode } from 'react';
import type { LocalDay, MemberId, OtterStage, ServerTime, SkyIcon } from '@/kits/pet-otter-kit';

export type { LocalDay, MemberId, OtterStage, ServerTime, SkyIcon };

/** A feature or kit id, e.g. 'pet-calm'. */
export type ModuleId = string;
/** A string produced by link() from '@/core/nav', e.g. '/f/pet-calm?tool=breath'. */
export type DeepLink = string;

// ---- care log ----------------------------------------------------------------------------------------------

export type CareKind =
  | 'goal' | 'checkin' | 'reflection' | 'gratitude' | 'reframe'
  | 'breath' | 'grounding' | 'release' | 'movement' | 'sound'
  | 'focus' | 'rest' | 'winddown' | 'kindness' | 'ritual';
/** just me / the partner sees a wordless glint / the partner sees the entry */
export type ShareLevel = 'me' | 'sky' | 'full';
export type ShareCategory = 'goals' | 'checkin' | 'journal' | 'calm' | 'rituals' | 'rest';

export interface CareEntry {
  id: string;
  by: MemberId;
  kind: CareKind;
  source: ModuleId;
  /** care item id, exercise id, page id */
  refId?: string;
  /** stored at 'full' and at 'me' (private doc); never at 'sky' */
  label?: string;
  at: ServerTime;
  day: LocalDay;
  minutes?: number;
  tiny?: boolean;
  together?: boolean;
  warmth: number;
  share: ShareLevel;
  /** side-by-side: the partner entry this one adds a paw to */
  confirms?: string;
  /** the day of that entry, when it is not this entry's own: a paw added after midnight still belongs to yesterday */
  confirmsDay?: LocalDay;
}

export interface CareResult {
  entry: CareEntry;
  /** what this entry was worth */
  warmthGained: number;
  /** bank after the entry, 0..90 */
  warmthNow: number;
  /** Warmth beyond the bank, turned into Tide Pool sparkle */
  overflow: number;
  /** totals for this call, all sources: what is left of today's caps allows them. CareToast corrects itself if the receipt differs */
  shells: number;
  pearls: number;
  bondXp: number;
  firstOfDay: boolean;
  pearlHalf: 'none' | 'set' | 'completed';
  /** drops: 0 or 1 added by this entry */
  tidePool: { drops: number; level: number; tierReached?: 1 | 2 | 3 };
  stageUp?: OtterStage;
  /** ripple ids completed by this entry ([] until ripples ship) */
  ripplesDone: string[];
  cheer?: { from: MemberId; text: string };
  /** own phone only; drives the "soft day" line in the toast */
  gentle: boolean;
  undoUntil: ServerTime;
}

export interface LogCareInput {
  kind: CareKind;
  source: ModuleId;
  refId?: string;
  label?: string;
  minutes?: number;
  tiny?: boolean;
  together?: boolean;
  share?: ShareLevel;
}

export interface CareToastProps {
  result: CareResult;
  /** default 6000; pauses while touched */
  durationMs?: number;
  onDone?(): void;
  onUndo?(undone: boolean): void;
}

// ---- care items and Today ------------------------------------------------------------------------------------

export type CareItemMode = 'mine' | 'mine-flagged' | 'parallel' | 'either' | 'side-by-side';

export interface Schedule {
  kind: 'daily' | 'weekdays' | 'times-per-week' | 'every-n-days' | 'once' | 'anytime';
  /** 0 = Sunday .. 6 = Saturday */
  weekdays?: number[];
  /** 1..7 */
  times?: number;
  /** 2..30 */
  n?: number;
  date?: LocalDay;
  part?: 'morning' | 'afternoon' | 'evening' | 'any';
  /** 1..12, default 1 */
  perDay?: number;
}

/** From the first quiet day up to, not including, the first day back. */
export interface PauseSpan { from: LocalDay; until: LocalDay }

export interface CareItem {
  id: string;
  owner: MemberId | 'raft';
  mode: CareItemMode;
  module: ModuleId;
  title: string;
  icon: string;
  tiny?: string;
  anchor?: string;
  kind: CareKind;
  schedule: Schedule;
  areaId?: string;
  launch?: DeepLink;
  share: ShareLevel;
  createdAt: ServerTime;
  pausedUntil?: LocalDay;
  /** the first day of the pause `pausedUntil` ends. Written by the kit; what a caller passes is ignored */
  pausedFrom?: LocalDay;
  /** earlier pauses, oldest first, at most 10 (`until` is the first day back). Written by the kit */
  pauses?: PauseSpan[];
  archivedAt?: ServerTime;
  /** raft-owned items: who has it on their list */
  acceptedBy?: MemberId[];
  /** parallel sizes, one per partner */
  per?: Record<MemberId, { tiny?: string; perDay?: number; pausedUntil?: LocalDay; pausedFrom?: LocalDay; pauses?: PauseSpan[]; doneOn?: LocalDay }>;
  /** ids this item had before a privacy change */
  prevIds?: string[];
  /** 'once' items: the day it was done (in 'parallel' mode: `per[member].doneOn`). Written by the kit, so it stays done after its history is out of reach */
  doneOn?: LocalDay;
}

export type CareItemInput = Omit<CareItem, 'id' | 'createdAt'> & { id?: string };
export interface CareItemFilter { owner?: MemberId | 'raft'; module?: ModuleId; includeArchived?: boolean }

export type Bead = { day: LocalDay; state: 'done' | 'tiny' | 'rest' | 'open' };

export interface TodayRow {
  item: CareItem;
  done: number;
  target: number;
  lane: 'me' | 'us';
  /** false for done rows and 'anytime' rows */
  due: boolean;
  /** present only when true (parallel / either) */
  partnerDone?: true;
  /** 'either' items: who ticked it */
  doneBy?: MemberId;
  /** side-by-side: the partner marked it, I can add my paw */
  awaitingMyPaw?: { entryId: string };
}

export interface TodayListProps {
  compact?: boolean;
  max?: number;
  showLanes?: boolean;
  /** row body tap; default: complete (or follow `launch`) */
  onOpen?(item: CareItem): void;
  /** default: the list shows its own CareToast */
  onResult?(r: CareResult): void;
  emptyAction?: { label: string; onPress(): void };
}

export interface RhythmStringProps { itemId: string; days?: number; size?: 'sm' | 'md'; showLabel?: boolean }

// ---- Warmth, tides, pools, ripples ---------------------------------------------------------------------------

export interface WarmthView {
  /** spendable Warmth, 0..90 */
  now: number;
  /** capacity (90) */
  bank: number;
  /** always false for the partner */
  gentleDay: boolean;
  /** 0 for the partner */
  gainedToday: number;
}
export interface TidesView { mine: number; together: number; todayMine: boolean }
export interface CoveTotals { tidesTogether: number; pearlsFromHalves: number; nightsRafted: number }
export interface PearlHalfView { waiting: 'mine' | 'theirs' | null; fresh: boolean }
export interface TidePoolView {
  week: string;
  level: number;
  tiers: [number, number, number];
  reached: 0 | 1 | 2 | 3;
  carried: number;
  /** 0..1 */
  sparkle: number;
  /** only when both chose "show our colors" */
  split?: { mine: number; theirs: number };
}
export interface TidePoolMeterProps { compact?: boolean; onPress?(): void }
export interface WarmthMeterProps { memberId?: MemberId; compact?: boolean }

export interface Ripple { id: string; lane: 'me' | 'you' | 'us'; title: string; hint?: DeepLink; done: boolean }
export type RippleEvent =
  | 'chirp-sent' | 'pocket-gift' | 'cheer-left' | 'note-left' | 'question-answered' | 'voyage-launched'
  | 'decor-placed';
export interface RippleTemplate {
  id: string;
  lane: 'me' | 'you' | 'us';
  title: string;
  module?: ModuleId;
  hint?: DeepLink;
  /** care: any of these kinds ('any' = every entry; 'tiny' = any tiny entry); refId narrows a care trigger */
  trigger: { care?: (CareKind | 'any' | 'tiny')[]; refId?: string; event?: RippleEvent };
}

// ---- rest, sharing, whereabouts ------------------------------------------------------------------------------

export type WishChip = 'listen' | 'cheer' | 'distract' | 'space' | 'hug-later' | 'one-thing' | 'nothing';
export interface WishChipDef { id: WishChip; label: string; partnerLine: string }
export interface LowTideView { on: boolean; until?: LocalDay; visibleToPartner: boolean; wish?: WishChip }
export interface LowTideOpts { on: boolean; until?: LocalDay; visibleToPartner?: boolean; wish?: WishChip }
export interface LowTideSheetProps { open: boolean; onClose(): void }
export interface SqueezeButtonProps { block?: boolean; onResult?(r: CareResult): void }
export interface ShareDialProps {
  value: ShareLevel;
  onChange(l: ShareLevel): void;
  category: ShareCategory;
  compact?: boolean;
  /** default all three */
  allow?: ShareLevel[];
  /** do not offer "Make this my usual": for modules that share piece by piece. Default false */
  hideUsual?: boolean;
}

export type Whereabouts =
  | { state: 'home' }
  /** `link`: where `useMyReturn` should lead once I am back. It stays on my phone and is never part of what is read. */
  | { state: 'voyage'; until: ServerTime; label: string; link?: DeepLink }
  | { state: 'resting' }
  | { state: 'asleep'; until?: ServerTime }
  | { state: 'sheltering' };

// ---- Raft Up -------------------------------------------------------------------------------------------------

export type RaftState = 'open' | 'kelp-solo' | 'anchored' | 'rafted';
export interface RaftUpView {
  state: RaftState;
  mine: boolean;
  bothHoldingNow: boolean;
  night: LocalDay;
  /** my evening has started */
  inWindow: boolean;
}
export interface RaftUpResult { state: RaftState; pearl: boolean }
export interface PawHoldProps {
  /** default 3000 */
  holdMs?: number;
  onComplete(res: RaftUpResult): void;
  /** pad diameter, default 132 */
  size?: number;
  disabled?: boolean;
}

// ---- scene, settings, places ---------------------------------------------------------------------------------

export interface CovePeekProps { variant: 'hero' | 'card'; onOpen?(): void }
export interface CoveSettings {
  hemisphere: 'north' | 'south';
  seasonsOn: boolean;
  /** effective: 'open' only when both votes are 'open' */
  pearlSpending: 'open' | 'ask-first';
  feedOptIn: Partial<Record<ShareCategory, boolean>>;
  /** effective: true only when both switched it on */
  showOurColors: boolean;
  quietCalls: boolean;
  /** my side of the two mutual settings */
  myPearlVote: 'open' | 'ask-first';
  myShowColors: boolean;
  /** 12..23, default 20; when Raft Up is offered */
  eveningHour: number;
  /** PawHold completes on a tap plus confirm */
  tapToHold: boolean;
}
export interface CovePlace { id: string; module: ModuleId; name: string; blurb: string; icon: string }
export type CoveErrorCode = 'not-yours' | 'done-for-today' | 'not-resting' | 'derived-state' | 'invalid';

// ---- stored document shapes (section 5.2 of the spec) --------------------------------------------------------

/**
 * items/<id>. Who has a shared item is kept per member in `seats`, over the list it was created with: two phones that
 * leave and join in the same moment then write different fields. Reading turns it back into `acceptedBy` / `archivedAt`.
 */
export interface ItemDoc extends CareItem {
  /** `away`: when this member put it away (not set when they only left). Away with nobody left means archived. */
  seats?: Record<MemberId, { in: boolean; away?: ServerTime }>;
}
/**
 * cards/<item id>: all my partner's phone ever holds of a personal goal I show them. The goal itself (its tiny version,
 * anchor, schedule, area, launch and pauses) is a private document at every share level.
 */
export interface ItemCard {
  owner: MemberId;
  title: string;
  icon: string;
  module: ModuleId;
  archivedAt?: ServerTime;
  prevIds?: string[];
}
/** care.<YYYY-MM>/<id> */
export interface CareDoc extends CareEntry {
  /** Warmth banked, overflow, Shells paid. `k`: the id the reward was paid under, when the entry has a new one since. */
  g: { w: number; o: number; s: number; k?: string };
}
/** days/<day>_<memberId> */
export interface DayMark {
  by: MemberId;
  day: LocalDay;
  /** live care entries that day; tide day when >= 1; drops = min(3, n) */
  n: number;
  first?: ServerTime;
  /** Pearl step for this member-day */
  p?: 'pending' | 'set' | 'completed' | 'spare';
}
/** members/<memberId> */
export interface MemberState {
  warmth: number;
  where?: { state: 'home' } | { state: 'voyage'; until: ServerTime; label: string };
  asleepUntil?: ServerTime;
  lowTide?: { on: boolean; since: LocalDay; until?: LocalDay; visible: boolean; wish?: WishChip };
  /** closed Low Tide periods, newest last, at most 12 */
  rests?: { from: LocalDay; to: LocalDay; visible?: boolean }[];
  /** only when shared */
  shelter?: { until: ServerTime; wish?: WishChip };
  sky?: { icon: SkyIcon; until: ServerTime };
  lastSpend?: { amount: number; reason: string; at: ServerTime };
}
/** mine/<memberId> (private) */
export interface MineState {
  gentle?: { day: LocalDay };
  /** when not shared */
  shelter?: { until: ServerTime; wish?: WishChip };
  shareDefaults?: Partial<Record<ShareCategory, ShareLevel>>;
  feedOptIn?: Partial<Record<ShareCategory, boolean>>;
  feedPosts?: { day: LocalDay; n: number };
  quietCalls?: boolean;
  eveningHour?: number;
  tapToHold?: boolean;
  ripples?: { day: LocalDay; done: string[]; trio?: boolean };
  seen?: { raftNight?: LocalDay };
  /** my latest voyage, until I have unpacked it */
  back?: { until: ServerTime; label: string; link?: DeepLink };
  /** reward keys of undone entries whose Shells still have to go back */
  owes?: Record<string, true>;
}
/** weeks/<weekKey> */
export interface WeekDoc {
  carried: number;
  sealedAt: ServerTime;
  sparkle: number;
  paid: { t1?: ServerTime; t2?: ServerTime; t3?: ServerTime };
}
/** raft/pearl */
export interface PearlDoc {
  waiting: { by: MemberId; day: LocalDay; at: ServerTime } | null;
  made: number;
  lastMadeDay?: LocalDay;
  stepped: Record<MemberId, LocalDay>;
  /** the latest completed pair, so a phone that stopped mid-settle can still pay it out */
  last?: { by: MemberId; day: LocalDay; sameDay: boolean; pairKey: string };
}
/** raft/settings */
export interface RaftSettings {
  hemisphere?: 'north' | 'south';
  seasonsOn?: boolean;
  /** effective 'ask-first' if any vote says so */
  pearlVotes?: Record<MemberId, 'open' | 'ask-first'>;
  /** effective only when every member is true */
  showColors?: Record<MemberId, boolean>;
}
/** nights/<nightKey> */
export interface NightDoc {
  night: LocalDay;
  holds: Record<MemberId, { at: ServerTime; live?: boolean }>;
  paid?: boolean;
}
/** cheers/<id> (later) */
export interface CheerDoc { itemId: string; from: MemberId; to: MemberId; text: string; at: ServerTime; shownAt?: ServerTime }

/** Channel traffic on `pet-cove-kit.paw`. */
export type PawMsg = { t: 'hold' } | { t: 'release' } | { t: 'done' };

export type PearlOutcome = 'set' | 'completed' | 'spare' | 'already';
export interface PearlStepResult { next: PearlDoc; outcome: PearlOutcome; sameDay: boolean; pairKey?: string }
export interface PoolInput { marks: { by: MemberId; n: number }[]; carried: number; restDays: number; paid: 0 | 1 | 2 | 3 }
export interface PoolResult { drops: number; level: number; tiers: [number, number, number]; reached: 0 | 1 | 2 | 3; carryOut: number }

export type { ReactNode };
