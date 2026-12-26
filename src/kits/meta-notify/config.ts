// Every number of meta-notify in one place (spec 4.14). Pure data: the Worker may import it.
import type { NotifyConfig, NotifyPrefs } from './types';

export const NOTIFY_CONFIG: Readonly<NotifyConfig> = {
  limits: { title: 60, body: 120, tag: 120, feedLine: 90, dedupeKey: 80 },
  burstWindowMs: 120_000,
  toast: { ms: 4_500, longMs: 8_000, gapMs: 240, maxQueue: 3, freshMs: 60_000, heldFreshMs: 300_000, chimeGapMs: 3_000, undoMs: 5_000 },
  launch: { windowMs: 60_000, minHiddenMs: 5_000, explicitWaitMs: 3_000 },
  quietHoursDefault: { on: true, start: '21:30', end: '08:00' },
  quietTideHours: [1, 4, 24],
  budget: {
    // overview 7.7; enforced by route() and meta-push
    touchPushPerDay: 2, turnPushPerDay: 3, turnPushGapMs: 3 * 3_600_000,
    appPushPerDay: 1, appPushPerWeek: 5, systemPushPerDay: 4,
  },
  digest: { suggestedTime: '18:30', unopenedBeforeHalving: 3, quietDaysBeforeFarewell: 7 },
  bottle: { maxLines: 5, maxAgeDays: 7 },
  inbox: { recentDays: 14, maxRows: 60 },
  feed: {
    homeDays: 2, homeLimit: 8, pageDays: 14, maxPerDay: 24, maxWeight1PerModulePerDay: 6,
    maxSources: 40, maxPinnedPerDay: 3, keepDays: { 1: 90, 2: 400, 3: null }, deepLinkLookbackDays: 90,
  },
  acks: { keep: 40, debounceMs: 1_500 },
  prune: { delayMs: 20_000, maxDeletesPerRun: 60 },
  sealedKindPrefixes: ['gift.', 'surprise.', 'capsule.'],
  lowKeyKinds: ['wake.react'],
  feedSilentKindPrefixes: ['repair.', 'conflict.', 'journal.', 'raft-check.'],
  feedSilentModules: ['us-raft-check'],
  dayRolloverHour: 4,
};

export const DEFAULT_PREFS: Readonly<NotifyPrefs> = {
  classes: { partner: true, turn: true, app: false },
  digestTime: null,
  quietHours: { ...NOTIFY_CONFIG.quietHoursDefault },
  quietUntil: null,
  discreet: false,
};

/** For a turn whose notice and feature brought no icon. */
export const TURN_ICON = '🛶';

/** The section 11 inbox collection. Read here; written only through the services. */
export const CORE_INBOX = 'core.inbox';

/** The section 11 activity collection for a UTC month ('2026-12'). */
export function activityColl(month: string): string {
  return `core.activity.${month}`;
}

/** Collections this kit owns. The inbox and the feed themselves stay with the section 11 services. */
export const COLL = {
  notices: 'meta-notify.notices',
  state: 'meta-notify.state',
  prefs: 'meta-notify.prefs',
  acks: 'meta-notify.acks',
  moments: 'meta-notify.moments',
  totals: 'meta-notify.totals',
} as const;

/** Device-local preference keys (@/core/prefs). */
export const DEVICE_PREF = {
  longToasts: 'notify.longToasts',
  lastPruneDay: 'notify.lastPruneDay',
  lateResolves: 'notify.lateResolves',
} as const;
