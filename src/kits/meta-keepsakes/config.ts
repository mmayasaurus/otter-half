// Every number of the Logbook in one place (spec section 4).
import type { Rarity, TierKey } from './types';

export const KIT = 'meta-keepsakes';
export const DAY_MS = 86_400_000;

/** Weeks of typical play allowed for tiers 1, 2 and 3 (rule K4). */
export const CAP_WEEKS = [4, 16, 52] as const;
export const RAFT_SHARE = [0.6, 0.8] as const;
export const HIDDEN_SHARE = 0.1;
export const OWN_COUNT = [25, 30] as const;
export const CATALOG_COUNT = [60, 80] as const;

/** Market price of an open half, in Shells. */
export const ITEM_VALUE: Readonly<Record<Rarity, number>> = { common: 20, uncommon: 40, rare: 80 };
/** A spare turns into Shells at half value. */
export const SPARE_VALUE: Readonly<Record<Rarity, number>> = { common: 10, uncommon: 20, rare: 40 };
/** Shells per tier: for each partner (Raft scope) or for the owner (personal). */
export const TIER_SHELLS: Readonly<Record<TierKey, number>> = { '1': 25, '2': 50, '3': 100 };
/** Shells for each partner when a set is complete. */
export const SET_SHELLS = 60;
/** Pearls to the Raft for the Moonstone of a Keystone that needs both. */
export const PAIR_PEARLS = 2;

/** Quiet days before the other side of a halves set opens. */
export const HALF_OPEN_DAYS = 7;

export const EVAL_DEBOUNCE_MS = 300;
export const TOAST_MS = 4500;
export const TOAST_GAP_MS = 600;
/** Stones raised in one breath are gathered this long, so that many of them become one summary. */
export const TOAST_GATHER_MS = 350;
/** On screen this long = seen. */
export const TOAST_SEEN_MS = 1000;
/** More than this many waiting: one summary toast. */
export const TOAST_SINGLE_MAX = 3;
/** Older unseen tiers always go into the summary. */
export const TOAST_FRESH_MS = 48 * 3_600_000;

export const MARK_MAX_KEYS = 200;
export const PIN_MAX = 3;
export const CARD_LIMITS = { title: 48, lines: 6, line: 96, dataBytes: 4096, docId: 80 } as const;
/** Together Days that become a card; after these, every further 365. */
export const TOGETHER_MILESTONES = [10, 25, 50, 100, 200, 365] as const;
/** Every Bond level past this one is a card. */
export const BOND_CARD_ABOVE = 50;

/** Rungs of the economy's unlock ladder; when they open is decided there. */
export const UNLOCKS = { sets: 'meta.collections', keystones: 'meta.keystones', firstSeason: 'meta.first-season' } as const;

/** Units per week for a typical couple, Raft view (rule K4). 'each' and member scope use half. */
export const REFERENCE_PACE: Readonly<Record<string, number>> = {
  'meta.together-days': 3.5,
  'meta.bond-level': 1,
  'meta.pillars': 1,
  'meta.shelves': 1,
  'meta.tried': 2,
  'meta.together': 4,
  'meta.coop': 2,
  'meta.wins': 3,
  'meta.plays': 10,
  'meta.bests': 2,
  'meta.items-found': 4,
  'meta.sets-complete': 0.6,
  'meta.pairs-joined': 0.5,
  'meta.raft-tiers': 2,
  'meta.cards-kept': 0.8,
  'meta.same-day-finds': 1,
};

export const COLL = {
  keystones: `${KIT}.keystones`,
  counters: `${KIT}.counters`,
  private: `${KIT}.private`,
  marks: `${KIT}.marks`,
  items: `${KIT}.items`,
  sets: `${KIT}.sets`,
  cards: `${KIT}.cards`,
  seen: `${KIT}.seen`,
} as const;
export const ALL_COLLS: readonly string[] = Object.values(COLL);
