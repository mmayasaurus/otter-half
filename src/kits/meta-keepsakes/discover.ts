// Finds every module's `keepsakes.ts` (spec 4.1). A module takes part by adding that one data-only file.
// `us-common-kit/keepsakes.ts` is something else (the stream of small shared moments) and is left out in both globs.
import type { Registry } from './registry';
import type { KeepsakesManifest } from './types';

const isManifest = (v: unknown): v is KeepsakesManifest => {
  if (typeof v !== 'object' || v === null) return false;
  const m = v as Record<string, unknown>;
  return ['keystones', 'sets', 'numbers'].some((key) => Array.isArray(m[key]));
};

export async function discover(registry: Registry, warn: (message: string) => void): Promise<void> {
  const add = (path: string, found: unknown): void => {
    if (isManifest(found)) registry.addManifest(found, path);
    else warn(`${path} has no Keystones, sets or numbers as its default export`);
  };
  if (import.meta.env.DEV) {
    const { manifests } = await import('./manifests.lazy');
    const paths = Object.keys(manifests).sort();
    const results = await Promise.allSettled(paths.map((path) => manifests[path]!()));
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') add(paths[i]!, result.value);
      else warn(`${paths[i]} could not be loaded: ${String(result.reason)}`);
    });
  } else {
    const { manifests } = await import('./manifests.eager');
    for (const path of Object.keys(manifests).sort()) add(path, manifests[path]);
  }
}
