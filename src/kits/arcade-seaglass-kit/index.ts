// arcade-seaglass-kit — Sea Glass Engine. The only public entry of the kit.
// Spec: docs/specs/arcade/arcade-seaglass-kit.md · API guide with examples: ./README.md
export type {
  Special, Tile, SgCell, Objective, CurrentSpec, Band, LevelDef, SgState, Move, InvalidReason, ComboKind, Step,
  MoveTally, ObjectiveStatus, Calibration, BotRng, BoardBeat,
} from './types';
export { SG_SIZE, SG_CELLS, SG_RULES_VERSION, SG_LEVELS_VERSION, NO_GLASS, SG_GLASS, SG_POINTS } from './constants';

export {
  createState, applyMove, isLegalMove, legalMoves, hintMove, objectiveStatus, starsFor, replay, withExtraMoves,
  serializeState, deserializeState, SgCodecError, sgSeed,
  VOYAGE_LEVELS, generateLevel, freePlayLevel, validateLevel, calibrateLevel, sgRng, botMove, comfortMoves,
  parseLevelArt, stateFromArt,
  SwapBoard, ObjectiveBar, MovesPill, CurrentMarker, SgSettingsRows, useSgPrefs, useSwapGame,
  SG_HOWTO, objectiveLabel, describeCell,
} from './stubs';
export type { SwapBoardProps, RunTotals, SwapGame } from './stubs';
