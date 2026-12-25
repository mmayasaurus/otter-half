// Copy for the bottle notice (spec 4.4 step 7c, section 6).
import { STRINGS } from '../strings';
import type { StringKey } from '../strings';
import type { DayKey, TouchId } from '../types';
import { pickStable } from './hash';
import { fill } from './text';

const TITLE_MAX = 60;

function clip(text: string): string {
  return text.length <= TITLE_MAX ? text : `${text.slice(0, TITLE_MAX - 1).trimEnd()}…`;
}

/**
 * The notice title for one bottled touch and the collapsed title (`{n}` is filled by the notice router once the
 * item's count passes one). The variant is stable for a sender-day and touch.
 */
export function bottleCopy(touch: TouchId, day: DayKey, names: { me: string }): { title: string; titleMany: string } {
  const me = names.me.trim().slice(0, 20) || 'Your otter';
  const titles = [`notice.${touch}.1`, `notice.${touch}.2`] as StringKey[];
  const many: StringKey[] = ['notice.many.1', 'notice.many.2'];
  return {
    title: clip(fill(STRINGS[pickStable(titles, `${day}|${touch}`)], { me })),
    // The many line is seeded by the day alone so every bottle of a sender-day carries the same one.
    titleMany: clip(fill(STRINGS[pickStable(many, `${day}|many`)], { me })),
  };
}
