// Stage Kit — the Sandbar's shared stage. Public entry: nothing else in this folder is importable.
// Presentational only: props in, callbacks out. See README.md.
import { lazy } from 'react';

export type {
  Who, PartnerState, BubbleState, Verdict, OtterMood, StampId, DepthLevel, StageLabels, DeepPartial, BookPage,
  PartySfx, SessionShellProps, PartnerOtterProps, PromptCardProps, DepthBadgeProps, FilterChipsProps,
  ChoiceRowProps, PredictRowProps, BecauseInputProps, SealButtonProps, SealedBubbleProps, RevealStageProps,
  FollowUpProps, StampTrayProps, HostLineProps, WaitingPanelProps, PassThePhoneProps, TalkingOverlayProps,
  SummaryCardProps, ReadAloudBookProps, KeepsakeTileProps, MeterProps, CountdownRingProps,
} from './types';

// ---- frame
export { SessionShell } from './SessionShell';
export { PartnerOtter } from './PartnerOtter';
// ---- prompt
export { PromptCard } from './PromptCard';
export { DepthBadge } from './DepthBadge';
export { FilterChips } from './FilterChips';
// ---- answering
export { ChoiceRow } from './ChoiceRow';
export { PredictRow } from './PredictRow';
export { BecauseInput } from './BecauseInput';
export { SealButton } from './SealButton';
// ---- sealed and reveal
export { SealedBubble } from './SealedBubble';
export { RevealStage } from './RevealStage';
export { FollowUp } from './FollowUp';
export { StampTray } from './StampTray';
export { HostLine } from './HostLine';
// ---- waiting, passing, talking
export { WaitingPanel } from './WaitingPanel';
export { PassThePhone } from './PassThePhone';
export { TalkingOverlay } from './TalkingOverlay';
// ---- endings and keepsakes
export { SummaryCard } from './SummaryCard';
export { ReadAloudBook } from './ReadAloudBook';
export { KeepsakeTile } from './KeepsakeTile';
export { Meter } from './Meter';
export { CountdownRing } from './CountdownRing';
// ---- sound
export { partySfx } from './sfx';

// ---- pure helpers
export { bubbleState, derivePartnerState, popDelay, clampNote, segmentHighlights } from './logic';
export { revealAnnouncement, nodeText, pageAnnouncement, countdownAnnouncement } from './a11y';
// ---- labels
export { DEFAULT_LABELS, StageLabelsProvider } from './labels';

/** Every component in every state, plus the two-phone demo. Lazy: wrap in <Suspense>. */
export const StageGallery = lazy(() => import('./gallery/Gallery'));
