import type {
  ContentIndex, HeroBuild, HeroPerks, HeroStats, Id, ItemBaseDef, ItemInstance, MarkId, Mod, NodeKind, StatId, TraitId, TwinDef, Unlock,
} from './types';
import { LEVEL_CAP, MARKS, RULES, SLOTS, TRAITS, UNLOCKS, XP_REWARD, XP_TABLE } from './constants';
import { itemStatPct } from './loot';
import { arr, clamp, clone, int, pct } from './util';

// ---- levels ---------------------------------------------------------------------------------------------------

export function xpToNext(level: number): number {
  const l = int(level);
  return l >= LEVEL_CAP ? 0 : XP_TABLE[Math.max(1, l) - 1]!;
}

export function levelFromXp(partyXp: number): { level: number; into: number; toNext: number } {
  let into = Math.max(0, int(partyXp));
  for (let level = 1; level < LEVEL_CAP; level++) {
    const need = xpToNext(level);
    if (into < need) return { level, into, toNext: need };
    into -= need;
  }
  return { level: LEVEL_CAP, into: 0, toNext: 0 };
}

export function unlocksBetween(fromLevel: number, toLevel: number): Unlock[] {
  return UNLOCKS.filter((u) => u.level > fromLevel && u.level <= toLevel).map((u) => ({ ...u }));
}

/** Base skills known at a level: 3 at level 1, 8 at level 11. Path skills come on top. */
export function knownSkillSlots(level: number): number {
  let n = 0;
  for (const u of UNLOCKS) if (u.kind === 'skill' && u.level <= Math.max(1, level)) n += u.n ?? 1;
  return n;
}

const pathSkillSlots = (level: number): number => UNLOCKS.filter((u) => u.kind === 'path' && u.level <= level).length;
/** Trait points a hero has at a level: 4 to begin with (dealt as 2, 1, 1, 0), then one per unlock. */
const traitBudget = (level: number): number => 4 + UNLOCKS.filter((u) => u.kind === 'trait' && u.level <= level).length;

export function xpFor(kind: NodeKind | 'firstSplice' | 'oddJob', o?: { together?: boolean; offPathRunsToday?: number }): number {
  let xp: number = XP_REWARD[kind] ?? 0;
  if (o?.together) xp = pct(xp, XP_REWARD.togetherPct);
  if ((o?.offPathRunsToday ?? 0) >= XP_REWARD.offPathAfter) xp = pct(xp, XP_REWARD.offPathPct);
  return xp;
}

// ---- mods -----------------------------------------------------------------------------------------------------

/** Compiles the authoring shorthand of meals and Far Lines into ordinary mods. */
export function perksToMods(p: HeroPerks): Mod[] {
  const out: Mod[] = [];
  if (p.startFocus) out.push({ k: 'startFocus', n: p.startFocus });
  if (p.startCoverPct) out.push({ k: 'startCoverPct', pct: p.startCoverPct });
  for (const mark of MARKS) {
    const plus = p.markTurns?.[mark as MarkId];
    if (plus) out.push({ k: 'markTurns', mark, plus });
  }
  if (p.cashBonusPct) out.push({ k: 'cashBonusPct', mark: 'any', pct: p.cashBonusPct });
  if (p.rallyPct) out.push({ k: 'rallyPct', pct: p.rallyPct });
  if (p.guardFocus) out.push({ k: 'onGuard', effects: [{ op: 'focus', amount: p.guardFocus, to: 'self' }], to: 'self' });
  if (p.steadyPct) out.push({ k: 'steadyPct', pct: p.steadyPct });
  if (p.firstHitPct) out.push({ k: 'firstHitPct', pct: p.firstHitPct });
  return out;
}

// ---- stats ----------------------------------------------------------------------------------------------------

/** The base an item points at, following `replacedBy` for up to four steps. */
export function baseOf(baseId: Id, c: ContentIndex): ItemBaseDef | undefined {
  let base = c.get<ItemBaseDef>('item', baseId);
  for (let step = 0; step < 4 && base?.replacedBy; step++) {
    const next = c.get<ItemBaseDef>('item', base.replacedBy);
    if (!next) break;
    base = next;
  }
  return base;
}

const slotOrder = (gear: readonly ItemInstance[], c: ContentIndex): { item: ItemInstance; base: ItemBaseDef }[] => {
  const known: { item: ItemInstance; base: ItemBaseDef }[] = [];
  for (const slot of SLOTS) {
    for (const item of gear) {
      const base = baseOf(item.baseId, c);
      if (base && base.slot === slot) known.push({ item, base });
    }
  }
  return known;
};

/** Twins with one half on each hero, in content order. */
export function activeTwins(mine: readonly ItemInstance[], partners: readonly ItemInstance[], c: ContentIndex): TwinDef[] {
  const ids = (gear: readonly ItemInstance[]): Id[] => slotOrder(gear, c).map((g) => g.base.id);
  const a = ids(mine);
  const b = ids(partners);
  return (c.all('twin') as TwinDef[]).filter(
    (t) => (a.includes(t.halves[0]) && b.includes(t.halves[1])) || (a.includes(t.halves[1]) && b.includes(t.halves[0])),
  );
}

export function deriveStats(
  h: HeroBuild, level: number, gear: ItemInstance[], knacks: Id[], c: ContentIndex, partnerGear?: ItemInstance[],
): HeroStats {
  const L = clamp(int(level, 1), 1, LEVEL_CAP);
  const worn = slotOrder(arr(gear), c);
  const theirs = arr(partnerGear);
  const twins = activeTwins(arr(gear), theirs, c);

  const mods: Mod[] = [];
  for (const { item } of worn) {
    const trait = item.traitId === undefined ? undefined : c.get<{ mods: Mod[] }>('trait', item.traitId);
    if (trait) mods.push(...arr(trait.mods));
  }
  for (const t of twins) mods.push(...arr(t.mods));
  for (const id of arr(knacks)) mods.push(...arr(c.get<{ mods: Mod[] }>('knack', id)?.mods));

  const partnerId = theirs[0]?.ownerId;
  const cherished =
    partnerId !== undefined &&
    arr(gear).some((i) => i.giftedBy === partnerId) &&
    theirs.some((i) => i.giftedBy === h.memberId);

  const calling = c.has('calling', h.calling) ? c.calling(h.calling) : undefined;
  const traits: Record<TraitId, number> = { brawn: 0, finesse: 0, wits: 0, heart: 0 };
  for (const t of TRAITS) traits[t] = clamp(int(h.traits?.[t]), 0, 4);

  const final = (stat: StatId, base: number, callingPct: number, traitPct: number): number => {
    let total = traitPct;
    for (const { item } of worn) if (item.stat.id === stat) total += itemStatPct(item);
    for (const m of mods) if (m.k === 'statPct' && m.stat === stat) total += int(m.pct);
    if (stat === 'poise' && cherished) total += RULES.cherishedPct;
    return Math.max(1, pct(pct(base, callingPct), Math.max(1, 100 + total)));
  };
  const perPoint = calling?.traitPct ?? 0;
  const stats: HeroStats = {
    maxPoise: final('poise', 60 + 14 * L, calling?.mods.poisePct ?? 100, calling ? perPoint * traits[calling.secondTrait] : 0),
    power: final('power', 10 + 3 * L, calling?.mods.powerPct ?? 100, calling ? perPoint * traits[calling.keyTrait] : 0),
    ward: final('ward', 8 + 2 * L, calling?.mods.wardPct ?? 100, 0),
    traits,
  };
  const kept = mods.filter((m) => m.k !== 'statPct');
  if (kept.length) stats.mods = clone(kept);
  if (twins.length) stats.twinActive = twins.map((t) => t.id);
  if (cherished) stats.cherished = true;
  return stats;
}

// ---- builds ---------------------------------------------------------------------------------------------------

/** Problem codes for a hero build; an empty list means it is fine. `trait-unspent` is a nice thing to do, not a mistake. */
export function validateBuild(h: HeroBuild, level: number, c: ContentIndex): string[] {
  const out: string[] = [];
  const add = (code: string): void => {
    if (!out.includes(code)) out.push(code);
  };
  const calling = c.has('calling', h.calling) ? c.calling(h.calling) : undefined;
  if (!calling) add('bad-calling');

  let total = 0;
  let countable = true;
  for (const t of TRAITS) {
    const n = h.traits?.[t];
    const whole = typeof n === 'number' && Number.isInteger(n);
    if (!whole || n < 0 || n > 4) add('bad-trait');
    if (whole) total += n;
    else countable = false;
  }
  const budget = traitBudget(level);
  if (countable) {
    if (total > budget) add('trait-total');
    else if (total < budget) add('trait-unspent');
  }

  const equipped = arr(h.skillIds);
  const known = arr(h.knownSkillIds);
  if (equipped.length > 4) add('too-many-equipped');
  if (equipped.some((id) => !known.includes(id))) add('equipped-unknown');
  if (equipped.some((id, i) => equipped.indexOf(id) !== i) || known.some((id, i) => known.indexOf(id) !== i)) add('duplicate-skill');
  let baseKnown = 0;
  let pathKnown = 0;
  for (const id of known) {
    const skill = c.has('skill', id) ? c.skill(id) : undefined;
    if (!skill || skill.calling !== h.calling) {
      add('skill-wrong-calling');
      continue;
    }
    if (skill.path !== undefined) pathKnown++;
    else baseKnown++;
    if (skill.unlock > level) add('skill-too-early');
    if (skill.path !== undefined && skill.path !== h.path) add('skill-wrong-path');
  }
  if (baseKnown > knownSkillSlots(level) || pathKnown > pathSkillSlots(level)) add('too-many-known');
  if (h.path !== undefined) {
    if (pathSkillSlots(level) < 1) add('path-too-early');
    if (calling && !calling.pathIds.includes(h.path)) add('path-wrong-calling');
  }
  if (h.temperaments?.[0] === h.temperaments?.[1]) add('same-temperament');
  const name = typeof h.name === 'string' ? h.name.trim() : '';
  if (name.length < 1 || name.length > 24) add('bad-name');
  return out;
}
