// Every client-side number of meta-push (spec 4.14). Budgets and quiet hours are NOT repeated here: they are
// read from NOTIFY_CONFIG (meta-notify), so the promise on the sheet can never drift from the enforcement.
import type { PushClientConfig } from './types';

export const PUSH_CLIENT_CONFIG: Readonly<PushClientConfig> = {
  offers: { max: 3, gapsMs: [0, 7 * 86_400_000, 30 * 86_400_000], chipMs: 12_000, chipDelayMs: 1_500 },
  health: { minHiddenMs: 30 * 60_000, reRegisterMs: 7 * 86_400_000, keyMaxAgeMs: 86_400_000 },
  fg: { beatMs: 20_000 },
  badgeMax: 99,
  sheetAutoCloseMs: 1_600,
};

/** Device-local preference keys (@/core/prefs; this phone only, never synced). Spec 5.4. */
export const PUSH_PREF = {
  key: 'push.key', // { key: string; at: number }
  offers: 'push.offers', // OfferState
  optOut: 'push.optOut', // boolean
  endpointHash: 'push.endpointHash', // string
  registeredAt: 'push.registeredAt', // number
  tz: 'push.tz', // string
} as const;
