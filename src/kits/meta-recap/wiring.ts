// The registry of outside data. Everything in it is optional; what is missing makes a report shorter, never broken.
import { useSyncExternalStore } from 'react';
import type { RecapWiring } from './types';

let defaults: RecapWiring = {};
let custom: RecapWiring = {};
let merged: RecapWiring = {};
let version = 0;
const listeners = new Set<() => void>();

function rebuild(): void {
  merged = {
    ...defaults,
    ...custom,
    suggestionProviders: [...(defaults.suggestionProviders ?? []), ...(custom.suggestionProviders ?? [])],
    links: { ...defaults.links, ...custom.links },
  };
  version += 1;
  listeners.forEach((cb) => cb());
}

/** defaults.ts only. */
export function setDefaultWiring(w: RecapWiring): void {
  defaults = w;
  rebuild();
}

/** Adds to the defaults. Fields given later win; suggestion providers add up. */
export function configureRecap(w: RecapWiring): void {
  custom = { ...custom, ...w, suggestionProviders: [...(custom.suggestionProviders ?? []), ...(w.suggestionProviders ?? [])] };
  rebuild();
}

/** The wiring holds hooks, so whoever calls them remounts when `version` changes. */
export function useWiring(): { wiring: RecapWiring; version: number } {
  const v = useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, () => version);
  return { wiring: merged, version: v };
}
