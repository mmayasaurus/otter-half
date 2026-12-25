// Numbers and names of the Anemone. Spec: docs/specs/word/word-anemone.md
export const MODULE = 'word-anemone';

/** Day 0 of the ring cycle. */
export const EPOCH_DAY = '2026-01-01';

export const MIN_WORD = 4;
export const MAX_ENTRY = 15;

/** Percent of the maximum score at which each of the seven ranks begins. */
export const RANK_PCTS = [0, 5, 15, 30, 50, 70, 100] as const;
/** King Tide needs this many words from each partner. */
export const JOINT_WORDS = 3;
/** Ranks (1 to 7) that report something. */
export const FINISH_RANK = 4;
export const TOGETHER_RANK = 5;

/** A stored pack ring must still have this much to find on this phone's dictionary. */
export const MIN_REQUIRED = 12;
export const DRIFT_TRIES = 5;

export const MAX_BUDS = 5;
export const MAX_OPEN_GIFTS = 3;
export const GIFT_TITLE_MAX = 40;
export const GIFT_NOTE_MAX = 200;

/** A claim made in the last moment of a Raft day still counts. */
export const GRACE_MS = 3000;
/** How many recently closed days are checked for a missing or outdated summary. */
export const SUMMARY_DAYS = 7;
/** Found documents of summarised days older than this are deleted; the summary keeps the list. */
export const KEEP_FOUND_DAYS = 30;
export const SWEEP_BATCH = 100;
export const SEEN_KEEP = 14;

export const DAILY_COLL = `${MODULE}.daily`;
export const ME_COLL = `${MODULE}.me`;
export const DAYS_COLL = `${MODULE}.days`;
export const foundColl = (ringKey: string): string => `${MODULE}.found.${ringKey}`;

export const dailyKey = (dayKey: string): string => `d.${dayKey}`;
export const giftKey = (mailId: string): string => `c.${mailId}`;
export const meId = (ringKey: string, memberId: string): string => `${ringKey}.${memberId}`;

/** Every key ends in the reader's id: the platform clears a key from both inboxes. */
export const noticeKey = (kind: 'rank' | 'bloom' | 'bud', dayKey: string, to: string): string =>
  `${MODULE}:${kind}:${dayKey}:${to}`;
