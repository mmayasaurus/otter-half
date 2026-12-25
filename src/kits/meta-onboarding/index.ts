// Launch Day — install, pairing and the first week. The kit's only public entry; see README.md.
// Screens reach the app through ./shell.ts (lazy); import from here for hooks, pure helpers and components.

import './live/install';

// ---- types ----------------------------------------------------------------------------------------------
export type {
  MemberId, RaftId, DeepLink, DayKey,
  PairState, JoinFailure, RaftPeek, JoinResult, PeekResult, ShareOutcome, Pairing,
  Crate, CrateDay, Plank, PlankId, Journey,
  Platform, PromptOutcome, InstallState,
  GateCtx, GateDecision,
  WelcomeGiftId, BasketKind, ItemState, Basket, TuckResult, BasketApi,
  FirstQuestion, FirstQuestionApi, RewardReceipt,
  Concept, ConceptIntro,
  OnboardingSlots, OtterPose, PushSlotState,
  HomeCard,
} from './types';

// ---- tide codes: pure, dependency-free, importable by the Worker (import './tideCode' directly there) ----
export {
  TIDE_ALPHABET, TIDE_CODE_LENGTH, generateTideCode, normalizeTideCode, isTideCode, formatTideCode,
  extractTideCode, spellTideCode, inviteUrl,
} from './tideCode';

// ---- install --------------------------------------------------------------------------------------------
export { detectPlatform, isStandalone, captureInstallPrompt, useInstallState } from './platform';

// ---- routing --------------------------------------------------------------------------------------------
export { resolveGate } from './gate';
export { OnboardingGate } from './OnboardingGate';
export { OnboardingHost } from './OnboardingHost';

// ---- pairing, journey, basket, first question -------------------------------------------------------------
export { usePairing } from './pairing';
export { useJourney } from './journey';
export { useBasket, useFirstQuestion } from './basket';

// ---- one concept at a time --------------------------------------------------------------------------------
export { useConceptIntro, ConceptLine } from './concepts';

// ---- slots ------------------------------------------------------------------------------------------------
export { registerOnboardingSlots } from './slots';

// ---- screens ----------------------------------------------------------------------------------------------
export { WelcomeFlow } from './screens/WelcomeFlow';
export { InstallCoach } from './screens/InstallCoach';
export { JoinScreen } from './screens/JoinScreen';

// ---- home integration -------------------------------------------------------------------------------------
export { InviteChip } from './home/InviteChip';
export { CratesCard } from './home/CratesCard';
export { PlanksCard } from './home/PlanksCard';
export { useOnboardingHomeCards, OnboardingHomeSlot } from './home/homeCards';
