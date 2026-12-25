// Cove Engine — the only public entry of src/kits/pet-cove-kit. See README.md for the API with examples.
export type {
  MemberId, LocalDay, ServerTime, ModuleId, DeepLink, OtterStage, SkyIcon,
  CareKind, ShareLevel, ShareCategory, CareEntry, CareResult, LogCareInput, CareToastProps,
  CareItemMode, Schedule, CareItem, CareItemInput, CareItemFilter, Bead, TodayRow, TodayListProps, RhythmStringProps,
  WarmthView, TidesView, CoveTotals, PearlHalfView, TidePoolView, TidePoolMeterProps, WarmthMeterProps,
  Ripple, RippleEvent, RippleTemplate,
  WishChip, WishChipDef, LowTideView, LowTideOpts, LowTideSheetProps, SqueezeButtonProps, ShareDialProps, Whereabouts,
  RaftState, RaftUpView, RaftUpResult, PawHoldProps,
  CovePeekProps, CoveSettings, CovePlace, CoveErrorCode,
  CareDoc, DayMark, MemberState, MineState, WeekDoc, PearlDoc, RaftSettings, NightDoc, CheerDoc, PawMsg,
  PearlOutcome, PearlStepResult, PoolInput, PoolResult,
} from './types';
export type { DueCtx } from './logic/due';

export { COVE } from './constants';
export { CoveError } from './errors';
export { COVE_PLACES } from './content/places';
export { WISH_CHIPS, CHEER_STARTERS } from './content/copy';

// pure units
export { categoryOf } from './logic/share';
export { computeWarmth, bankWarmth } from './logic/warmthMath';
export { pearlStep, pearlWithdraw } from './logic/pearlMath';
export { raftHold, raftState } from './logic/raftMath';
export { poolState } from './logic/poolMath';
export { isDue, rhythm, beadsFor } from './logic/due';
export { generateRipples } from './logic/ripplesGen';
export { whereaboutsLine } from './logic/whereLogic';

export {
  logCare, undoCare, setCareShare, useCareToday, useCareRange, useGlints, CareToast, useCareToast,
  saveCareItem, archiveCareItem, joinCareItem, leaveCareItem, useCareItems, completeCareItem, rhythmBeads, useRhythm,
  RhythmString, useToday, attachCheer, TodayList,
  useWarmth, spendWarmth, WarmthMeter, markGentleDay, useTides, useCoveTotals, usePearlHalf, useTidePool,
  TidePoolMeter, useRipples, noteRippleEvent,
  useLowTide, setLowTide, squeeze, LowTideSheet, SqueezeButton, useSheltering, setSheltering, useShareDefault,
  ShareDial, setSky, useSky, useWhereabouts, setWhereabouts, useCovePresence, usePartnerInCove,
  useRaftUp, raftUp, PawHold,
  CovePeek, useCoveSettings, settle,
} from './pending';
export { nightKey, useCovePlaces } from './pending2';
