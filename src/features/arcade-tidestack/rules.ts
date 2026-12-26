// Tidestack rules data: every number the simulation, the co-op well and the screens share.
// Changing anything here that alters what a seed produces or how a score is earned needs a RULES_VERSION bump.

export const RULES_VERSION = 1;
export const GAME_ID = 'arcade-tidestack' as const;

/** The well: 8 columns, 16 stored rows in stack coordinates (row 0 floats on the water). */
export const COLS = 8;
export const ROWS = 16;
export const CELL_COUNT = COLS * ROWS;
/** Screen rows 0–13 are visible; screen row 14 and above is over the top line. */
export const VISIBLE_ROWS = 14;
export const TIDE_MAX = 13;

/** One simulation step is 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const SPRINT_STEPS = 7200;
export const READY_STEPS = 90;

/** Same union as the arcade kit's ComfortLevel; declared here so the rules stay free of UI imports. */
export type Comfort = 'calm' | 'rolling' | 'choppy';
export const COMFORT_ORDER: readonly Comfort[] = ['calm', 'rolling', 'choppy'];

export interface ComfortLevers {
  /** Steps per row of fall. */
  gravity: number;
  /** Steps a grounded piece waits before it locks. */
  lockDelay: number;
  /** Lock-timer resets each piece may spend. */
  lockResets: number;
  /** NEXT previews shown. */
  previews: 1 | 2 | 3;
  /** Incoming swell multiplier in half-rows (1 = 0.5x, 2 = 1x, 3 = 1.5x). */
  swellHalves: 1 | 2 | 3;
}

export const COMFORT: Readonly<Record<Comfort, ComfortLevers>> = {
  calm: { gravity: 60, lockDelay: 45, lockResets: 15, previews: 3, swellHalves: 1 },
  rolling: { gravity: 40, lockDelay: 30, lockResets: 12, previews: 2, swellHalves: 2 },
  choppy: { gravity: 24, lockDelay: 21, lockResets: 8, previews: 1, swellHalves: 3 },
};

export type Mode = 'endless' | 'sprint' | 'duel' | 'sandbox';

export interface ModeRules {
  /** The tide timer runs. */
  tideTimer: boolean;
  /** Steps after which the run ends on time, or 0 for none. */
  timeLimit: number;
  /** What a wash-over does. */
  washOver: 'over' | 'bail';
  /** Points taken by a bail-out. */
  bailPenalty: number;
  /** Steps of freeze after a bail-out. */
  bailFreeze: number;
  /** Swells are sent, cancelled and landed. */
  swells: boolean;
  /** Points are counted. */
  scored: boolean;
}

export const MODES: Readonly<Record<Mode, ModeRules>> = {
  endless: { tideTimer: true, timeLimit: 0, washOver: 'over', bailPenalty: 0, bailFreeze: 0, swells: false, scored: true },
  sprint: { tideTimer: true, timeLimit: SPRINT_STEPS, washOver: 'bail', bailPenalty: 500, bailFreeze: 180, swells: false, scored: true },
  duel: { tideTimer: true, timeLimit: 0, washOver: 'over', bailPenalty: 0, bailFreeze: 0, swells: true, scored: true },
  sandbox: { tideTimer: false, timeLimit: 0, washOver: 'bail', bailPenalty: 0, bailFreeze: 60, swells: false, scored: false },
};

/** Steps between a lock and the next spawn. */
export const ENTRY_STEPS = 4;
export const CLEARING_STEPS = 18;
/** Drop inputs are swallowed by the input layer for this many steps after a spawn. */
export const DROP_GUARD_STEPS = 6;
/** The shared well has no clock to hurry anyone, so there a double tap (a quarter of a second) drops one piece only. */
export const COOP_DROP_GUARD_STEPS = 15;
/** At most this many inputs reach one simulation step. */
export const MAX_INPUTS_PER_STEP = 8;

/** Steps before rise number `n` (0-based): 20 s, tightening by a second every two rises, down to 8 s. */
export function riseInterval(n: number): number {
  return Math.max(480, 1200 - 60 * Math.floor(n / 2));
}

/** Rows added by rise number `n`: one row up to n = 35, then the spring tides. */
export function riseAmount(n: number): number {
  return 1 + Math.max(0, Math.floor((n - 24) / 12));
}

/** Points for 0–4 rows cleared by one lock. */
export const ROW_POINTS: readonly number[] = [0, 100, 300, 600, 1000];
export const PEARL_ROW_POINTS = 200;
export const LOW_TIDE_POINTS = 150;
export const CLEAN_RAFT_POINTS = 800;

/** Bonus for the `c`-th consecutive lock that cleared. */
export function chainPoints(c: number): number {
  return c >= 2 ? 50 * (Math.min(c, 11) - 1) : 0;
}

/** Swell rows sent for 0–4 rows cleared (before the chain and clean-raft extras). */
export const SEND: readonly number[] = [0, 0, 1, 2, 3];

/** Co-op voyage: rows needed per stage 1–10 (index 0 is unused). */
export const NEED: readonly number[] = [0, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16];
export const STAGE_COUNT = 10;
export const PIECES_PER_TURN = 3;
/** Co-op voyage: the tide rises every this many pieces. */
export const COOP_RISE_EVERY = 6;

/** Co-op voyage: rows the tide rises every six pieces during `stage`. */
export function coopRise(stage: number): number {
  if (stage <= 3) return 1;
  if (stage <= 7) return 2;
  return 3;
}

/** Input codes shared by both control schemes, the simulation and the echo recording. */
export const IN = {
  LEFT: 1,
  RIGHT: 2,
  CW: 3,
  CCW: 4,
  DOWN: 5,
  DROP: 6,
  POCKET: 7,
} as const;
export type InputCode = (typeof IN)[keyof typeof IN];

/** Echo header: the first recorded event is { step: 0, code: ECHO_HEADER + comfortIndex }. */
export const ECHO_HEADER = 16;
/** An echo whose encoded inputs are longer than this is not stored. */
export const ECHO_MAX_CHARS = 8192;

/** The lines the comfort picker shows for each level. */
export function describeComfort(level: Comfort): string[] {
  switch (level) {
    case 'calm':
      return [
        'Pieces drift down slowly, one row a second',
        'Extra time to settle each piece',
        'See the next three pieces',
        'Swells from your partner arrive at half size',
      ];
    case 'rolling':
      return ['A steady fall', 'Half a second to settle each piece', 'See the next two pieces', 'Swells arrive at full size'];
    case 'choppy':
      return ['A brisk fall', 'A short settle time', 'See only the next piece', 'Swells arrive one and a half times as big'];
  }
}
