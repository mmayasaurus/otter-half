// The difficulty ramp: what a level at a given place on the voyage may contain (spec 6.1).
import type { Band, Objective } from '../types';

/** Which blockers the generator may use. Frozen with the bundled level set. */
export const GEN_FEATURES = Object.freeze({ tangles: true, anchors: true });

export type Goal = Objective['kind'];
type Range = readonly [min: number, max: number];

export interface RampRow {
  /** Last level number (1-based) this row covers. */
  upTo: number;
  glasses: 4 | 5;
  /** Share of levels that use six colours. */
  sixShare?: number;
  specials: 0 | 1 | 2 | 3;
  /** Share of levels with a hole template; 1 = always. */
  holeShare?: number;
  /** Sand cells when the level has sand. */
  sand?: Range;
  /** A fixed sand pattern for the levels that introduce sand; otherwise one is picked. */
  sandPattern?: 'floor' | 'pool' | 'scatter';
  /** Up to a quarter of the sand cells carry two layers. */
  deepSand?: boolean;
  /** Share of levels with sand although clearing it is not a goal. */
  looseSand?: number;
  barnacles?: { count: Range; hits: 1 | 2 | 3; share: number };
  tangles?: { count: Range; share: number };
  anchors?: Range;
  current?: { share: number; every: Range };
  goals: readonly Goal[];
  goalCount: Range;
  /** Base of the first-guess move count, from which score and collect goals are sized (default 16). */
  baseMoves?: number;
}

const EARLY: readonly Goal[] = ['clear-sand', 'collect', 'crack-barnacles', 'score'];
const ALL: readonly Goal[] = ['clear-sand', 'collect', 'crack-barnacles', 'sink-anchors', 'score'];

export const RAMP: readonly RampRow[] = [
  { upTo: 1, glasses: 4, specials: 0, goals: ['score'], goalCount: [1, 1], baseMoves: 8 },
  { upTo: 2, glasses: 4, specials: 1, goals: ['score'], goalCount: [1, 1], baseMoves: 11 },
  { upTo: 3, glasses: 4, specials: 1, goals: ['collect'], goalCount: [1, 1], baseMoves: 11 },
  { upTo: 5, glasses: 4, specials: 2, goals: ['score', 'collect'], goalCount: [1, 1], baseMoves: 14 },
  { upTo: 6, glasses: 4, specials: 2, sand: [8, 14], sandPattern: 'floor', goals: ['clear-sand'], goalCount: [1, 1] },
  { upTo: 7, glasses: 4, specials: 3, sand: [8, 14], sandPattern: 'pool', goals: ['clear-sand'], goalCount: [1, 1] },
  { upTo: 8, glasses: 4, specials: 3, sand: [8, 14], sandPattern: 'scatter', goals: ['clear-sand'], goalCount: [1, 1] },
  { upTo: 9, glasses: 5, specials: 3, sand: [8, 14], looseSand: 0.5, goals: ['collect'], goalCount: [1, 1] },
  { upTo: 11, glasses: 5, specials: 3, sand: [8, 14], looseSand: 0.3, current: { share: 1, every: [5, 5] },
    goals: ['collect', 'clear-sand', 'score'], goalCount: [1, 1] },
  { upTo: 12, glasses: 5, specials: 3, holeShare: 1, sand: [8, 14], goals: ['clear-sand'], goalCount: [1, 1] },
  { upTo: 13, glasses: 5, specials: 3, holeShare: 0.5, sand: [8, 22], looseSand: 0.3,
    current: { share: 0.34, every: [5, 5] }, goals: ['clear-sand', 'collect', 'score'], goalCount: [1, 2] },
  { upTo: 14, glasses: 5, specials: 3, sand: [8, 12], barnacles: { count: [2, 4], hits: 1, share: 1 },
    goals: ['clear-sand', 'crack-barnacles'], goalCount: [2, 2] },
  { upTo: 19, glasses: 5, specials: 3, holeShare: 0.5, sand: [8, 22], looseSand: 0.3,
    barnacles: { count: [2, 4], hits: 1, share: 0.7 }, current: { share: 0.34, every: [5, 5] }, goals: EARLY, goalCount: [1, 2] },
  { upTo: 24, glasses: 5, specials: 3, holeShare: 0.5, sand: [8, 22], deepSand: true, looseSand: 0.3,
    barnacles: { count: [2, 4], hits: 1, share: 0.7 }, current: { share: 0.34, every: [5, 5] }, goals: EARLY, goalCount: [1, 2] },
  { upTo: 25, glasses: 5, specials: 3, sand: [8, 14], tangles: { count: [2, 4], share: 1 },
    goals: ['collect', 'clear-sand'], goalCount: [1, 2] },
  { upTo: 29, glasses: 5, specials: 3, holeShare: 0.5, sand: [8, 22], deepSand: true, looseSand: 0.3,
    barnacles: { count: [2, 6], hits: 1, share: 0.7 }, tangles: { count: [2, 4], share: 0.6 },
    current: { share: 0.34, every: [5, 5] }, goals: EARLY, goalCount: [1, 2] },
  { upTo: 34, glasses: 5, specials: 3, holeShare: 0.5, sand: [8, 22], deepSand: true, looseSand: 0.3,
    barnacles: { count: [2, 6], hits: 2, share: 0.7 }, tangles: { count: [2, 4], share: 0.6 },
    current: { share: 0.34, every: [5, 5] }, goals: EARLY, goalCount: [1, 2] },
  { upTo: 35, glasses: 5, specials: 3, anchors: [1, 2], goals: ['sink-anchors'], goalCount: [1, 1] },
  { upTo: 36, glasses: 5, specials: 3, holeShare: 0.5, sand: [8, 22], deepSand: true, looseSand: 0.3,
    barnacles: { count: [2, 6], hits: 2, share: 0.7 }, tangles: { count: [2, 4], share: 0.6 }, anchors: [1, 2],
    current: { share: 0.34, every: [5, 5] }, goals: ALL, goalCount: [1, 2] },
  { upTo: 48, glasses: 5, sixShare: 0.34, specials: 3, holeShare: 0.67, sand: [8, 26], deepSand: true, looseSand: 0.3,
    barnacles: { count: [3, 8], hits: 2, share: 0.7 }, tangles: { count: [2, 6], share: 0.5 }, anchors: [1, 2],
    current: { share: 0.5, every: [4, 5] }, goals: ALL, goalCount: [1, 2] },
  { upTo: 54, glasses: 5, sixShare: 0.34, specials: 3, holeShare: 0.8, sand: [8, 30], deepSand: true, looseSand: 0.3,
    barnacles: { count: [4, 10], hits: 2, share: 0.7 }, tangles: { count: [2, 8], share: 0.5 }, anchors: [1, 3],
    current: { share: 0.5, every: [4, 4] }, goals: ALL, goalCount: [1, 2] },
  { upTo: 60, glasses: 5, sixShare: 0.34, specials: 3, holeShare: 0.8, sand: [8, 30], deepSand: true, looseSand: 0.3,
    barnacles: { count: [4, 10], hits: 3, share: 0.7 }, tangles: { count: [2, 8], share: 0.5 }, anchors: [1, 3],
    current: { share: 0.5, every: [4, 4] }, goals: ALL, goalCount: [1, 2] },
  { upTo: 72, glasses: 5, sixShare: 0.34, specials: 3, holeShare: 0.8, sand: [8, 30], deepSand: true, looseSand: 0.3,
    barnacles: { count: [4, 10], hits: 3, share: 0.75 }, tangles: { count: [2, 8], share: 0.5 }, anchors: [1, 3],
    current: { share: 0.5, every: [4, 4] }, goals: ALL, goalCount: [1, 3] },
  { upTo: Infinity, glasses: 5, sixShare: 0.5, specials: 3, holeShare: 0.8, sand: [8, 30], deepSand: true, looseSand: 0.3,
    barnacles: { count: [4, 12], hits: 3, share: 0.8 }, tangles: { count: [2, 8], share: 0.5 }, anchors: [1, 4],
    current: { share: 0.67, every: [3, 4] }, goals: ALL, goalCount: [1, 3] },
];

export function rampRow(index: number): RampRow {
  const n = index + 1;
  return RAMP.find((row) => n <= row.upTo) as RampRow;
}

const BANDS: readonly Band[] = ['calm', 'calm', 'rolling', 'calm', 'rolling', 'choppy', 'calm', 'rolling', 'rolling', 'choppy', 'rolling', 'calm'];

/** Target band by position in the chapter; the first chapter turns its two choppy places into rolling, the rest into calm. */
export function bandFor(index: number): Band {
  const band = BANDS[index % 12];
  if (index >= 12) return band;
  return band === 'choppy' ? 'rolling' : 'calm';
}
