// What this phone remembers for itself: where it stopped reading, what it has watched, a toast half written (spec 5).
import { useCallback, useState } from 'react';
import { now } from '@/core/sdk';

const PREFIX = 'rpg-story.';
const KEEP_MS = 30 * 86_400_000;
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    const kept = window.localStorage.getItem(PREFIX + key);
    if (kept !== null) return kept;
  } catch { /* storage is off: this session remembers */ }
  return memory.get(key) ?? null;
}
function write(key: string, value: string | null): void {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(PREFIX + key);
    else window.localStorage.setItem(PREFIX + key, value);
  } catch { /* full or off */ }
}

export interface ReadPlace { /** Steps passed. */ i: number; at: number; /** Read to the end and put away. */ over?: true }
export function readPlace(runId: string): ReadPlace | null {
  try {
    const p = JSON.parse(read(`read.${runId}`) ?? 'null') as ReadPlace | null;
    return p && Number.isInteger(p.i) && p.i >= 0 && typeof p.at === 'number' ? p : null;
  } catch {
    return null;
  }
}
export const savePlace = (runId: string, p: Omit<ReadPlace, 'at'>): void => write(`read.${runId}`, JSON.stringify({ ...p, at: now() }));

/** Things seen or paid once on this phone. */
export const seen = (scope: string, key: string): boolean => read(`seen.${scope}.${key}`) !== null;
export const markSeen = (scope: string, key: string): void => { if (!seen(scope, key)) write(`seen.${scope}.${key}`, String(now())); };

export function useSeen(scope: string, key: string): [boolean, () => void] {
  const [, again] = useState(0);
  const mark = useCallback(() => {
    markSeen(scope, key);
    again((n) => n + 1);
  }, [scope, key]);
  return [seen(scope, key), mark];
}

export const readToast = (chapterId: string): string => read(`toast.${chapterId}`) ?? '';
export const keepToast = (chapterId: string, text: string): void => write(`toast.${chapterId}`, text === '' ? null : text);

/** Old places and notes go after a month. */
export function sweep(): void {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (!key.startsWith(`${PREFIX}read.`) && !key.startsWith(`${PREFIX}seen.`)) continue;
      const raw = window.localStorage.getItem(key) ?? '';
      const at = key.startsWith(`${PREFIX}seen.`) ? Number(raw) : (JSON.parse(raw) as ReadPlace).at;
      if (!(now() - at < KEEP_MS)) window.localStorage.removeItem(key);
    }
  } catch { /* nothing to tidy */ }
}
