// Canvas Kit — palette, paper, widths, tuning numbers, interface copy and the constraint presets.
import type { ConstraintPreset } from './types';

/** Largest quantised coordinate: x and y are integers 0..Q_MAX. */
export const Q_MAX = 1023;

/** The 8 inks on light paper. Drawing data: the one place this kit uses raw colours. */
export const PALETTE: readonly string[] = Object.freeze([
  '#23323A', '#D4443A', '#B36F00', '#2E8550', '#1F78B4', '#7B50B8', '#8A5A33', '#CC3F8A',
]);
/** The same 8 inks tuned for dark paper. */
export const PALETTE_DARK: readonly string[] = Object.freeze([
  '#F4ECDA', '#FF8473', '#FFC94A', '#6AD192', '#62C2F2', '#BBA0F2', '#D6AA7E', '#FF8FC8',
]);
export const PALETTE_NAMES: readonly string[] = Object.freeze([
  'Ink', 'Coral', 'Amber', 'Kelp', 'Lagoon', 'Plum', 'Driftwood', 'Blossom',
]);
export const PAPER: { readonly light: string; readonly dark: string } = Object.freeze({
  light: '#FBF5E6',
  dark: '#17313B',
});
/** The turned corner and the inner shadow of a sheet, matched to its paper (not to the app theme). */
export const PAPER_SHADE = Object.freeze({
  light: { fold: 'linear-gradient(45deg, #efe2c4, #e2cfa6 60%, #f7ecd2)', inner: 'rgb(122 84 30 / 0.12)' },
  dark: { fold: 'linear-gradient(45deg, #2c5260, #21444f 60%, #3a6472)', inner: 'rgb(2 14 22 / 0.42)' },
});
/** Line widths in page units (page width = 1023). */
export const WIDTHS: readonly number[] = Object.freeze([6, 14, 30]);
export const WIDTH_NAMES: readonly string[] = Object.freeze(['Fine', 'Medium', 'Bold']);

/** Every tuning number in one place (spec section 4.1). */
export const LIMITS: {
  MIN_DIST: 3; COMMIT_EPSILON: 1.5; ERASER_SCALE: 3; DPR_CAP: 2;
  MAX_STROKES: 400; MAX_POINTS: 12000; MAX_POINTS_PER_STROKE: 3000; DT_MAX: 10000;
  BATCH_MS: 50; HEARTBEAT_MS: 2000; CONNECT_TIMEOUT_MS: 5000;
  CHUNK_CHARS: 5900; SAVE_MAX_CHARS: 29500; SEALED_CHUNKS: 2; PREVIEW_CHARS: 2048;
  GAP_CAP: 800; HOLD_CAP: 1200; LEAD_IN: 300; END_HOLD: 400;
} = Object.freeze({
  MIN_DIST: 3, COMMIT_EPSILON: 1.5, ERASER_SCALE: 3, DPR_CAP: 2,
  MAX_STROKES: 400, MAX_POINTS: 12000, MAX_POINTS_PER_STROKE: 3000, DT_MAX: 10000,
  BATCH_MS: 50, HEARTBEAT_MS: 2000, CONNECT_TIMEOUT_MS: 5000,
  CHUNK_CHARS: 5900, SAVE_MAX_CHARS: 29500, SEALED_CHUNKS: 2, PREVIEW_CHARS: 2048,
  GAP_CAP: 800, HOLD_CAP: 1200, LEAD_IN: 300, END_HOLD: 400,
});

/** Numbers that are rules rather than tuning (spec 4.1 table); internal to the kit. */
export const RULES = Object.freeze({
  /** a stroke shorter than this (u) and quicker than ACCIDENT_MS is an accidental touch */
  ACCIDENT_DIST: 12,
  ACCIDENT_MS: 150,
  /** ink charged for a one-point stroke (u) */
  DOT_INK: 12,
  /** overshoot `violations` forgives (u) */
  INK_TOLERANCE: 2,
  /** `violations` forgives a stroke ending this long after maxMs */
  TIME_TOLERANCE: 50,
  DECODE_MAX_STROKES: 2000,
  DECODE_MAX_POINTS: 60000,
  /** flatten step for replay and live playout (u) */
  FLATTEN_STEP: 6,
  /** snapshot parts are at most this many characters */
  SNAP_PART_CHARS: 12000,
  SNAP_COOLDOWN_MS: 500,
  SNAP_PART_TIMEOUT_MS: 3000,
  WATCH_BUFFER_MAX: 400,
  WATCH_ASK_MS: 1000,
  /** shown when a snapshot has been pending this long */
  CATCHING_UP_MS: 400,
  PREVIEW_MIN_CHARS: 256,
  ID_MAX: 72,
});

/** Up to this many points on the page, a finished line is followed by a full repaint (a few ms). */
export const TIDY_MAX_POINTS = 4000;

/** Epsilons tried, in order, when a drawing has to be thinned to fit a size. */
export const FIT_LADDER: readonly number[] = Object.freeze([2, 3, 4, 6, 9, 13, 18, 25, 35]);

export const CONSTRAINT_PRESETS: readonly ConstraintPreset[] = Object.freeze([
  { id: 'eight-lines', title: 'Eight Lines', blurb: 'Eight lines. Spend them wisely.', constraints: { maxStrokes: 8 } },
  { id: 'one-breath', title: 'One Breath', blurb: "One line. Don't lift your finger.", constraints: { noLift: true } },
  { id: 'ten-seconds', title: 'Ten Seconds', blurb: 'Ten seconds from the first touch.', constraints: { maxMs: 10000 } },
  { id: 'last-drop', title: 'Last Drop', blurb: 'The bottle is nearly empty. Draw small.', constraints: { inkBudget: 2500 } },
  { id: 'two-crayons', title: 'Two Crayons', blurb: "Coral and Lagoon. That's the whole box.", constraints: { colors: [1, 4] } },
  { id: 'fat-marker', title: 'Fat Marker', blurb: 'Bold lines only. Details are for other days.', constraints: { widths: [2] } },
  { id: 'no-take-backs', title: 'No Take-backs', blurb: 'No undo. Every line stays.', constraints: { undo: false } },
  {
    id: 'squall', title: 'Squall', blurb: 'Five lines, twenty seconds, no undo. Good luck.',
    constraints: { maxStrokes: 5, maxMs: 20000, undo: false },
  },
]);

/** Interface copy (spec 6.2). Warm, short, never about the partner's pace. */
export const COPY = Object.freeze({
  padLabel: 'Drawing page',
  hint: 'Doodle here',
  eraser: 'Eraser',
  undo: 'Undo',
  clear: 'Clear page',
  colorWell: (i: number): string => `Colour: ${PALETTE_NAMES[i] ?? PALETTE_NAMES[0]}`,
  colors: 'Colours',
  widths: 'Line widths',
  tools: 'Tools',
  widthLabel: (i: number): string => `${WIDTH_NAMES[i] ?? WIDTH_NAMES[1]} line`,
  linesLeft: (n: number): string => (n <= 0 ? 'All lines used' : n === 1 ? '1 line left' : `${n} lines left`),
  strokesRefused: (max: number, undo: boolean): string =>
    `${max === 1 ? 'Your one line is used.' : `All ${max} lines used.`}${undo ? ' Undo to swap one.' : ''}`,
  noLiftChip: 'One line, no lifting',
  noLiftRefused: (undo: boolean): string =>
    undo ? 'That was your one line. Undo to try again.' : 'That was your one line.',
  clockIdle: 'The clock starts with your first line.',
  timeLeft: (seconds: number): string => `${seconds} seconds left`,
  timeUp: 'Time. Pens down.',
  inkLabel: 'Ink',
  inkEmpty: 'The ink has run dry.',
  pageFull: 'This page is full. Undo or clear to keep going.',
  live: 'Live',
  liveWaiting: (name: string): string => `A fresh page. Ink shows up here as ${name} draws.`,
  liveWaitingNoName: 'A fresh page. Ink shows up here as your partner draws.',
  liveResting: 'Live ink is resting. The finished doodle lands here either way.',
  liveCatchingUp: 'Catching up',
  liveLabel: 'Live drawing page',
  timeLabel: 'Time left',
  play: 'Play',
  pause: 'Pause',
  watchAgain: 'Watch again',
  skip: 'Skip',
  playItBack: 'Play it back',
  speedLabel: (speed: number): string => `Replay speed, ${speed} ${speed === 1 ? 'time' : 'times'}`,
  position: 'Replay position',
  positionText: (at: number, total: number): string => `${at} of ${total} seconds`,
  blankReplay: 'A blank page',
  arriving: 'The ink is still arriving.',
  handTitle: 'Drawing hand',
  handRight: 'Right',
  handLeft: 'Left',
});
