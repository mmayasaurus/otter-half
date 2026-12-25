// Numbers and switches of Rather Otter (spec section 4): the only place they live.
import { FLAGS } from '@/kits/party-play-kit';

export const MODULE_ID = 'party-rather';
export const DECK_ID = 'party-rather.dilemmas';

export const SESSION_CARDS = 7;
export const QUICK_CARDS = 1;
export const LAUNCH_CARDS = 3;

export const PAIRS = 20;
export const MIN_POOLS = 10;
export const GAP_MS = 250;
export const COUNTDOWN_MS = 3000;
export const TAP_GUARD_MS = 120;
/** A swipe counts at this much horizontal travel … */
export const SWIPE_PX = 48;
/** … or at this speed (px per ms). */
export const FLICK_PX_MS = 0.4;
/** Below this many pairs picked by both, a run is neither rewarded nor counted. */
export const MIN_SPLIT_BOTH = 10;

/** Pass-the-phone play follows the play kit's own switch; while that is off the option is not offered. */
export const ONE_PHONE: boolean = FLAGS.onePhone;

export const VIEWS = 'party-rather.views';
export const TALLIES = 'party-rather.tallies';
export const TALLIES_ID = 'raft';
export const COUNTED = 'party-rather.counted';
export const PACE_SETTING = 'party-rather.splitPace';

export const HERE_EVERY_MS = 10_000;
export const THINKING_WINDOW_MS = 15_000;
export const PRESENT_WINDOW_MS = 25_000;
export const START_LEAD_MS = 3500;

/** Finished sessions whose totals the lobby tries to add again on one visit. */
export const COUNT_RETRY_MAX = 5;
