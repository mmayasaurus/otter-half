// Finish-line cheers opened on this phone since the app started. A cheer reaches us once, inside the result of the
// tick that opened it, so it is kept here for as long as the page lives; keeping them for good is a later step.
import { useSyncExternalStore } from 'react';
import type { CareEntry, CareItem, CareResult } from '@/kits/pet-cove-kit';
import { entriesFor } from './logic/today';

export interface Ribbon {
  entryId: string;
  /** partner member id */
  from: string;
  text: string;
  /** the partner can see this completion, so waving gives nothing away */
  canWave: boolean;
  waved: boolean;
  /** rolled up into the small glyph on the row */
  folded: boolean;
}

let ribbons: readonly Ribbon[] = [];
const listeners = new Set<() => void>();
const emit = (next: readonly Ribbon[]): void => { ribbons = next; for (const l of listeners) l(); };

/** Keep the cheer of a tick, if it carried one. */
export function keepRibbon(result: Pick<CareResult, 'cheer' | 'entry'>): Ribbon | null {
  if (!result.cheer) return null;
  const known = ribbons.find((r) => r.entryId === result.entry.id);
  if (known) return known;
  const ribbon: Ribbon = {
    entryId: result.entry.id, from: result.cheer.from, text: result.cheer.text, canWave: result.entry.share !== 'me', waved: false, folded: false,
  };
  emit([...ribbons, ribbon]);
  return ribbon;
}

export function updateRibbon(entryId: string, change: Partial<Pick<Ribbon, 'waved' | 'folded'>>): void {
  emit(ribbons.map((r) => (r.entryId === entryId ? { ...r, ...change } : r)));
}

/** Take the one wave this ribbon has. False when it is already used, however fast the second tap came. */
export function claimWave(entryId: string): boolean {
  if (!ribbons.some((r) => r.entryId === entryId && r.canWave && !r.waved)) return false;
  updateRibbon(entryId, { waved: true });
  return true;
}

export function clearRibbons(): void {
  emit([]);
}

export function useRibbons(): readonly Ribbon[] {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => ribbons, () => ribbons);
}

/** The ribbon of a goal's tick today. Gone as soon as that tick is undone. */
export function ribbonFor(item: CareItem, entriesToday: readonly CareEntry[], all: readonly Ribbon[]): Ribbon | undefined {
  if (all.length === 0) return undefined;
  const ids = new Set(entriesFor(item, entriesToday).map((e) => e.id));
  return all.find((r) => ids.has(r.entryId));
}
