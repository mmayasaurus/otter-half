// Per-device preferences (not synced): sound, haptics, theme, reduced motion, and any small
// device-local setting a feature wants to remember. Backed by localStorage; safe to import anywhere.
import { useSyncExternalStore } from 'react';

const PREFIX = 'oh.pref.';
const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, unknown>();

function read<T>(key: string, fallback: T): T {
  if (cache.has(key)) return cache.get(key) as T;
  let value = fallback;
  try {
    const raw = globalThis.localStorage?.getItem(PREFIX + key);
    if (raw != null) value = JSON.parse(raw) as T;
  } catch {
    /* unreadable or unavailable storage: use the fallback */
  }
  cache.set(key, value);
  return value;
}

export function getPref<T>(key: string, fallback: T): T {
  return read(key, fallback);
}

export function setPref<T>(key: string, value: T): void {
  cache.set(key, value);
  try {
    globalThis.localStorage?.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: keep the in-memory value */
  }
  listeners.get(key)?.forEach((fn) => fn());
}

export function subscribePref(key: string, fn: () => void): () => void {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(fn);
  return () => {
    set.delete(fn);
  };
}

/** React hook: `const [sound, setSound] = usePref('sound', true)`. */
export function usePref<T>(key: string, fallback: T): [T, (value: T) => void] {
  const value = useSyncExternalStore(
    (fn) => subscribePref(key, fn),
    () => read(key, fallback),
    () => fallback,
  );
  return [value, (next: T) => setPref(key, next)];
}

/** Well-known preference keys shared across the app. */
export const PREF = {
  sound: 'sound', // boolean, default true
  music: 'music', // boolean, default true
  haptics: 'haptics', // boolean, default true
  theme: 'theme', // 'system' | 'light' | 'dark', default 'system'
  reducedMotion: 'reducedMotion', // boolean, default false (also honor prefers-reduced-motion)
} as const;
