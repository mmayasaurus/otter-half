// logCare answers as soon as the entry is in, with the amounts it expects. When the receipt (or the otter's
// growth) says something else a moment later, the difference is kept here and an open care toast corrects itself.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { CareResult } from './types';

export interface Amendment { shells: number; stageUp?: CareResult['stageUp'] }

const KEPT = 20;
const notes = new Map<string, Amendment>();
const listeners = new Set<() => void>();

/** Shells add up over several receipts; a stage is simply noted. */
export function amend(entryId: string, change: Partial<Amendment>): void {
  const before = notes.get(entryId);
  notes.delete(entryId);
  notes.set(entryId, { ...before, ...change, shells: (before?.shells ?? 0) + (change.shells ?? 0) });
  if (notes.size > KEPT) notes.delete(notes.keys().next().value as string);
  for (const fn of [...listeners]) fn();
}

export function amended(result: CareResult, note: Amendment | undefined = notes.get(result.entry.id)): CareResult {
  if (!note) return result;
  return { ...result, shells: Math.max(0, result.shells + note.shells), ...(note.stageUp ? { stageUp: note.stageUp } : {}) };
}

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
/** A result as it stands now, corrected by whatever has arrived since. */
export function useAmended(result: CareResult): CareResult {
  const get = useCallback(() => notes.get(result.entry.id), [result.entry.id]);
  const note = useSyncExternalStore(subscribe, get, get);
  return useMemo(() => amended(result, note), [result, note]);
}
