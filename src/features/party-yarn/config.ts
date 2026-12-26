// Every number and name the module leans on (spec 4.1). Pure.
import type { YarnDefaults } from './logic/types';

export const ID = 'party-yarn';
export const TITLE = 'Sea Yarn';
export const ICON = '🧶';

export const LENGTHS = [8, 12, 20] as const;
export const DEFAULT_LENGTH = 12;
export const LAUNCH_LENGTH = 6;
export const LENGTH_MIN = 4;
export const LENGTH_MAX = 20;
/** Code points after cleaning. */
export const LINE_MIN = 2;
export const LINE_MAX = 240;
export const LINE_WARN = 220;
export const TITLE_MIN = 2;
export const TITLE_MAX = 40;
/** Yarns being written at the same time; becalmed ones do not count. */
export const MAX_ACTIVE = 3;
export const CANDIDATES = 3;
/** "Neither this time": per writer, per yarn. */
export const FREE_PASSES = 1;

const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;
export const SOLO_BIND_MS = 72 * HOUR_MS;
export const BECALMED_DAYS = 30;
export const LINE_REWARDS_PER_DAY = 4;
export const BOOK_FINISHES_PER_VISIT = 5;
/** How long a send waits for its line document to be confirmed. */
export const FLUSH_WAIT_MS = 8_000;
/** The other phone binds first; this one steps in after a moment. */
export const BIND_BACKUP_MS = 3_000;
export const STALE_DAYS = 365;
export const DRAFT_SAVE_MS = 800;
/** Live hints: how often they are sent, and how long one counts. */
export const HERE_EVERY_MS = 10_000;
export const HERE_TTL_MS = 25_000;
export const TYPING_EVERY_MS = 3_000;
export const TYPING_TTL_MS = 6_000;

export const COLL = {
  lines: 'party-yarn.lines',
  drafts: 'party-yarn.drafts',
  meta: 'party-yarn.meta',
  books: 'party-yarn.books',
} as const;
export const KEY = { defaults: 'party-yarn.defaults', shelfSeen: 'party-yarn.shelfSeen', opened: 'party-yarn.opened' } as const;
export const DECK = { openers: 'party-yarn.openers', twists: 'party-yarn.twists', dice: 'party-yarn.dice' } as const;
export const DEFAULTS: YarnDefaults = { length: DEFAULT_LENGTH, vis: 'line' };
export const channelOf = (matchId: string): string => `party-yarn.m.${matchId}`;
