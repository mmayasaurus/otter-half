import type {
  Behavior, GearTuning, Id, LooseEndDef, MarkId, Signal, Slot, StandingOrders, StatusDef, TraitId, Tuning, Unlock,
} from './types';

/** Bump when a rule change alters any golden replay. Stored with every battle as `engineV`. */
export const ENGINE_V = 1;
/** Expedition generator version, stored in `ExpeditionMap.genV`. */
export const GEN_V = 1;
/** Shape version stamped on every minted item. */
export const ITEM_V = 1;

export const LEVEL_CAP = 30;
/** `XP_TABLE[L - 1]` is what it takes to get from level L to L + 1, for L = 1..29. */
export const XP_TABLE: readonly number[] = /*#__PURE__*/ Array.from({ length: LEVEL_CAP - 1 }, (_, i) =>
  Math.floor((2500 + 1000 * i + 45 * i * i + 50) / 100),
);
export const XP_TOTAL = 8253;

export const FOCUS_MAX = 3;
export const TETHER_MAX = 5;
export const SPLICE_COST = 3;
/** A duration of 99 or more never counts down. */
export const FOREVER = 99;

/** This order is rule-bearing: the mirror rule cashes the first matching mark in it. */
export const MARKS: readonly MarkId[] = ['soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit'];
export const TRAITS: readonly TraitId[] = ['brawn', 'finesse', 'wits', 'heart'];
export const SLOTS: readonly Slot[] = ['tool', 'garb', 'charm', 'memento'];
export const SIGNALS: readonly Signal[] = ['setting-up', 'cover-me', 'going-big', 'your-call', 'untying', 'saving-up'];
export const STANCES: readonly StandingOrders['stance'][] = ['bold', 'steady', 'careful'];

export const ARCHETYPE: Record<LooseEndDef['archetype'] | 'snarl', { tanglePct: number; powerPct: number }> = {
  plain: { tanglePct: 100, powerPct: 100 },
  bruiser: { tanglePct: 160, powerPct: 80 },
  slippery: { tanglePct: 60, powerPct: 140 },
  knotty: { tanglePct: 250, powerPct: 120 },
  snarl: { tanglePct: 800, powerPct: 130 },
};

export const TUNING: Record<Tuning, { foePowerPct: number; tanglePct: number; extraKnots: 0 | 1 }> = {
  gentler: { foePowerPct: 80, tanglePct: 90, extraKnots: 0 },
  standard: { foePowerPct: 100, tanglePct: 100, extraKnots: 0 },
  knottier: { foePowerPct: 115, tanglePct: 110, extraKnots: 1 },
};

export const RULES = {
  startFocus: 1, focusPerRound: 1, guardTakenPct: 50, guardFocus: 1, rallyPct: 30, cashPct: 50,
  mirrorCashPct: 25, corneredPct: 25, mimicPct: 60, adaptsPct: 50, sameAgainPct: 20, fatiguePct: 10,
  cherishedPct: 2, varianceLow: 90, varianceSpan: 21, wanderRound: 3, fuse: 3,
  softCap: { untangle: 10, knotty: 14, snarl: 18 },
} as const;

/** Loot and gear numbers (spec 4.18). The default when a core pack carries no tuning of its own. */
export const GEAR: GearTuning = {
  rarityBase: [2, 3, 5, 7],
  ilvlDiv: 10,
  plusStep: 1,
  rarityWeights: [62, 28, 10, 0],
  traitChancePct: [0, 35, 100, 100],
  pityRare: 9,
  callingLean: 3,
  staleAfter: 8,
  upgradeRarityMult: [1, 1, 2, 3],
  breakDown: {
    0: { 'spare-line': 2 },
    1: { 'spare-line': 3, 'tumbled-glass': 1 },
    2: { 'spare-line': 4, 'tumbled-glass': 2, 'weathered-plank': 1 },
    3: {},
  },
};

export const XP_REWARD = {
  untangle: 10, knotty: 20, scene: 8, camp: 5, snarl: 60, tieup: 8, trader: 0, cache: 0,
  firstSplice: 5, oddJob: 5, togetherPct: 125, offPathAfter: 6, offPathPct: 50,
} as const;

/** The whole schedule, level by level; within a level the order is skill, path, trait, knack. */
export const UNLOCKS: readonly Unlock[] = [
  { level: 1, kind: 'skill', n: 3 },
  { level: 3, kind: 'skill', n: 1 },
  { level: 5, kind: 'skill', n: 1 },
  { level: 5, kind: 'trait', n: 1 },
  { level: 7, kind: 'skill', n: 1 },
  { level: 8, kind: 'knack', n: 1 },
  { level: 9, kind: 'skill', n: 1 },
  { level: 10, kind: 'path', n: 1 },
  { level: 10, kind: 'trait', n: 1 },
  { level: 11, kind: 'skill', n: 1 },
  { level: 15, kind: 'trait', n: 1 },
  { level: 16, kind: 'knack', n: 2 },
  { level: 20, kind: 'path', n: 2 },
  { level: 20, kind: 'trait', n: 1 },
  { level: 24, kind: 'knack', n: 3 },
  { level: 25, kind: 'trait', n: 1 },
  { level: 30, kind: 'trait', n: 1 },
];

/** Guidance for authors (spec 6.2). A 0 means nothing of that kind is authored at that cost. */
export const POWER_BUDGET: Record<0 | 1 | 2 | 3, {
  single: number; marked: number; cash: number; all: number;
  steadyOne: number; steadyBoth: number; coverOne: number; coverBoth: number;
}> = {
  0: { single: 100, marked: 0, cash: 0, all: 0, steadyOne: 0, steadyBoth: 0, coverOne: 0, coverBoth: 0 },
  1: { single: 130, marked: 90, cash: 120, all: 70, steadyOne: 150, steadyBoth: 80, coverOne: 100, coverBoth: 60 },
  2: { single: 190, marked: 150, cash: 170, all: 110, steadyOne: 220, steadyBoth: 130, coverOne: 170, coverBoth: 110 },
  3: { single: 270, marked: 220, cash: 230, all: 160, steadyOne: 320, steadyBoth: 200, coverOne: 260, coverBoth: 200 },
};

/** Always in the index, never authored by packs (spec 4.12). */
export const BUILTIN_STATUSES: readonly StatusDef[] = [
  { id: 'guarded', name: 'Guarding', desc: 'Hits are halved this round.', tag: 'boon', maxStacks: 1, icon: 'st-guarded' },
  { id: 'covering', name: 'Standing Between', desc: 'Takes single hits meant for the partner this round.', tag: 'boon', maxStacks: 1, icon: 'st-covering' },
  { id: 'decoy', name: 'Decoy Out', desc: 'The next single hit goes to the decoy instead.', tag: 'boon', maxStacks: 1, charges: 1, icon: 'st-decoy' },
  { id: 'staggered', name: 'Off Balance', desc: 'Loses its next action.', tag: 'bother', maxStacks: 1, icon: 'st-staggered' },
];

export const SIGNATURE_MOVES: Record<Behavior, readonly Id[]> = {
  'repeat-lock': ['mv-tie-in-a-loop'],
  'flees-unless-cornered': [],
  mimic: ['mv-repeat-it-wrong'],
  weather: ['mv-turn-the-weather'],
  cling: ['mv-latch-on', 'mv-squeeze'],
  dawdle: ['mv-put-it-off'],
  adapts: [],
  fuse: ['mv-tick'],
};
