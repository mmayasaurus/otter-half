// Tide Chart — Together Days and gentle rituals. The only public entry of the kit, re-exported as `@/core/days`.
// Reference with examples: README.md.
export type {
  AshoreView, ChartDay, DayKey, DayMark, DayRecord, DeepLink, GentleTally, IconSpec, MemberId, Pace, PaceCounts,
  PawHoldView, PawPadState, RewardReceipt, RhythmEvent, RhythmPorts, StampKind, TideChartView, TideGoalView,
  TuckReason, TuckedInView,
} from './types';

// Day keys and day maths
export { addDays, dayKeyAt, diffDays, weekdayOf } from './daykey';
export { daysOfIsoWeek, isoWeekOf } from './isoweek';
export { localDay } from './clock';
export { useLocalDay } from './hooks';

// Stamps, chart, Together Days
export { stampDay } from './stamp';
export { fetchDayRecords, marksFor, myDaysSinceLastStamp } from './records';
export { useDayRecords, useMarksFor, useTideChart, useTogetherDays } from './hooks';

// Paw Hold, Tide Goal, ashore, pace, tucked in
export { useAshore, usePace, usePawHold, useTideGoal, useTuckedIn } from './hooks';
export { isAshore, sharedLoopsPaused, shouldHoldAppNotice } from './ashore';
export { paceCounts } from './pace';

// Gentle tally
export { useTally } from './hooks';
export { bumpTally } from './tally';

// Events and ports
export { onRhythm } from './events';
export { configureRhythm } from './ports';

// Components
export { TideChart } from './components/TideChart';
export { TogetherDays } from './components/TogetherDays';
export { PawHoldPad } from './components/PawHoldPad';
export { TideGoalCard } from './components/TideGoalCard';
export { AshoreBadge, AshoreSheet } from './components/Ashore';
export { PacePicker } from './components/PacePicker';
export { TuckInButton } from './components/TuckInButton';
export { RhythmHost } from './components/RhythmHost';
