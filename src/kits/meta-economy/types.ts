// Tideworks — public types of the economy kit (spec sections 3 and 5).
import type { ReactElement } from 'react';

export type MemberId = string;
/** An in-app path such as '/purse?view=coast' or '/f/pet-shop'. */
export type DeepLink = string;
/** One emoji (the same icon convention as feature manifests, PLATFORM section 5). */
export type IconSpec = string;
/** Member-local date label 'YYYY-MM-DD'. */
export type DayKey = string;

// ----- keys ------------------------------------------------------------------------------------------------

export type RepeatableKey =
  | 'care.checkin' | 'care.goal' | 'care.energised'
  | 'ritual.question' | 'ritual.note' | 'ritual.memory'
  | 'play.finish' | 'play.win' | 'play.best'
  | 'tool.use' | 'quest.scene';

export type RewardKey = RepeatableKey | 'first.try' | `milestone.${string}`;

export type PairKey = 'pair.day' | 'pair.pawhold' | 'pair.question' | 'pair.play' | 'pair.crate';

// ----- requests and receipts -------------------------------------------------------------------------------

export interface GrantRequest {
  key: RewardKey;
  moduleId: string;
  /** Identifies one occurrence (match id, goal id + day, …); makes the grant idempotent. */
  sourceId: string;
  /** Default: me. Another member is allowed only for milestone.* keys. */
  memberId?: MemberId;
  /** No chips, no late toast; a level-up it causes waits for home or purse. */
  quiet?: boolean;
}

export interface PairHalfRequest {
  key: PairKey;
  pairId: string;
  moduleId: string;
  quiet?: boolean;
}

export interface RewardReceipt {
  grantId: string;
  /** What was actually paid after caps. */
  shells: number;
  pearls: number;
  bondXp: number;
  /** This exact grant already existed; amounts mirror the original. */
  duplicate: boolean;
  /** The request's main currency was reduced by a daily cap. */
  resting: boolean;
  levelUp?: { from: number; to: number };
  /** Accepted; the purse moves when the Raft is reachable. */
  pending?: boolean;
  /** pairHalf only. */
  pair?: 'half' | 'complete';
  /** Echoes the request. */
  quiet?: boolean;
}

export interface SpendRequest {
  currency: 'shells' | 'pearls';
  /** Positive integer; shells <= 5000, pearls <= 200. */
  amount: number;
  /** '<moduleId>:<item id>', stable; used to reconcile ownership. */
  itemRef: string;
  moduleId: string;
  /** Item bought as a gift for the partner; shells only. */
  giftTo?: MemberId;
  /** <= 80 chars. */
  note?: string;
  /** Display name for ledger, toast and feed, e.g. 'kelp hammock'. */
  label?: string;
}

export type SpendResult =
  | { ok: true; ledgerId: string; undoUntil: number }
  | { ok: false; reason: 'insufficient' | 'ask-first-pending' | 'offline' };

export interface GiftResult {
  /** This call opened it. */
  ok: boolean;
  amount: number;
  note?: string;
  /** Why not: no answer (try again), taken back by the sender, or already open (amount and note are then filled in). */
  reason?: 'offline' | 'taken-back' | 'already-open';
}

export type PouchAmount = 10 | 25 | 50 | 100;

export interface Preview {
  shells: number;
  pearls: number;
  bondXp: number;
  /** Further full payouts of that key available to me today (Shells for a RewardKey, Pearls for a PairKey). */
  leftToday: number;
}

// ----- stored documents (collections `meta-economy.<name>`) ------------------------------------------------

/** tally/{memberId}.{dayKey} — written only by that member, atomic increments only. */
export interface MemberTally {
  /** Repeatable Shells paid today. */
  s?: number;
  [field: string]: number | undefined;
}

/** tally/raft.{dayKey} — atomic increments only. */
export interface RaftTally {
  /** Pearls paid on this day label. */
  p?: number;
  /** Repeatable Bond XP paid on this day label, by both partners and by pairs. */
  x?: number;
  [field: string]: number | undefined;
}

/** grants/{grantId}. */
export interface GrantDoc {
  scope: MemberId | 'raft';
  key: RewardKey;
  /** DayKey, or 'ever' for one-off keys. */
  day: string;
  sourceId: string;
  moduleId: string;
  /** What goes into the purse (an `each` row already multiplied). */
  shells: number;
  pearls: number;
  bondXp: number;
  at: number;
  by: MemberId;
  device: string;
  /** The service confirmed the payout. */
  applied?: true;
  /** milestone.bond.level only. */
  level?: number;
  resting?: true;
}

export interface PairHalf {
  at: number;
  day: string;
  device: string;
}

export interface PairSettlement {
  at: number;
  day: string;
  pearls: number;
  bondXp: number;
  resting: boolean;
  by: MemberId;
  device: string;
  applied?: true;
}

/** pairs/{pairDocId} — one `h_<memberId>` field per half. */
export interface PairDoc {
  key: PairKey;
  pairId: string;
  moduleId: string;
  settled?: PairSettlement;
  [half: `h_${string}`]: PairHalf | undefined;
}

/** unlocks/raft — merge only. */
export interface UnlocksDoc {
  /** `tell`: the feed has not heard of it yet. */
  [latch: `o_${string}`]: { at: number; by: 'level' | 'day'; tell?: true } | undefined;
}

export type LedgerKind = 'spend' | 'gift' | 'pouch' | 'lantern';

/** ledger/{id}. Shared, except item gifts, which are private to the buyer. */
export interface LedgerEntry {
  id: string;
  at: number;
  by: MemberId;
  device: string;
  kind: LedgerKind;
  currency: 'shells' | 'pearls';
  amount: number;
  itemRef: string;
  moduleId: string;
  label?: string;
  giftTo?: MemberId;
  note?: string;
  state: 'pending' | 'done' | 'void';
  undoUntil: number;
  /** Asked again after an answer got lost: when. The purse line may be this much younger than the receipt. */
  triedAt?: number;
  undoneAt?: number;
  refunded?: true;
  /** Set on my own receipts, and by useLedger() for a seal from the other phone (see SealDoc). */
  sealed?: true;
  /** Pouch only. */
  pouch?: 'sent' | 'opened';
  applied?: true;
  /** Feed line posted (Pearl spends and lanterns). */
  fed?: true;
}

/**
 * seals/{ledgerId} — the other partner's "this can no longer be taken back". A gift's receipt is private to its buyer,
 * so whoever opens the gift leaves this shared mark instead.
 */
export interface SealDoc {
  at: number;
  by: MemberId;
}

/** lanterns/{id}. */
export interface Lantern {
  id: string;
  at: number;
  by: MemberId;
  line?: string;
  ledgerId: string;
  undone?: true;
}

/** seen/{memberId} — private to that member. */
export interface SeenDoc {
  level?: number;
  /** The latest settlement I have heard of. Pairs settled long before it are old news. */
  pairAt?: number;
  /** Nothing settled before this was ever news to me. */
  toldFrom?: number;
  /** Pairs from around `pairAt` that I have heard of: pair document id -> settled at. */
  told?: Record<string, number>;
  restDay?: string;
  [unlock: `u_${string}`]: true | number | string | undefined;
}

// ----- unlocks ---------------------------------------------------------------------------------------------

export type UnlockId = string;

export interface UnlockDef {
  id: UnlockId;
  level: number;
  day: number;
  title: string;
  line: string;
  icon: IconSpec;
  link?: DeepLink;
  /** About something only two people have (Pearls): nobody hears of it before the partner has joined. */
  forTwo?: true;
}

// ----- events ----------------------------------------------------------------------------------------------

export interface RewardEvents {
  grant: { req: GrantRequest; receipt: RewardReceipt };
  /** live = false: seen after the fact. */
  pair: { key: PairKey; pairId: string; receipt: RewardReceipt; live: boolean };
  /** Fired once per device when the level payout is confirmed. */
  level: { from: number; to: number };
  unlock: { id: UnlockId; by: 'level' | 'day' };
  spend: { entry: LedgerEntry };
  /**
   * Features take the item back when they see this. It can come later than the tap (an answer that got lost, an app
   * that was closed half-way) and, rarely, twice for one entry.
   */
  undo: { entry: LedgerEntry };
  gift: { entry: LedgerEntry; phase: 'sent' | 'opened' };
}

// ----- ports (dependency injection, spec 3.8) ---------------------------------------------------------------

export interface DayClock {
  localDay(memberId?: MemberId, atMs?: number): string;
  onRollover(cb: () => void): () => void;
}

export interface FeedPort {
  post(p: {
    kind: string; moduleId: string; line: string; actors: MemberId[] | 'raft';
    weight?: 1 | 2 | 3; link?: string; dedupeKey?: string;
  }): Promise<void>;
}

export interface NotifyPort {
  send(n: {
    to: MemberId | 'partner'; cls: 'partner'; kind: string; moduleId: string; title: string;
    body?: string; link: string; tag?: string; actionable?: boolean; sealed?: boolean;
  }): Promise<string>;
  resolve(tagOrId: string): Promise<void>;
}

export interface StatsPort {
  bump(name: string, n?: number): void;
  max(name: string, v: number): void;
}

export interface RewardsDeps {
  dayClock?: DayClock;
  feed?: FeedPort;
  notify?: NotifyPort;
  stats?: StatsPort;
  /** The pet domain's avatar; fallback: colour disc + initial. */
  renderOtter?: (memberId: MemberId, size: number) => ReactElement;
}

// ----- the rewards object ----------------------------------------------------------------------------------

export interface RewardsApi {
  grant(req: GrantRequest): Promise<RewardReceipt>;
  pairHalf(req: PairHalfRequest): Promise<RewardReceipt>;
  preview(key: RewardKey | PairKey): Preview;

  spend(req: SpendRequest): Promise<SpendResult>;
  /** Mine, within 10 minutes, not sealed, online. False also when no answer came; `undo` then follows if it worked after all. */
  undoSpend(ledgerId: string): Promise<boolean>;
  /** The purchase can no longer be taken back (gift opened, item consumed). Either partner may say so. */
  sealSpend(ledgerId: string): Promise<void>;

  /** A pouch for the partner. */
  giftShells(req: { amount: PouchAmount; note?: string }): Promise<SpendResult>;
  openGift(ledgerId: string): Promise<GiftResult>;

  lightLantern(req: { line?: string }): Promise<SpendResult & { lanternId?: string }>;
  /** Author only. */
  editLantern(lanternId: string, line: string): Promise<boolean>;

  on<E extends keyof RewardEvents>(event: E, cb: (e: RewardEvents[E]) => void): () => void;
}

// ----- hook results ----------------------------------------------------------------------------------------

export interface WalletView {
  /** The Raft's one Shell balance. */
  shells: number;
  /** The Raft's Pearls. */
  pearls: number;
  /** My repeatable Shell ceiling for today is reached. */
  resting: boolean;
  ready: boolean;
}

export interface BondView {
  level: number;
  xp: number;
  intoLevel: number;
  forNext: number;
  band: string;
  /** level >= 2: Bond is first explained at the first level-up. */
  introduced: boolean;
}

export interface UnlockView {
  open: boolean;
  rule: { level: number; day: number };
  openedAt?: number;
  /** ms timestamp of the day rule, for dateLabel(); absent when open. */
  opensOn?: number;
}

export interface LanternsView {
  total: number;
  coast: number;
  coastName: string;
  inCoast: number;
  items: Lantern[];
  open: boolean;
}

/** Structural settings section the shell or the settings kit can render (spec section 9). */
export interface SettingsSection {
  id: string;
  title: string;
  order?: number;
  load: () => Promise<{ default: () => ReactElement | null }>;
}
