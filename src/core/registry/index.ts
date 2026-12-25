// Feature registry: every folder in src/features/ with a feature.ts manifest is discovered automatically.
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';

export type Category = 'cove' | 'together' | 'play' | 'adventure' | 'system';
export type PlayGroup = 'word' | 'arcade' | 'table' | 'party';
export type FeatureStatus = 'ready' | 'beta' | 'hidden';

type Loader = () => Promise<{ default: ComponentType<any> }>;

export interface FeatureManifest {
  /** Folder name: kebab-case, starting with the domain prefix (pet-, us-, word-, arcade-, table-, party-, rpg-, meta-). */
  id: string;
  title: string;
  tagline: string;
  /** One emoji. */
  icon: string;
  /** Root component, mounted at /f/<id> (owns every path below it). */
  load: Loader;
  /** Optional small home-screen card. */
  widget?: Loader;
  /** Derived from the id prefix when omitted. */
  category?: Category;
  /** Play sub-group; derived from the id prefix when omitted. */
  group?: PlayGroup;
  keywords?: string[];
  /** Sort order within its hub (lower first). Default 100. */
  order?: number;
  /** Default 'ready'. 'hidden' features are reachable by URL only. */
  status?: FeatureStatus;
  /** false = not shown as a hub tile (a sub-screen opened by sibling modules). Default true. */
  listed?: boolean;
  /** true = show an invite prompt until the second partner has joined. Default false. */
  needsPartner?: boolean;
}

export interface Feature extends Omit<FeatureManifest, 'group'> {
  category: Category;
  group: PlayGroup | null;
  keywords: string[];
  order: number;
  status: FeatureStatus;
  listed: boolean;
  needsPartner: boolean;
}

const PREFIX: Record<string, { category: Category; group: PlayGroup | null }> = {
  pet: { category: 'cove', group: null },
  us: { category: 'together', group: null },
  word: { category: 'play', group: 'word' },
  arcade: { category: 'play', group: 'arcade' },
  table: { category: 'play', group: 'table' },
  party: { category: 'play', group: 'party' },
  rpg: { category: 'adventure', group: null },
  meta: { category: 'system', group: null },
};

/** Identity helper that gives manifests type checking. */
export function defineFeature(manifest: FeatureManifest): FeatureManifest {
  return manifest;
}

export function normalizeFeature(m: FeatureManifest): Feature {
  const derived = PREFIX[m.id.split('-')[0]] ?? { category: 'system' as Category, group: null };
  return {
    ...m,
    category: m.category ?? derived.category,
    group: m.group ?? derived.group,
    keywords: m.keywords ?? [],
    order: m.order ?? 100,
    status: m.status ?? 'ready',
    listed: m.listed ?? true,
    needsPartner: m.needsPartner ?? false,
  };
}

let cache: Feature[] | null = null;
let loading: Promise<Feature[]> | null = null;

async function collect(): Promise<FeatureManifest[]> {
  if (import.meta.env.DEV) {
    // Dev: load each manifest separately so one half-written feature cannot break the whole app.
    const { manifests } = await import('./lazy');
    const settled = await Promise.allSettled(Object.entries(manifests).map(([, load]) => load()));
    const ok: FeatureManifest[] = [];
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value?.default?.id) ok.push(r.value.default);
      else console.warn('[registry] skipped a feature manifest that failed to load:', Object.keys(manifests)[i]);
    });
    return ok;
  }
  const { manifests } = await import('./eager');
  return Object.values(manifests)
    .map((mod) => mod.default)
    .filter((m) => Boolean(m?.id));
}

/** Load (once) every feature manifest, sorted by order then title. */
export function loadFeatures(): Promise<Feature[]> {
  if (cache) return Promise.resolve(cache);
  loading ??= collect().then((list) => {
    const seen = new Set<string>();
    cache = list
      .map(normalizeFeature)
      .filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    return cache;
  });
  return loading;
}

/** A feature by id — available after loadFeatures() has resolved. */
export function getFeature(id: string): Feature | undefined {
  return cache?.find((f) => f.id === id);
}

export function useFeatures(): { features: Feature[]; loading: boolean } {
  const [features, setFeatures] = useState<Feature[] | null>(cache);
  useEffect(() => {
    let alive = true;
    void loadFeatures().then((list) => {
      if (alive) setFeatures(list);
    });
    return () => {
      alive = false;
    };
  }, []);
  return { features: features ?? [], loading: features === null };
}

export function useFeature(id: string | null | undefined): { feature: Feature | undefined; loading: boolean } {
  const { features, loading: busy } = useFeatures();
  return { feature: id ? features.find((f) => f.id === id) : undefined, loading: busy };
}
