// Numbers and names every Adventure module shares through this kit.
import type { CallingId } from '@/kits/rpg-engine';
import type { StationId } from './types';

export const SAVE_V = 1;
/** Compared with campaign.minClientV. */
export const CLIENT_V = 1;

export const COLLECTIONS = {
  campaign: 'rpg-save.campaign', heroes: 'rpg-save.heroes', orders: 'rpg-save.orders',
  assists: 'rpg-save.assists', items: 'rpg-save.items', mats: 'rpg-save.mats', steps: 'rpg-save.steps',
  expeditions: 'rpg-save.expeditions', runs: 'rpg-save.runs', seals: 'rpg-save.seals',
  flags: 'rpg-save.flags', quests: 'rpg-save.quests', stations: 'rpg-save.stations',
  plaques: 'rpg-save.plaques', timers: 'rpg-save.timers', yarn: 'rpg-save.yarn', codex: 'rpg-save.codex',
  receipts: 'rpg-save.receipts',
} as const;
export type CollectionKey = keyof typeof COLLECTIONS;
export const COLLECTION_KEYS = Object.keys(COLLECTIONS) as CollectionKey[];

/** The version of each collection's documents that this build writes. */
export const DOC_V: Record<CollectionKey, number> = {
  campaign: 1, heroes: 1, orders: 1, assists: 1, items: 1, mats: 1, steps: 1, expeditions: 1, runs: 1, seals: 1,
  flags: 1, quests: 1, stations: 1, plaques: 1, timers: 1, yarn: 1, codex: 1, receipts: 1,
};

/** The largest a document may be, as JSON bytes (spec section 5; tested on a simulated year of play).
 * `expeditions` is 3 KB, not the spec's 2: a real story map alone takes up to 2,045 bytes. `items` is 1 KB, not 300 bytes:
 * a gift note holds 140 characters, and an emoji takes four bytes or more. */
export const DOC_CAP: Record<CollectionKey, number> = {
  campaign: 2048, heroes: 1024, orders: 600, assists: 300, items: 1024, mats: 120, steps: 200, expeditions: 3072,
  runs: 8192, seals: 2560, flags: 2048, quests: 600, stations: 300, plaques: 250, timers: 1024, yarn: 400, codex: 150,
  receipts: 700,
};

export const STEPS_PER_DAY = 3;
export const STEPS_CAP = { daily: 9, weekends: 21 } as const;
export const ROUTE_WAIT_MS = 2 * 60 * 60 * 1000;
/** false: my pick stands at once while my partner is not in the app. true: it always waits the two hours. */
export const ROUTE_WAIT_WHEN_PARTNER_OFFLINE: boolean = false;
export const TOGETHER_WAIT_MS = 24 * 60 * 60 * 1000;
/** Off-path runs at full XP, per opener and local day. */
export const OFF_PATH_FULL_XP_RUNS = 6;
export const TOGETHER_XP_PCT = 125;
export const PRESENCE_GRACE_MS = 20_000;
/** memberId of the stand-in Tender and author of Fray-written seals. */
export const FRAY_ID = 'fray';

export const STATION_IDS: readonly StationId[] = ['workbench', 'galley', 'chart-table', 'glasshouse', 'bunkroom', 'hearth'];
/** CallingId declaration order: Fray's loaned Calling is picked from it, so it never changes. */
export const CALLING_ORDER: readonly CallingId[] =
  ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];

export const DRAFT_QUIET_MS = 600;
export const RESOLVE_YIELD_MS = 700;
export const CONFLICT_WAIT_MS = 1500;
export const DAY_MS = 24 * 60 * 60 * 1000;
