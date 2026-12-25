// Public types of the Sea Glass engine. See docs/specs/arcade/arcade-seaglass-kit.md section 3.2.

export type Special = 'wave-h' | 'wave-v' | 'whirlpool' | 'moonstone';

export interface Tile {
  /** 0..5, or NO_GLASS (-1) for an anchor or a moonstone. */
  glass: number;
  special?: Special;
  /** Held in kelp: fixed in place until freed. */
  tangled?: boolean;
  /** Colourless, never matches, sinks when it reaches the seabed cell of its column. */
  anchor?: boolean;
}

export interface SgCell {
  /** null only for holes and barnacle cells (at rest). */
  tile: Tile | null;
  /** Layers of sand on the floor of this cell. */
  sand: 0 | 1 | 2;
  /** Hits left; a barnacle cell holds no tile. */
  barnacle: 0 | 1 | 2 | 3;
  /** Not part of the board. */
  hole: boolean;
}

export type Objective =
  | { kind: 'score'; target: number }
  | { kind: 'collect'; glass: number; count: number }
  | { kind: 'clear-sand' }
  | { kind: 'sink-anchors'; count: number }
  | { kind: 'crack-barnacles'; count: number };

/** dir +1 = toward higher columns. */
export interface CurrentSpec { row: number; dir: -1 | 1; every: number; }

export type Band = 'calm' | 'rolling' | 'choppy';

export interface LevelDef {
  /** 'v-001' voyage, 'g-<index>-<seed36>' generated, 'f-<seed36>-<moves>' free play. */
  id: string;
  /** 0-based position on the voyage; 0 for free play. */
  index: number;
  /** 4, 5 or 6. */
  glasses: number;
  /** packCells(holes, 1); '' means no holes. */
  mask: string;
  /** packCells(presetCodes, 6). */
  presets?: string;
  moves: number;
  /** Empty = score run: ends (as 'won') when the moves run out. */
  objectives: Objective[];
  current?: CurrentSpec;
  /** Which specials can be made: 0 none, 1 Wave, 2 + Whirlpool, 3 + Moonstone (default 3). */
  specials?: 0 | 1 | 2 | 3;
  /** Ascending score thresholds. */
  stars: [number, number, number];
  /** Bot-calibrated pass-rate band. */
  band: Band;
}

export interface SgState {
  level: LevelDef;
  /** Length 56. */
  cells: SgCell[];
  movesLeft: number;
  /** Valid moves applied so far. */
  movesMade: number;
  score: number;
  /** One entry per objective, counting up. */
  progress: number[];
  /** Valid moves until the current shifts; 0 when the level has no current. */
  currentIn: number;
  /** uint32 state of the refill stream. */
  rng: number;
  status: 'playing' | 'won' | 'lost';
}

/** a = the cell the gesture started on, b = the neighbouring cell it moved to. */
export interface Move { a: number; b: number; }

export type InvalidReason = 'not-playing' | 'not-adjacent' | 'fixed' | 'no-match';
export type ComboKind = 'cross' | 'tidal-cross' | 'maelstrom' | 'wave-tide' | 'whirl-tide' | 'full-moon';

export type Step =
  | { t: 'swap'; a: number; b: number }
  | { t: 'invalid'; a: number; b: number; why: InvalidReason }
  | { t: 'activate'; at: number; special: Special; cells: number[]; combo?: ComboKind }
  | {
      t: 'clear'; chain: number; points: number;
      /** Cells whose tile was removed. */
      cells: number[];
      /** Match groups of this pass (empty if only specials fired). */
      groups: Array<{ glass: number; cells: number[] }>;
      /** Cells that lost one sand layer. */
      sand: number[];
      /** Barnacle cells hit (one hit each). */
      barnacleHits: number[];
      /** Subset of barnacleHits that reached 0. */
      barnaclesGone: number[];
      /** Tangled tiles freed (tile stays). */
      untangled: number[];
    }
  | { t: 'special'; at: number; special: Special; glass: number; from: number[] }
  | { t: 'fall'; falls: Array<{ from: number; to: number }> }
  | { t: 'refill'; cells: number[]; glasses: number[] }
  | { t: 'sink'; cells: number[]; points: number }
  | { t: 'current'; row: number; dir: -1 | 1; moves: Array<{ from: number; to: number }> }
  | { t: 'reshuffle'; reason: 'no-moves'; moves: Array<{ from: number; to: number }>; washedIn?: number }
  | { t: 'finale'; cells: number[]; specials: Special[]; points: number }
  | { t: 'end'; status: 'won' | 'lost' };

export interface MoveTally {
  valid: boolean;
  /** Score gained by this move, everything included. */
  points: number;
  /** Every cell whose tile was removed, in order (a cell can repeat). */
  cleared: number[];
  /** Length 6: tiles removed per glass. */
  byGlass: number[];
  /** Length 6: tile points (with chain multiplier) per glass, bonuses excluded. */
  pointsByGlass: number[];
  /** Highest chain number reached in this move. */
  chains: number;
  specialsMade: Special[];
  specialsUsed: Special[];
  sand: number; barnacles: number; untangled: number; anchors: number;
  currentShifted: boolean;
  reshuffled: boolean;
}

export interface ObjectiveStatus { objective: Objective; done: number; goal: number; met: boolean; }

export interface Calibration {
  /** 0..1 */
  passRate: number;
  /** Over winning runs. */
  avgMovesLeft: number;
  /** Per run: movesMade when the objectives were met, 99 if never; sorted. */
  needed: number[];
  /** Final scores of winning runs, sorted. */
  winScores: number[];
}

/** Minimal random source the bot needs; the platform Rng satisfies it. */
export interface BotRng { next(): number; }

export type BoardBeat = 'chain3' | 'chain5' | 'special' | 'combo' | 'current' | 'reshuffle' | 'won' | 'lost';
