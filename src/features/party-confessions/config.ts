// Numbers and switches of Otter Confessions (spec section 4): the only place they live.
import { FLAGS } from '@/kits/party-play-kit';

export const MODULE_ID = 'party-confessions';
export const WHICH_DECK_ID = 'party-confessions.which';
export const NEVER_DECK_ID = 'party-confessions.never';

export const WHICH_CARDS = 10;
export const NEVER_CARDS = 8;
export const QUICK_CARDS = 3;
/** Rounds of a Moonpath launch: from 1 to a full stack. */
export const LAUNCH_WHICH = 5;
export const LAUNCH_NEVER = 4;
/** From this many cards answered by both, a session pays the standard tier. */
export const STANDARD_MIN = 6;

/** How long a finished answer can still be changed before it seals itself. */
export const AUTO_SEAL_MS = 700;
export const CASE_SECONDS = 30;
export const BOTTLE_MAX = 100;
export const PARTNER_PLACEHOLDER = '@partner';
/** The story list takes this much text; keepsake titles take this much. */
export const STORY_MAX = 120;
export const SHELF_TITLE_MAX = 60;
export const SHELF_TEXT_MAX = 140;

/** Pass-the-phone play follows the play kit's own switch; while that is off the option is not offered. */
export const ONE_PHONE: boolean = FLAGS.onePhone;

export const VIEWS = 'party-confessions.views';
export const TITLES = 'party-confessions.titles';
export const TALLIES = 'party-confessions.tallies';
export const TALLIES_ID = 'raft';
export const COUNTED = 'party-confessions.counted';
export const CASE_SETTING = 'party-confessions.caseTimer';
export const CONFIRM_SETTING = 'party-confessions.confirmSeal';

export const HERE_EVERY_MS = 10_000;
export const THINKING_WINDOW_MS = 15_000;
export const PRESENT_WINDOW_MS = 25_000;
/** Things the lobby puts right on one visit, at most. */
export const REPAIR_MAX = 5;
