// Every number the rules use, in one place (spec section 4).
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const FEATURE = 'us-ripples';

export const COLL = {
  ripples: 'us-ripples.ripples',
  custom: 'us-ripples.custom',
  wins: 'us-ripples.wins',
  prints: 'us-ripples.prints',
  squeezes: 'us-ripples.squeezes',
  state: 'us-ripples.state',
} as const;

export const LIVE_CHANNEL = 'us-ripples.live';
export const HOLD_KEY = 'usRipplesHold';

// Ripples
export const RIPPLE_LIFE_MS = 24 * HOUR;
export const DRIFT_KEEP_MS = 7 * DAY;
export const KIND_COOLDOWN_MS = 20_000;
export const TAKE_BACK_TOAST_MS = 8_000;
export const NOTE_MAX = 80;
export const CUSTOM_LABEL_MAX = 24;
export const BUNDLE_MAX = 12;
export const PRUNE_BATCH = 50;
export const FOR_YOU_ROWS = 6;
export const ARRIVAL_GAP_MS = 600;
export const SEEN_KEEP_MS = 14 * DAY;
/** How long an answer to a drifted ripple can still be opened by the person who sent it. */
export const ANSWER_VIEW_MS = DAY;
export const POKE_MIN_GAP_MS = 250;

// Good Tide
export const WIN_MAX = 280;
export const MORE_MAX = 500;
export const ASK_MAX = 120;
export const SHELF_VIRTUAL_FROM = 60;

// Skies
/** The kit's own limit. */
export const SKY_NOTE_MAX = 60;
export const AWAY_LABEL_MAX = 30;
export const SKY_NOTIFY_COOLDOWN_MS = 30 * MIN;
export const SKY_RESET_MINUTES = 4 * 60; // skies clear at the setter's next local 04:00

// Squeeze
export const LINK_MS = 3000;
export const BEAT_MS = 1000;
export const HEARTBEAT_MS = 1000;
export const HOLD_STALE_MS = 3000;
export const WARM_MS = 2000;
export const PAW_TAP_AFTER_MS = 1500;
export const PAW_TAP_COOLDOWN_MS = 60 * MIN;
export const MAX_PRINTS = 3;
export const MAX_HOLD_SECS = 600;
export const SQUEEZE_KEEP_MS = 30 * DAY;
export const PRESSED_KEEP_MS = 7 * DAY;
export const SQUEEZE_MILESTONES = [1, 10, 50, 100, 250, 500, 1000] as const;

// Delivery hours (minutes after local midnight)
export const DEFAULT_HOURS = { am: 420, pm: 1260 } as const;
export const AM_RANGE = [240, 720] as const;
export const PM_RANGE = [1020, 1439] as const;
export const HOURS_STEP = 15;

// Device prefs and settings keys
export const PREF_SKY_NOTIFIED = 'us-ripples.skyNotifiedAt';
export const PREF_PAW_TAP = 'us-ripples.pawTapAt';
export const PREF_ARRIVAL_SOUND = 'us-ripples.arrivalSound';
export const PREF_VISITED = 'us-ripples.visited';
export const PREF_SHELF_SEEN = 'us-ripples.shelfSeen';
export const SETTING_HOLD_MODE = 'us-ripples.holdMode';
export const hoursSettingKey = (memberId: string): string => `us-ripples.hours.${memberId}`;

export { MIN, HOUR, DAY };
