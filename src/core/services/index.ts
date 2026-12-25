// Platform services: rewards, notifications and inbox, activity feed, stats, day and streak helpers, settings.
// Reference with examples: docs/api/services.md
export { rewards, useWallet, useRewardGranted, useDailyRoom, useLedger } from './rewards';
export type {
  GrantRequest, GrantReceipt, SpendRequest, RewardEvent, SpendEvent, Wallet, WalletData, LedgerData, LedgerEntry,
} from './rewards';
export { DEFAULT_CAPS, XP_PER_SHELL, XP_PER_PEARL } from './rewards.logic';
export type { RewardCaps, CapCounter } from './rewards.logic';
export { levelFor, levelInfo, xpForLevel, xpForNext } from './levels';
export type { LevelInfo } from './levels';

export { notify, canNudge, useInbox, useFeatureBadge, useUnreadCount, useNudge } from './notify';
export type { NotifyOptions, Inbox } from './notify';
export { NUDGE_INTERVAL_MS, READ_TTL_MS, UNREAD_TTL_MS } from './inbox.logic';
export type { InboxData, InboxItem, NotifyKind } from './inbox.logic';

export { activity, useActivity } from './activity';
export type { ActivityPost, ActivityEntry, ActivityFeed } from './activity';
export { describeActivity } from './activity.logic';
export type { ActivityData, ActivityItem, ActivityLine } from './activity.logic';

export { stats, useStats, useRecentlyPlayed } from './stats';
export type { FeatureStats } from './stats';
export type { PlayRecord, PlayResult, Versus, Tally, StatsData, HeadToHead, RecentPlay } from './stats.logic';

export { day, useToday } from './clock';
export { createDay, deviceZone } from './day';
export type { DayKey, DayApi, Clock } from './day';

export { streaks, useStreak, useTogetherStreak } from './streaks';
export type { TogetherStreakView } from './streaks';
export { GRACE_COOLDOWN_DAYS } from './streaks.logic';
export type { StreakView } from './streaks.logic';

export { settings, useSpaceSetting, useMySetting, useMutualOptIn } from './settings';
export type { MutualOptIn } from './settings';
