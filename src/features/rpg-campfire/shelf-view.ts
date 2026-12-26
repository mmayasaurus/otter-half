// What the shelf, the camp book and the Settle link make of all the nights there are. Pure.
import { onShelf, underLid } from './keep';
import type { Pair } from './keep';
import type { NightDoc } from './types';

const MOST = 20;
type Pairs = (runId: string) => Pair;
const newest = (x: NightDoc, y: NightDoc): number => y.openedAt - x.openedAt || (x.runId < y.runId ? 1 : -1);

/** Newest first; kept evenings by chapter, the latest chapter on top. */
export function shelfOf(all: { nights: readonly NightDoc[]; pair: Pairs }, chapterOrder: readonly string[]): {
  lid: NightDoc[]; kept: { chapterId: string; nights: NightDoc[] }[]; found: Set<string>;
} {
  const sorted = [...all.nights].sort(newest);
  const kept = new Map<string, NightDoc[]>();
  for (const n of sorted) if (onShelf(all.pair(n.runId))) kept.set(n.chapterId, [...(kept.get(n.chapterId) ?? []), n]);
  const at = (id: string): number => chapterOrder.indexOf(id);
  return {
    lid: sorted.filter((n) => underLid(all.pair(n.runId))).slice(0, MOST),
    kept: [...kept].map(([chapterId, nights]) => ({ chapterId, nights })).sort((x, y) => at(y.chapterId) - at(x.chapterId)),
    found: new Set(all.nights.flatMap((n) => (n.camp ? [n.camp.comboId] : []))),
  };
}

/** The newest older night with their answer in and none of mine. */
export const olderQuestion = (nights: readonly NightDoc[], pair: Pairs, runId: string): NightDoc | undefined =>
  nights.filter((n) => n.runId !== runId && pair(n.runId).theirs && !pair(n.runId).mine).sort(newest)[0];

/** The last time the Kettle asked this, if both kept what they said. */
export const lastTime = (nights: readonly NightDoc[], pair: Pairs, night: NightDoc): NightDoc | undefined =>
  (night.prompt.round > 1 ? nights.filter((n) => n.runId !== night.runId && n.prompt.id === night.prompt.id && n.openedAt < night.openedAt && onShelf(pair(n.runId))).sort(newest)[0] : undefined);

/** No earlier night on this Raft turned into this. */
export const isNewCombo = (nights: readonly NightDoc[], night: NightDoc): boolean =>
  !nights.some((n) => n.runId !== night.runId && n.camp?.comboId === night.camp?.comboId && n.openedAt < night.openedAt);
