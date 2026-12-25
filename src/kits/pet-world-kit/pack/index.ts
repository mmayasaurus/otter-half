// Loads the text pack once, as a separate chunk, and looks things up in it.
import { useSyncExternalStore } from 'react';
import { DESTINATIONS } from '../destinations';
import { NEIGHBOURS } from '../neighbours';
import type { Discovery, FactCard, WorldPack } from '../types';

/** How sure a card is, in words. Show it on every card. */
export const HEDGE_LABELS: Record<FactCard['hedge'], string> = {
  solid: 'Well documented', sometimes: 'True sometimes', 'popular-but-overstated': 'Popular, a bit overstated',
};

let loaded: WorldPack | undefined;
let loading: Promise<WorldPack> | undefined;
const waiting = new Set<() => void>();

/** Idempotent; resolves from memory after the first call. A failed load (offline first run) may be retried. */
export function loadWorldPack(): Promise<WorldPack> {
  if (loaded) return Promise.resolve(loaded);
  loading ??= import('./content').then(
    ({ PACK }) => {
      loaded = PACK;
      waiting.forEach((cb) => cb());
      return PACK;
    },
    (error: unknown) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}

function subscribe(cb: () => void): () => void {
  waiting.add(cb);
  void loadWorldPack().catch(() => {
    // Offline before the chunk was ever cached: stay undefined and try again when the network returns.
    if (typeof window !== 'undefined') window.addEventListener('online', retry, { once: true });
  });
  return () => { waiting.delete(cb); };
}

function retry(): void {
  void loadWorldPack().catch(() => window.addEventListener('online', retry, { once: true }));
}

/** undefined for a few ms on first use. */
export function useWorldPack(): WorldPack | undefined {
  return useSyncExternalStore(subscribe, () => loaded, () => loaded);
}

const maps = new WeakMap<WorldPack, { d: Map<string, Discovery>; f: Map<string, FactCard> }>();

function mapsOf(pack: WorldPack): { d: Map<string, Discovery>; f: Map<string, FactCard> } {
  let m = maps.get(pack);
  if (!m) {
    m = { d: new Map(pack.discoveries.map((d) => [d.id, d])), f: new Map(pack.facts.map((f) => [f.id, f])) };
    maps.set(pack, m);
  }
  return m;
}

/** Throws on an unknown id. */
export function discovery(id: string, pack: WorldPack): Discovery {
  const d = mapsOf(pack).d.get(id);
  if (!d) throw new Error(`pet-world-kit: unknown discovery "${id}"`);
  return d;
}

/** Throws on an unknown id. */
export function factCard(id: string, pack: WorldPack): FactCard {
  const f = mapsOf(pack).f.get(id);
  if (!f) throw new Error(`pet-world-kit: unknown fact card "${id}"`);
  return f;
}

/** Where a locked card comes from, without giving the card away. */
export function factSourceHint(id: string, pack: WorldPack): string {
  const place = DESTINATIONS.find((d) => d.factId === id);
  if (place) return `Comes with a first trip to ${place.inText}`;
  const found = pack.discoveries.find((d) => d.factId === id);
  const where = found && DESTINATIONS.find((d) => d.id === found.destinationId);
  if (where) return `Turns up at ${where.inText}`;
  const n = NEIGHBOURS.find((x) => x.factId === id);
  if (n) return `Somebody at ${DESTINATIONS.find((d) => n.homes.includes(d.id))?.inText ?? 'the Cove'} knows this one`;
  return 'Out there somewhere';
}
