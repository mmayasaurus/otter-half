// Adding at the top and moving a row, as position keys (spec 4.1). `all` is everything live in display order; `shown`
// is what the person sees (done dreams and granted wishes keep their place but are not in the list being sorted).
import { keyAt, keyBetween, sortByPos } from '@/kits/us-plan-kit';

export interface Placed { id: string; pos: string }
export interface Placement { keys: string[]; fixes: Placed[] }

function usable(pos: string): boolean {
  try {
    keyBetween(pos, null);
    return true;
  } catch {
    return false;
  }
}

/** Rows with a readable key, in order. The others sort last until they are moved themselves. */
const sound = (all: readonly Placed[]): Placed[] => sortByPos(all.filter((r) => usable(r.pos)));

export const placeOnTop = (all: readonly Placed[], count: number): Placement => keyAt(sound(all), 0, count);

/** Put `id` at `index` of the visible list. */
export function placeAt(all: readonly Placed[], shown: readonly { id: string }[], id: string, index: number): Placement {
  const rest = sound(all).filter((r) => r.id !== id);
  const seen = shown.filter((r) => r.id !== id && rest.some((x) => x.id === r.id));
  const at = Math.max(0, Math.min(index, seen.length));
  if (at < seen.length) return keyAt(rest, rest.findIndex((r) => r.id === seen[at].id), 1);
  const last = seen.at(-1);
  return keyAt(rest, last ? rest.findIndex((r) => r.id === last.id) + 1 : 0, 1);
}
