// A run of pins becomes one inbox line that grows (spec 7.2).
import type { Burst, ItemKind } from './types';

export const BURST_GAP_MS = 120_000;

export function nextBurst(prev: Burst | null, kind: ItemKind, at: number): Burst {
  const base = prev && at - prev.last < BURST_GAP_MS ? prev : { start: at, last: at, note: 0, doodle: 0, photo: 0, sticker: 0 };
  return { ...base, last: at, [kind]: base[kind] + 1 };
}

const ONE = { note: 'a note', doodle: 'a doodle', photo: 'a photo' } as const;
const MANY = { note: 'notes', doodle: 'doodles', photo: 'photos' } as const;

/** The inbox title, or null when there is nothing worth a line (stickers alone). Never quotes any content. */
export function burstTitle(b: Burst, name: string): string | null {
  const kinds = (['note', 'doodle', 'photo'] as const).filter((k) => b[k] > 0);
  if (kinds.length === 0) return null;
  if (kinds.length === 1 && b.sticker === 0) {
    const n = b[kinds[0]];
    return `${name} pinned ${n === 1 ? ONE[kinds[0]] : `${n} ${MANY[kinds[0]]}`}`;
  }
  return `${name} pinned ${b.note + b.doodle + b.photo + b.sticker} things on the Drift Board`;
}

export const burstTotal = (b: Burst): number => b.note + b.doodle + b.photo + b.sticker;
export const burstKey = (memberId: string, start: number): string => `us-board:pins:${memberId}:${start}`;
export const isBurstKeyOf = (key: string | null, memberId: string): boolean => key?.startsWith(`us-board:pins:${memberId}:`) === true;
