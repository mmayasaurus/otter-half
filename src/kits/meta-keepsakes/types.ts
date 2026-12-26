// The Logbook — public types (spec section 3) and stored document shapes (spec section 5).

export type MemberId = string;
/** An in-app path such as '/logbook/sets' or '/f/word-dive'. */
export type DeepLink = string;
/** One emoji, the same icon convention as feature manifests. */
export type IconSpec = string;
/** Local date label 'YYYY-MM-DD'. */
export type DayKey = string;

// ----- definitions -----------------------------------------------------------------------------------------

/** How a Raft Keystone reads a counter: everybody's together, the smaller of the two sides, or the best one. */
export type Combine = 'sum' | 'each' | 'best';
export type TierName = 'sandstone' | 'seaglass' | 'moonstone';
export type Tier = 0 | 1 | 2 | 3;
export type TierKey = '1' | '2' | '3';

export interface StatSource {
  stat: string;
  /** Raft scope only; default 'sum'. */
  combine?: Combine;
}
export interface MirrorSource {
  /** Two per-member counters: one partner does the first part, the other the second. */
  mirror: [roleA: string, roleB: string];
}

export interface KeystoneDef {
  /** '<moduleId>.<slug>', at most 48 characters. */
  id: string;
  moduleId: string;
  /** 3 to 28 characters. */
  title: string;
  /** 10 to 90 characters; says in plain words what counts. */
  blurb: string;
  icon: IconSpec;
  scope: 'raft' | 'member';
  source: StatSource | MirrorSource;
  tiers: readonly [number] | readonly [number, number] | readonly [number, number, number];
  /** A surprise: one tier, threshold at most 3. */
  hidden?: boolean;
  /** Typical units per week for a typical couple. */
  pace: number;
  /** Raft only; always true for mirror sources and for combine 'each'. */
  needsBoth?: boolean;
  /** For progress text: ['day', 'days']. */
  unit?: [one: string, many: string];
  /** Mirror only: ['sends a hello', 'answers it']. */
  roles?: [string, string];
  /** "Take me there"; default '/f/<moduleId>'. */
  link?: DeepLink;
}

export type Rarity = 'common' | 'uncommon' | 'rare';

export interface SetItem {
  /** '<setId>.<slug>', at most 60 characters. */
  id: string;
  name: string;
  icon: IconSpec;
  half?: 'left' | 'right';
  /** Required with `half`: the two halves of one whole share it. */
  pair?: string;
  /** Default 'common'. */
  rarity?: Rarity;
  /** One line shown once found, at most 90 characters. */
  note?: string;
}

export interface SetDef {
  /** '<moduleId>.<slug>'. */
  id: string;
  moduleId: string;
  title: string;
  /** 6 to 8. */
  items: SetItem[];
  /** Opaque item reference owned by the defining domain. */
  rewardRef?: string;
  /** Required with rewardRef: "a lantern for the dock". */
  rewardLabel?: string;
  blurb?: string;
  /** Where finds come from: "Found on trips to the Kelp Forest". */
  hint?: string;
  /** Where to go to find more. */
  link?: DeepLink;
  /** Within its module group; default 100. */
  order?: number;
}

export interface NumberDef {
  id: string;
  moduleId: string;
  label: string;
  icon: IconSpec;
  source: StatSource | { h2h: string };
  format?: 'count' | 'minutes' | 'days';
  order?: number;
}

/** Default export of a module's data-only `keepsakes.ts`. */
export interface KeepsakesManifest {
  keystones?: KeystoneDef[];
  sets?: SetDef[];
  numbers?: NumberDef[];
}

// ----- stats -----------------------------------------------------------------------------------------------

export interface StatValue {
  /** Raft-level bumps. */
  r: number;
  /** Per-member bumps. */
  m: Record<MemberId, number>;
  /** Per-member bests. */
  b: Record<MemberId, number>;
  /** Mark-backed stats only: distinct keys anyone has. */
  u?: number;
  /** Mark-backed stats only: distinct keys both partners have. */
  both?: number;
}
export type StatView = 'raft' | 'mine' | 'each' | 'best';

// ----- the keepsakes object --------------------------------------------------------------------------------

export interface CollectResult {
  item: SetItem;
  isNew: boolean;
  setComplete: boolean;
  /** A spare turned into this many Shells. */
  shellsInstead?: number;
  drawId: string;
  /** This seeded draw had already happened; nothing new was written. */
  repeat: boolean;
  /** A half waiting in the tide pool. */
  inPool: boolean;
  /** Id of its matching half when that one is already in the pool. */
  joinable?: string;
}

export type BuyHalfResult =
  | { ok: true; ledgerId?: string; undoUntil?: number }
  | { ok: false; reason: 'not-open' | 'already-found' | 'insufficient' | 'offline' };

export type CardPalette = 'sand' | 'kelp' | 'coral' | 'night' | 'pearl' | 'gold';

export interface KeepsakeCard {
  /** '^[a-z0-9-]+(\.[a-z0-9-]+)?$', e.g. 'tide-report' or 'rpg.chapter'. */
  kind: string;
  title: string;
  day: DayKey;
  /** 1 to 6 lines of at most 96 characters. */
  lines: string[];
  art: IconSpec;
  /** At most 4 KB of JSON. */
  data?: unknown;
  /** Stable key within the kind; default: day. */
  id?: string;
  /** Default 'meta-keepsakes'. */
  moduleId?: string;
  palette?: CardPalette;
  /** "Open the original". */
  link?: DeepLink;
  /** Who kept it; default me. Auto-saved milestones pass 'raft'. */
  by?: MemberId | 'raft';
}
export interface StoredCard extends KeepsakeCard {
  docId: string;
  at: number;
  pinned: boolean;
  tucked: boolean;
}

export interface KeepsakesApi {
  /** Draw one find from a set for me. Always new while there is anything new I can find. */
  collect(setId: string, o?: { seed?: string }): Promise<CollectResult>;
  /** Join two matching halves from the tide pool. */
  trade(itemId: string, forItemId: string): Promise<boolean>;
  /** Press a card into the Logbook. Returns its doc id; idempotent per (kind, id). */
  saveCard(card: KeepsakeCard): Promise<string>;
  /** Buy an open half for Shells. */
  buyHalf(itemId: string): Promise<BuyHalfResult>;
  /** Would a draw give this member (default: me) something new? */
  canFind(setId: string, memberId?: MemberId): boolean;
  /** The owning domain delivered the set's rewardRef. */
  ackSetReward(setId: string): Promise<void>;
  /** "We did something in this module." */
  tried(moduleId: string): void;
  /** false when three cards are already on the cover. */
  pinCard(docId: string, on: boolean): Promise<boolean>;
  tuckCard(docId: string, away: boolean): Promise<void>;
  /** Post my personal Keystone to the feed. */
  showPartner(keystoneId: string): Promise<void>;
}

// ----- views -----------------------------------------------------------------------------------------------

export interface KeystoneProgress {
  tier: Tier;
  progress: number;
  next?: number;
  def?: KeystoneDef;
  /** ms per tier, index 0 = tier 1. */
  raisedAt: (number | undefined)[];
  /** Mirror: progress and next count "each way" rounds. */
  eachWay?: boolean;
}

export interface KeystoneView {
  def: KeystoneDef;
  tier: Tier;
  progress: number;
  next?: number;
  /** progress / next, 1 when finished. */
  fraction: number;
  raisedAt: (number | undefined)[];
  eachWay: boolean;
  /** Hidden and not raised. */
  secret: boolean;
}

export interface SetView {
  /** Ids of kept items: found (whole sets) or found and joined (halves). */
  have: string[];
  total: number;
  complete: boolean;
  /** Halves found, not joined yet. */
  pool: string[];
  /** Halves I may find or buy from the other side. */
  open: string[];
  def?: SetDef;
  completedAt?: number;
}

export interface LogbookSummary {
  raised: number;
  setsComplete: number;
  cards: number;
  joinable: number;
  nearest?: KeystoneView;
  revealed: { keystones: boolean; sets: boolean };
}

export interface RuleIssue {
  rule: string;
  id: string;
  message: string;
  level: 'error' | 'warn';
}

// ----- errors ----------------------------------------------------------------------------------------------

export class UnknownSetError extends Error {
  constructor(setId: string) {
    super(`No collection is defined with the id "${setId}"`);
    this.name = 'UnknownSetError';
  }
}
export class UnknownItemError extends Error {
  constructor(itemId: string) {
    super(`No collection item is defined with the id "${itemId}"`);
    this.name = 'UnknownItemError';
  }
}
export class CardTooBigError extends Error {
  constructor(why: string) {
    super(`This keepsake card does not fit: ${why}`);
    this.name = 'CardTooBigError';
  }
}

// ----- stored documents (collections `meta-keepsakes.<name>`) -----------------------------------------------

type PerTier<T> = Partial<Record<TierKey, T>>;

/** keystones/<keystoneId> (shared) or keystones/<keystoneId>__<memberId> (private). Keys are only ever added. */
export interface KeystoneState {
  /** Snapshot, for definitions that no longer exist. */
  title?: string;
  /** Tier = the largest key present. */
  at?: PerTier<number>;
  drawn?: Record<MemberId, PerTier<true>>;
  paid?: Record<MemberId, PerTier<true>>;
  seen?: Record<MemberId, PerTier<number>>;
  pearl?: { by: MemberId; at: number };
  /** Member scope: "Show partner" already posted for this tier. */
  shown?: PerTier<true>;
}

/** counters/<statName> */
export interface CounterDoc {
  n?: string;
  r?: number;
  m?: Record<MemberId, number>;
  b?: Record<MemberId, number>;
}
/** private/<statName>__<memberId> */
export interface PrivateCounterDoc {
  n?: string;
  v?: number;
  b?: number;
  /** The last day counted, for a counter of days. */
  last?: DayKey;
}
/** marks/<markName>__<key> */
export interface MarkDoc {
  n: string;
  k: string;
  by: Record<MemberId, number>;
}
export interface Draw {
  by: MemberId;
  at: number;
  via: 'find' | 'bought';
  ledgerId?: string;
}
/** items/<itemId> */
export interface ItemState {
  setId?: string;
  draws?: Record<string, Draw>;
  /** Halves only: joined into the album. */
  placed?: { by: MemberId; at: number };
  /** Losing draws already turned into Shells. */
  comp?: Record<string, true>;
}
/** sets/<setId> */
export interface SetState {
  startedAt?: number;
  completedAt?: number;
  paid?: Record<MemberId, true>;
  rewardDelivered?: true;
}
/** cards/<docId> */
export interface CardDoc extends KeepsakeCard {
  at: number;
  pinned?: boolean;
  /** When it was pinned: only the newest three count, so two phones pinning at once agree. */
  pinnedAt?: number;
  tucked?: boolean;
}
/** seen/<memberId> (private) */
export interface SeenDoc {
  /** The Keystones chapter has been revealed on one of my phones. */
  revealAt?: number;
  /** At that moment: tiers on the shared cairn, tiers in my own pocket, and the Shells they brought me. */
  revealCount?: number;
  revealOwn?: number;
  revealShells?: number;
  keystonesBannerAt?: number;
  maxShown?: Record<string, number>;
  /** My best score per module as last seen in the platform's record. */
  bests?: Record<string, number>;
}
