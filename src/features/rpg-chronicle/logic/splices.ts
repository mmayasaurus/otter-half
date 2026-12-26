// Which Splices are the couple's own (spec 4.7). An id is `<opener>-<finisher>`.
import type { CallingId, Id } from '@/kits/rpg-engine';

export const CALLINGS: readonly CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
export interface SpliceKey { opener: CallingId; finisher: CallingId }

const isCalling = (s: string): s is CallingId => (CALLINGS as readonly string[]).includes(s);
/** Tries every Calling as the beginning, so a hyphen inside an id would do no harm. */
export function parseSplice(id: Id, known: readonly string[] = CALLINGS): SpliceKey | undefined {
  for (const opener of known) {
    if (!id.startsWith(`${opener}-`)) continue;
    const finisher = id.slice(opener.length + 1);
    if (known.includes(finisher)) return { opener: opener as CallingId, finisher: finisher as CallingId };
  }
  return undefined;
}
export const spliceIdOf = (opener: CallingId, finisher: CallingId): Id => `${opener}-${finisher}`;

/** One or two ids; none while the second place is empty. */
export function mine(a: string | undefined, b: string | undefined): Id[] {
  if (!a || !b || !isCalling(a) || !isCalling(b)) return [];
  return [...new Set([spliceIdOf(a, b), spliceIdOf(b, a)])];
}

/** The cell an arrow key leads to in the six by six table, or null for any other key. */
export function step(key: string, row: number, col: number, size = CALLINGS.length): [row: number, col: number] | null {
  const clamp = (n: number): number => Math.max(0, Math.min(size - 1, n));
  switch (key) {
    case 'ArrowUp': return [clamp(row - 1), col];
    case 'ArrowDown': return [clamp(row + 1), col];
    case 'ArrowLeft': return [row, clamp(col - 1)];
    case 'ArrowRight': return [row, clamp(col + 1)];
    case 'Home': return [row, 0];
    case 'End': return [row, size - 1];
    default: return null;
  }
}
