// The Almanac — seasons, paths and special days. Public face of the kit, re-exported as `@/core/almanac`.
// Reference with examples: README.md.
import { localDay } from '@/core/days';
import { wirePorts } from './ports';

// The day must be right from the first question on; everything else is connected by the runtime (./wiring.ts).
wirePorts({ localDay });

export type * from './types';

// Calendar
export { firstMonthOfSeason, guessHemisphere, seasonKeyOn, seasonLabel, seasonOn } from './calendar/seasons';
export { moonAt, moonPeaksBetween, moonTideOn } from './calendar/moon';
export { tideWindow } from './calendar/tides';
export { raftDayDate, raftDayNumberOn } from './calendar/raftday';
export { nextOccurrence, yourDayOn, YOUR_DAYS_MAX } from './calendar/yourdays';
export { almanacBetween, getAlmanac, isActive } from './store';
export { useAlmanac, useAlmanacSettings, useAlmanacYear } from './hooks';

// Seasonal picking
export { rankSeasonal } from './pick';
export { seasonalPick } from './store';
export { ALMANAC_TAGS, isAlmanacTag } from './content/tags';

// Season paths, Your Days, Raft Day, earned items
export { ALMANAC_ITEMS, PATH_HEADLINE_STEP, PATH_STEPS, PATHS } from './content/paths';
export { useEarnedItems, usePrepPrompts, useRaftDay, useRaftDays, useSeasonPath, useYourDays } from './hooks';
export { catalogStatus, hasEarned } from './store';

// Screens and components
export { AlmanacRuntime, AlmanacScreen } from './lazy';
export { DayGarland, MoonGlyph } from './components/art';
export { PathTrail } from './components/PathTrail';
export { PrepCard, SeasonBadge, SeasonPathCard, TodayRibbon } from './components/pieces';
export { SeasonQuestionSheet } from './components/SeasonQuestionSheet';
export { YourDaysEditor } from './components/YourDaysEditor';
export { almanacSlots } from './slots';

// Tests and the demo page only
export { setAlmanacPorts } from './ports';
