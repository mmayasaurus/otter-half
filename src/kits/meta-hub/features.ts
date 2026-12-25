// The hub's view of the registry: resolved features, who may see them, and code preloading.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useMutualSwitch } from '@/core/consent';
import { loadFeatures } from '@/core/registry';
import { byTitle, deriveFeature } from './derive';
import type { DeepLink, HubFeature } from './types';

interface Source {
  all: readonly HubFeature[];
  ready: boolean;
}
let source: Source = { all: [], ready: false };
let started = false;
let spicyActive = false;
const listeners = new Set<() => void>();

function publish(all: readonly HubFeature[]): void {
  source = { all: [...all].sort(byTitle), ready: true };
  listeners.forEach((fn) => fn());
}

// What a demo page or a test supplied. On the page and not in this module: under hot reload Vite can load a module
// twice, and both copies have to see the same examples.
const PINNED = '__metaHubFeatures';
const page = globalThis as { [PINNED]?: readonly HubFeature[] };

/** Loads the registry once. Safe to call any number of times. */
export function ensureFeatures(): void {
  if (started) return;
  started = true;
  const given = page[PINNED];
  if (given) {
    publish(given);
    return;
  }
  void loadFeatures().then((list) => {
    if (!page[PINNED]) publish(list.map(deriveFeature).filter((f): f is HubFeature => f !== null));
  });
}

/** For the demo page and tests only: replaces the registry. */
export function pinFeatures(all: readonly HubFeature[]): void {
  page[PINNED] = all;
  publish(all);
}

/** HubRuntime reports the spicy switch here, for the callers that run outside React. */
export function noteSpicy(active: boolean): void {
  spicyActive = active;
}

export function visibleFeatures(all: readonly HubFeature[], spicy: boolean): HubFeature[] {
  return all.filter((f) => !f.hidden && (f.contentTier !== 'spicy' || spicy));
}

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const read = (): Source => source;

/** One array per (registry, switch), so that memos and tiles can compare by identity. */
const memo = new WeakMap<object, { on?: HubFeature[]; off?: HubFeature[] }>();
function visibleOf(all: readonly HubFeature[], spicy: boolean): HubFeature[] {
  let slot = memo.get(all);
  if (!slot) memo.set(all, (slot = {}));
  return spicy ? (slot.on ??= visibleFeatures(all, true)) : (slot.off ??= visibleFeatures(all, false));
}

/** Every visible feature (unlisted ones included), A to Z, live. */
export function useVisible(): { features: HubFeature[]; ready: boolean } {
  useEffect(ensureFeatures, []);
  const { all, ready } = useSyncExternalStore(subscribe, read, read);
  const spicy = useMutualSwitch('tier.spicy').active;
  const features = visibleOf(all, spicy);
  return useMemo(() => ({ features, ready }), [features, ready]);
}

/** Every feature the registry holds, seen or not: for the "new" bookkeeping. */
export function useRegistryIds(): { ids: string[]; ready: boolean } {
  useEffect(ensureFeatures, []);
  const { all, ready } = useSyncExternalStore(subscribe, read, read);
  return useMemo(() => ({ ids: all.filter((f) => f.listed).map((f) => f.id), ready }), [all, ready]);
}

/** Visible features, A to Z. Includes unlisted ones (`listed: false`), which belong on no shelf. */
export function listFeatures(): readonly HubFeature[] {
  ensureFeatures();
  return visibleOf(source.all, spicyActive);
}

export function getHubFeature(id: string): HubFeature | undefined {
  return listFeatures().find((f) => f.id === id);
}

export function isAvailable(id: string): boolean {
  return getHubFeature(id) !== undefined;
}

/** Opens the feature's sheet on its pillar page, optionally with an invite banner. */
export function sheetLink(id: string, invite?: string): DeepLink {
  const pillar = source.all.find((f) => f.id === id)?.pillar ?? 'hub';
  return `/${pillar}?sheet=${encodeURIComponent(id)}${invite ? `&invite=${encodeURIComponent(invite)}` : ''}`;
}

const preloaded = new Set<string>();
/** Fetches the feature's code ahead of a tap. A failed try is forgotten, so the tap itself tries again. */
export function preloadFeature(id: string): void {
  const feature = source.all.find((f) => f.id === id);
  if (!feature || preloaded.has(id)) return;
  preloaded.add(id);
  try {
    void feature.source.load().catch(() => preloaded.delete(id));
  } catch {
    preloaded.delete(id);
  }
}
