// Play Surface: letters, input, round furniture, toasts and vouching for every word game. Reference: README.md
export type {
  EntryResult, FailReason, FoundItem, HowToStep, KeyboardLayout, OwnerStyle, TileSize, TileState, ToastKind, TraceEcho,
  TraceHighlight, TraceMode, TraceOutcome, WordEntryOptions,
} from './types';

export { MARK_RANK, mergeKeyMarks, resultGlyphText, strongerMark, tileLabel } from './marks';
export { ownerStyles, useOwnerStyle } from './owner';
export { OwnerBadge } from './OwnerBadge';
export type { OwnerBadgeProps } from './OwnerBadge';
export { useCalmMode, useHowTo, useWordPrefs } from './prefs';
export type { WordPrefs } from './prefs';
export { WordPrefsSection } from './WordPrefsSection';
export { wordFx } from './fx';

export { LetterTile } from './LetterTile';
export type { LetterTileProps } from './LetterTile';
export { WordRow } from './WordRow';
export type { WordRowProps } from './WordRow';
export { MarkGlyph, MarkLegend, ResultGlyphs } from './MarkGlyph';
export type { MarkGlyphProps, MarkLegendProps, ResultGlyphsProps } from './MarkGlyph';

export { LetterKeyboard } from './LetterKeyboard';
export type { LetterKeyboardProps } from './LetterKeyboard';
export { LetterRack } from './LetterRack';
export type { LetterRackProps } from './LetterRack';
export { useRack } from './rack';
export type { Rack } from './rack';
export { TraceGrid } from './TraceGrid';
export type { TraceGridProps } from './TraceGrid';
export { cellAtPoint, extendPath, isAdjacent, isLegalPath, linePath, pathLetters, snapLine, tapStep } from './trace';

export { FoundWordList } from './FoundWordList';
export type { FoundWordListProps } from './FoundWordList';
export { RoundTimer } from './RoundTimer';
export type { RoundTimerProps } from './RoundTimer';
export { ROUND_GRACE_MS, useServerCountdown, withinRound } from './countdown';
export { WordToastHost } from './WordToastHost';
export type { WordToastHostProps } from './WordToastHost';
export { useWordToast } from './toast';
export type { WordToastApi } from './toast';
export { VouchPrompt } from './VouchPrompt';
export type { VouchPromptProps } from './VouchPrompt';
export { useVouchCount, VouchInbox } from './VouchInbox';
export type { VouchInboxProps } from './VouchInbox';
export { HowToSheet } from './HowToSheet';
export type { HowToSheetProps } from './HowToSheet';

export { useWordEntry } from './useWordEntry';
export type { WordEntry } from './useWordEntry';
export { planFeedback, typeInto } from './entry';
export type { FeedbackPlan } from './entry';
