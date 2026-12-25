// Lazy content: each pack is its own chunk behind a dynamic import (spec section 6.2).
import type { PackDef } from './_author';
import { PACKS, packOfPromptId } from './packs';

export { PACKS, PREFIX, packOfPromptId, prefixOf } from './packs';
export type { PackDef } from './_author';

type Loader = () => Promise<{ default: PackDef }>;

export const LOADERS: Record<string, Loader> = {
  'daily-splash': () => import('./daily-splash'),
  'daily-wade': () => import('./daily-wade'),
  'daily-swim': () => import('./daily-swim'),
  'deck-low-tide': () => import('./deck-low-tide'),
  'deck-mischief': () => import('./deck-mischief'),
  'deck-how-we-got-here': () => import('./deck-how-we-got-here'),
  'deck-field-notes': () => import('./deck-field-notes'),
  'deck-small-hours': () => import('./deck-small-hours'),
  'deck-kitchen-table': () => import('./deck-kitchen-table'),
  'deck-map-room': () => import('./deck-map-room'),
  'deck-shop-talk': () => import('./deck-shop-talk'),
  'deck-weather-report': () => import('./deck-weather-report'),
  'deck-roots-and-rings': () => import('./deck-roots-and-rings'),
  'deck-loose-change': () => import('./deck-loose-change'),
  'deck-across-the-water': () => import('./deck-across-the-water'),
  'checkin-warmth': () => import('./checkin-warmth'),
  'checkin-week': () => import('./checkin-week'),
  'checkin-ask': () => import('./checkin-ask'),
  'checkin-close': () => import('./checkin-close'),
  'memory-firsts': () => import('./memory-firsts'),
  'memory-small-things': () => import('./memory-small-things'),
  'memory-laughs': () => import('./memory-laughs'),
  'memory-my-side': () => import('./memory-my-side'),
};

export const PACK_IDS: string[] = PACKS.map((p) => p.id);

export async function loadPack(id: string): Promise<PackDef | undefined> {
  const loader = LOADERS[id];
  if (!loader) return undefined;
  return (await loader()).default;
}

/** Which pack ids a prepare() argument means: a kind, several kinds, or explicit pack ids. */
export function packIdsFor(what: string | readonly string[]): string[] {
  const list = typeof what === 'string' ? [what] : what;
  const out: string[] = [];
  for (const item of list) {
    const byKind = PACKS.filter((p) => p.kind === item).map((p) => p.id);
    const ids = byKind.length > 0 ? byKind : LOADERS[item] ? [item] : [];
    for (const id of ids) if (!out.includes(id)) out.push(id);
  }
  return out;
}

export { packOfPromptId as packIdOfPrompt };
