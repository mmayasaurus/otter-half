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
}

export interface Notice extends Omit<NoticeInput, 'to'> {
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
}

export interface FeedItem extends Omit<FeedPost, 'share' | 'sourceId'> {
  id: string;
  at: number;
  lastAt: number;
  count: number;
  /** Tokens filled. */
  displayLine: string;
  weight: 1 | 2 | 3;
  reactions: Record<MemberId, ReactionId>;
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

/** meta-notify.notices/{inbox item id} — what a notice has beyond the section 11 inbox item. */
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
  titleMany?: string;
  bodyIsUserText?: boolean;
  icon?: IconSpec;
  actionable: boolean;
  sealed: boolean;
  count: number;
  /** The kit's clock reading when it sent; the extra applies only while the inbox item's `at` is this run's. */
  at: number;
  firstAt: number;
  resolvedAt?: number;
}

/** meta-notify.state/{memberId} — PRIVATE. */
export interface NotifyStateDoc {
  v: 1;
  /** Per notice id: `a` is the notice's `at` when the mark was made; `c` consumed, `h` hidden (tucked away). */
  marks: Record<string, { a: number; c?: 1; h?: 1 }>;
  bottleCorkedAt: number;
  bottleSeenDay?: DayKey;
  digestToastDay?: DayKey;
  /** When the current quiet tide began, for the summary toast. */
  quietFrom?: number;
  /** Written on every foreground; meta-push reads it into DigestState. */
  lastForegroundDay?: DayKey;
}

/** meta-notify.prefs/{memberId} — PRIVATE. */
export interface NotifyPrefsDoc extends NotifyPrefs {
  v: 1;
  updatedAt: number;
}

/** meta-notify.acks/{memberId} — shared; written only by that member. Values are the notice's own `at`. */
export interface AcksDoc {
  v: 1;
  got: Record<string, number>;
}

/** meta-notify.moments/{id} — what a Wake moment has beyond the section 11 activity item. */
export interface MomentExtraDoc {
  v: 1;
  id: string;
  /** How to find the activity item: its id (plain posts) or its idempotency key (merged posts). */
  ref: { id?: string; key?: string };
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
}

export interface NotifyConfig {
  limits: { title: number; body: number; tag: number; feedLine: number; dedupeKey: number };
  burstWindowMs: number;
  toast: { ms: number; longMs: number; gapMs: number; maxQueue: number; freshMs: number; heldFreshMs: number; chimeGapMs: number };
  launch: { windowMs: number; minHiddenMs: number; explicitWaitMs: number };
  quietHoursDefault: { on: boolean; start: string; end: string };
  quietTideHours: readonly [1, 4, 24];
  budget: {
    touchPushPerDay: number; turnPushPerDay: number; turnPushGapMs: number;
    appPushPerDay: number; appPushPerWeek: number; systemPushPerDay: number;
  };
  digest: { suggestedTime: string; unopenedBeforeHalving: number; quietDaysBeforeFarewell: number };
  bottle: { maxLines: number; maxAgeDays: number };
  inbox: { recentDays: number; maxRows: number; pruneDays: number; pruneHardDays: number; maxDocsPerMember: number };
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
