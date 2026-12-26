import { describe, expect, it } from 'vitest';
import { CORE_IDS, loadIndex } from '@/kits/rpg-content';
import { lintText } from '@/kits/rpg-content/testing';
import type { CallingId } from '@/kits/rpg-engine';
import { TRAITS } from '@/kits/rpg-engine';
import { lintTemplate } from '@/kits/rpg-ui';
import { CHECKS, TRAIT_FOR } from './content/checks';
import { allLines, KNACK_OUTCOME, ORDER_PROBLEM, STANCE_BLURB, TRY_HEADER } from './content/copy';
import { NAMES } from './content/names';
import { PAIR_LINES, pairKey, pairLine } from './content/pair-lines';
import { TRY_SETS } from './content/try-sets';
import { AIMS, AUTO, WHEN } from './orders';

const index = await loadIndex();
const ALL = CORE_IDS.callings as readonly CallingId[];
/** The words list of the content kit, without its rules for placeholders and for the length of its own fields. */
const tone = (s: string): string[] => lintText(s).filter((r) => r.startsWith('tone.') || r === 'text.form');

describe('content', () => {
  it('has 60 names: one word, 2 to 12 letters, no repeats, nobody from the cast', () => {
    expect(NAMES).toHaveLength(60);
    expect(new Set(NAMES.map((n) => n.toLowerCase())).size).toBe(60);
    for (const n of NAMES) expect(n).toMatch(/^[A-Z][a-z]{1,11}$/);
    const cast = (index.all('npc') as { name: string }[]).flatMap((n) => n.name.split(' '));
    expect(NAMES.filter((n) => cast.includes(n))).toEqual([]);
    for (const n of NAMES) expect(tone(n), n).toEqual([]);
  });

  it('has a line for every pair, each its own, in the order of the Callings', () => {
    const keys = ALL.flatMap((x, i) => ALL.slice(i).map((y) => `${x}+${y}`));
    expect(Object.keys(PAIR_LINES).sort()).toEqual([...keys].sort());
    expect(new Set(Object.values(PAIR_LINES)).size).toBe(21);
    for (const [k, t] of Object.entries(PAIR_LINES)) {
      expect(t.length, k).toBeLessThanOrEqual(110);
      expect([...lintTemplate(t, []), ...tone(t)], k).toEqual([]);
    }
    expect(pairKey('rigger', 'breakwater')).toBe('breakwater+rigger');
    expect(pairLine('whipcord', 'breakwater')).toBe('One holds the door, the other ties it shut. Neatly, and in that order.');
  });

  it('has three example checks for each Trait', () => {
    const all = TRAITS.flatMap((t) => [...CHECKS[t]]);
    expect(new Set(all).size).toBe(12);
    for (const t of all) {
      expect(t.length, t).toBeLessThanOrEqual(60);
      expect([...lintTemplate(t, []), ...tone(t)], t).toEqual([]);
    }
    for (const t of TRAITS) expect([...lintTemplate(TRAIT_FOR[t], []), ...tone(TRAIT_FOR[t])]).toEqual([]);
  });

  it('keeps every sentence kind, short and free of loose placeholders', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(150);
    for (const { t, keys } of lines) {
      expect([...lintTemplate(t, keys), ...tone(t)], t).toEqual([]);
      for (const k of keys) expect(t, `${k} is declared and not used`).toMatch(new RegExp(`\\{${k}[}'|]`));
    }
  });

  it('has its sets complete', () => {
    expect(Object.keys(STANCE_BLURB)).toHaveLength(3);
    expect(Object.keys(ORDER_PROBLEM)).toHaveLength(12);
    expect(Object.values(TRY_HEADER).flat()).toHaveLength(12);
    expect(Object.values(KNACK_OUTCOME).flat()).toHaveLength(12);
    expect(TRY_SETS.flat()).toHaveLength(12);
    const labels = [...WHEN, ...AUTO, ...AIMS].map((x) => x.label).concat(TRY_SETS.flat().map((s) => s.title));
    for (const l of labels) expect(tone(l), l).toEqual([]);
  });
});
