// Numbers and names of Something Fishy (spec section 4): the only place they live.
export const MODULE_ID = 'party-fishy';
export const TITLE = 'Something Fishy';
export const TAILS_ID = 'party-fishy.tails';

export const FACTS_PER_ROUND = 5;
export const QUICK_FACTS = 1;
export const LAUNCH_FACTS = 3;
export const LAUNCH_MAX = 5;
export const FAKE_MAX = 40;
export const SOLO_FACTS = 3;
export const PTS_TRUTH = 2;
export const PTS_FOOL = 1;
export const PTS_TEAM = 1;

export const STATEMENT_MIN = 3;
export const STATEMENT_MAX = 80;
export const RESPINS = 2;
export const MAX_ACTIVE_SETS = 3;
export const TALES_EACH = 3;

export const FACT_DECK_ID = 'party-fishy.facts';
export const CATEGORY_DECK_ID = 'party-fishy.categories';

export const VIEWS = 'party-fishy.views';
export const SOLO = 'party-fishy.solo';
export const SECRETS = 'party-fishy.secrets';
export const DRAFTS = 'party-fishy.drafts';
export const TAILVIEWS = 'party-fishy.tailviews';
export const ROUNDS = 'party-fishy.rounds';
export const TALES = 'party-fishy.tales';
export const TALLIES = 'party-fishy.tallies';
export const COUNTED = 'party-fishy.counted';

export const RAFT = 'raft';
/** Finished rounds and sets whose totals the lobby tries to add again on one visit. */
export const COUNT_RETRY_MAX = 5;
/** Finished sets the lobby settles for me on one visit. */
export const SETS_SETTLED_MAX = 3;
/** Pause after the last keystroke before a tale draft is saved. */
export const DRAFT_SAVE_MS = 600;
export const WHEEL_MS = 1600;
/** A locked guess that has not come back after this long gets a second line. */
export const SLOW_TIDE_MS = 8000;
/** Longest line this game puts on the story list. */
export const STORY_LINE_MAX = 120;
/** Finished solo catches are cleared away after this long. */
export const SOLO_KEEP_MS = 45 * 24 * 60 * 60 * 1000;
export const LOG = '[party-fishy]';
