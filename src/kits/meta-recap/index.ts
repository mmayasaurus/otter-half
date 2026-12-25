// The Tide Report kit: weekly recap, Raft Day, First Season Together and the welcome back. The only public entry;
// see README.md for signatures and examples. Importing it installs the live engine.
import './live';

export type {
  AshoreInput, CardSlot, DayKey, DayMark, DeepLink, FirstSeasonInput, FreshItem, HomeCard, IconSpec, KeepsakeCard, MemberId,
  RaftDayCardData, RaftDayInput, RaftDayRow, ReactionId, RecapFeature, RecapFeedItem, RecapLinks, RecapSourceProps, RecapWiring,
  ReportCard, ReportHistory, ReportInput, SceneId, SeasonId, SettingsSection, SuggestionCandidate, SuggestionClass, TideReport,
} from './types';
export { RECAP_CONFIG } from './config';
export { configureRecap } from './wiring';

// pure logic
export { hash32 } from './logic/hash';
export { nextDueReport, previousRaftDay } from './logic/dates';
export { isReportable } from './logic/privacy';
export { composeReport, pickNumber, pickSuggestion, scoreMoment, weekHasActivity } from './logic/compose';
export { fillCard, toKeepsake } from './logic/cards';
export { composeRaftDay } from './logic/raftday';
export { composeFirstSeason } from './logic/firstSeason';
export { composeAshore } from './logic/ashore';

// hooks
export { recapSystemCards } from './systemCards';
export {
  useAshoreCards, useRaftDayCard, useReportList, useReportSettings, useTideReport, useTideReportState, useWelcomeBackSetting,
} from './hooks';
export type { RaftDayCardState, TideReportState } from './hooks';

// components
export { RecapHost } from './ui/RecapHost';
export { TideReportScreen } from './ui/TideReportScreen';
export { RaftDayCard } from './ui/RaftDayCard';
export { AshoreCards } from './ui/AshoreCards';
export { ReportDaySetting, recapSettingsSection } from './ui/ReportDaySetting';
