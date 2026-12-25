// Every number of the game that is a decision rather than a consequence (spec section 4).
import type { BoardKind } from './logic/types';

export const ID = 'word-tidepool';

export interface BoardSpec {
  kind: BoardKind;
  label: string;
  size: 4 | 5;
  minLength: 3 | 4;
  seconds: number;
  /** How many common words a board may hold. */
  band: readonly [number, number];
  plantLongWord: boolean;
  blurb: string;
}

export const BOARDS: Readonly<Record<BoardKind, BoardSpec>> = {
  pool: {
    kind: 'pool', label: 'Pool', size: 4, minLength: 3, seconds: 120, band: [35, 90], plantLongWord: false,
    blurb: '4×4 · words of 3+ letters · 2 minutes',
  },
  lagoon: {
    kind: 'lagoon', label: 'Lagoon', size: 5, minLength: 4, seconds: 150, band: [50, 130], plantLongWord: true,
    blurb: '5×5 · words of 4+ letters · 2½ minutes',
  },
};

/** From tapping Start to the letters appearing. */
export const COUNT_IN_MS = 3000;
/** A finger that was already lifting when time ran out still counts. */
export const GRACE_MS = 250;
export const ASKS_PER_ROUND = 3;
export const GHOST_EVENTS = 150;
/** The sealed envelope of the kit holds 2000 bytes; this leaves room for its own fields. */
export const ENTRY_BYTES = 1900;

export const OPEN_SETS = 3;
export const BANK_AFTER_MS = 72 * 3_600_000;
export const KEEP_FINISHED_SETS = 20;
export const HISTORY_ROWS = 10;

export const DIVE_MS = 300_000;
export const DIP_SAVE_MS = 5000;
export const POOL_LIFE_MS = 7 * 86_400_000;
export const STAR_SHARES = [0.4, 0.6, 0.8] as const;

export const COLL = {
  boards: `${ID}.daily`,
  sets: `${ID}.sets`,
  runs: `${ID}.runs`,
  pools: `${ID}.pools`,
  dips: `${ID}.dips`,
  records: `${ID}.records`,
  found: (poolId: string): string => `${ID}.found.${poolId}`,
} as const;

/** Inbox keys end with the recipient, because clearing a key clears it in both inboxes. */
export const noticeKey = (kind: 'ghost' | 'reveal' | 'coop' | 'coopdone', id: string, to: string): string => `${ID}:${kind}:${id}:${to}`;

export const LOCAL = {
  draft: (roundId: string): string => `${ID}:draft:${roundId}`,
  practice: `${ID}:practice`,
  pending: (poolId: string): string => `${ID}:pending:${poolId}`,
  seenReels: `${ID}:seenReels`,
} as const;

export const SETTING = {
  toldGhost: 'word-tidepool.toldGhost',
  lastSetup: `${ID}.lastSetup`,
  confirmEndEarly: `${ID}.confirmEndEarly`,
  showPreview: `${ID}.showPreview`,
} as const;
