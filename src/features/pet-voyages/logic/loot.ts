// What a voyage brings home (spec 4.5). Pure: ownership questions are passed in.
import type { Destination, Discovery, VoyageStory } from '@/kits/pet-world-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import type { Loot, VoyageDoc, VoyageLength } from '../types';
import { LENGTHS, VOYAGE } from './config';
import { crewIds, isJoint } from './phase';

/** Shells and Bond XP of the return itself. The Pearl of a joint voyage is granted separately. */
export function rewardRow(length: VoyageLength, joint: boolean): { shells: number; xp: number; pearls: number } {
  const row = LENGTHS[length];
  return { shells: row.shells, xp: row.xp + (joint ? VOYAGE.jointXp : 0), pearls: joint ? 1 : 0 };
}

export interface LootInput {
  id: string;
  voyage: VoyageDoc;
  story: VoyageStory;
  destination: Pick<Destination, 'discoveries'>;
  discovery: Pick<Discovery, 'id' | 'factId'>;
  /** the keepsake of another discovery of this place */
  keepsakeOf: (discoveryId: string) => ItemId | undefined;
  /** every keepsake a voyage can bring */
  voyageKeepsakes: readonly ItemId[];
  knownFacts: readonly string[];
  /** local day of the return */
  day: string;
  pickUnowned: (pool: ItemId[], seed: string) => ItemId | null;
}

const isId = (x: ItemId | undefined): x is ItemId => x !== undefined;

export function planLoot(i: LootInput): Loot {
  const joint = isJoint(i.voyage);
  const crew = crewIds(i.voyage);
  const { shells, xp } = rewardRow(i.voyage.length, joint);
  // a side find the story already carries is not handed out twice
  const spare = (pool: readonly ItemId[]): ItemId[] => pool.filter((id) => !i.story.sideFinds.includes(id));
  const others = i.destination.discoveries.filter((d) => d !== i.discovery.id).map(i.keepsakeOf).filter(isId);
  const factId = i.discovery.factId;
  return {
    shells, xp, joint, day: i.day,
    keepsakeItemId: i.story.keepsakeItemId ?? i.pickUnowned(spare(others), i.id) ?? i.pickUnowned(spare(i.voyageKeepsakes), i.id),
    keepsakeOwner: crew.length === 1 ? (crew[0] as string) : 'raft',
    factId: factId !== undefined && !i.knownFacts.includes(factId) ? factId : null,
    discoveryIsNew: !i.story.isRevisit,
  };
}

/** Side finds earned so far: care logged along the way, both of us together, never split by person. */
export function sideEarned(v: VoyageDoc): number {
  const sum = crewIds(v).reduce((n, id) => n + Math.max(0, v.crew[id]?.care ?? 0), 0);
  return Math.min(VOYAGE.sideFindMax, sum);
}

export type SideGift = { itemId: ItemId } | { shells: number };
/** What the k-th side find is: the story's candidate if it is still new to us, else a few Shells. */
export function sideGift(story: Pick<VoyageStory, 'sideFinds'>, k: number, ownsEither: (id: ItemId) => boolean): SideGift {
  const itemId = story.sideFinds[k];
  return itemId !== undefined && !ownsEither(itemId) ? { itemId } : { shells: VOYAGE.sideFindShells };
}

/** Put a joint voyage's claim on its day. Returns the new map, or null when another voyage holds that day. */
export function claimPearlDay(pearls: Record<string, string> | undefined, day: string, id: string): Record<string, string> | null {
  const held = pearls?.[day];
  if (held !== undefined) return held === id ? { ...pearls } : null;
  const all = { ...pearls, [day]: id };
  return Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, VOYAGE.pearlDaysKept));
}

/** My own care entries that fall inside my time aboard, capped at three. */
export function careWhileAboard(times: readonly number[], joinedAt: number, returnsAt: number): number {
  return Math.min(VOYAGE.sideFindMax, times.filter((at) => at > joinedAt && at <= returnsAt).length);
}
