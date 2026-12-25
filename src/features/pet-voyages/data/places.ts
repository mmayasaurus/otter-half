// Safe lookups in the world kit: its readers throw on an id this build does not know, old voyages may hold one.
import { DESTINATIONS, NEIGHBOURS, SATCHEL_ITEMS, discovery, factCard } from '@/kits/pet-world-kit';
import type { Destination, Discovery, FactCard, Neighbour, SatchelItem, VoyageStory, WorldPack } from '@/kits/pet-world-kit';
import { getItem } from '@/kits/pet-goods-kit';
import type { ItemDef } from '@/kits/pet-goods-kit';
import { PLACE_UNKNOWN } from '../content/copy';
import { FALLBACK_LINES } from '../content/lines';
import type { MemberId } from '../types';

export interface Place { id: string; name: string; inText: string; accent: string; known: Destination | null }

export function placeOf(id: string): Place {
  const d = DESTINATIONS.find((x) => x.id === id);
  return d
    ? { id, name: d.name, inText: d.inText, accent: d.palette.accent, known: d }
    : { id, ...PLACE_UNKNOWN, accent: 'var(--oh-cove)', known: null };
}
export function discoveryOf(id: string | undefined, pack: WorldPack | undefined): Discovery | null {
  if (!id || !pack?.discoveries.some((d) => d.id === id)) return null;
  return discovery(id, pack);
}
export function factOf(id: string | null | undefined, pack: WorldPack | undefined): FactCard | null {
  if (!id || !pack?.facts.some((f) => f.id === id)) return null;
  return factCard(id, pack);
}
export const neighbourOf = (id: string | undefined): Neighbour | null => NEIGHBOURS.find((n) => n.id === id) ?? null;
export const satchelItemOf = (id: string | undefined): SatchelItem | null => SATCHEL_ITEMS.find((s) => s.id === id) ?? null;

/** The line this member finishes, or the plain one when the story has none for them. */
export function blankFor(story: VoyageStory, memberId: MemberId): { prompt: string; stem: string } {
  return story.blanks.find((b) => b.memberId === memberId) ?? { prompt: FALLBACK_LINES.blankPrompt, stem: FALLBACK_LINES.blankStem };
}
export const itemOf = (id: string | null | undefined): ItemDef | undefined => (id ? getItem(id) : undefined);
