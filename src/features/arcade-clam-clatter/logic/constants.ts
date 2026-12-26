// The numbers of the field and the launch (spec 4.2). Changing any of them needs a new RULES_VERSION.

/** Raise it for any change to the simulation, the row generator or the scoring. */
export const RULES_VERSION = 1;

export const COLS = 7;
export const ROWS = 9;
export const CELL = 48;
export const CELLS = COLS * ROWS;
export const FIELD_W = COLS * CELL;
export const FIELD_H = ROWS * CELL;
export const PEARL_R = 7;
/** Pearls start and land here. */
export const LAUNCH_Y = FIELD_H - PEARL_R;
/** Units per step, always. */
export const SPEED = 10;
/** Steps between two pearls of a stream. */
export const RELEASE_GAP = 4;
/** Per pearl per step; leftover distance is dropped. */
export const MAX_CONTACTS = 4;
/** 40 seconds. */
export const MAX_STEPS = 2400;
/** 80 degrees either side of straight up. */
export const AIM_MAX = 839;
/** sin and cos of 10 degrees: nothing flies flatter than that. */
export const MIN_DY = 0.17364817766693033;
export const MAX_DX = 0.984807753012208;
/** 30 degrees, the turn of a current. */
export const TURN_COS = 0.8660254037844386;
export const TURN_SIN = 0.5;
export const PEARLS_START = 6;
export const PEARLS_CALM_EXTRA = 3;
export const PEARLS_MAX = 60;
export const LAUNCH_X_START = 168;
export const LAUNCH_X_MIN = 12;
export const LAUNCH_X_MAX = 324;
export const HITS_MAX = 250;
export const START_ROWS = 3;

/** What a cell can hold. */
export const KIND = { empty: 0, clam: 1, bubble: 2, left: 3, right: 4 } as const;

/** Launches in a Fifteen Launches run. */
export const LAUNCHES = 15;
