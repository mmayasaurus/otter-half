// The only file that knows the shapes of content: everything a screen shows about an item, a recipe or a material goes
// through here. Unknown content (a newer build's item, a chapter that is not loaded) becomes a wrapped stand-in.
import { breakdownYield, itemStatPct, upgradeCost } from '@/kits/rpg-engine';
import type {
  CallingId, ConditionDef, ContentIndex, Id, ItemBaseDef, ItemInstance, ItemTraitDef, MaterialDef, OriginDef, RecipeDef, Slot, TwinDef,
} from '@/kits/rpg-engine';
import { COPY } from '../copy';

export const SLOTS: readonly Slot[] = ['tool', 'garb', 'charm', 'memento'];
export const isSlot = (s: string | undefined): s is Slot => SLOTS.includes(s as Slot);

/** The kit passes the partner's worn items to `deriveStats`, so our numbers have to as well (spec 11.4, row 1). */
export const PASS_PARTNER_GEAR = true;
export const EXTRA_LINE_LEVEL = 5;
export const LINE: Id = 'spare-line';
/** One pair of paws stops here; the engine prices everything above it for two keys. */
export const ONE_KEY_MAX = 3;

export type Counts = Record<Id, number>;
export interface Named { name: string; desc: string }
export interface ItemView {
  item: ItemInstance;
  /** False for something this build has no page for: it can be looked at and kept, nothing else. */
  known: boolean;
  name: string;
  /** undefined when unknown. */
  slot: Slot | undefined;
  art: Id;
  /** What ItemCard wants. */
  base: { id: Id; name: string; slot: Slot; text?: string; art?: Id };
  stat: number;
  trait?: Named;
  callings: CallingId[];
}

export function viewItem(item: ItemInstance, c: ContentIndex): ItemView {
  const def = c.get<ItemBaseDef>('item', item.baseId);
  const trait = item.traitId === undefined ? undefined : c.get<ItemTraitDef>('trait', item.traitId);
  const name = def?.name ?? COPY.unknownName;
  const art = def?.art ?? item.baseId;
  return {
    item, known: def !== undefined, name, slot: def?.slot, art,
    base: { id: item.baseId, name, slot: def?.slot ?? 'memento', art, ...(def?.text ? { text: def.text } : {}) },
    stat: itemStatPct(item), callings: def?.callings ?? [],
    ...(trait ? { trait: { name: trait.name, desc: trait.desc } } : {}),
  };
}

export const slotOf = (item: ItemInstance, c: ContentIndex): Slot | undefined => c.get<ItemBaseDef>('item', item.baseId)?.slot;

// ---- Twins

export interface TwinView { id: Id; name: string; line: string; otherId: Id; otherName: string; otherArt: Id }
export function twinOfItem(baseId: Id, c: ContentIndex): TwinView | undefined {
  const key = c.get<ItemBaseDef>('item', baseId)?.twin?.id;
  const twin = key ? c.get<TwinDef>('twin', key) : undefined;
  if (!twin) return undefined;
  const otherId = twin.halves[0] === baseId ? twin.halves[1] : twin.halves[0];
  const other = c.get<ItemBaseDef>('item', otherId);
  return { id: twin.id, name: twin.name, line: twin.line, otherId, otherName: other?.name ?? COPY.unknownName, otherArt: other?.art ?? otherId };
}
export interface TwinPair { id: Id; name: string; line: string; halves: [Id, Id] }
export function twinById(id: Id, c: ContentIndex): TwinPair | undefined {
  const t = c.get<TwinDef>('twin', id);
  return t ? { id: t.id, name: t.name, line: t.line, halves: t.halves } : undefined;
}

// ---- prices

export interface MendStep { mats: Counts; workbench: number; to: number }
/** The next one-key step, or null when one pair of paws has done all it can. */
export function mendStep(item: ItemInstance, c: ContentIndex): MendStep | null {
  if (!c.has('item', item.baseId)) return null;
  const next = upgradeCost(item, c);
  return next && !next.twoKey ? { mats: next.mats, workbench: next.workbench, to: item.plus + 1 } : null;
}

export function yieldOf(item: ItemInstance, c: ContentIndex, workbench = 1): Counts {
  if (!c.has('item', item.baseId)) return {};
  const mats = { ...breakdownYield(item, c) };
  if (!Object.keys(mats).length) return {};
  if (workbench >= EXTRA_LINE_LEVEL) mats[LINE] = (mats[LINE] ?? 0) + 1;
  return mats;
}

export function addCounts(...all: Counts[]): Counts {
  const out: Counts = {};
  for (const one of all) for (const [id, n] of Object.entries(one)) out[id] = (out[id] ?? 0) + n;
  return out;
}

// ---- materials

export type MaterialClass = 'material' | 'ingredient' | 'supply';
export interface MaterialView {
  id: Id; name: string;
  /** The name inside a sentence: "4 spare line". */
  said: string;
  desc: string; cls: MaterialClass; buff?: string; order: number;
}

/** An unknown material counts as an ingredient, under a name made from its id. */
export function viewMaterial(id: Id, c: ContentIndex): MaterialView {
  const all = c.all('material') as MaterialDef[];
  const order = all.findIndex((m) => m.id === id);
  const def = all[order];
  if (!def) return { id, name: titled(id), said: said(titled(id)), desc: '', cls: 'ingredient', order: all.length };
  const buff = def.buffId ? c.get<ConditionDef>('condition', def.buffId)?.desc : undefined;
  return { id, name: def.name, said: said(def.name), desc: def.desc, cls: def.class, order, ...(buff ? { buff } : {}) };
}
/** Lower case, but a word that is all capitals means it. */
const said = (name: string): string => name.split(' ').map((w) => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase())).join(' ');
const titled = (id: Id): string => id.replace(/^[a-z]{2}-/, '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** What the Stores list: the four materials always, the rest when either of us has some. */
export function storeRows(c: ContentIndex, mine: Counts, theirs: Counts): Record<MaterialClass, MaterialView[]> {
  const out: Record<MaterialClass, MaterialView[]> = { material: [], ingredient: [], supply: [] };
  const ids = new Set<Id>([...(c.all('material') as MaterialDef[]).map((m) => m.id), ...Object.keys(mine), ...Object.keys(theirs)]);
  for (const id of ids) {
    const view = viewMaterial(id, c);
    if (view.cls === 'material' || (mine[id] ?? 0) > 0 || (theirs[id] ?? 0) > 0) out[view.cls].push(view);
  }
  for (const rows of Object.values(out)) rows.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  return out;
}

/** "9 spare line, 2 tumbled glass", in the order content lists materials. */
export const listCounts = (counts: Counts, c: ContentIndex): string => orderedCounts(counts, c)
  .map(({ view, n }) => `${n} ${view.said}`).join(', ');
export const orderedCounts = (counts: Counts, c: ContentIndex): { view: MaterialView; n: number }[] => Object.entries(counts)
  .filter(([, n]) => n > 0).map(([id, n]) => ({ view: viewMaterial(id, c), n })).sort((a, b) => a.view.order - b.view.order);

// ---- recipes

export interface RecipeView {
  id: Id; name: string; text: string; slot: Slot; art: Id; baseId: Id; rarity: 0 | 1 | 2 | 3;
  cost: Counts; stationLevel: number; flag?: string; traits: Named[];
}
/** Things one pair of paws can make at the Workbench. */
export function workbenchRecipes(c: ContentIndex): RecipeView[] {
  return (c.all('recipe') as RecipeDef[]).flatMap((r) => {
    const base = r.resultBaseId ? c.get<ItemBaseDef>('item', r.resultBaseId) : undefined;
    if (r.kind !== 'craft' || r.station !== 'workbench' || !r.cost || r.each || r.deprecated || !base) return [];
    const rarity = r.resultRarity ?? 1;
    const traits = base.fixedTrait ? [base.fixedTrait] : base.traits;
    return [{
      id: r.id, name: base.name, text: base.text, slot: base.slot, art: base.art, baseId: base.id, rarity, cost: r.cost,
      stationLevel: r.stationLevel, ...(r.requires ? { flag: r.requires.flag } : {}),
      traits: traits.map((id) => c.get<ItemTraitDef>('trait', id))
        .filter((t): t is ItemTraitDef => t !== undefined && !t.deprecated && (t.minRarity ?? 0) <= rarity)
        .map((t) => ({ name: t.name, desc: t.desc })),
    }];
  });
}

/** Everybody's first Memento: never called a spare. */
export const starterIds = (c: ContentIndex): Set<Id> => new Set((c.all('origin') as OriginDef[]).map((o) => o.mementoId));
export const traitChance = (rarity: 0 | 1 | 2 | 3, c: ContentIndex): number => c.tuning.traitChancePct[rarity] ?? 0;
