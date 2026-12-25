import { describe, expect, it } from 'vitest';
import { PRONOUN_PRESETS, STAGES, TRAITS } from '@/kits/pet-otter-kit';
import { ceremonyLine, traitLine } from './about';
import * as content from './content';
import { CEREMONY, EMPTY_SLOT, FIRST, SAVE_LINES, SECOND, SLOT_LABEL, TRAIT_LINES } from './content';
import type { CeremonyText } from './content';
import { NAME_MAX } from './outfit';
import { SLOT_ORDER } from './own';

const FIELDS: (keyof CeremonyText)[] = ['before', 'turn', 'newTitle', 'newBody', 'close', 'closePartner'];
const otters = ['she', 'they', 'name'].map((id) => ({ name: 'Kombu', pronouns: PRONOUN_PRESETS.find((p) => p.id === id)!.pronouns }));

/** Every string anywhere in content.ts. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

describe('content', () => {
  it('has four sentences for each of the five traits, all short and all different', () => {
    expect(Object.keys(TRAIT_LINES).sort()).toEqual(TRAITS.map((t) => t.id).sort());
    const all = Object.values(TRAIT_LINES).flat();
    expect(all).toHaveLength(20);
    expect(new Set(all).size).toBe(20);
    for (const line of all) expect(line.length).toBeLessThanOrEqual(110);
  });
  it('praises both ends of every trait', () => {
    for (const line of Object.values(TRAIT_LINES).flat()) expect(line).not.toMatch(/\b(not very|lacks?|only|less|more than|never)\b/i);
  });
  it('has every ceremony line, within its length', () => {
    for (const { id } of STAGES) {
      for (const field of FIELDS) {
        expect(CEREMONY[id][field].length, `${id}.${field}`).toBeGreaterThan(0);
        expect(CEREMONY[id][field].length, `${id}.${field}`).toBeLessThanOrEqual(field === 'newTitle' ? 36 : 110);
        expect(CEREMONY[id][field]).not.toMatch(/congratulations|level up|finally/i);
      }
    }
  });
  it('fills every template for every kind of pronoun', () => {
    for (const otter of otters) {
      for (const t of TRAITS) for (const v of [10, 50, 70, 90]) expect(traitLine(t.id, v, otter)).not.toMatch(/[{}|]/);
      for (const { id } of STAGES) for (const f of FIELDS) expect(ceremonyLine(id, f, otter, 'Robin')).not.toMatch(/[{}|]/);
    }
    expect(traitLine('wonder', 90, otters[0]!)).toBe('Kombu has questions about the questions. Then she asks them.');
    expect(traitLine('wonder', 90, otters[1]!)).toBe('Kombu has questions about the questions. Then they ask them.');
    expect(ceremonyLine('forager', 'closePartner', otters[0]!, 'Robin')).toContain("Robin's otter");
  });
  it('offers sixteen by sixteen look names that all fit', () => {
    expect(new Set(FIRST).size).toBe(16);
    expect(new Set(SECOND).size).toBe(16);
    for (const f of FIRST) for (const s of SECOND) expect(`${f} ${s}`.length).toBeLessThanOrEqual(NAME_MAX);
  });
  it('has twelve save lines and a label and a line for each slot', () => {
    expect(new Set(SAVE_LINES).size).toBe(12);
    for (const slot of SLOT_ORDER) {
      expect(SLOT_LABEL[slot]).toBeTruthy();
      expect(EMPTY_SLOT[slot].length).toBeLessThanOrEqual(70);
    }
  });
  it('uses none of the words the Cove keeps out', () => {
    const banned = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|sad otter|come back|should|must|pet)\b/i;
    for (const s of strings(content)) expect(s).not.toMatch(banned);
  });
});
