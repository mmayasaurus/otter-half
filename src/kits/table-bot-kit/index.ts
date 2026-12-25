// @/kits/table-bot-kit — the Tide: a believable opponent for any TableGame. See README.md.

export {
  BLUNDER_ANY, BOT_LEVELS, BotCancelled, BotNoMoves, BotNotToMove, DECISIVE, isBotCancelled, MAX_PLY, PROTOCOL_VERSION, WIN,
} from './types';
export type {
  BotHandle, BotSpec, BotStatus, ChooseOptions, Decision, LevelCard, LevelTuning, Ranked, Scored, SearchContext, SearchInfo,
  SearchJob, Strategy,
} from './types';

export { DEFAULT_LEVELS, levelCard, tuneLevels } from './levels';
export { TIDE_HONOUR_LINE, TIDE_LINES } from './copy';

export { alphaBeta } from './strategies/alphaBeta';
export type { AlphaBetaOptions } from './strategies/alphaBeta';
export { greedy, ruleBased, switchStrategy, withTuning } from './strategies/simple';

export { decide, moveKey } from './decide';
export { serveBot } from './serve';
export { connectBot, localBot } from './connect';

export { argMax, chance, pickOne, shuffleWith } from './rand';
export { checkDeterminize, fakeClock, fixtures, selfPlay } from './testing';
