// The one place that knows how content is shaped: errands, stations, pick lists and who moves in.
import { useMemo } from 'react';
import { manifest } from '@/kits/rpg-content';
import { revealedRows } from '@/kits/rpg-engine';
import type { ContentIndex, ErrandDef, FlagCond, Id, LooseEndDef, NpcDef, PickListDef, StationDef } from '@/kits/rpg-engine';
import { useFlags } from '@/kits/rpg-save';
import { waveBonus } from './model';
import type { Candidate, ErrandView, Flags, PickList } from './model';
import { ERRAND_DESC, T, say } from './strings';

/** Chapters in story order. A constant list, also in the app. */
export const CHAPTER_ORDER: readonly Id[] = manifest.chapters.map((c) => c.id);
export const regionOf = (chapterId: Id): Id | undefined => manifest.chapters.find((c) => c.id === chapterId)?.regionId;

// ---- errands --------------------------------------------------------------------------------------------------------

/** An errand somebody wrote in another shape is left out rather than offered half. */
export function errandView(def: ErrandDef): ErrandView | null {
  const { id, name, hours, rolls, lootTableId } = def as Partial<ErrandDef>;
  if (!id || !name || !lootTableId || (hours !== 2 && hours !== 4 && hours !== 8) || !rolls || rolls < 1) return null;
  return {
    id, name, hours, rolls, rollsWave: rolls + waveBonus(rolls), docket: def.docket ?? [], sendOffLines: def.sendOffLines ?? [],
    ...(ERRAND_DESC[id] ? { desc: ERRAND_DESC[id] } : {}),
  };
}
export const errandById = (c: ContentIndex | null, id: Id): ErrandView | undefined => {
  const def = c?.get<ErrandDef>('errand', id);
  return (def && errandView(def)) ?? undefined;
};
/** Core errands always; those of a chapter pack come with the packs, and only tied chapters are loaded here. */
export const errandsOn = (c: ContentIndex): ErrandView[] =>
  (c.all('errand') as ErrandDef[]).flatMap((d) => errandView(d) ?? []).sort((a, b) => a.hours - b.hours);

// ---- stations -------------------------------------------------------------------------------------------------------

export const stationDefs = (c: ContentIndex): StationDef[] => c.all('station') as StationDef[];
/** What a level gives. The Chart Table counts its rows with the engine, so that line can never be wrong. */
export const givesLine = (def: StationDef, level: number): string =>
  (def.id === 'chart-table' ? say(T.chartRows, { n: revealedRows(0, level) }) : def.gives[level - 1] ?? '');

// ---- lodgers --------------------------------------------------------------------------------------------------------

/** Lists some packs named after their region. */
const REGIONAL_LISTS: Record<Id, Id> = { ch4: 'ls-lodgers', ch5: 'es-lodgers', ch6: 'bc-lodgers' };
export function pickListDef(c: ContentIndex, chapterId: Id): PickListDef | undefined {
  const chapter = c.get<{ festival?: { pickListId?: Id } }>('chapter', chapterId);
  for (const id of [chapter?.festival?.pickListId, `${chapterId}-bunk`, REGIONAL_LISTS[chapterId]]) {
    const list = id ? c.get<PickListDef>('pickList', id) : undefined;
    if (list) return list;
  }
  return undefined;
}

/** Candidates that are drawn by something else than their own name. */
const ART: Record<Id, Id> = { 'a-gull': 'folk-gull-1' };
const npcOf = (c: ContentIndex, chapterId: Id, id: Id): NpcDef | undefined => c.get<NpcDef>('npc', id) ?? c.get<NpcDef>('npc', `${chapterId}-${id}`);
/** A candidate who used to be a Loose End, and is settled now. */
export const looseEndOf = (c: ContentIndex | null, id: Id): LooseEndDef | undefined =>
  c?.get<LooseEndDef>('looseEnd', id) ?? c?.get<LooseEndDef>('looseEnd', `le-${id}`);

export function pickListFor(c: ContentIndex, chapterId: Id): PickList | null {
  const list = pickListDef(c, chapterId);
  if (!list?.options.length) return null;
  return {
    chapterId,
    options: list.options.map((o, i): Candidate => {
      const cond = (o as { if?: FlagCond[] }).if;
      return { index: i + 1, id: o.id, name: o.label, blurb: o.blurb, art: npcOf(c, chapterId, o.id)?.art ?? ART[o.id] ?? o.id, ...(cond ? { if: cond } : {}) };
    }),
  };
}
export const pickLists = (c: ContentIndex, tied: readonly Id[]): PickList[] => tied.flatMap((id) => pickListFor(c, id) ?? []);

/** The flags of every chapter. */
export function useAllFlags(): Flags {
  // CHAPTER_ORDER never changes while the app runs, so the hooks are called in the same order every time
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const all = CHAPTER_ORDER.map((id) => useFlags(id));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => Object.fromEntries(CHAPTER_ORDER.map((id, i) => [id, all[i]!])), all);
}
