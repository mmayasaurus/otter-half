// Bottle text: cleaning, limits, and turning a stored bottle into a card.
import { CUSTOM_FIELD_MAX, CUSTOM_MAX_LEN, CUSTOM_MIN_LEN } from '../constants';
import type { BottleSlot, Card, CustomCard, DeckDef } from '../types';

export const BOTTLE_PREFIX = 'btl_';
export const WILD_PREFIX = 'wild-';
export const isBottleId = (cardId: string): boolean => cardId.startsWith(BOTTLE_PREFIX);
export const isWildId = (cardId: string): boolean => cardId.startsWith(WILD_PREFIX);
export const bottleDocId = (cardId: string): string => cardId.slice(BOTTLE_PREFIX.length);

/** Trimmed, whitespace collapsed to single spaces, control and text-direction characters removed. */
export function cleanText(s: string): string {
  return s
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Length in code points, so a simple emoji counts as one. */
export function textLength(s: string): number {
  let n = 0;
  for (const _ of s) n++;
  return n;
}

export type BottleProblem = 'too-short' | 'too-long' | 'too-many';
export const bottleError = (code: BottleProblem): RangeError => new RangeError(code);

/** The text limit of a deck: 140 unless its slot or its deck definition asks for less. */
export function textLimit(slot: BottleSlot | undefined, deckMax: number | undefined): number {
  return Math.min(CUSTOM_MAX_LEN, slot?.maxLen ?? CUSTOM_MAX_LEN, deckMax ?? CUSTOM_MAX_LEN);
}

export interface BottleDraft { text: string; extra?: Record<string, string> }

/** Cleans and checks a bottle. Throws RangeError('too-short' | 'too-long'). */
export function prepareBottle(draft: BottleDraft, slot: BottleSlot | undefined, deckMax?: number): BottleDraft {
  const extra: Record<string, string> = {};
  for (const [key, raw] of Object.entries(draft.extra ?? {})) {
    const value = cleanText(String(raw));
    if (value === '') continue;
    const field = slot?.fields?.find((f) => f.key === key);
    if (textLength(value) > (field?.maxLen ?? CUSTOM_FIELD_MAX)) throw bottleError('too-long');
    extra[key] = value;
  }
  for (const f of slot?.fields ?? []) if (f.required && !(f.key in extra)) throw bottleError('too-short');
  // A bottle made only of fields still stores one readable line for lists.
  const text = slot?.noText
    ? (slot.fields ?? []).map((f) => extra[f.key]).filter(Boolean).join(' / ')
    : cleanText(draft.text);
  const len = textLength(text);
  if (len < CUSTOM_MIN_LEN) throw bottleError('too-short');
  if (len > textLimit(slot, deckMax)) throw bottleError('too-long');
  return Object.keys(extra).length > 0 ? { text, extra } : { text };
}

const TAG_KEYS = new Set(['id', 'rev', 'retired', 'followUps', 'depth', 'heat', 'category', 'mood', 'setting', 'minutes',
  'topics', 'needs']);

/** A bottle as a card of its deck. Only the payload comes from the deck; id and tags are the kit's (spec 4.3).
 *  Undefined when the deck takes no bottles, or cannot read this one (written by a newer version). */
export function toCard<P>(c: CustomCard, def: DeckDef<P>): Card<P> | undefined {
  if (!def.custom) return undefined;
  let made: Card<P>;
  try {
    made = def.custom.fromCustom(c);
  } catch {
    return undefined;
  }
  const payload = Object.fromEntries(Object.entries(made).filter(([k]) => !TAG_KEYS.has(k)));
  return {
    ...payload,
    id: BOTTLE_PREFIX + c.id,
    depth: c.tags?.depth ?? 2,
    heat: 0,
    category: 'bottle',
    setting: c.tags?.setting ?? 'anywhere',
    minutes: 3,
    ...(c.tags?.topics?.length ? { topics: c.tags.topics } : {}),
  } as Card<P>;
}
