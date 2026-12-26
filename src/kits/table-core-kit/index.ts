// @/kits/table-core-kit — the Table Engine: rules contract, seeds, sealed state, matches, solo, results. Headless.
// Reference with examples: README.md next to this file.
//
// The kit's own files do nothing on import, so rules files that run in a bot's Web Worker may use this entry too.
export { HIDDEN, IllegalMoveError, TableError, otherSeat } from './types';
export type {
  Applied, Ask, BotChooser, BotLevel, BreakdownLine, CatalogEntry, CatchUpRun, Comfort, FairSeal, Feat, HeadStart, HeadStartOption,
  HeadToHead, LuckReport, MatchSummary, MemberId, ModuleId, NewMatchOptions, NoticeKind, Outcome, PlayFailReason, PlayResult, PresetKind,
  ReactionId, ResultRecord, RulePreset, RuleSpec, Sealed, Seat, SeatInfo, SeedCursor, Series, ServerTime, SessionOptions, SetupContext,
  SoloSession, TableCaps, TableErrorReason, TableEvent, TableGame, TableMode, TableNotice, TableSession, ToMove, TurnRecord,
} from './types';

export { fork, newSeed, nextInt, nextInts, seedWords, shuffled } from './seed';
export { canonicalJson, isSealed, maskEvents, maskFor, seal, unseal } from './seal';

export { TABLE_CAPS, TABLE_CATALOG, availableModes, catalogEntry, payFor } from './catalog';
export { ERROR_TEXT, MESSAGES, REACTIONS, RULE_NAME_IDEAS } from './copy';
export { applyPreset, defaultRules, matchPreset, normalizeRules, ruleChips } from './rules';
export { DEFAULT_COMFORT, confirmPolicy } from './comfort.logic';
export { headToHead, personalBest } from './results.logic';
export { fuzzSelfPlay, replay } from './testing';
export type { FuzzOptions, FuzzReport, TaggedMove } from './testing';

export {
  answerMatchDraw, createTableMatch, keepMatch, matchLink, offerMatchDraw, shelveMatch, stablePlayers, unshelveMatch, useTableMatches,
} from './matches';
export { useSoloSession, useSoloSummary, useTableSession, useTabletopSession } from './useTableSession';
export type { SoloSummary } from './useTableSession';
export { useOurRules } from './ourRules';
export type { OurRules } from './ourRules';
export { useComfort, useLearnerHints } from './comfort';
export { useResults } from './results';
export { recordLiveResult, recordPractice } from './live';
export type { LiveResult, PracticeResult } from './live';
export { startSeries, useSeries } from './series';
