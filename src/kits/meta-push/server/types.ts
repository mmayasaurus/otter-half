// Types of the Worker half. Self-contained on purpose: the Worker's compiler has no '@/' paths. The structural
// twins of meta-notify's types are checked against the real ones in __tests__/server.logic.test.ts.

export type NoticeClass = 'partner' | 'turn' | 'app';

/** One bottle as push sees it: the core.inbox item joined with its meta-notify extra (notice.ts). */
export interface PushNotice {
  id: string;
  from: string;
  to: string;
  cls: NoticeClass;
  kind: string;
  /** The module it is from, for the groups a member switched off (NotifyPrefs.muted). */
  moduleId?: string;
  displayTitle: string;
  body?: string;
  at: number;
  actionable: boolean;
  sealed: boolean;
  resolvedAt?: number;
  readAt?: number;
}

export interface NotifyPrefs {
  classes: { partner: boolean; turn: boolean; app: boolean };
  digestTime: string | null;
  quietHours: { on: boolean; start: string; end: string };
  quietUntil: number | null;
  discreet: boolean;
  /** Module id prefix → classes switched off for that group only. */
  muted?: Record<string, readonly NoticeClass[]>;
}

export interface RecipientState {
  present: boolean;
  pushAvailable: boolean;
  tz: string;
  prefs: NotifyPrefs;
  sentToday: { touch: number; turn: number; system: number };
  lastTurnPushAt: number | null;
}

export interface DigestState {
  lastSentDay: string | null;
  lastForegroundDay: string | null;
  unopenedRun: number;
  sentThisWeek: number;
  week: string;
  farewellSent: boolean;
}

export interface DigestContext {
  today: string;
  week: string;
  bottleCount: number;
  prefs: NotifyPrefs;
  quietTide: boolean;
  systemSentToday: number;
}

export type Delivery = 'toast' | 'push-now' | 'hold-until' | 'inbox-only';
export type RouteReason =
  | 'present' | 'no-push' | 'class-off' | 'bottle' | 'low-key' | 'quiet-tide' | 'quiet-hours'
  | 'touch-budget' | 'turn-budget' | 'system-budget' | 'bundle' | 'ok';
export type PushReason = RouteReason | 'own-action' | 'resolved' | 'back-off' | 'hour-limit';
export type DigestGate = 'no-push' | 'present' | 'away' | 'tucked' | 'plan';

/**
 * meta-notify's pure logic, handed in by whoever mounts the dispatcher. There is never a second copy of the
 * routing table: the Worker passes the functions of src/kits/meta-notify/logic/*.
 */
export interface NotifyLogic {
  route(n: { cls: NoticeClass; kind: string; moduleId?: string }, r: RecipientState, nowMs: number): { how: Delivery; at?: number; reason: RouteReason };
  digestPlan(d: DigestState, c: DigestContext): { send: 'bottle' | 'farewell' | 'none'; next: DigestState };
  dayKeyAt(ms: number, tz: string): string;
  nextTimeOfDay(ms: number, tz: string, clock: string): number;
  /** The one "a bottle washed up" line this bottle always reads as, in the app and on a lock screen. */
  sealedLine(noticeId: string): string;
  defaultPrefs: NotifyPrefs;
}

/** One payload format for every platform (declarative web push). */
export interface PushPayload {
  web_push: 8030;
  notification: { title: string; body?: string; navigate: string; tag?: string; lang?: 'en' };
  app_badge?: number;
}

export type Urgency = 'low' | 'normal' | 'high';
export interface SendOpts { ttl: number; topic?: string; urgency?: Urgency }
/**
 * `status` 0: the push service was out of reach, and `timedOut` says that it took all the time it had. UNUSABLE_KEYS:
 * nothing was sent, this phone's keys do not work.
 */
export interface SendResult { status: number; retryAfterMs: number | null; timedOut?: boolean }
export const UNUSABLE_KEYS = -1;

/** One row of D1 `push_subscriptions`. */
export interface PushSubRow {
  id: string;
  space_id: string;
  member_id: string;
  device_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: 'ios' | 'android' | 'desktop';
  tz: string;
  created_at: number;
  updated_at: number;
  last_ok_at: number | null;
  fail_count: number;
  backoff_until: number | null;
}

/** What one push is about. */
export type PushItem =
  | { type: 'notice'; notice: PushNotice }
  | { type: 'bundle'; why: 'turn' | 'morning' | 'quiet'; notices: PushNotice[] }
  | { type: 'digest'; bottle: PushNotice[] }
  | { type: 'farewell' };
