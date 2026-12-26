// The one place that reads pack and kit fields that may be spelled differently from pack to pack.
import type {
  CacheDef, ChapterDef, ConditionDef, ContentIndex, EncounterDef, Id, ItemBaseDef, MaterialDef, NodeKind, RegionDef, SnarlDef,
} from '@/kits/rpg-engine';
import type { RunDoc } from '@/kits/rpg-save';
import type { ItemSeedLike } from './types';

type Loose = Record<string, unknown>;
const isObj = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): string | undefined => (typeof x === 'string' && x !== '' ? x : undefined);
const num = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s !== '') : []);

// ------------------------------------------------------------------------------------------------ chapter and region

export interface ChapterView {
  id: Id; index: number; title: string; regionId: Id; regionName: string;
  /** Story legs of this chapter, and what the pack calls each of them. */
  legs: number; legTitles: Record<number, string>; legKinds: Record<number, 'story' | 'short'>;
  tieupSceneId?: Id; snarlName?: string; regroupLines: string[];
  region?: RegionDef;
  condition?: ConditionDef;
}
/** Shallows once kept the tie-up under `beats`, Midwaters and Deeps under `tieup`; the engine's name for it wins. */
function tieupOf(ch: ChapterDef): Id | undefined {
  const old = ch as unknown as Loose;
  return ch.tieupSceneId ?? str(isObj(old.beats) ? old.beats.tieup : undefined) ?? str(old.tieup);
}
export function packExtras(index: ContentIndex | null, chapterId: Id): ChapterView | null {
  const ch = index?.get<ChapterDef>('chapter', chapterId);
  if (!index || !ch) return null;
  const region = index.get<RegionDef>('region', ch.regionId);
  const condition = region?.conditionId ? index.get<ConditionDef>('condition', region.conditionId) : undefined;
  const snarl = ch.snarlId ? index.get<SnarlDef>('snarl', ch.snarlId) : undefined;
  const tieupSceneId = tieupOf(ch);
  return {
    id: ch.id, index: ch.index, title: ch.title, regionId: ch.regionId, regionName: region?.name ?? ch.title, legs: ch.expeditions.length,
    legTitles: Object.fromEntries(ch.expeditions.map((e) => [e.index, e.title])), legKinds: Object.fromEntries(ch.expeditions.map((e) => [e.index, e.kind])),
    regroupLines: strings(ch.regroup?.lines),
    ...(tieupSceneId ? { tieupSceneId } : {}), ...(snarl ? { snarlName: snarl.name } : {}),
    ...(region ? { region } : {}), ...(condition ? { condition } : {}),
  };
}

/** A number a condition may set (`reveal`, `traderPct`), wherever its pack keeps it. 0 when it sets none. */
export function conditionNumber(defs: readonly (ConditionDef | undefined)[], name: 'reveal' | 'traderPct'): number {
  let sum = 0;
  for (const def of defs) {
    if (!def) continue;
    const loose = def as unknown as Loose;
    const lists = [loose.mods, loose.rules].flatMap((l) => (Array.isArray(l) ? l : [])).filter(isObj);
    const hit = lists.find((m) => m.k === name);
    sum += num(loose[name]) ?? num(hit?.n) ?? num(hit?.pct) ?? num(hit?.plus) ?? num(hit?.value) ?? 0;
  }
  return sum;
}

// ------------------------------------------------------------------------------------------------ what is at a node

const FIGHTS: ReadonlySet<NodeKind> = new Set<NodeKind>(['untangle', 'knotty', 'snarl']);
export interface Foe { id: Id; name: string; family: Id; tier: 1 | 2 | 3 | 4; art: Id }
export function foesOf(index: ContentIndex | null, defId: Id | undefined, kind: NodeKind): Foe[] {
  if (!index || !defId || !FIGHTS.has(kind)) return [];
  const ids = index.get<EncounterDef>('encounter', defId)?.foes ?? [];
  return ids.filter((id) => index.has('looseEnd', id)).map((id) => { const d = index.looseEnd(id); return { id, name: d.name, family: d.family, tier: d.tier, art: d.art }; });
}
export function snarlAt(index: ContentIndex | null, defId: Id | undefined): SnarlDef | undefined {
  const id = defId ? index?.get<EncounterDef>('encounter', defId)?.snarl : undefined;
  return id ? index?.get<SnarlDef>('snarl', id) : undefined;
}

// ------------------------------------------------------------------------------------------------ the trader

export interface TraderRow {
  what: { k: 'item'; baseId: Id } | { k: 'mat'; materialId: Id; n: number } | { k: 'short' };
  tier?: 0 | 1 | 2;
  limit: number;
}
export interface TraderView { shell: string; greetings: string[]; rows: TraderRow[] }

const TIERS: Record<string, 0 | 1 | 2> = { small: 0, medium: 1, large: 2 };
function rowOf(raw: unknown): TraderRow[] {
  if (!isObj(raw)) return [];
  const n = num(raw.priceTier);
  const tier = TIERS[str(raw.price) ?? ''] ?? (n !== undefined && n >= 1 && n <= 3 ? ((n - 1) as 0 | 1 | 2) : undefined);
  const priced = tier === undefined ? {} : { tier };
  const limit = num(raw.limit);
  const [baseId, materialId] = [str(raw.baseId) ?? str(raw.itemId), str(raw.materialId) ?? str(raw.matId)];
  if (raw.shortOf || raw.short || materialId === 'short-of') return [{ what: { k: 'short' }, limit: limit ?? 2 }];
  if (baseId) return [{ what: { k: 'item', baseId }, ...priced, limit: limit ?? 1 }];
  return materialId ? [{ what: { k: 'mat', materialId, n: Math.max(1, num(raw.n) ?? 3) }, limit: limit ?? 2 }] : [];
}
/** A pack's trader in one shape, or null when this chapter has none under that id. */
export function traderOf(index: ContentIndex | null, defId: Id): TraderView | null {
  const raw = index?.get<Loose>('trader', defId);
  if (!raw) return null;
  const stock = Array.isArray(raw.stock) ? raw.stock : Array.isArray(raw.goods) ? raw.goods : [];
  return { shell: str(raw.shell) ?? '', greetings: strings(raw.greetings ?? raw.lines), rows: stock.flatMap(rowOf) };
}

export interface TraderPrices { items: [number, number, number]; mats: Record<Id, number> }
const MATS: Record<Id, number> = { 'spare-line': 3, 'tumbled-glass': 5, 'weathered-plank': 8, 'ember-salt': 20 };
export const DEFAULT_PRICES: TraderPrices = { items: [12, 25, 50], mats: MATS };
/** What the core pack's `tuning.trader` says, with the spec's numbers wherever it says nothing. */
export function pricesOf(tuning: unknown): TraderPrices {
  const t = isObj(tuning) && isObj(tuning.trader) ? tuning.trader : {};
  const items = Array.isArray(t.itemShells) ? t.itemShells.map(num) : [];
  const mats = isObj(t.materialShells) ? Object.fromEntries(Object.entries(t.materialShells).flatMap(([k, v]) => (num(v) ? [[k, num(v)!]] : []))) : {};
  return { items: DEFAULT_PRICES.items.map((d, i) => items[i] ?? d) as [number, number, number], mats: { ...MATS, ...mats } };
}
export const SUPPLY_PRICE = 10;

// ------------------------------------------------------------------------------------------------ the cache

export interface CacheView { tableId: Id; finds: string[] }
export function cacheOf(index: ContentIndex, defId: Id, region: RegionDef | undefined): CacheView {
  const def = index.get<CacheDef>('cache', defId);
  const regional = str((region as unknown as Loose | undefined)?.cacheTableId);
  const tableId = index.has('lootTable', defId) ? defId : def?.lootTableId ?? regional ?? 'loot-cache';
  return { tableId, finds: strings(def?.finds) };
}

// ------------------------------------------------------------------------------------------------ names, runs, items

export const nameOfItem = (index: ContentIndex | null, id: Id): string | undefined => index?.get<ItemBaseDef>('item', id)?.name;
export const materialOf = (index: ContentIndex | null, id: Id): MaterialDef | undefined => index?.get<MaterialDef>('material', id);
export const suppliesIn = (index: ContentIndex | null): MaterialDef[] =>
  (index ? (index.all('material') as MaterialDef[]).filter((m) => m.class === 'supply' && m.buffId && !m.deprecated) : []);

/** The runs of an expedition's own stops, oldest first. Those swept after 30 days are simply not there. */
export const runsOf = (runs: readonly RunDoc[], expId: string): RunDoc[] =>
  runs.filter((r) => 'expeditionId' in r.origin && r.origin.expeditionId === expId).sort((a, b) => a.openedAt - b.openedAt);
export const newestDone = (runs: readonly RunDoc[]): RunDoc | undefined =>
  runs.filter((r) => r.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))[0];

export const seedOf = (i: ItemSeedLike): ItemSeedLike =>
  ({ baseId: i.baseId, ilvl: i.ilvl, rarity: i.rarity, plus: i.plus, stat: { id: i.stat.id, value: i.stat.value }, ...(i.traitId ? { traitId: i.traitId } : {}) });

export type NextLeg = { chapterId: Id; index: number; total: number; kind: 'story' | 'short' };
/** The story leg that comes next, or null when this chapter has none left. */
export function nextLeg(c: { chapterId: Id; expeditionId: string | null; expeditionsDone: Record<Id, number>; linesTied: readonly Id[] }, ch: ChapterView | null): NextLeg | null {
  if (!ch || ch.id !== c.chapterId || c.expeditionId || c.linesTied.includes(ch.id)) return null;
  const index = c.expeditionsDone[ch.id] ?? 0;
  return index < ch.legs ? { chapterId: ch.id, index, total: ch.legs, kind: ch.legKinds[index] ?? 'story' } : null;
}

const NAMED = ['item', 'npc', 'material', 'looseEnd', 'snarl', 'skill', 'scene'] as const;
/** Whatever the pack calls an id. undefined for one nobody named. */
export function labelOf(index: ContentIndex | null, id: Id): string | undefined {
  for (const kind of NAMED) {
    const def = index?.get<{ name?: string; title?: string }>(kind, id);
    if (def) return def.name ?? def.title;
  }
  return undefined;
}
