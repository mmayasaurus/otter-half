// What levels bring and how a Tender spends it. Pure.
import { defaultLoadout, defaultOrders, knownSkillsAt } from '@/kits/rpg-content';
import { deriveStats, TRAITS } from '@/kits/rpg-engine';
import type { ContentIndex, HeroBuild, HeroStats, Id, ItemInstance, StandingOrders, TraitId } from '@/kits/rpg-engine';
import { DEFAULT_ORDERS } from '@/kits/rpg-save';
import type { HeroTab, RunDoc } from '@/kits/rpg-save';
import { callingOf, skillsOf } from './core';

export type Traits = Record<TraitId, number>;
export const PATH_LEVEL = 10;
export const TRAIT_MAX = 4;
export const KNACK_LEVELS = [8, 16, 24] as const;
export type KnackLevel = (typeof KNACK_LEVELS)[number];

export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const [x, y] = [a, b] as [Record<string, unknown>, Record<string, unknown>];
  const keys = Object.keys(x).filter((k) => x[k] !== undefined);
  return keys.length === Object.keys(y).filter((k) => y[k] !== undefined).length && keys.every((k) => same(x[k], y[k]));
};

/** 2 to the key Trait, 1 to the second, 1 to the lean (or the first Trait with nothing), 0 to the last. */
export function suggestTraits(key: TraitId, second: TraitId, lean?: TraitId): Traits {
  const out: Traits = { brawn: 0, finesse: 0, wits: 0, heart: 0 };
  out[key] = 2;
  out[second] = 1;
  const third = lean !== undefined && lean !== key && lean !== second ? lean : TRAITS.find((t) => out[t] === 0)!;
  out[third] = 1;
  return out;
}

export const traitPoints = (level: number): number => 4 + Math.floor(level / 5);
export const traitSum = (t: Traits): number => TRAITS.reduce((n, k) => n + t[k], 0);
export const pointsLeft = (t: Traits, level: number): number => Math.max(0, traitPoints(level) - traitSum(t));

/** 0 to 4 each, within the points of the level, and never flatter than a creation array: 2, 1, 1, 0. */
export function legalSpread(t: Traits, level: number): boolean {
  const n = TRAITS.map((k) => t[k]);
  if (n.some((v) => !Number.isInteger(v) || v < 0 || v > TRAIT_MAX) || traitSum(t) > traitPoints(level)) return false;
  const [a, b, c] = n.sort((x, y) => y - x) as [number, number, number, number];
  return a >= 2 && b >= 1 && c >= 1;
}

// ---- something new --------------------------------------------------------------------------------------------

export interface Seen { skills: Id[]; knacks: number[]; ordersIntro: boolean; trimKept: boolean }
export const NOTHING_SEEN: Seen = { skills: [], knacks: [], ordersIntro: false, trimKept: false };

export type Pending = { kind: 'knack'; tab: HeroTab; level: KnackLevel } | { kind: 'path'; tab: HeroTab }
  | { kind: 'trait'; tab: HeroTab; n: number } | { kind: 'skill'; tab: HeroTab; n: number };

export const nextTier = (filled: readonly Id[], level: number): 1 | 2 | 3 | null => {
  const t = filled.length + 1;
  return t <= 3 && level >= 8 * t ? (t as 1 | 2 | 3) : null;
};

/** What my own Tender could look at, most shared first. */
export function pendingChoices(
  hero: HeroBuild, level: number, pair: { filled: readonly Id[]; hasPair: boolean; mineSealed: boolean }, seen: Pick<Seen, 'skills'>,
): Pending[] {
  const out: Pending[] = [];
  const tier = nextTier(pair.filled, level);
  if (tier !== null && pair.hasPair && !pair.mineSealed) out.push({ kind: 'knack', tab: 'knacks', level: KNACK_LEVELS[tier - 1]! });
  if (level >= PATH_LEVEL && !hero.path) out.push({ kind: 'path', tab: 'growth' });
  const left = pointsLeft(hero.traits, level);
  if (left > 0) out.push({ kind: 'trait', tab: 'growth', n: left });
  const fresh = hero.knownSkillIds.filter((id) => !seen.skills.includes(id)).length;
  if (fresh > 0) out.push({ kind: 'skill', tab: 'skills', n: fresh });
  return out;
}

// ---- keeping up with the party level ---------------------------------------------------------------------------

/** Stored picks that are still known, then the Calling's own preferences until the four places are full. */
export function fillLoadout(c: ContentIndex, h: Pick<HeroBuild, 'calling' | 'skillIds'>, known: readonly Id[], level: number, path?: Id): Id[] {
  const out = [...new Set(h.skillIds)].filter((id) => known.includes(id)).slice(0, 4);
  const more = [...defaultLoadout(c, h.calling, level, path), ...known];
  for (const id of more) {
    if (out.length >= Math.min(4, known.length)) break;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Orders nobody has written themselves: the kit's stand-in, or an earlier set of the Calling. */
export function untouchedOrders(c: ContentIndex, h: Pick<HeroBuild, 'calling'>, level: number, stored: StandingOrders | undefined): boolean {
  if (!stored || same(stored, DEFAULT_ORDERS)) return true;
  const sets = callingOf(c, h.calling)?.defaultOrders ?? [];
  const now = Math.max(...sets.filter((s) => s.from <= level).map((s) => s.from), 0);
  return sets.some((s) => s.from < now && same(s.orders, stored));
}

export interface SyncPlan { hero?: { knownSkillIds?: Id[]; skillIds?: Id[] }; orders?: StandingOrders }
/** What a visit to my own sheet has to put right. A second run plans nothing. */
export function syncPlan(c: ContentIndex, h: HeroBuild, level: number, orders: StandingOrders | undefined): SyncPlan {
  const known: Id[] = knownSkillsAt(c, h.calling, level, h.path);
  const skillIds = fillLoadout(c, h, known, level, h.path);
  const plan: SyncPlan = {};
  if (!same(known, h.knownSkillIds)) plan.hero = { ...plan.hero, knownSkillIds: known };
  if (!same(skillIds, h.skillIds)) plan.hero = { ...plan.hero, skillIds };
  if (untouchedOrders(c, h, level, orders)) {
    const wanted = defaultOrders(c, h.calling, level);
    if (!same(wanted, orders)) plan.orders = wanted;
  }
  return plan;
}

/** Takes up a Path, or trades one for the other: its skills change places one for one. */
export function repickPath(c: ContentIndex, h: HeroBuild, level: number, path: Id): Pick<Required<HeroBuild>, 'path' | 'knownSkillIds' | 'skillIds'> {
  const known: Id[] = knownSkillsAt(c, h.calling, level, path);
  const before = h.path && h.path !== path ? skillsOf(c, h.calling, h.path).map((s) => s.id) : [];
  const after = skillsOf(c, h.calling, path).map((s) => s.id);
  const spare = [...defaultLoadout(c, h.calling, level, path), ...known];
  const out: Id[] = [];
  for (const id of h.skillIds) {
    const at = before.indexOf(id);
    if (at < 0) {
      if (known.includes(id)) out.push(id);
      continue;
    }
    const twin = after[at];
    const next = twin && known.includes(twin) && !h.skillIds.includes(twin) && !out.includes(twin)
      ? twin : spare.find((s) => !out.includes(s) && !h.skillIds.includes(s));
    if (next) out.push(next);
  }
  return { path, knownSkillIds: known, skillIds: fillLoadout(c, { calling: h.calling, skillIds: out }, known, level, path) };
}

/** Two places trade, or a skill from outside takes one. */
export function swapSkill(loadout: readonly Id[], a: Id, b: Id): Id[] {
  const [i, j] = [loadout.indexOf(a), loadout.indexOf(b)];
  if (i < 0 && j < 0) return [...loadout];
  const out = [...loadout];
  if (i >= 0) out[i] = b;
  if (j >= 0) out[j] = a;
  return out;
}

/** Path and Traits rest while an open expedition run has begun. A run that only exists does not count. */
export const buildLocked = (runs: readonly (Pick<RunDoc, 'status' | 'battle' | 'scene'> | undefined)[]): boolean =>
  runs.some((r) => r?.status === 'open' && (r.battle?.phase === 'plan' || (r.scene?.history.length ?? 0) > 0));

// ---- numbers ---------------------------------------------------------------------------------------------------

export interface StatRow { from: 'base' | 'knacks' | 'gear'; poise: number; power: number; ward: number }
/** Where Poise, Power and Ward come from. The rows add up to what a battle would use. */
export function statRows(
  c: ContentIndex, h: HeroBuild, level: number, knacks: readonly Id[], gear: ItemInstance[], partnerGear: ItemInstance[],
): StatRow[] {
  const steps: HeroStats[] = [
    deriveStats(h, level, [], [], c), deriveStats(h, level, [], [...knacks], c), deriveStats(h, level, gear, [...knacks], c, partnerGear),
  ];
  const row = (from: StatRow['from'], now: HeroStats, was?: HeroStats): StatRow =>
    ({ from, poise: now.maxPoise - (was?.maxPoise ?? 0), power: now.power - (was?.power ?? 0), ward: now.ward - (was?.ward ?? 0) });
  return [row('base', steps[0]!), row('knacks', steps[1]!, steps[0]), row('gear', steps[2]!, steps[1])];
}
