// Grocery sections (spec 4.5): thirteen fixed sections, a bundled term map, Raft-wide overrides from remembered
// drags, and a per-list order. The section of an item is resolved once, at add time, and stored on the item.
import { normalizeName } from '@/kits/us-plan-kit';
import { DECIDING_WORDS, LEADING_WORDS, SECTION_TERMS } from '../content/sections.data';
import type { SectionId } from '../types';
import { normOf } from './names';

export const SECTION_ORDER: SectionId[] = [
  'produce', 'bakery', 'dairy', 'protein', 'chilled', 'frozen', 'pantry', 'baking', 'snacks', 'drinks',
  'household', 'care', 'other',
];

export const SECTION_META: Record<SectionId, { label: string; emoji: string }> = {
  produce: { label: 'Fruit & veg', emoji: '🥬' },
  bakery: { label: 'Bread & bakery', emoji: '🥖' },
  dairy: { label: 'Dairy, eggs & alternatives', emoji: '🥛' },
  protein: { label: 'Meat, fish & plant protein', emoji: '🐟' },
  chilled: { label: 'Deli & chilled', emoji: '🧆' },
  frozen: { label: 'Frozen', emoji: '🧊' },
  pantry: { label: 'Pantry', emoji: '🥫' },
  baking: { label: 'Baking & spices', emoji: '🧂' },
  snacks: { label: 'Snacks & sweets', emoji: '🍪' },
  drinks: { label: 'Drinks', emoji: '🧃' },
  household: { label: 'Home, cleaning & pets', emoji: '🧽' },
  care: { label: 'Bathroom & care', emoji: '🧴' },
  other: { label: 'Other', emoji: '🫧' },
};

export const isSectionId = (v: unknown): v is SectionId =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(SECTION_META, v);

export interface VocabEntry { title: string; norm: string; section: SectionId }

/** Build the reverse map normalizeName(term) → section, plus the display vocabulary (first spelling wins). */
export function buildSectionIndex(terms: Record<SectionId, string[]>): { map: Map<string, SectionId>; vocab: VocabEntry[] } {
  const map = new Map<string, SectionId>();
  const vocab: VocabEntry[] = [];
  for (const section of SECTION_ORDER) {
    for (const term of terms[section] ?? []) {
      const norm = normalizeName(term);
      if (!norm || map.has(norm)) continue;
      map.set(norm, section);
      vocab.push({ title: term, norm, section });
    }
  }
  return { map, vocab };
}

const byNorm = (words: Readonly<Record<string, SectionId>>): ReadonlyMap<string, SectionId> =>
  new Map(Object.entries(words).map(([w, s]) => [normalizeName(w), s]));
const DECIDING = byNorm(DECIDING_WORDS);
const LEADING = byNorm(LEADING_WORDS);

let cached: { map: Map<string, SectionId>; vocab: VocabEntry[] } | null = null;
/** The bundled index, built once on first use. */
export function sectionIndex(): { map: Map<string, SectionId>; vocab: VocabEntry[] } {
  cached ??= buildSectionIndex(SECTION_TERMS);
  return cached;
}

/**
 * Which section a grocery title belongs to: an override for the exact name, then the bundled map by exact name, a
 * first word that settles it ("frozen mango"), the longest word suffix ("cherry tomatoes" → "tomatoes"), a last word
 * that settles it ("cherry pie"), any single word scanning from the last, and finally 'other'.
 */
export function sectionFor(
  title: string,
  overrides: ReadonlyMap<string, SectionId> | Readonly<Record<string, SectionId>> = {},
  map: ReadonlyMap<string, SectionId> = sectionIndex().map,
): SectionId {
  const n = normOf(title);
  if (!n) return 'other';
  const override = overrides instanceof Map ? overrides.get(n) : (overrides as Record<string, SectionId>)[n];
  if (isSectionId(override)) return override;
  const exact = map.get(n);
  if (exact) return exact;
  const words = n.split(' ');
  const leading = words.length > 1 ? LEADING.get(words[0]) : undefined;
  if (leading) return leading;
  for (let k = words.length - 1; k >= 1; k--) {
    const hit = map.get(words.slice(words.length - k).join(' '));
    if (hit) return hit;
  }
  const deciding = DECIDING.get(words[words.length - 1]);
  if (deciding) return deciding;
  for (let i = words.length - 1; i >= 0; i--) {
    const hit = map.get(words[i]) ?? map.get(normalizeName(words[i]));
    if (hit) return hit;
  }
  return 'other';
}

/** A list's section order: its stored order (unknown ids dropped), then any missing ids in default order. */
export function mergeSectionOrder(stored: readonly unknown[] | null | undefined): SectionId[] {
  const seen = new Set<SectionId>();
  const out: SectionId[] = [];
  for (const id of stored ?? []) {
    if (isSectionId(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  for (const id of SECTION_ORDER) if (!seen.has(id)) out.push(id);
  return out;
}

/** Move one section up or down in an order (the non-drag path of "Arrange sections"). */
export function moveSection(order: readonly SectionId[], id: SectionId, delta: -1 | 1): SectionId[] {
  const out = [...order];
  const i = out.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
