// Public and document types of meta-notify (spec sections 3.1 and 5, adapted to PLATFORM.md section 16).
// No imports with side effects: the Worker (meta-push) may import this file together with logic/routing.ts.

export type MemberId = string;
/** An in-app path that starts with '/'. */
export type DeepLink = string;
/** One emoji. Same convention as the feature manifest icon and the section 11 services. */
export type IconSpec = string;
/** Member-local date label 'YYYY-MM-DD' with a 04:00 rollover (see logic/time.ts). */
export type DayKey = string;

// ---- notices ---------------------------------------------------------------------------------------------
export type NoticeClass = 'partner' | 'turn' | 'app'; // A, B, C. There is no class D.

export interface NoticeInput {
  /** 'both': one notice each, same tag. */
  to: MemberId | 'partner' | 'both';
  cls: NoticeClass;
  /** Dotted, lower case: 'match.turn', 'note.new', 'gift.arrived' ... */
  kind: string;
  moduleId: string;
  /** App-written copy, 1..60 chars, passes lintCopy({ nudge: true }). */
  title: string;
  /** Used when count > 1; must contain '{n}'. */
  titleMany?: string;
  /** 0..120 chars. */
  body?: string;
  /** The body is the partner's own words: skip lint, never shown when sealed. */
  bodyIsUserText?: boolean;
  link: DeepLink;
  /** Repeats with the same tag and recipient collapse into one item. */
  tag?: string;
  /** Sits in Waiting for you until resolved. Ignored for cls 'app'. */
  actionable?: boolean;
  /** Toast, tray and push show only "a bottle washed up". Default: kinds gift.*, surprise.*, capsule.* */
  sealed?: boolean;
  /** Default: partner otter / paddle / bottle by class. */
  icon?: IconSpec;
  /** Words the couple typed that appear in the title or the body (a list title), at most 4: not linted, not stored. The Raft's name never needs it. */
  quoted?: readonly string[];
}

export interface Notice extends Omit<NoticeInput, 'to' | 'quoted'> {
  id: string;
  to: MemberId;
  /** Author; equals `to` for self news. */
  from: MemberId;
  /** Sends collapsed into this item since it was last resolved, >= 1. */
  count: number;
  /** Server ms of the latest send. */
  at: number;
  /** Server ms of the first send in the current run. */
  firstAt: number;
  readAt?: number;
  resolvedAt?: number;
  /** `title`, or `titleMany` with {n} filled. */
  displayTitle: string;
  actionable: boolean;
  sealed: boolean;
}

export interface ToastInput {
  title: string;
  body?: string;
  link?: DeepLink;
  icon?: IconSpec;
}

// ---- prefs (private to each member) ----------------------------------------------------------------------
export interface NotifyPrefs {
  /** Defaults true, true, false. */
  classes: { partner: boolean; turn: boolean; app: boolean };
  /** 'HH:MM' local; null = not chosen, so class C is never pushed. */
  digestTime: string | null;
  /** Default on, '21:30' to '08:00'. */
  quietHours: { on: boolean; start: string; end: string };
  /** Quiet tide end, server ms. */
  quietUntil: number | null;
  /** Every toast and push for me is shown as sealed. Default false. */
  discreet: boolean;
  /** Classes I switched off for a group of modules only: module id prefix ('rpg-') → classes. See useMutedClasses(). */
  muted?: Record<string, readonly NoticeClass[]>;
}

// ---- delivery --------------------------------------------------------------------------------------------
export type DeliveryState = 'sending' | 'on-raft' | 'on-their-device';

// ---- feed ------------------------------------------------------------------------------------------------
export type ReactionId = 'heart' | 'laugh' | 'wow' | 'proud' | 'hug';

export interface FeedPost {
  kind: string;
  moduleId: string;
  /** One sentence, past tense, 1..90 chars; may contain '{actors}'. */
  line: string;
  /** Used when the merged count > 1; must contain '{n}'. */
  lineMany?: string;
  actors: MemberId[] | 'raft';
  icon?: IconSpec;
  link?: DeepLink;
  /** Default 1; 3 = milestone, pinned for the day. */
  weight?: 1 | 2 | 3;
  /** Same key within a Raft day merges into one item. */
  dedupeKey?: string;
  /** What this post is about (match id ...). The same sourceId never counts twice. */
  sourceId?: string;
  /** Privacy gate (spec 4.11). */
  share?: {
    /** A PrivacyTopic from @/core/consent. */
    topic: string;
    /** Default: me. */
    owner?: MemberId;
    /** Posted instead of `line` at share level 'summary'. */
    summaryLine?: string;
  };
  /** Words the couple typed that appear in the lines (a list title), at most 4: not linted, not stored. The Raft's name never needs it. */
  quoted?: readonly string[];
}

export interface FeedItem extends Omit<FeedPost, 'share' | 'sourceId' | 'quoted'> {
  id: string;
  at: number;
  lastAt: number;
  count: number;
  /** Tokens filled. */
  displayLine: string;
  weight: 1 | 2 | 3;
  reactions: Record<MemberId, ReactionId>;
  /** It passed a share gate when it was posted: about one member's own topic. Recaps leave it out. */
  gated?: true;
}

export type ShareLevel = 'private' | 'summary' | 'full';
export type ShareResolver = (topic: string, owner: MemberId) => ShareLevel;

// ---- routing (shared with meta-push; pure) ---------------------------------------------------------------
export type Delivery = 'toast' | 'push-now' | 'hold-until' | 'inbox-only';
export type RouteReason =
  | 'present' | 'no-push' | 'class-off' | 'bottle' | 'low-key' | 'quiet-tide' | 'quiet-hours'
  | 'touch-budget' | 'turn-budget' | 'system-budget' | 'bundle' | 'ok';

export interface RecipientState {
  /** A foreground session for this member right now. */
  present: boolean;
  /** At least one live push subscription. */
  pushAvailable: boolean;
  /** IANA zone. */
  tz: string;
  prefs: NotifyPrefs;
  /** Pushes already sent this local day. */
  sentToday: { touch: number; turn: number; system: number };
  lastTurnPushAt: number | null;
}

export interface DigestState {
  lastSentDay: DayKey | null;
  lastForegroundDay: DayKey | null;
  unopenedRun: number;
  sentThisWeek: number;
  week: string;
  farewellSent: boolean;
}

export interface DigestContext {
  today: DayKey;
  week: string;
  bottleCount: number;
  prefs: NotifyPrefs;
  quietTide: boolean;
  systemSentToday: number;
}

// ---- documents this kit adds (PLATFORM.md section 16: the services stay the store of record) --------------
// The notice itself is the section 11 inbox item (core.inbox, written only through `notify` of @/core/services).
// The feed moment itself is the section 11 activity item (core.activity.<month>, written only through `activity`).

/**
 * meta-notify.notices/{to}.{slug(key)}.{hash(key)} — what a notice has beyond the section 11 inbox item. Joined to
 * it by recipient and `key`. Always written just before the inbox item, so an item never arrives without it.
 */
export interface NoticeExtraDoc {
  v: 1;
  id: string;
  to: MemberId;
  from: MemberId;
  cls: NoticeClass;
  kind: string;
  moduleId: string;
  /** The collapse key the inbox item was sent with (the tag, or a generated one for untagged notices). */
  key: string;
  tag?: string;
  /** The real words, kept here when the inbox item carries other ones (a sealed line, or a filled titleMany). */
  title?: string;
  body?: string;
  titleMany?: string;
  bodyIsUserText?: boolean;
  icon?: IconSpec;
  actionable: boolean;
  sealed: boolean;
  count: number;
  /** The kit's clock reading when it sent. An inbox item much newer than this was replaced through section 11. */
  at: number;
  firstAt: number;
  resolvedAt?: number;
  /** Made by `resolve` for an item that was sent through section 11: it carries `resolvedAt` and nothing else. */
  adopted?: true;
}

/** `r` when it was read (only for waiting items: ordinary ones use the service's own read state), `c` consumed
 *  (a toast or the launch router already handled it), `h` hidden (tucked away), `u` new to me although `seenThrough` is
 *  later (it was written at sea and landed after I had looked at a newer one). */
export interface NoticeMark { a: number; r?: number; c?: 1; h?: 1; u?: 1 }

/** meta-notify.state/{memberId} — PRIVATE. */
export interface NotifyStateDoc {
  v: 1;
  /** Every notice with `at <= seenThrough` counts as read. The `at` of the newest one I have looked at, not a clock time. */
  seenThrough: number;
  /** Per notice id. `a` is the notice's `at` when the mark was made, so a repeat clears the mark by itself. */
  marks: Record<string, NoticeMark>;
  bottleCorkedAt: number;
  bottleSeenDay?: DayKey;
  digestToastDay?: DayKey;
  /** When the current quiet tide began, for the summary toast. */
  quietFrom?: number;
  /** Written on every foreground; meta-push reads it into DigestState. */
  lastForegroundDay?: DayKey;
}

/**
 * meta-notify.prefs/{memberId} — PRIVATE. When the partner got to that id first, `{memberId}.{random}` instead: only a
 * document its member made counts, and of several the newest (logic/prefs.ts).
 */
export interface NotifyPrefsDoc extends NotifyPrefs {
  v: 1;
  updatedAt: number;
}

/** meta-notify.acks/{memberId} — shared; written only by that member. Values are the notice's own `at`. */
export interface AcksDoc {
  v: 1;
  got: Record<string, number>;
  /** This member's time zone, so both phones agree on where a Raft day begins. */
  tz?: string;
}

/**
 * meta-notify.totals/{YYYY-MM} — what counts towards the Raft's Wake totals, filed under the moment's own month. Each thing
 * is a hashed key, so whoever reports it, and however often, it counts once. Never per person.
 */
export interface WakeMonthDoc { v: 1; moments?: Record<string, 1>; reactions?: Record<string, 1> }
/** meta-notify.totals/raft — plain counters from before the monthly documents. Still added in; no longer written. */
export interface WakeTotalsDoc { moments?: number; reactions?: number }

/** meta-notify.moments/{id} — what a Wake moment has beyond the section 11 activity item. */
export interface MomentExtraDoc {
  v: 1;
  id: string;
  /** The idempotency key of the section 11 activity item this belongs to. */
  key: string;
  by: MemberId;
  kind: string;
  moduleId: string;
  line: string;
  lineMany?: string;
  icon?: IconSpec;
  link?: string;
  weight: 1 | 2 | 3;
  actorIds: Record<MemberId, 1>;
  raft?: true;
  dedupeKey?: string;
  bucket: DayKey;
  at: number;
  lastAt: number;
  sources: Record<string, 1>;
  extra?: number;
  reactions?: Record<MemberId, ReactionId>;
  /** Some post in it carried `share`. Never taken back, whatever the level is today. */
  gated?: true;
}

/** meta-notify.moments/x.{activity item id} — reactions on a moment another module posted through section 11. */
export interface AdoptedMomentDoc {
  v: 1;
  id: string;
  adopted: true;
  itemId: string;
  reactions?: Record<MemberId, ReactionId>;
}

export interface NotifyConfig {
  limits: { title: number; body: number; tag: number; feedLine: number; dedupeKey: number };
  burstWindowMs: number;
  toast: { ms: number; longMs: number; gapMs: number; maxQueue: number; freshMs: number; heldFreshMs: number; chimeGapMs: number; undoMs: number };
  launch: { windowMs: number; minHiddenMs: number; explicitWaitMs: number };
  quietHoursDefault: { on: boolean; start: string; end: string };
  quietTideHours: readonly [1, 4, 24];
  budget: {
    touchPushPerDay: number; turnPushPerDay: number; turnPushGapMs: number;
    appPushPerDay: number; appPushPerWeek: number; systemPushPerDay: number;
  };
  digest: { suggestedTime: string; unopenedBeforeHalving: number; quietDaysBeforeFarewell: number };
  bottle: { maxLines: number; maxAgeDays: number };
  inbox: { recentDays: number; maxRows: number };
  feed: {
    homeDays: number; homeLimit: number; pageDays: number; maxPerDay: number; maxWeight1PerModulePerDay: number;
    maxSources: number; maxPinnedPerDay: number; keepDays: { 1: number; 2: number; 3: number | null };
    deepLinkLookbackDays: number;
  };
  acks: { keep: number; debounceMs: number };
  prune: { delayMs: number; maxDeletesPerRun: number };
  sealedKindPrefixes: readonly string[];
  lowKeyKinds: readonly string[];
  feedSilentKindPrefixes: readonly string[];
  feedSilentModules: readonly string[];
  dayRolloverHour: number;
}
