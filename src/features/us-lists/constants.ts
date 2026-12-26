// Constants from spec section 4.0. All timestamps come from now(); pure functions take time as an argument.
export const FEATURE = 'us-lists';

export const COLL = {
  lists: 'us-lists.lists',
  items: 'us-lists.items',
  history: 'us-lists.history',
  overrides: 'us-lists.sectionOverrides',
  templates: 'us-lists.templates',
  runs: 'us-lists.runs',
} as const;
export const RUN_CHANNEL = 'us-lists.run';

export const SETTLE_MS = 2000;
/** how long sharing waits for earlier writes to arrive before it gives up */
export const SHARE_WAIT_MS = 8000;
export const UNDO_MS = 5000;
export const AUTO_SWEEP_MS = 12 * 3_600_000;
export const LAST_CALL_MS = 180_000;
export const RUN_MAX_MS = 4 * 3_600_000;
export const PING_COOLDOWN_MS = 30 * 60_000;
export const FLARES_PER_DAY = 3;
export const FLARE_GAP_MS = 60_000;
export const DIGEST_QUIET_MS = 120_000;
export const DIGEST_QUIET_RUN_MS = 20_000;
export const DIGESTS_PER_DAY = 6;
export const DONE_WINDOW_DAYS = 14;
export const DRAWER_DAYS = 30;
export const PURGE_DAYS = 90;
export const DONE_HISTORY_DAYS = 180;
export const BUY_KEEP_DAYS = 180;
export const RUN_KEEP_DAYS = 30;
export const PURGE_LIMIT = 200;
export const MAX_TITLE = 80;
export const MAX_NOTE = 280;
export const MAX_LIST_TITLE = 40;
export const MAX_UNIT = 8;
export const RECENTS_MAX = 12;
export const OFTEN_MAX = 18;
export const SUGGEST_MAX = 6;
export const SWEEP_CHUNK = 50;
export const TEMPLATE_MAX_ITEMS = 150;
export const TWIN_FRESH_MS = 10 * 60_000;
export const CHEER_GAP_MS = 20_000;
export const DAY_MS = 86_400_000;

export const SEEDED_LISTS = [
  { id: 'groceries', kind: 'groceries', title: 'Groceries', emoji: '🛒', pos: 'a0' },
  { id: 'todo', kind: 'todo', title: 'To-dos', emoji: '✅', pos: 'a1' },
] as const;

export const SETTING = {
  seeded: 'us-lists.seeded',
  checkStyle: 'us-lists.checkStyle',
  keepAwake: 'us-lists.keepAwake',
  flares: 'us-lists.flares',
  runSeen: 'us-lists.runSeen',
  digests: 'us-lists.digests',
} as const;
