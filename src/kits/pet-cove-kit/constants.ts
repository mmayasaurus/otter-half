// Every tunable number of the Cove Engine lives here (overview section 3.3). Tuning is a one-file change.
export const COVE = {
  /** Warmth per care entry, tiny versions included. */
  warmthBase: 5,
  /** Base on a gentle day (Low Tide, Sheltering, or after a choppy / foggy check-in). */
  warmthGentleBase: 7,
  /** +1 per full minute after the first, at most this much extra per entry. */
  warmthMinuteBonusMax: 10,
  /** Entries of one kind per day that earn full value; later ones earn `warmthRepeat`. */
  warmthFullPerKind: 3,
  warmthRepeat: 1,
  /** The bank holds this much; anything beyond becomes Tide Pool sparkle. */
  warmthBank: 90,
  /** Fur loft steps (three looks: below the first, between, above the second). */
  loftSteps: [30, 60] as readonly [number, number],
  /** Minutes above this are clamped. */
  minutesMax: 600,
  labelMax: 80,

  /** Voyage costs, for features that preview them. */
  voyageCost: { paddle: 10, drift: 20, long: 30 },

  /** Shells and Bond XP per care entry, for the first `rewardedEntriesPerDay` entries of a day. */
  shellsPerCare: 2,
  xpPerCare: 2,
  xpFirstOfDay: 3,
  rewardedEntriesPerDay: 6,
  /** How long logCare waits for the phone's own storage. */
  storeWaitMs: 50,
  /** How long logCare waits for the otter kit on a day that should bring a new stage. */
  stageWaitMs: 800,
  spareHalfShells: 2,
  pearlPairXp: 5,
  pearlPairXpSameDay: 10,

  /** Tide Pool. */
  dropsPerDay: 3,
  poolTiers: [10, 25, 45] as readonly [number, number, number],
  poolRestScale: 0.4,
  poolCarry: 0.25,
  poolTierRewards: [
    { shells: 10, pearls: 0, xp: 10 },
    { shells: 20, pearls: 0, xp: 20 },
    { shells: 0, pearls: 2, xp: 30 },
  ] as readonly { shells: number; pearls: number; xp: number }[],
  sparkleFull: 30,
  /** Where the three tide marks sit on the glass (fraction of its height). */
  poolMarkAt: [0.22, 0.56, 1] as readonly [number, number, number],
  /** Where the water starts to rise from once there is any. */
  poolFirstAt: 0.15,

  /** Raft Up. */
  nightShiftHours: 5,
  eveningHourDefault: 20,
  asleepHours: 8,
  holdMs: 3000,
  pawPadSize: 132,
  pawBeatMs: 250,
  pawFreshMs: 1200,
  pawPulseMs: 900,
  pawDrainMs: 400,
  kelpShells: 3,
  raftBothXp: 10,

  /** Undo window for a care entry. */
  undoMs: 600_000,
  /** Low Tide may be scheduled at most this many days ahead; closed periods kept. */
  lowTideMaxDays: 30,
  restsKept: 12,
  /** Side-by-side: how long a partner's mark can be confirmed. */
  pawWindowMs: 24 * 3600_000,

  /** Care items. */
  itemsMax: 40,
  titleMax: 60,
  noteMax: 80,
  perDayMax: 12,
  /** Earlier pauses an item remembers. */
  pausesKept: 10,

  /** Rhythm. */
  rhythmHalfLife: 13,
  rhythmLookbackDays: 119,
  rhythmAnytimeHalfLife: 30,
  beadsDefault: 14,

  /** Feed lines for care entries per member per day. */
  feedPerDay: 3,
  /** Reconciler: how far back pending Pearl steps are settled; idle interval. */
  settleLookbackDays: 30,
  settleEveryMs: 30_000,

  /** Ripples (later). */
  rippleShells: 5,
  rippleTrioShells: 10,
  rippleTrioXp: 5,
  cheerMax: 140,
  cheersWaiting: 3,

  /** CovePeek. */
  kelpFullAtTides: 200,
  toastMs: 6000,

  /** Today list: how long a ticked row stays where it is, and how long ticks are ignored once rows have moved. */
  steadyMs: 1500,
  movedMs: 500,
  /** A finger that travels this far (px) is scrolling, not ticking. */
  dragPx: 10,
} as const;

export type CoveConstants = typeof COVE;

/** Collection names. Only this kit writes them. */
export const COLL = {
  care: (month: string) => `pet-cove-kit.care.${month}`,
  items: 'pet-cove-kit.items',
  cards: 'pet-cove-kit.cards',
  days: 'pet-cove-kit.days',
  members: 'pet-cove-kit.members',
  mine: 'pet-cove-kit.mine',
  weeks: 'pet-cove-kit.weeks',
  raft: 'pet-cove-kit.raft',
  nights: 'pet-cove-kit.nights',
  cheers: 'pet-cove-kit.cheers',
} as const;

export const PAW_CHANNEL = 'pet-cove-kit.paw';
export const KIT_ID = 'pet-cove-kit';
/** What my partner's phone is told instead of which `pet-` screen is open. */
export const COVE_AREA = 'cove';
