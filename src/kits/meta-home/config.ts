// Every number the Float uses lives here (spec section 4).
export const HOME = {
  TODAY_COUNT: { light: 3, regular: 4, lots: 5 },
  FIRST_DAY_TODAY_MAX: 3,
  CARDS_VISIBLE: 4,
  CARDS_MORE: 4,
  CARDS_PINNED_MAX: 2,
  FIRST_DAY_CARDS: 1,
  WAITING_MAX: 5,
  WAITING_MAX_WELCOME: 3,
  WAKE_DAYS: 2,
  WAKE_LIMIT: 6,
  DOCK_SLOTS: 4,
  /** One small thing is not a whole day: a smaller set never tucks in by itself. */
  SET_DONE_MIN: 2,
  ACK_TIMEOUT_MS: 1500,
  /** The last part of that wait starts anew after the first, so a page that was busy still reads an answer that is in. */
  ACK_GRACE_MS: 150,
  STALE_TOUCH_MS: 10_000,
  TOUCH_COOLDOWN_MS: 700,
  BURST_LIMIT: 6,
  BURST_WINDOW_MS: 60_000,
  BURST_REST_MS: 20_000,
  SEQ_CAP: 12,
  REPLAY_MAX: 5,
  REPLAY_MAX_WELCOME: 3,
  REPLAY_GAP_MS: 900,
  REPLAY_START_MS: 600,
  REPLAY_DOC_DAYS: 2,
  TOUCHDAY_KEEP_DAYS: 14,
  DISMISS_KEEP_DAYS: 60,
  UNDO_MS: 5000,
  SETTLE_MS: 500,
  AUTOTUCK_HOLD_MS: 2000,
  PRESENCE_ON_MS: 2000,
  AT_SEA_AFTER_MS: 2000,
  /** With signal all along, a save may take this long before the chip mentions it. */
  SLOW_SEND_MS: 6000,
  ABSENCE_DAYS: 3,
  /** A terminal touch phase falls back to idle after this long. */
  PHASE_IDLE_MS: 2500,
  /** How long a touch pose is held on either otter. */
  POSE_MS: 1200,
  /** A live exchange posts to the Wake when my touch lands within this window after theirs arrived. */
  EXCHANGE_WINDOW_MS: 10 * 60_000,
  /** In-memory and localStorage memory of touch ids already played on this device. */
  PLAYED_IDS_KEEP: 30,
  /** Bottles per sender-day that still send a notice (spec 4.4 step 7b). */
  NOTICE_CAP: 12,
} as const;

/** Collections and the channel this kit owns. */
export const COLL = {
  float: 'meta-home.float',
  touchdays: 'meta-home.touchdays',
  me: 'meta-home.me',
} as const;
export const TOUCH_CHANNEL = 'meta-home.touch';

/** Device-local preference keys (spec 5.5). */
export const HOME_PREF = {
  dimWhenTucked: 'home.dimWhenTucked',
  touchSoundAnywhere: 'home.touchSoundAnywhere',
  /** The last day a touch of mine answered one of theirs: counted once a day. */
  answeredDay: 'home.answeredDay',
  hemisphere: 'hemisphere',
  health: 'home.health',
} as const;

export const DEFAULT_LINKS = {
  cove: '/f/pet-cove',
  invite: '/welcome/invite',
  inbox: '/inbox',
  purse: '/purse',
  wake: '/wake',
  settings: '/settings',
  hub: '/hub',
} as const;
