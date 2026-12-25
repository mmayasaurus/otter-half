// Every number, key and id of the kit in one place (spec 4.11).
import type { RecapLinks, SuggestionClass } from './types';

export const RECAP_CONFIG = {
  weekly: {
    defaultDow: 0, minRaftAgeDays: 7, softSkipMs: 48 * 3_600_000, homeCardDays: 6, maxFeedItems: 400, maxModules: 40,
  },
  moment: {
    weight: 100, together: 150, reaction: 40, repeat: 3, repeatCap: 6, soloMinWeight: 2, historyDepth: 4,
    excludeKindPrefixes: [
      'purchase.', 'shop.', 'gift.', 'surprise.', 'capsule.', 'wake.', 'recap.', 'report.',
      'repair.', 'conflict.', 'journal.', 'raft-check.', 'mood.', 'checkin.',
    ],
    excludeModules: ['us-raft-check'],
    gatedKindPrefixes: ['care.', 'goal.', 'habit.', 'play.solo', 'solo.'],
  },
  number: {
    crossed: 100, moved: 40, fresh: 30, historyDepth: 3,
    rounds: [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 400, 500], roundStepAbove: 100, yearStep: 365,
  },
  suggestion: {
    historyDepth: 4,
    weights: { crate: 90, day: 80, 'season-step': 70, feature: 60, 'date-idea': 50, evergreen: 10 } as Record<SuggestionClass, number>,
    classRepeatExempt: ['crate', 'day'] as readonly SuggestionClass[],
  },
  raftDay: { rewardKey: 'milestone.raft-day', homeCardDays: 3, repairDays: 30, repairAfterMs: 120_000 },
  ashore: { minGapDays: 3, lookbackDays: 14, rewardKey: 'milestone.welcome-back', giftCooldownDays: 14 },
  firstSeason: {
    unlockId: 'meta.first-season-keepsake', rewardKey: 'milestone.first-season', homeCardDays: 3, lookbackDays: 90,
  },
  // The Logbook's own limits for a card (meta-keepsakes spec 4.13).
  keepsake: { titleMax: 48, lineMax: 96, maxLines: 6 },
  home: { priority: { report: 90, raftDay: 95, firstSeason: 95 } },
  /** How long ensureCurrent lets the lazy source blocks mount before it composes. */
  sourcesGraceMs: 1_500,
  resumeAfterMs: 300_000,
  /** Private "opened" and "chips" marks are dropped after this many days. */
  marksKeepDays: 400,
} as const;

export type RecapConfig = typeof RECAP_CONFIG;

export const MODULE_ID = 'meta-recap';

export const COLL = {
  reports: 'meta-recap.reports',
  raftdays: 'meta-recap.raftdays',
  specials: 'meta-recap.specials',
  settings: 'meta-recap.settings',
  me: 'meta-recap.me',
} as const;

export const FIRST_SEASON_ID = 'first-season';

export const DEFAULT_LINKS: Readonly<RecapLinks> = {
  wake: '/wake',
  logbook: '/logbook',
  home: '/',
  play: '/hub/play',
  together: '/hub/together',
  almanac: '/almanac',
};

/** The nine number sources (spec 4.5): the least value worth showing, and the resting score. */
export const NUMBER_SOURCES = [
  { id: 'together-days', min: 1, base: 20 },
  { id: 'questions', min: 1, base: 16 },
  { id: 'rounds', min: 1, base: 16 },
  { id: 'paw-holds', min: 1, base: 14 },
  { id: 'bond-level', min: 2, base: 12 },
  { id: 'moments', min: 1, base: 10 },
  { id: 'reactions', min: 1, base: 8 },
  { id: 'kept', min: 1, base: 6 },
  { id: 'reports', min: 1, base: 4 },
] as const;
export type NumberSourceId = (typeof NUMBER_SOURCES)[number]['id'];

export const REACTIONS = [
  { id: 'heart', glyph: '❤️', label: 'Heart', left: 'a heart' },
  { id: 'laugh', glyph: '😂', label: 'Laugh', left: 'a laugh' },
  { id: 'wow', glyph: '😮', label: 'Wow', left: 'a wow' },
  { id: 'proud', glyph: '🌟', label: 'Proud of you', left: 'a proud of you' },
  { id: 'hug', glyph: '🤗', label: 'Hug', left: 'a hug' },
] as const;
