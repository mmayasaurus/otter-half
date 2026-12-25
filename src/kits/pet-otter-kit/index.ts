// Otter Kit — the only public entry of src/kits/pet-otter-kit. See README.md for the API with examples.
export type {
  MemberId, LocalDay, ServerTime, OtterStage, CoatId, WearSlot, WearableId, KeepstoneId, TraitId, Specialty,
  OtterLook, Traits, Pronouns, OtterProfile, OtterDraft, OtterDoc, NudgeDoc, OtterPose, OtterFace, SkyIcon,
  OtterProps, OtterAvatarProps, PairScene, OtterPairProps, FloatBackdropProps, OtterCreatorProps, OtterCall,
  OtterReactionProps, StageBadgeProps, TraitBarsProps, WearableDef, OtterWriteErrorCode, DuoTitle,
} from './types';
export {
  PRONOUN_PRESETS, STAGES, stageFor, daysToNextStage, stageIndex, TRAITS, topTrait, applyNudge, duoTitle,
  pronounFill, pronounFillMany, cleanName, useOtter, useMyOtter, usePartnerOtter, useDuoTitle, createOtter,
  saveOtter, saveLook, equip, nudgeTraits, setGrowth, OtterWriteError, defaultDraft, validateDraft, Otter,
  OtterAvatar, OtterPair, FloatBackdrop, OtterCreator, OtterReaction, StageBadge, TraitBars, describeOtter,
  describePair, OTTER_CALLS, playOtterCall, WEARABLES, COATS, bibPath, bibMatch, toMemberLook,
} from './pending';
