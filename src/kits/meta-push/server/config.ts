// Every number of the Worker half (spec 4.14). Budgets, quiet-hour defaults and digest numbers are not repeated
// here: they live in meta-notify's NOTIFY_CONFIG and reach this code through NotifyLogic.
export const PUSH_CONFIG = {
  settleMs: 2_500,
  ackWaitMs: 12_000,
  /** A silent phone is treated as asleep after this long, even when its bottle keeps being sent again. */
  maxAckWaitMs: 45_000,
  fgStaleMs: 45_000,
  maxHoldMs: 36 * 3_600_000,
  /** Older bottles never start a push (a long-offline phone flushing its outbox). */
  maxIntakeAgeMs: 7 * 86_400_000,
  /** How far an inbox item's `at` and its meta-notify extra may be apart and still be the same send. */
  extraToleranceMs: 10_000,
  bottleMaxAgeMs: 7 * 86_400_000,
  /** seconds */
  ttl: { partner: 86_400, turn: 43_200, bundle: 21_600, digest: 14_400, farewell: 86_400 },
  jwt: { lifeSec: 43_200, reuseMarginSec: 3_600 },
  payload: { softMaxBytes: 3_000, maxTrimRetries: 2, bodyCut: 80, titleCut: 40 },
  /** `serverErrorMs`: also how long a push service that did not answer in time is left alone. */
  retry: { serverErrorMs: 60_000, defaultBackoffMs: 900_000, minBackoffMs: 60_000, maxBackoffMs: 21_600_000, maxTries: 2 },
  /** Work that failed on this side (the database was away) comes back after a minute, then two, up to a quarter of an hour. */
  stall: { firstMs: 60_000, maxMs: 900_000, digestTries: 6 },
  /** The alarm never asks to be woken sooner than this. */
  minAlarmGapMs: 1_000,
  /** One alarm starts nothing new after this long; the next one goes on. The host's own alarm work must not wait for more. */
  sweepMs: 20_000,
  /** A stop for a feature that sends in a loop, far above real use: from then on new bottles of the partner only go to the inbox. */
  partnerLimit: { bottles: 20, windowMs: 3_600_000 },
  /** Refusals in a row, not outages. */
  maxFails: 8,
  maxSubsPerMember: 3,
  maxEndpointLength: 1_024,
  fetchTimeoutMs: 10_000,
  logRows: 40,
  badgeMax: 99,
  /** Exact hosts, or suffixes when they start with a dot. The Worker posts to these URLs, so nothing else is taken. */
  allowedHosts: ['fcm.googleapis.com', 'updates.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'],
} as const;
