// @/core/match — turn-based games for two in a few lines. Reference with examples: docs/api/match.md
//
// Rules modules and their tests import from '@/core/match/game' and '@/core/match/testing' instead: those two
// are pure and load neither React nor the SDK.
export { defineGame, IllegalMove, isIllegalMove, AI_LEVELS, AI_PLAYER, DEFAULT_REWARDS } from './game';
export type {
  AiLevel, AnyGame, Game, GameDef, MatchDoc, MatchResult, MatchStatus, MoveContext, MoveRecord, NoticeContext, NoticeText, Players, RewardRules, Seat,
  SetupContext, Turn,
} from './game';
export { createRng, hashString, matchRng } from './rng';
export type { MatchRng } from './rng';
export { aiSeat, hasAi, matchPath, mayMove, otherSeat, outcomeFor, overKey, seatOf, turnKey } from './logic';
export type { FirstPlayer, MatchView, Outcome } from './logic';
export { highlightKeys, lastMoveInfo, moveLabel, possessive, turnBanner } from './board';
export type { BannerInput, BannerTone, LastMoveInfo, TurnBanner } from './board';
export type { ActionResult, CreateOptions, FailReason } from './engine';
export { matchActions } from './actions';
export type { MatchActions } from './actions';
export { AI_LEVEL_LABELS, AI_NAMES, aiLook, matchPlayers, opponentOf, useMatch, useMatches, useMyTurnCount, useMyTurns } from './hooks';
export type { MatchPlayer, OpenTurn, UseMatch, UseMatches } from './hooks';
export { MatchLobby } from './MatchLobby';
export type { ConfigPickerProps, MatchLobbyProps } from './MatchLobby';
export { MatchShell } from './MatchShell';
export type { MatchShellProps, ResignCopy } from './MatchShell';
export { MatchScreen, boardProps, createMatchFeature } from './createMatchFeature';
export type { BoardProps, MatchFeatureOptions, MatchScreenProps } from './createMatchFeature';
export { replay, testGame } from './testing';
export type { TestGameOptions, TestGameReport } from './testing';
