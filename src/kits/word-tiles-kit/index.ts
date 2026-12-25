// Tile Engine: the rules, the scoring and the brain behind Raft Tiles. Pure logic; see README.md.
export type * from './types';

export {
  BOARD_SIZE, CELL_COUNT, MOORING_CELL, PREMIUM_INFO, RAFT_RULES, RULES_VERSION,
  cellName, cellOf, colOf, isSupported, rowOf, tileValue,
} from './rules';
export { createTestLexicon, createTileLexicon } from './lexicon';
export { TWO_LETTER_WORDS } from './data/twos';
export { COMMON_THREES, COMMON_TWOS } from './data/common-short';
export { checkStructure, validateMove } from './validate';
export {
  TileReplayError, applyMove, finalScores, newGame, reconcileDraft, replay, summarise, visibleRacks,
} from './state';
export { decodeMove, decodeMoves, encodeMove, encodeMoves } from './codec';
export { BOT_LEVELS, REASON_COPY, describeMove } from './copy';
export { SEARCH_NODE_BUDGET, generateMoves, searchMoves } from './search';
export { botMove, pickSwap, rackQuality } from './bot';
export { PAR_FACTOR, analyseGame, coopPar, coopRating, createAnalysis, createParRun } from './analyse';
