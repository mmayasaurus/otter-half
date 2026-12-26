// Barnaby's stall: four to six concrete goods, the same on both phones, and what they cost.
import { rollInt, rollItem } from '@/kits/rpg-engine';
import type { Bundle, ContentIndex, Id, MemberId } from '@/kits/rpg-engine';
import { DEFAULT_PRICES, SUPPLY_PRICE, seedOf } from './adapt';
import type { TraderPrices, TraderRow, TraderView } from './adapt';
import { V } from './types';
import type { ItemSeedLike, LatelyEntry, StallDoc, StallGood } from './types';

const FLOOR = 4;
const CAP = 6;
export const BACK = 'back';
/** In the order ties are settled. */
const CORE: { id: Id; from: number }[] = [
  { id: 'spare-line', from: 0 }, { id: 'tumbled-glass', from: 0 }, { id: 'weathered-plank', from: 0 }, { id: 'ember-salt', from: 5 },
];
const GENERIC: TraderRow[] = [
  { what: { k: 'mat', materialId: 'spare-line', n: 3 }, limit: 2 }, { what: { k: 'mat', materialId: 'tumbled-glass', n: 2 }, limit: 2 },
  { what: { k: 'mat', materialId: 'sturdy-patch', n: 1 }, limit: 1 }, { what: { k: 'mat', materialId: 'weathered-plank', n: 2 }, limit: 2 },
];

export interface StallInput {
  runId: string; expeditionId: string; seedKey: string; level: number; chapterIndex: number;
  trader: TraderView | null;
  index: ContentIndex; prices?: TraderPrices;
  /** Percent on every price; 0 for none. */
  traderPct?: number;
  /** What both heroes hold together. */
  held: Record<Id, number>;
  /** The newest broken-down item of seat a and seat b. */
  lately: readonly (LatelyEntry | undefined)[];
  /** How many greetings and shells of our own there are, for a pack that brings none. */
  spare: { greetings: number; shells: readonly string[] };
  now: number;
}

/** The core material the party holds least of, leaving out what is already on the table. */
export function shortOf(held: Record<Id, number>, chapterIndex: number, taken: ReadonlySet<Id>): Id {
  const open = CORE.filter((m) => chapterIndex >= m.from);
  const left = open.filter((m) => !taken.has(m.id));
  const pool = left.length ? left : open;
  return pool.reduce((best, m) => ((held[m.id] ?? 0) < (held[best.id] ?? 0) ? m : best)).id;
}

const rated = (shells: number, pct: number): number => Math.max(1, Math.ceil((shells * (100 + pct)) / 100));

export function buildStall(i: StallInput): StallDoc {
  const { index, trader } = i;
  const prices = i.prices ?? DEFAULT_PRICES;
  const pct = i.traderPct ?? 0;
  const taken = new Set<Id>();
  const goods: StallGood[] = [];
  const itemPrice = (rarity: number, tier?: 0 | 1 | 2): number => rated(prices.items[tier ?? (Math.min(2, rarity) as 0 | 1 | 2)], pct);

  const addMat = (materialId: Id, n: number, limit: number): void => {
    if (taken.has(materialId) || !index.has('material', materialId)) return;
    taken.add(materialId);
    const each = prices.mats[materialId] ?? SUPPLY_PRICE;
    goods.push({ id: `s${goods.length}`, k: 'mat', materialId, n, limit, shells: rated(each * n, pct) });
  };
  const add = (row: TraderRow): void => {
    if (row.what.k === 'short') addMat(shortOf(i.held, i.chapterIndex, taken), 4, row.limit);
    else if (row.what.k === 'mat') addMat(row.what.materialId, row.what.n, row.limit);
    else if (index.has('item', row.what.baseId)) {
      const id = `s${goods.length}`;
      const seed = seedOf(rollItem(row.what.baseId, 1, i.level, i.seedKey, `stall.${id}`, index));
      goods.push({ id, k: 'item', seed, limit: row.limit, shells: itemPrice(1, row.tier) });
    }
  };
  trader?.rows.forEach(add);
  if (goods.length < FLOOR && !trader?.rows.some((r) => r.what.k === 'short')) add({ what: { k: 'short' }, limit: 2 });
  for (const row of GENERIC) if (goods.length < FLOOR) add(row);

  const first = rollInt(i.seedKey, 'stall-owner', 2);
  const back = i.lately[first] ?? i.lately[1 - first];
  const known = back && index.has('item', back.item.baseId) ? back : undefined;
  const kept = goods.slice(0, known ? CAP - 1 : CAP);
  if (known) kept.push({ id: BACK, k: 'item', seed: { ...known.item, plus: 0 }, limit: 1, shells: itemPrice(known.item.rarity), tag: 'brought-back' });

  const greetings = trader?.greetings.length || i.spare.greetings;
  return {
    v: V, runId: i.runId, expeditionId: i.expeditionId,
    shell: trader?.shell || i.spare.shells[rollInt(i.seedKey, 'stall-shell', i.spare.shells.length)] || '',
    greetingId: rollInt(i.seedKey, 'stall-greeting', Math.max(1, greetings)),
    goods: kept, sold: {}, here: {}, at: i.now,
  };
}

export const soldOf = (s: Pick<StallDoc, 'sold'>, slot: string): number => Object.keys(s.sold[slot] ?? {}).length;
export const leftOf = (s: Pick<StallDoc, 'sold'>, g: StallGood): number => Math.max(0, g.limit - soldOf(s, g.id));
/** Copies are numbered, so two taps on the last one ask for the same key and are charged once. */
export const buyKey = (runId: string, slot: string, copy: number): string => `stall.${runId}.${slot}.${copy}`;
export const bundleOf = (g: StallGood): Bundle => (g.k === 'item' ? { items: [g.seed as ItemSeedLike] } : { mats: { [g.materialId]: g.n } });
export const boughtBy = (s: Pick<StallDoc, 'sold'>): number => Object.values(s.sold).reduce((n, c) => n + Object.keys(c).length, 0);
/** The slot and buyer of the newest sale this phone has not shown yet, given what it had counted. */
export function newSale(before: Pick<StallDoc, 'sold'>, after: Pick<StallDoc, 'sold'>, not: MemberId): { slot: string; by: MemberId } | null {
  for (const [slot, copies] of Object.entries(after.sold)) {
    for (const [copy, by] of Object.entries(copies)) if (by !== not && !before.sold[slot]?.[copy]) return { slot, by };
  }
  return null;
}
