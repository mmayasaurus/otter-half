// @/kits/table-shell-kit — the Table Shell: one definition in, a complete table game out. Reference: README.md.
import { lazy } from 'react';

export type {
  AnyTableDef, BarAction, Caption, CatchUpStep, ComfortCards, ComfortLook, ConfirmPolicy, MenuItem, Mover, PlayPhase, ProposeOptions, ResultCopyInput,
  ResultTone, ResultWords, RulesPage, ShellBotHandle, ShellBotLines, ShellLevelCard, TableGameDef, TableLayout, TableLink, UndoChip, ViewProps,
} from './types';
export { SHELL_MODES } from './types';

export { TableGameScreen } from './TableGameScreen';
export type { TableGameScreenProps } from './TableGameScreen';
export { TableLobby } from './TableLobby';
export type { TableLobbyProps } from './TableLobby';
export { NewMatchSheet } from './NewMatchSheet';
export type { NewMatchSheetProps } from './NewMatchSheet';
export { TableShell } from './TableShell';
export type { TableShellProps } from './TableShell';
export { TurnBar } from './TurnBar';
export type { TurnBarProps } from './TurnBar';
export { CatchUp } from './CatchUp';
export type { CatchUpProps } from './CatchUp';
export { MoveLog } from './MoveLog';
export type { MoveLogProps } from './MoveLog';
export { RulesSheet } from './RulesSheet';
export type { RulesSheetProps } from './RulesSheet';
export { OurRulesSheet } from './OurRulesSheet';
export type { OurRulesSheetProps } from './OurRulesSheet';
export { ComfortSheet } from './ComfortSheet';
export type { ComfortSheetProps } from './ComfortSheet';
export { ResultCard } from './ResultCard';
export type { ResultCardProps } from './ResultCard';
export { FairShakeCard } from './small/FairShakeCard';
export { Curtain } from './small/Curtain';
export { ScoreSheet } from './small/ScoreSheet';
export type { ScoreSheetProps } from './small/ScoreSheet';
export { RaceTrack } from './small/RaceTrack';
export { SeriesChip, StakeChip } from './small/chips';
export { HeadStartOffer } from './small/HeadStartOffer';
export { TideMark } from './small/TideMark';

export { moveKey, useTablePlay } from './useTablePlay';
export type { TablePlay } from './useTablePlay';
export { usePlayEvents } from './usePlayEvents';
export { useTableRoute } from './useTableRoute';

export { buildTableLink, parseTableRoute, sanitizeStake } from './route';
export { offeredModes } from './newMatch';
export { dwellMs, planCatchUp, unseenRecords } from './catchup';
export { nextStarter, recordLine, resultHeadline, rulesBlocks, trackLayout } from './result';
export type { TrackLayout } from './result';

/** Every sheet, bar state and small part on one page, for the kit's own bench. */
export const TableShellGallery = lazy(() => import('./gallery/Gallery'));
