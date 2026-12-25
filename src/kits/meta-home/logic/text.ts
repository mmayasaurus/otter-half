// Tiny text helpers for the Float's own templates (the shared ones live in @/core/copy).
import { STRINGS } from '../strings';
import type { StringKey } from '../strings';
import type { TouchId } from '../types';
import { pickStable } from './hash';

/** Fill `{name}` slots. Unknown slots are left as they are, so a missing value is visible in tests. */
export function fill(template: string, vars: Record<string, string | number | null | undefined> = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const v = vars[name];
    return v === null || v === undefined ? whole : String(v);
  });
}

/** A string by key, filled. */
export function t(key: StringKey, vars?: Record<string, string | number | null | undefined>): string {
  return fill(STRINGS[key], vars);
}

/** A stable variant from the keys that share a prefix: `tv('greet.dawn.', seed, vars)`. */
export function tv(prefix: string, seed: string, vars?: Record<string, string | number | null | undefined>): string {
  const keys = (Object.keys(STRINGS) as StringKey[]).filter((k) => k.startsWith(prefix));
  return fill(STRINGS[pickStable(keys, seed)], vars);
}

/** "a, b and c" */
export function listJoin(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export const TOUCH_ORDER: readonly TouchId[] = ['chirp', 'coo', 'chuckle', 'whistle'];

/** "2 chirps and a coo" for a run of touches, grouped in order of first appearance. */
export function touchList(touches: readonly TouchId[]): string {
  const counts = new Map<TouchId, number>();
  for (const id of touches) counts.set(id, (counts.get(id) ?? 0) + 1);
  const parts: string[] = [];
  for (const [id, n] of counts) {
    parts.push(n === 1 ? STRINGS[`touch.${id}.one`] : `${n} ${STRINGS[`touch.${id}.many`]}`);
  }
  return listJoin(parts);
}

/** The single replay caption (spec 4.4, receiving bottles, step 3). */
export function replayCaption(touches: readonly TouchId[], partner: string, skipped: number): string {
  const list = touchList(touches);
  const sentence = fill(STRINGS[skipped > 0 ? 'replay.fromMore' : 'replay.from'], { list, partner });
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
