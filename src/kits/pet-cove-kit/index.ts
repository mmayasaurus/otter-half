// Cove Engine — the only public entry of src/kits/pet-cove-kit. See README.md for the API with examples.
export type {
  MemberId, LocalDay, ServerTime, ModuleId, DeepLink, OtterStage, SkyIcon,
  CareKind, ShareLevel, ShareCategory, CareEntry, CareResult, LogCareInput, CareToastProps,
  CareItemMode, Schedule, PauseSpan, CareItem, CareItemInput, CareItemFilter, Bead, TodayRow, TodayListProps, RhythmStringProps,
  WarmthView, TidesView, CoveTotals, PearlHalfView, TidePoolView, TidePoolMeterProps, WarmthMeterProps,
  Ripple, RippleEvent, RippleTemplate,
  WishChip, WishChipDef, LowTideView, LowTideOpts, LowTideSheetProps, SqueezeButtonProps, ShareDialProps, Whereabouts,
  RaftState, RaftUpView, RaftUpResult, PawHoldProps,
  CovePeekProps, CoveSettings, CovePlace, CoveErrorCode,
  CareDoc, DayMark, MemberState, MineState, WeekDoc, ItemCard, PearlDoc, RaftSettings, NightDoc, CheerDoc, PawMsg,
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
export { isDue, rhythm, beadsFor, pausedDays } from './logic/due';
export { generateRipples } from './logic/ripplesGen';
export { whereaboutsLine } from './logic/whereLogic';

// the care log
export { logCare, undoCare, setCareShare, useCareToday, useCareRange, useGlints } from './care';
export { CareToast, useCareToast } from './ui/CareToast';
export { useShareDefault } from './share';
export { ShareDial } from './ui/ShareDial';

// care items, Today, rhythm
export { saveCareItem, archiveCareItem, joinCareItem, leaveCareItem, useCareItems, completeCareItem, useToday } from './items';
export { rhythmBeads, useRhythm } from './rhythm';
export { TodayList } from './ui/TodayList';
export { RhythmString } from './ui/RhythmString';

// Warmth, tides, the Pearl half, the Tide Pool
export { useWarmth, spendWarmth, markGentleDay } from './warmth';
export { WarmthMeter } from './ui/WarmthMeter';
export { useTides, useCoveTotals } from './tides';
export { usePearlHalf } from './pearl';
export { useTidePool } from './pool';
export { TidePoolMeter } from './ui/TidePoolMeter';

// rest, sky, whereabouts
export { useLowTide, setLowTide, squeeze, useVisibleRestDays, useSheltering, setSheltering, setSky, useSky } from './rest';
export { LowTideSheet, SqueezeButton } from './ui/LowTideSheet';
export { useWhereabouts, setWhereabouts, useMyReturn, clearMyReturn, useCovePresence, usePartnerInCove } from './whereabouts';

// Raft Up
export { nightKey, useRaftUp, raftUp } from './raft';
export { PawHold } from './ui/PawHold';

// the scene, settings, places, the reconciler
export { CovePeek } from './ui/CovePeek';
export { useCoveSettings, useCovePlaces } from './settings';
export { settle } from './settle';

// quiet until they ship (README, "Later")
export { useRipples, noteRippleEvent, attachCheer } from './later';
