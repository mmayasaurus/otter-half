import { describe, expect, it } from 'vitest';
import { lintTemplate } from '@/kits/rpg-ui';
import { ANY_LODGER, CEREMONY, LODGER_LINES, MARIGOLD, MUG_LINE, linesFor } from './chatter';
import { ERRAND_DESC, T, countWord, itemLabel, itemList, say } from './strings';

const chatter = [
  ...Object.values(MARIGOLD).flat(), MUG_LINE, ...Object.values(LODGER_LINES).flatMap((w) => Object.values(w).flat()),
  ...Object.values(ANY_LODGER).flat(), ...Object.values(CEREMONY).flat(),
];

describe('the words of the Ropewalk', () => {
  it.each(Object.entries(T))('%s reads kindly and names its keys', (_id, line) => {
    expect(lintTemplate(line.t, line.keys)).toEqual([]);
  });
  it('holds for everything anybody says', () => {
    for (const text of [...chatter, ...Object.values(ERRAND_DESC)]) expect(lintTemplate(text, []), text).toEqual([]);
  });
  it('is as much as the spec asks for, and nothing twice', () => {
    expect(MARIGOLD.any).toHaveLength(24);
    for (const pool of ['built', 'docket', 'both', 'bunk'] as const) expect(MARIGOLD[pool]).toHaveLength(6);
    expect(Object.keys(LODGER_LINES)).toHaveLength(12);
    expect(Object.values(LODGER_LINES).flatMap((w) => Object.values(w).flat())).toHaveLength(36);
    expect(Object.values(ANY_LODGER).flat()).toHaveLength(12);
    expect(Object.values(CEREMONY).flat()).toHaveLength(24);
    expect(new Set(chatter).size).toBe(chatter.length);
  });
  it('gives strangers something to say', () => {
    expect(linesFor('nobody-yet', 1)).toBe(ANY_LODGER[1]);
    expect(linesFor('the-wrasse', 2)[0]).toContain('approval');
  });
  it('lists things the way a person would', () => {
    expect(itemList({ 'shells': 20, 'spare-line': 6 })).toBe('6 spare line and 20 Shells');
    expect(itemList({ 'spare-line': 6, 'tumbled-glass': 2, 'shells': 20 })).toBe('6 spare line, 2 tumbled glass and 20 Shells');
    expect(itemList({ 'moon-dust': 1 })).toBe('1 moon dust');
    expect(itemList({})).toBe('');
    expect(itemLabel('spare-line')).toBe('Spare line');
    expect(countWord(3)).toBe('Three');
  });
  it('shortens a very long name and never leaves a hole', () => {
    expect(say(T.heroIn, { hero: 'x'.repeat(90) }).length).toBeLessThan(60);
    expect(say(T.heroIn, { hero: '' })).toBe('Your Tender is in.');
    const items = itemList({ 'shells': 400, 'spare-line': 28, 'tumbled-glass': 18, 'weathered-plank': 12, 'ember-salt': 2 });
    expect(say(T.added, { name: 'Fern', items })).toBe(`Fern added ${items}.`);
  });
});
