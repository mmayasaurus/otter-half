// arcade-seaglass-kit — Sea Glass Engine. The only public entry of the kit.
// Spec: docs/specs/arcade/arcade-seaglass-kit.md · API guide with examples: ./README.md
export type {
  Special, Tile, SgCell, Objective, CurrentSpec, Band, LevelDef, SgState, Move, InvalidReason, ComboKind, Step,
  MoveTally, ObjectiveStatus, Calibration, BotRng, BoardBeat,
} from './types';
export { SG_SIZE, SG_CELLS, SG_RULES_VERSION, SG_LEVELS_VERSION, NO_GLASS, SG_GLASS, SG_POINTS } from './constants';

export {
  createState, applyMove, isLegalMove, legalMoves, objectiveStatus, starsFor, replay, withExtraMoves,
} from './engine';
export { hintMove, botMove } from './bot';
export { serializeState, deserializeState, SgCodecError } from './codec';
export { sgSeed, sgRng } from './prng';

export { VOYAGE_LEVELS } from './levels/levels.generated';
export { generateLevel, freePlayLevel, validateLevel } from './levels/generate';
export { calibrateLevel, comfortMoves } from './levels/calibrate';
export { parseLevelArt, stateFromArt } from './levels/art';
export { SG_HOWTO, objectiveLabel, describeCell } from './content';

export { SwapBoard } from './ui/SwapBoard';
export type { SwapBoardProps } from './ui/SwapBoard';
export { ObjectiveBar } from './ui/ObjectiveBar';
export { MovesPill } from './ui/MovesPill';
export { CurrentMarker } from './ui/CurrentMarker';
export { SgSettingsRows } from './ui/SgSettingsRows';
export { useSgPrefs } from './ui/prefs';
export { useSwapGame } from './ui/useSwapGame';
export type { RunTotals, SwapGame, SwapGameOptions } from './ui/useSwapGame';
