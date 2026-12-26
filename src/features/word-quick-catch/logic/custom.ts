// The couple's own categories (spec 4.15). Pure. No checks beyond length and doubles: it is their space.
import { CUSTOM_MAX, CUSTOM_MAX_LEN, CUSTOM_MIN } from '../config';
import { squash, tidy } from './answers';

const keyOf = (text: string): string => squash(text) || text.toLowerCase();

export type CustomCheck = { ok: true; text: string } | { ok: false; reason: 'short' | 'double' | 'full' };

/** `others`: every category of our own except the one being edited. */
export function checkCustom(raw: string, others: readonly string[], adding: boolean): CustomCheck {
  const text = tidy(raw, CUSTOM_MAX_LEN);
  if (adding && others.length >= CUSTOM_MAX) return { ok: false, reason: 'full' };
  if (Array.from(text).length < CUSTOM_MIN) return { ok: false, reason: 'short' };
  if (others.some((other) => keyOf(other) === keyOf(text))) return { ok: false, reason: 'double' };
  return { ok: true, text };
}
