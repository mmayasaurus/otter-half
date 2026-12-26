// Constants of the hub (spec 4.0). The three switches belong to later phases: their rules and tests ship now, their
// screens do not exist yet, so turning one on takes its UI files first.
export const SHOW_TROPHIES = false;
export const SHOW_TWIST = false;
export const SHOW_TONIGHT = false;

export const DAY_MS = 86_400_000;
export const QUIET_DAYS = 14;
/** Entries of my quiet answers removed per visit, once their match is over. */
export const QUIET_TIDY_MAX = 20;
export const RECENT_FINISHED_DAYS = 30;
export const RECENT_FINISHED_MAX = 10;
/** Core removes the board of a finished match after 60 days; older results have nothing left to open. */
export const BOARD_KEPT_DAYS = 59;
export const FORM_DOTS_ROW = 5;
export const FORM_DOTS_SHEET = 10;
export const SHELF_TIME_CHIPS = [10, 20, 40] as const;
export const YOUR_MOVE_CHIPS = 3;
export const BACK_SHELF_OPEN_MAX = 3;
/** Stamps that land with the full thunk in one visit. */
export const THUNKS_PER_VISIT = 3;

export const TROPHY_WINS_NEEDED = 2; // best of three
export const TROPHY_MIN_LONGEST_MINUTES = 4; // games whose longest sitting is below this do not move trophies
export const TROPHY_POST_WINDOW_DAYS = 7;
export const TROPHY_BY_FAMILY = { board: 'driftwood-crown', hands: 'kelp-cup', dice: 'lucky-limpet' } as const;

export const NIGHT_MINUTES = [10, 20, 40] as const;
export type NightMinutes = (typeof NIGHT_MINUTES)[number];
export const NIGHT_SLOT_CAP: Record<NightMinutes, number> = { 10: 6, 20: 10, 40: 15 }; // minutes per game
export const CAP_RELAX_STEP = 3;
export const CAP_RELAX_MAX = 3;
export const NIGHT_HISTORY_MAX = 10;
