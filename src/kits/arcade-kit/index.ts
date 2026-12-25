// @/kits/arcade-kit — the public surface of the Arcade Kit, and the only file other modules may import.
// Reference with examples: README.md in this folder. Contract: docs/specs/arcade/arcade-kit.md section 3.

// ---- types
export type {
  MemberId, ArcadeGameId, PlayModel, ScoreSpec, VariantMeta, GameIconId, ArcadeGameMeta,
  Seed, ComfortLevel, ArcadeLaunch,
  RunContext, RunResult, RewardGrant, RunOutcome, BestEntry, Rivalry, RunDraft,
  SealedPair, ChallengeStyle, ChallengeStatus, CloseReason, ChallengeEntry, ChallengeInput, ChallengeView,
  DailyView, PairBand, ShorelineDay, GhostBlob, InputEvent, InputLog, GhostCursor,
  KelpTugWeek, OutcomeInput, ArcadeMoment, LinkStatus, VersusLink, VersusLinkOpts, Unsub,
  ModeCard, HowToStep, ArcadeLobbyProps, ArcadeShellProps, HudProps, ResultsScreenProps, ResultCardProps,
  ChallengeButtonProps, ChallengeBannerProps, ChallengeRevealProps, OpenChallengesListProps, LaunchNoticeProps,
  ComfortPickerProps, LiveLobbyProps, PartnerPaneProps, SeriesScoreProps, SplitScreenProps, HoldingYourSpotProps,
  GhostBadgeProps, KelpRopeProps, GameIconProps,
} from './types';

// ---- errors
export { ArcadeError, ChallengeError, SealedPairError } from './errors';

// ---- catalog and scores
export { ARCADE_GAMES, getGame, getVariant } from './catalog';
export { availableGames, useAvailableGames } from './store/available';
export { formatScore, compareScores, isBetter } from './logic/scores';
export { KIT_CAPS } from './caps';

// ---- seeds
export { newSeed, seedFrom } from './logic/seeds';
export { dailySeed } from './store/seeds';

// ---- links and pure daily helpers
export { byComfort } from './logic/comfort';
export { challengeLink, dailyLink } from './logic/links';
export { pairBand } from './logic/daily';

// ---- ghosts (pure)
export { encodeInputs, decodeInputs, createInputLog, ghostCursor } from './logic/codec';

// ---- runs, records, outcomes and rewards
export { submitRun, submitCoopRecord, retryRun } from './store/runs';
export { recordOutcome } from './store/outcomes';
export { rewardMoment } from './store/rewards';
export { createChallenge, callChallenge, withdrawChallenge, markChallengeSeen } from './store/challenges';
export { markDailySeen } from './store/daily';

// ---- hooks
export {
  useComfort, usePartnerComfort, useBests, useRivalry, useCoopRecord, useRunDraft, useSealedPair,
  useChallenge, useOpenChallenges, useDaily, useShoreline, useGhost, useKelpTug,
} from './hooks';
export { useArcadeLaunch } from './launch';
export { useVersusLink } from './link';

// ---- components
export { useShellOtter } from './ui/otterMood';
export { ArcadeLobby } from './ui/Lobby';
export { ArcadeShell, ChallengeBanner } from './ui/Shell';
export { Hud } from './ui/Hud';
export { ResultsScreen } from './ui/Results';
export { ChallengeButton, ChallengeReveal, OpenChallengesList, LaunchNotice } from './ui/Challenge';
export { LiveLobby, PartnerPane, SeriesScore, SplitScreen } from './ui/Live';
export { HoldingYourSpot } from './ui/Holding';
export { ResultCard, ComfortPicker, GhostBadge, KelpRope, GameIcon } from './ui/Small';
