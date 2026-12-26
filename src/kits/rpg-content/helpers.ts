import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { BanterSetDef, CallingId, ContentIndex, Id, KnackDef, SkillDef, StandingOrders, TwinDef } from '@/kits/rpg-engine';
import { CALLINGS, type SkillId } from './ids';

/** Skills a hero of this Calling knows at this level: the base ones, plus one Path's when `path` is given. */
export function knownSkillsAt(c: ContentIndex, calling: CallingId, level: number, path?: Id): SkillId[] {
  return (c.all('skill') as (SkillDef & { deprecated?: true })[])
    .filter((s) => s.calling === calling && !s.deprecated && s.unlock <= level && (!s.path || s.path === path))
    .map((s) => s.id as SkillId);
}

/** Up to four known skills, in the Calling's own order of preference. */
export function defaultLoadout(c: ContentIndex, calling: CallingId, level: number, path?: Id): SkillId[] {
  const known = new Set<Id>(knownSkillsAt(c, calling, level, path));
  return c.calling(calling).loadoutPriority.filter((id) => known.has(id)).slice(0, 4) as SkillId[];
}

/** The Standing Orders for a hero whose owner never wrote any. A fresh copy each time. */
export function defaultOrders(c: ContentIndex, calling: CallingId, level: number): StandingOrders {
  const sets = c.calling(calling).defaultOrders;
  let best = sets[0]!;
  for (const s of sets) if (s.from <= level && s.from >= best.from) best = s;
  return structuredClone(best.orders);
}

/** The three Pair Knacks offered at a tier. The same on both phones, whoever is named first. */
export function offerKnacks(c: ContentIndex, a: CallingId, b: CallingId, tier: 1 | 2 | 3, campaignSeed: string): [Id, Id, Id] {
  const order = CALLINGS as readonly CallingId[];
  const [first, second] = order.indexOf(a) <= order.indexOf(b) ? [a, b] : [b, a];
  const pool = (c.all('knack') as (KnackDef & { deprecated?: true })[]).filter((k) => k.tier === tier && !k.deprecated);
  const tagged = (calling: CallingId): Id => {
    const k = pool.find((x) => x.tag === calling);
    if (!k) throw new RangeError(`rpg-content: no tier ${tier} knack for ${calling}`);
    return k.id;
  };
  let open = pool.filter((k) => k.tag === 'open').map((k) => k.id);
  const draw = (n: number): Id => {
    const id = open[rollInt(campaignSeed, rollKey('knack', `t${tier}`, 0, 'pair', 'pick', n), open.length)]!;
    open = open.filter((x) => x !== id);
    return id;
  };
  const one = tagged(first);
  const two = second === first ? draw(0) : tagged(second);
  return [one, two, draw(1)];
}

/** "Fairwind Tonic": the opener's fragment, then the finisher's. */
export function spliceName(c: ContentIndex, opener: CallingId, finisher: CallingId): string {
  return `${c.spliceHalf(opener, 'open').nameFragment} ${c.spliceHalf(finisher, 'finish').nameFragment}`;
}

/** Twins with one half on each hero. Both halves on one hero do nothing: the point is that it takes two. */
export function twinActive(c: ContentIndex, equippedBaseIdsA: readonly Id[], equippedBaseIdsB: readonly Id[]): Id[] {
  const a = new Set(equippedBaseIdsA);
  const b = new Set(equippedBaseIdsB);
  return (c.all('twin') as TwinDef[])
    .filter(({ halves: [x, y] }) => (a.has(x) && b.has(y)) || (a.has(y) && b.has(x)))
    .map((t) => t.id);
}

/** One exchange that suits both heroes' Temperaments. The same on both phones for the same seed and key. */
export function pickBanter(
  c: ContentIndex, setId: Id, tempsA: readonly [Id, Id], tempsB: readonly [Id, Id], seed: string, key: string,
): { who: 'a' | 'b'; text: string }[] {
  const set = c.get<BanterSetDef>('banter', setId);
  if (!set) throw new RangeError(`rpg-content: no banter set "${setId}"`);
  let top = -1;
  let best: BanterSetDef['exchanges'] = [];
  for (const x of set.exchanges) {
    if ((x.a && !tempsA.includes(x.a)) || (x.b && !tempsB.includes(x.b))) continue;
    const score = (x.a ? 2 : 0) + (x.b ? 2 : 0);
    if (score > top) [top, best] = [score, [x]];
    else if (score === top) best.push(x);
  }
  return (best[rollInt(seed, key, best.length)]?.lines ?? []).map(([who, text]) => ({ who, text }));
}
