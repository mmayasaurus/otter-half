// The one reader of content fields. Everything else asks here, so a changed field name touches this file only.
import { spliceName } from '@/kits/rpg-content';
import type {
  CallingDef, CallingId, ContentIndex, HeroBuild, Id, ItemBaseDef, ItemInstance, ItemTraitDef, KnackDef, MarkId, OriginDef, SkillDef,
  Slot, TemperamentDef, TraitId,
} from '@/kits/rpg-engine';
import { MARK_INFO } from '@/kits/rpg-ui';
import { say, WIZARD } from './content/copy';

export const ID = 'rpg-hero';
export const NAME_MAX = 12;

const live = <T extends { deprecated?: true }>(list: unknown[]): T[] => (list as T[]).filter((d) => !d.deprecated);

export const callings = (c: ContentIndex): CallingDef[] => live<CallingDef>(c.all('calling'));
export const origins = (c: ContentIndex): OriginDef[] => live<OriginDef>(c.all('origin'));
export const temperaments = (c: ContentIndex): TemperamentDef[] => live<TemperamentDef>(c.all('temperament'));
export const callingOf = (c: ContentIndex, id: Id | undefined): CallingDef | undefined => (id ? c.get<CallingDef>('calling', id) : undefined);
export const originOf = (c: ContentIndex, id: Id | undefined): OriginDef | undefined => (id ? c.get<OriginDef>('origin', id) : undefined);
export const temperOf = (c: ContentIndex, id: Id | undefined): TemperamentDef | undefined => (id ? c.get<TemperamentDef>('temperament', id) : undefined);
export const skillOf = (c: ContentIndex, id: Id | undefined): SkillDef | undefined => (id ? c.get<SkillDef>('skill', id) : undefined);
export const itemOf = (c: ContentIndex, id: Id | undefined): ItemBaseDef | undefined => (id ? c.get<ItemBaseDef>('item', id) : undefined);
export const knackOf = (c: ContentIndex, id: Id | undefined): KnackDef | undefined => (id ? c.get<KnackDef>('knack', id) : undefined);

/** Skill definitions in unlock order; ties keep the content's own order. */
export function skillsOf(c: ContentIndex, calling: CallingId, path?: Id): SkillDef[] {
  return live<SkillDef>(c.all('skill')).filter((s) => s.calling === calling && (path === undefined ? !s.path : s.path === path))
    .sort((a, b) => a.unlock - b.unlock);
}
export const defsOf = (c: ContentIndex, ids: readonly Id[]): SkillDef[] =>
  ids.map((id) => skillOf(c, id)).filter((s): s is SkillDef => s !== undefined);

/** A lean of the Origin's own, or `any` when the player says where it goes. */
export const leanOf = (o: OriginDef | undefined, picked: TraitId | undefined): TraitId | undefined =>
  (o?.leanTrait === 'any' ? picked ?? 'wits' : o?.leanTrait);

export const markWords = (marks: readonly MarkId[]): string => marks.map((m) => MARK_INFO[m].label).join(', ');

/** Ids of what a hero wears, for the figure. */
export function gearArt(c: ContentIndex | undefined, worn: Partial<Record<Slot, ItemInstance>>): Id[] {
  return Object.values(worn).flatMap((i) => {
    const art = c && i ? itemOf(c, i.baseId)?.art : undefined;
    return art ? [art] : [];
  });
}

/** "Mo, a Mail Sorter turned Whipcord. Mostly Wry, a little Sunny." */
export function sentenceOf(c: ContentIndex, h: Pick<HeroBuild, 'name' | 'origin' | 'calling' | 'temperaments'>): string {
  return say(WIZARD.sentence, {
    hero: h.name, origin: originOf(c, h.origin)?.name ?? 'Traveler', calling: callingOf(c, h.calling)?.name ?? 'Tender',
    a: temperOf(c, h.temperaments[0])?.name ?? 'Calm', b: temperOf(c, h.temperaments[1])?.name ?? 'Curious',
  });
}

export const splices = (c: ContentIndex, mine: CallingId, theirs: CallingId): { mine: string; theirs: string } =>
  ({ mine: spliceName(c, mine, theirs), theirs: spliceName(c, theirs, mine) });

/** What a trait on a worn item adds to checks. */
export function checkBonuses(c: ContentIndex, worn: Partial<Record<Slot, ItemInstance>>): { trait: TraitId | 'any'; n: number; item: string; withPaw: boolean }[] {
  return Object.values(worn).flatMap((i) => {
    const t = i?.traitId ? c.get<ItemTraitDef>('trait', i.traitId) : undefined;
    return (t?.mods ?? []).flatMap((m) => (m.k === 'checkPlus' ? [{ trait: m.trait, n: m.n, item: t!.name, withPaw: Boolean(m.withPaw) }] : []));
  });
}
