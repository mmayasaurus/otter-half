import type {
  BattleState, Bundle, ContentIndex, Drop, DropSpec, EncounterDef, HeroBuild, Id, ItemBaseDef, ItemInstance, ItemSeed, ItemTraitDef,
  LooseEndDef, LootTableDef, MemberId, Rarity, RecipeDef, Slot, TwinDef,
} from './types';
import { GEAR, ITEM_V, LEVEL_CAP } from './constants';
import { pickWeighted, rollInt } from './rng';
import { arr, byCode, clamp, int, sum } from './util';

const isTwinHalf = (b: ItemBaseDef): boolean => b.twin !== undefined;
const RARE: Rarity = 2;

export function itemStatPct(item: Pick<ItemInstance, 'stat' | 'plus'>): number {
  return int(item.stat.value) + int(item.plus) * GEAR.plusStep;
}

// ---- making one item ------------------------------------------------------------------------------------------

/** Rolls one named item. Keys used: `<key>|trait#0` and `<key>|trait#1`. */
export function rollItem(baseId: Id, rarity: Rarity, ilvl: number, seed: string, key: string, c: ContentIndex): ItemSeed {
  const base = c.get<ItemBaseDef>('item', baseId);
  const level = clamp(int(ilvl, 1), 1, LEVEL_CAP);
  const value = c.tuning.rarityBase[rarity] + Math.floor(level / Math.max(1, c.tuning.ilvlDiv));
  const item: ItemSeed = { baseId, ilvl: level, rarity, plus: 0, stat: { id: base?.stat ?? 'poise', value } };
  if (!base) return item;
  if (base.fixedTrait !== undefined) return { ...item, traitId: base.fixedTrait };
  if (rollInt(seed, key + '|trait#0', 100) >= c.tuning.traitChancePct[rarity]) return item;
  const pool = arr(base.traits).filter((id) => {
    const t = c.get<ItemTraitDef>('trait', id);
    return t !== undefined && !t.deprecated && (t.minRarity ?? 0) <= rarity;
  });
  return pool.length ? { ...item, traitId: pool[rollInt(seed, key + '|trait#1', pool.length)]! } : item;
}

export function mintItem(
  seed: ItemSeed, m: { uid: string; ownerId: MemberId; foundBy: MemberId; foundAt: number; twinOf?: string },
): ItemInstance {
  const { twinKey: _twinKey, ...rest } = seed;
  const item: ItemInstance = {
    v: ITEM_V, uid: m.uid, ...rest, stat: { ...seed.stat }, ownerId: m.ownerId, foundBy: m.foundBy, foundAt: m.foundAt,
  };
  if (m.twinOf !== undefined) item.twinOf = m.twinOf;
  return item;
}

// ---- tables ---------------------------------------------------------------------------------------------------

type Roller = { calling?: HeroBuild['calling']; level: number; seed: string; pity?: number };
type Rolled = Drop | { k: 'twin'; a: ItemSeed; b: ItemSeed };

function pickBase(r: Roller, spec: { slot?: Slot; tag?: string }, key: string, c: ContentIndex): ItemBaseDef | undefined {
  const all = c.all('item') as ItemBaseDef[];
  const find = (slot: Slot | undefined, tag: string | undefined): ItemBaseDef[] =>
    all.filter(
      (b) =>
        (slot === undefined || b.slot === slot) && (tag === undefined || arr(b.tags).includes(tag)) &&
        b.minIlvl <= r.level && !b.deprecated && !b.storied && !isTwinHalf(b) && (!b.keep || tag !== undefined),
    );
  let found = find(spec.slot, spec.tag);
  if (!found.length && spec.tag !== undefined) found = find(spec.slot, undefined);
  if (!found.length && spec.slot !== undefined) found = find(undefined, undefined);
  if (!found.length) return undefined;
  const leans = (b: ItemBaseDef): boolean => r.calling !== undefined && arr(b.callings).includes(r.calling);
  if (found.every((b) => arr(b.callings).length > 0) && found.some(leans)) found = found.filter(leans);
  const weighted = found.map((base) => {
    let weight = Math.max(1, int(base.weight, 1)) * (leans(base) ? c.tuning.callingLean : 1);
    if (r.level - base.minIlvl > c.tuning.staleAfter) weight = Math.max(1, Math.floor(weight / 2));
    return { base, weight };
  });
  return pickWeighted(r.seed, key, weighted).base;
}

function rollRarity(r: Roller, key: string, floor: Rarity, c: ContentIndex): Rarity {
  const w = c.tuning.rarityWeights;
  const rolled = pickWeighted(r.seed, key, w.map((weight, i) => ({ weight, rarity: i as Rarity }))).rarity;
  const pity: Rarity = (r.pity ?? 0) >= c.tuning.pityRare ? RARE : 0;
  return Math.max(rolled, floor, pity) as Rarity;
}

function rollSpec(r: Roller, d: DropSpec, key: string, depth: number, c: ContentIndex): Rolled[] {
  switch (d?.k) {
    case 'material': {
      const min = Math.max(0, int(d.min));
      const n = min + rollInt(r.seed, key + '|loot#1', Math.max(min, int(d.max)) - min + 1);
      return [n > 0 ? { k: 'material', id: d.id, n } : { k: 'nothing' }];
    }
    case 'item': {
      const rarity = rollRarity(r, key + '|loot#2', d.rarityFloor ?? 0, c);
      const base = pickBase(r, d, key + '|loot#3', c);
      if (!base) return [{ k: 'nothing' }];
      if (r.pity !== undefined) r.pity = rarity >= RARE ? 0 : r.pity + 1;
      return [{ k: 'item', item: rollItem(base.id, rarity, r.level, r.seed, key, c) }];
    }
    case 'twin': {
      const twins = (c.all('twin') as TwinDef[]).filter(
        (t) =>
          !t.deprecated && (d.id === undefined || t.id === d.id) &&
          t.halves.every((id) => (c.get<ItemBaseDef>('item', id)?.minIlvl ?? LEVEL_CAP + 1) <= r.level),
      );
      if (!twins.length) return [{ k: 'nothing' }];
      const twin = twins[rollInt(r.seed, key + '|loot#3', twins.length)]!;
      const rarity = rollRarity({ ...r, pity: 0 }, key + '|loot#2', 1, c);
      const mine = rollInt(r.seed, key + '|loot#4', 2);
      const half = (i: number, k: string): ItemSeed => ({ ...rollItem(twin.halves[i]!, rarity, r.level, r.seed, k, c), twinKey: key });
      return [{ k: 'twin', a: half(mine, key), b: half(1 - mine, key + '|other') }];
    }
    case 'table':
      return depth >= 4 ? [{ k: 'nothing' }] : rollTable(r, d.id, key + '>' + d.id, depth + 1, c);
    default:
      return [{ k: 'nothing' }];
  }
}

const rollEntry = (r: Roller, table: LootTableDef, key: string, depth: number, c: ContentIndex): Rolled[] => {
  const entries = arr(table.entries);
  if (!entries.some((e) => e.weight >= 1)) return [{ k: 'nothing' }];
  return rollSpec(r, pickWeighted(r.seed, key + '|loot#0', entries).drop, key, depth, c);
};

/** A nested table: every one of its own rolls counts. */
function rollTable(r: Roller, tableId: Id, key: string, depth: number, c: ContentIndex): Rolled[] {
  const table = c.get<LootTableDef>('lootTable', tableId);
  if (!table) return [{ k: 'nothing' }];
  const out: Rolled[] = [];
  for (let j = 0; j < clamp(int(table.rolls, 1), 0, 20); j++) out.push(...rollEntry(r, table, j ? `${key}.${j}` : key, depth, c));
  return out;
}

/** Rolls a table for every hero, present or not. The result does not depend on the order of `heroes`. */
export function rollLoot(
  i: { tableId: Id; level: number; heroes: HeroBuild[]; pity: Record<string, number>; seed: string; key: string },
  c: ContentIndex,
): { drops: Record<MemberId, Drop[]>; pity: Record<string, number> } {
  const heroes = arr(i.heroes).slice().sort((x, y) => byCode(x.memberId, y.memberId));
  const drops: Record<MemberId, Drop[]> = {};
  const pity = { ...i.pity };
  for (const h of heroes) drops[h.memberId] = [];
  const table = c.get<LootTableDef>('lootTable', i.tableId);
  if (!table) return { drops, pity };
  for (const h of heroes) {
    const mine = drops[h.memberId]!;
    const partner = heroes.find((x) => x.memberId !== h.memberId);
    const theirs = partner ? drops[partner.memberId]! : mine;
    const pityKey = 'rare.' + h.memberId;
    const r: Roller = {
      calling: h.calling, level: clamp(int(i.level, 1), 1, LEVEL_CAP), seed: i.seed, pity: Math.max(0, int(pity[pityKey])),
    };
    for (let n = 0; n < clamp(int(table.rolls, 1), 0, 20); n++) {
      for (const d of rollEntry(r, table, `${i.key}|${h.memberId}|${n}`, 0, c)) {
        if (d.k === 'twin') {
          mine.push({ k: 'item', item: d.a });
          theirs.push({ k: 'item', item: d.b });
        } else mine.push(d);
      }
    }
    if (r.pity !== int(pity[pityKey])) pity[pityKey] = r.pity!;
  }
  return { drops, pity };
}

/** One roll of an errand's table: the same find for both heroes, so no Calling lean, no pity and no Twins. */
export function rollShared(tableId: Id, level: number, seed: string, key: string, c: ContentIndex): Drop[] {
  const table = c.get<LootTableDef>('lootTable', tableId);
  if (!table) return [];
  const r: Roller = { level: clamp(int(level, 1), 1, LEVEL_CAP), seed };
  return rollEntry(r, table, key, 0, c).filter((d): d is Drop => d.k !== 'twin');
}

// ---- what a fight leaves --------------------------------------------------------------------------------------

export function battleLoot(def: EncounterDef, s: BattleState, c: ContentIndex): { tableId: Id; level: number }[] {
  const foes = arr(s.units).filter((u) => u.side === 'foe');
  const knotty = foes.some((u) => c.get<LooseEndDef>('looseEnd', u.defId)?.archetype === 'knotty');
  const snarl = foes.some((u) => u.kind === 'snarl');
  const base = foes.length ? int(foes[0]!.level, 1) : int(def.level, 1);
  const level = clamp(base + (snarl ? 2 : knotty ? 1 : 0), 1, LEVEL_CAP);
  const out: { tableId: Id; level: number }[] = [];
  for (const u of foes) {
    const tableId = c.get<LooseEndDef>('looseEnd', u.defId)?.lootTableId;
    if (u.settled && !u.away && tableId) out.push({ tableId, level });
  }
  if (s.outcome === 'settled' && def.lootTableId) out.push({ tableId: def.lootTableId, level });
  return out;
}

// ---- upgrades and breaking down -------------------------------------------------------------------------------

const upgradeRecipe = (toPlus: number, c: ContentIndex): RecipeDef | undefined =>
  (c.all('recipe') as RecipeDef[]).find((r) => r.kind === 'upgrade' && r.toPlus === toPlus && !r.deprecated);

const times = (mats: Record<Id, number> | undefined, n: number): Record<Id, number> => {
  const out: Record<Id, number> = {};
  for (const id of Object.keys(mats ?? {})) out[id] = int(mats![id]) * n;
  return out;
};

/** Adds counts together; keys come out in the order they were first seen. */
const addMats = (a: Record<Id, number>, b: Record<Id, number>): Record<Id, number> => {
  const out = { ...a };
  for (const id of Object.keys(b)) out[id] = (out[id] ?? 0) + b[id]!;
  return out;
};

export function upgradeCost(item: ItemInstance, c: ContentIndex): { mats: Record<Id, number>; workbench: number; twoKey: boolean } | null {
  const recipe = item.plus >= 5 ? undefined : upgradeRecipe(item.plus + 1, c);
  if (!recipe) return null;
  const twoKey = recipe.each !== undefined;
  return { mats: times(recipe.each ?? recipe.cost, c.tuning.upgradeRarityMult[item.rarity] ?? 1), workbench: recipe.stationLevel, twoKey };
}

export function breakdownYield(item: ItemInstance, c: ContentIndex): Record<Id, number> {
  const base = c.get<ItemBaseDef>('item', item.baseId);
  if (item.rarity === 3 || base?.keep || base?.storied) return {};
  let spent: Record<Id, number> = {};
  for (let plus = 1; plus <= clamp(int(item.plus), 0, 5); plus++) {
    const recipe = upgradeRecipe(plus, c);
    if (!recipe) continue;
    const mult = c.tuning.upgradeRarityMult[item.rarity] ?? 1;
    spent = addMats(spent, times(recipe.cost, mult));
    spent = addMats(spent, times(recipe.each, mult * 2)); // both partners put this in
  }
  const half: Record<Id, number> = {};
  for (const id of Object.keys(spent)) if (spent[id]! >= 2) half[id] = Math.floor(spent[id]! / 2);
  return addMats(times(c.tuning.breakDown[item.rarity], 1), half);
}

// ---- bundles --------------------------------------------------------------------------------------------------

export function mergeBundles(a: Bundle, b: Bundle): Bundle {
  const out: Bundle = {};
  if (a.xp !== undefined || b.xp !== undefined) out.xp = sum([a, b], (x) => x.xp ?? 0);
  if (a.loot || b.loot) out.loot = [...arr(a.loot), ...arr(b.loot)].map((x) => ({ ...x }));
  if (a.items || b.items) out.items = [...arr(a.items), ...arr(b.items)].map((x) => ({ ...x, stat: { ...x.stat } }));
  if (a.mats || b.mats) out.mats = addMats(a.mats ?? {}, b.mats ?? {});
  if (a.flags || b.flags) {
    const flags = { ...a.flags };
    for (const [k, v] of Object.entries(b.flags ?? {})) flags[k] = Math.max(flags[k] ?? v, v);
    out.flags = flags;
  }
  if (a.codex || b.codex) {
    out.codex = [];
    for (const e of [...arr(a.codex), ...arr(b.codex)]) {
      if (!out.codex.some((x) => x.kind === e.kind && x.id === e.id)) out.codex.push({ ...e });
    }
  }
  return out;
}
