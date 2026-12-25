// How something got here, one template per `OwnedItem.via` (spec 6.6).
import type { OwnedItem } from '@/kits/pet-goods-kit';

export interface ProvenanceNames { giver?: string; date: string }

const TEMPLATES: Partial<Record<OwnedItem['via'], (p: ProvenanceNames) => string>> = {
  voyage: ({ date }) => `Brought home from a voyage · ${date}`,
  market: ({ date }) => `Picked up at the market · ${date}`,
  'pearl-shelf': ({ date }) => `From the Pearl shelf · ${date}`,
  starter: () => 'Came with the den',
  'tide-pool': ({ date }) => `Washed in with the Tide Pool · ${date}`,
  loom: ({ date }) => `Woven here, row by row · ${date}`,
  season: ({ date }) => `Drifted in with the season · ${date}`,
  wrack: ({ date }) => `Found in the wrack line · ${date}`,
  build: ({ date }) => `Arrived when the den grew · ${date}`,
};

export function provenance(item: Pick<OwnedItem, 'via' | 'note'>, names: ProvenanceNames): string {
  if (item.via === 'gift') {
    const from = names.giver ? `A gift from ${names.giver}` : `A gift · ${names.date}`;
    return item.note ? `${from}: “${item.note}”` : from;
  }
  return TEMPLATES[item.via]?.(names) ?? `Found its way here · ${names.date}`;
}
