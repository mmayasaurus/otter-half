// Tideworks config — the ONLY file in the codebase that contains reward amounts (decision D9).
// Tuning changes this file and nothing else.
import type { PairKey, RepeatableKey, UnlockDef } from './types';

export const CAPS = { shellsPerMemberDay: 150, pearlsPerRaftDay: 4, bondXpPerRaftDay: 200 } as const;

/** Shell budget per member per local day. */
export const BUCKETS = {
  checkin: 20, goal: 40, energised: 15, question: 10, games: 40, utility: 10, quest: 20,
} as const;
export type BucketId = keyof typeof BUCKETS;

export interface RepeatableDef {
  shells: number;
  bucket: BucketId;
  bondXp: number;
  /** XP-paying occurrences per member per day (0 = the key never pays XP). */
  xpPerDay: number;
  /** Counter group for xpPerDay; keys in one group share the count. */
  group: string;
  /** Group shown on the purse screen's "Today". */
  family: 'care' | 'ritual' | 'play' | 'tool' | 'quest';
}

export const REWARDS: Readonly<Record<RepeatableKey, RepeatableDef>> = {
  'care.checkin':    { shells: 10, bucket: 'checkin',   bondXp: 10, xpPerDay: 1, group: 'checkin',   family: 'care' },
  'care.goal':       { shells: 5,  bucket: 'goal',      bondXp: 3,  xpPerDay: 8, group: 'goal',      family: 'care' },
  'care.energised':  { shells: 15, bucket: 'energised', bondXp: 5,  xpPerDay: 1, group: 'energised', family: 'care' },
  'ritual.question': { shells: 10, bucket: 'question',  bondXp: 5,  xpPerDay: 1, group: 'question',  family: 'ritual' },
  'ritual.note':     { shells: 2,  bucket: 'utility',   bondXp: 5,  xpPerDay: 2, group: 'keep',      family: 'ritual' },
  'ritual.memory':   { shells: 2,  bucket: 'utility',   bondXp: 5,  xpPerDay: 2, group: 'keep',      family: 'ritual' },
  'tool.use':        { shells: 2,  bucket: 'utility',   bondXp: 1,  xpPerDay: 5, group: 'tool',      family: 'tool' },
  'play.finish':     { shells: 5,  bucket: 'games',     bondXp: 4,  xpPerDay: 3, group: 'play',      family: 'play' },
  'play.win':        { shells: 5,  bucket: 'games',     bondXp: 0,  xpPerDay: 0, group: 'win',       family: 'play' },
  'play.best':       { shells: 5,  bucket: 'games',     bondXp: 0,  xpPerDay: 0, group: 'best',      family: 'play' },
  'quest.scene':     { shells: 10, bucket: 'quest',     bondXp: 10, xpPerDay: 2, group: 'quest',     family: 'quest' },
};

export interface PairDef {
  pearls: number;
  /** Pearl-paying settlements per Raft per day label. */
  pearlsPerDay: number;
  bondXp: number;
  xpPerDay: number;
  /** Short field suffix for the Raft tally (k_<tag>, xk_<tag>). */
  tag: string;
  /** true = outside every daily limit (once per pair id). */
  unlimited?: boolean;
}

export const PAIRS: Readonly<Record<PairKey, PairDef>> = {
  'pair.day':      { pearls: 1, pearlsPerDay: 1, bondXp: 20, xpPerDay: 1, tag: 'day' },
  'pair.pawhold':  { pearls: 1, pearlsPerDay: 1, bondXp: 5,  xpPerDay: 1, tag: 'pawhold' },
  'pair.question': { pearls: 1, pearlsPerDay: 1, bondXp: 10, xpPerDay: 1, tag: 'question' },
  'pair.play':     { pearls: 1, pearlsPerDay: 2, bondXp: 10, xpPerDay: 4, tag: 'play' },
  'pair.crate':    { pearls: 1, pearlsPerDay: 1, bondXp: 10, xpPerDay: 1, tag: 'crate', unlimited: true },
};

/** Who a one-off pays: the request's member, every current member (Pearls and XP once), or the Raft only. */
export type OneOffTo = 'member' | 'each' | 'raft';

export interface OneOffDef {
  to: OneOffTo;
  shells: number;
  pearls: number;
  bondXp: number;
  /** Only this engine may request it. */
  internal?: boolean;
}

const one = (to: OneOffTo, shells = 0, pearls = 0, bondXp = 0, internal = false): OneOffDef =>
  internal ? { to, shells, pearls, bondXp, internal } : { to, shells, pearls, bondXp };

const DENOMINATIONS_SHELLS = [10, 20, 30, 50, 75, 100] as const;
const DENOMINATIONS_PEARLS = [1, 2, 3, 5] as const;

function denominations(): Record<string, OneOffDef> {
  const out: Record<string, OneOffDef> = {};
  for (const n of DENOMINATIONS_SHELLS) {
    out[`milestone.mine.shells-${n}`] = one('member', n);
    out[`milestone.both.shells-${n}`] = one('each', n);
  }
  for (const n of DENOMINATIONS_PEARLS) out[`milestone.purse.pearls-${n}`] = one('raft', 0, n);
  return out;
}

/** One-off keys: uncapped, paid once per (scope, key, sourceId), never touch a tally (spec 4.4). */
export const ONE_OFFS: Readonly<Record<string, OneOffDef>> = {
  'first.try': one('member', 20, 0, 5),
  'milestone.starter': one('member', 150, 0, 0, true),
  'milestone.pairing': one('raft', 0, 5, 40),
  'milestone.otter-made': one('member', 0, 0, 20),
  'milestone.first-touch': one('raft', 0, 0, 20),
  'milestone.bond.level': one('each', 50, 5, 0, true),
  'milestone.keystone.t1': one('member', 25),
  'milestone.keystone.t2': one('member', 50),
  'milestone.keystone.t3': one('member', 100),
  'milestone.keystone.raft.t1': one('each', 25),
  'milestone.keystone.raft.t2': one('each', 50),
  'milestone.keystone.raft.t3': one('each', 100),
  'milestone.set': one('each', 60),
  'milestone.tide.t1': one('each', 40, 2, 30),
  'milestone.tide.t2': one('each', 60, 2, 30),
  'milestone.tide.t3': one('each', 100, 3, 40),
  'milestone.days.10': one('raft', 0, 3),
  'milestone.days.25': one('raft', 0, 4),
  'milestone.days.50': one('raft', 0, 6),
  'milestone.days.100': one('raft', 0, 8),
  'milestone.days.200': one('raft', 0, 10),
  'milestone.days.365': one('raft', 0, 15),
  'milestone.days.year': one('raft', 0, 15),
  'milestone.raft-day': one('raft', 0, 3),
  ...denominations(),
};

/** Bond bands: a name shown beside the level; cosmetic only. `from` is the first level of the band. */
export const BANDS: ReadonlyArray<{ from: number; name: string }> = [
  { from: 1, name: 'Driftmates' },
  { from: 5, name: 'Paw in Paw' },
  { from: 10, name: 'Kelp-tied' },
  { from: 15, name: 'Tide Twins' },
  { from: 20, name: 'Lantern Keepers' },
  { from: 25, name: 'Deepwater Pair' },
  { from: 30, name: 'Stormproof' },
  { from: 40, name: 'Old Salts' },
  { from: 50, name: 'Moon-anchored' },
  { from: 75, name: 'Keepers of the Cove' },
  { from: 100, name: 'Sea-Glass Hearts' },
];

/** Unlock ladder (spec 4.8): open when bondLevel >= level OR raftDay >= day. Titles and lines are in strings.ts. */
export const UNLOCK_RULES: ReadonlyArray<{ level: number; day: number; ids: readonly string[] }> = [
  { level: 3, day: 2, ids: ['pet.shop.shells-1', 'pet.wardrobe'] },
  { level: 5, day: 7, ids: ['pet.shop.pearl', 'meta.tide-goal', 'pet.cove.dock'] },
  { level: 7, day: 10, ids: ['pet.expedition.region-2', 'meta.collections'] },
  { level: 9, day: 18, ids: ['meta.season-path', 'pet.shop.furniture-2'] },
  { level: 10, day: 24, ids: ['pet.cove.area-3', 'meta.keystones'] },
  { level: 12, day: 36, ids: ['pet.critter-1', 'pet.outfits.pairs'] },
  { level: 14, day: 50, ids: ['pet.expedition.region-3', 'play.table-skins'] },
  { level: 16, day: 65, ids: ['pet.cove.area-4', 'pet.growth-cosmetics'] },
  { level: 18, day: 80, ids: ['meta.lantern-coast', 'pet.critter-2'] },
  { level: 20, day: 90, ids: ['pet.cove.lighthouse', 'meta.first-season-keepsake'] },
];

/** Icon and deep link per unlock id. */
export const UNLOCK_META: Readonly<Record<string, Pick<UnlockDef, 'icon' | 'link'>>> = {
  'pet.shop.shells-1': { icon: '🐚' },
  'pet.wardrobe': { icon: '🧣' },
  'pet.shop.pearl': { icon: '🫧' },
  'meta.tide-goal': { icon: '🌊', link: '/' },
  'pet.cove.dock': { icon: '🪵' },
  'pet.expedition.region-2': { icon: '🧭' },
  'meta.collections': { icon: '📔', link: '/logbook' },
  'meta.season-path': { icon: '🍂', link: '/almanac' },
  'pet.shop.furniture-2': { icon: '🪑' },
  'pet.cove.area-3': { icon: '🏝️' },
  'meta.keystones': { icon: '🗝️', link: '/logbook' },
  'pet.critter-1': { icon: '🦀' },
  'pet.outfits.pairs': { icon: '🧦' },
  'pet.expedition.region-3': { icon: '🗺️' },
  'play.table-skins': { icon: '🎴' },
  'pet.cove.area-4': { icon: '⛱️' },
  'pet.growth-cosmetics': { icon: '🌱' },
  'meta.lantern-coast': { icon: '🏮', link: '/purse?view=coast' },
  'pet.critter-2': { icon: '🐡' },
  'pet.cove.lighthouse': { icon: '🗼' },
  'meta.first-season-keepsake': { icon: '🎐', link: '/logbook' },
};

/** Things the ladder must never gate (decision D10): utilities and games. */
export const NEVER_GATED: readonly string[] = [
  'chat', 'lists', 'calendar', 'inbox', 'hub', 'home', 'settings', 'purse', 'games', 'arcade', 'adventure',
  'daily-question', 'paw-hold', 'pouch',
];
export const NEVER_GATED_PREFIXES: readonly string[] = ['word-', 'arcade-', 'table-', 'party-', 'us-', 'rpg-'];

export const PRICE_BANDS = {
  'shells.small':     { currency: 'shells', min: 30,  max: 80 },
  'shells.clothing':  { currency: 'shells', min: 100, max: 250 },
  'shells.furniture': { currency: 'shells', min: 200, max: 600 },
  'shells.theme':     { currency: 'shells', min: 800, max: 1500 },
  'shells.wrap':      { currency: 'shells', min: 10,  max: 10 },
  'shells.lantern':   { currency: 'shells', min: 500, max: 500 },
  'pearls.pair':      { currency: 'pearls', min: 5,   max: 15 },
  'pearls.feature':   { currency: 'pearls', min: 25,  max: 40 },
  'pearls.landmark':  { currency: 'pearls', min: 60,  max: 100 },
} as const;
export type PriceBandId = keyof typeof PRICE_BANDS;

export const SPEND = {
  maxShells: 5000,
  maxPearls: 200,
  undoMs: 600_000,
  undoToastMs: 8000,
  noteMax: 80,
  pendingStaleMs: 30_000,
  pouchAmounts: [10, 25, 50, 100],
} as const;

export const LANTERN = {
  price: PRICE_BANDS['shells.lantern'].max,
  perCoast: 100,
  waypointEvery: 10,
  lineMax: 80,
  pageSize: 20,
  unlockId: 'meta.lantern-coast',
} as const;

export const JANITOR = { keepDays: 35, maxDeletes: 200 } as const;
export const PENDING_MAX = 100;
export const DAY_MS = 86_400_000;

/** Returns one message per catalog item whose price is outside its band (shop modules run this in tests). */
export function lintCatalog(items: { itemRef: string; band: PriceBandId; amount: number }[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    const band = PRICE_BANDS[item.band];
    if (!band) {
      out.push(`${item.itemRef}: unknown price band "${String(item.band)}"`);
      continue;
    }
    if (!Number.isInteger(item.amount) || item.amount < band.min || item.amount > band.max) {
      out.push(`${item.itemRef}: ${item.amount} ${band.currency} is outside ${item.band} (${band.min} to ${band.max})`);
    }
  }
  return out;
}
