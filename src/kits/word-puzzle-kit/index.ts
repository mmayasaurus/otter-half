// Puzzle Forge — every letter pool, ring, rack, tangle, ladder, cipher and word search on the Word Shore.
// Pure functions: no UI, no storage, no platform calls. The only public entry of this kit; see README.md.

export { ForgeError, GEN_VERSION } from './version';
export { forgeRng } from './stream';
export {
  GRID_BANDS, RACK_BANDS, RING_PACK_MIN, RING_RULES,
} from './tuning';

export { isExpected } from './tiers';
export { answerPool, pickAnswer, pickAnswerAt, seededIndex } from './answers';

export { GRID_DICE } from './dice';
export { generateGrid, gridNeighbours, solveGrid, wordFromPath } from './grid';

export { RING_PACK } from './data/ringPack';
export { fitsRing, generateRing, ringFromPack, ringFromWord, ringIndexAt, solveRing } from './ring';

export { generateRack, solveRack } from './rack';
export { scramble } from './scramble';

export {
  checkLadder, generateLadder, isLadderStep, ladderDistances, ladderHint, ladderWarmth,
} from './ladder';

export {
  applyCipherGuess, cipherConflicts, cipherDigest, cipherGate, encipher, invertKey, isCipherSolved,
  makeCipherKey, makeCipherPuzzle, pickStarters,
} from './cipher';

export {
  fillWordSearch, findPlacement, normalizeSearchWord, placementCells, SEARCH_DIRS,
} from './wordSearch';

export { warmUp } from './warmUp';

export { parseCipher, parseGrid, parseLadder, parseRack, parseRing, parseSearchGrid } from './parse';

export type {
  CipherGate, CipherPuzzle, GridSolution, LadderCheck, LadderPuzzle, LadderWarmth, LetterGrid, RackPuzzle,
  RackSolution, RingFromWord, RingPuzzle, RingSolution, Rng, SearchFail, SearchFillResult, SearchGrid,
} from './types';
export type { WarmUp } from './warmUp';
