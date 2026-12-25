// Seal Kit — the Together domain's "hidden until…" mechanics. This file is the kit's only public entry.
// Reference with examples: ./README.md · Spec: docs/specs/us/us-seal-kit.md

// Shared types
export type {
  MemberId, LocalDay, SealStrength, RevealRule, SealErrorCode,
  PairOptions, PairState, SealedPair, PairRule, PairVia,
  Envelope, EnvelopeLook, EnvelopeBox,
  Vote, BlindMatch, OverlapEntry,
  TalkWhere, TalkLaterItem,
} from './types';
export { SealError, sealErrorMessage } from './errors';

// Sealed pair
export { useSealedPair, useSealedPairs, usePrivateDraft } from './use-pair';
export { SealedPairView } from './PairView';
export type { SealedPairViewProps } from './PairView';
export { TeaserField } from './TeaserField';
export { Clam } from './Clam';
export type { ClamProps, ClamState } from './Clam';

// Envelope
export {
  sealEnvelope, useEnvelopes, useEnvelope, useCanOpen, openEnvelope, tellSenderNow, editEnvelope,
  releaseEnvelope, unsendEnvelope, markDone, useDoneAt,
} from './use-envelopes';
export { canOpen, describeRule } from './envelope-logic';
export { EnvelopeCard } from './EnvelopeCard';
export type { EnvelopeCardProps } from './EnvelopeCard';
export { OpenEnvelopeSheet } from './OpenEnvelopeSheet';
export type { OpenEnvelopeSheetProps } from './OpenEnvelopeSheet';

// Blind match
export { useBlindMatch } from './use-blind-match';
export { SwipeStack } from './SwipeStack';
export type { SwipeStackProps } from './SwipeStack';
export { overlapRank, overlapWinners } from './match-logic';

// Responses and talk-later
export { ResponseTray } from './ResponseTray';
export type { ResponseTrayProps } from './ResponseTray';
export { saveForLater, useTalkLater, markTalked, moveTalkLater, removeTalkLater } from './talk-later';
export { SaveForLaterButton, TalkLaterSheet } from './TalkLater';
