import { describe, expect, it } from 'vitest';
import { BIB_H, BIB_W, bibMatch, bibPath, fnv1a32, mulberry32 } from './bib';
import { DUO_TITLES, NAMES } from './content';
import { describeOtter, describePair } from './describe';
import { cleanName, presetOf, pronounFill, pronounFillMany, PRONOUN_PRESETS, validPronouns } from './pronouns';
import { STAGES, daysToNextStage, laterStage, stageFor } from './stages';
import { TRAIT_IDS, applyNudge, cleanTraits, duoTitle, initialTraits, topTrait } from './traits';
import { provisionalProfile } from './profile.logic';
import type { OtterProfile, Traits } from './types';

const flat = (v = 50): Traits => ({ pluck: v, wonder: v, tenderness: v, mischief: v, stillness: v });
const otter = (name: string, preset: 'she' | 'he' | 'they' | 'name'): Pick<OtterProfile, 'name' | 'pronouns'> => (
  { name, pronouns: PRONOUN_PRESETS.find((p) => p.id === preset)!.pronouns }
);

describe('stages', () => {
  it('turns over exactly at each threshold', () => {
    for (const s of STAGES.slice(1)) {
      const before = STAGES[STAGES.indexOf(s) - 1]!;
      expect(stageFor(s.fromTideDays - 1)).toBe(before.id);
      expect(stageFor(s.fromTideDays - 0.01)).toBe(before.id);
      expect(stageFor(s.fromTideDays)).toBe(s.id);
      expect(stageFor(s.fromTideDays + 0.9)).toBe(s.id);
      expect(daysToNextStage(s.fromTideDays - 1)).toBe(1);
    }
  });
  it('survives nonsense', () => {
    for (const v of [-5, Number.NaN, Number.POSITIVE_INFINITY]) expect(stageFor(v)).toBe('fluff');
    expect(daysToNextStage(-3)).toBe(5);
    expect(daysToNextStage(4.7)).toBe(1);
    expect(daysToNextStage(90)).toBeNull();
    expect(daysToNextStage(4000)).toBeNull();
  });
  it('never goes back', () => {
    expect(laterStage('forager', 'fluff')).toBe('forager');
    expect(laterStage('fluff', 'keystone')).toBe('keystone');
  });
});

describe('bibPath', () => {
  it('is frozen: every couple’s bib depends on this string', () => {
    expect(['', 'a', 'foobar'].map(fnv1a32)).toEqual([0x811c9dc5, 0xe40c292c, 0xbf9cf968]); // published FNV-1a vectors
    expect(bibPath('golden-otter')).toBe('M35.2 11.7C34.8 13.7 32.4 17.5 29.9 18.7C27.3 20 22.7 18.9 19.9 19.1C17.1 19.4 14.9 21 13 20.3C11 19.7 9.6 17.1 8.2 15.1C6.9 13.1 4.3 10.1 5 8.5C5.7 6.9 9.3 6.2 12.4 5.4C15.5 4.6 20.1 3.4 23.4 3.7C26.7 4 30.1 5.7 32.1 7.1C34 8.4 35.6 9.8 35.2 11.7ZM34.1 7.4C34.1 8.1 33.5 8.7 32.8 8.7C32.1 8.7 31.5 8.1 31.5 7.4C31.5 6.7 32.1 6.1 32.8 6.1C33.5 6.1 34.1 6.7 34.1 7.4ZM17.9 5.6C17.9 6.5 17.1 7.3 16.2 7.3C15.3 7.3 14.5 6.5 14.5 5.6C14.5 4.7 15.3 3.9 16.2 3.9C17.1 3.9 17.9 4.7 17.9 5.6Z');
  });
  it('is deterministic, and an empty seed means "otter"', () => {
    expect(bibPath('m1')).toBe(bibPath('m1'));
    expect(bibPath('')).toBe(bibPath('otter'));
    expect(bibMatch('m1', 'm2')).toBe(bibPath('m1'));
    expect(mulberry32(1)()).toBe(mulberry32(1)());
  });
  it('stays inside its box and hardly ever repeats', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const d = bibPath(`member-${i}`);
      seen.add(d);
      expect(d).toMatch(/^(M[\d. ]+(C[\d. ]+)+Z)+$/);
      const nums = d.match(/\d+(\.\d+)?/g)!.map(Number);
      expect(nums.every((v, k) => v <= (k % 2 === 0 ? BIB_W : BIB_H)), d).toBe(true);
    }
    expect(seen.size).toBeGreaterThanOrEqual(195);
  });
});

describe('applyNudge', () => {
  it('rounds and clamps each delta to three either way', () => {
    const r = applyNudge(flat(), { pluck: 9, wonder: -1.6 });
    expect(r.applied).toEqual({ pluck: 3, wonder: -2 });
    expect(r.traits).toMatchObject({ pluck: 53, wonder: 48, tenderness: 50 });
  });
  it('trims a big nudge to six, taking from the largest and the latest first', () => {
    const r = applyNudge(flat(), { pluck: 3, wonder: 3, tenderness: 3 });
    expect(r.applied).toEqual({ pluck: 2, wonder: 2, tenderness: 2 });
    expect(applyNudge(flat(), { pluck: 3, wonder: 3, tenderness: 1 }).applied).toEqual({ pluck: 3, wonder: 2, tenderness: 1 });
  });
  it('moves a trait at most six a day, either way', () => {
    let t = flat();
    let moved = {};
    for (let i = 0; i < 5; i++) ({ traits: t, movedToday: moved } = applyNudge(t, { pluck: 3 }, moved));
    expect(t.pluck).toBe(56);
    ({ traits: t, movedToday: moved } = applyNudge(t, { pluck: -3 }, moved));
    expect(t.pluck).toBe(53);
  });
  it('stops at 0 and 100 without spending the day’s allowance', () => {
    expect(applyNudge(flat(99), { pluck: 3 })).toMatchObject({ traits: { pluck: 100 }, applied: { pluck: 1 }, movedToday: { pluck: 1 } });
    expect(applyNudge(flat(1), { pluck: -3 }).traits.pluck).toBe(0);
    expect(applyNudge(flat(100), { pluck: 3 }).applied).toEqual({});
  });
  it('lets a partner give a little and never take', () => {
    expect(applyNudge(flat(), { tenderness: 3, pluck: -2 }, {}, { fromPartner: true }).applied).toEqual({ tenderness: 2 });
  });
  it('ignores broken input', () => {
    expect(applyNudge(flat(), { pluck: Number.NaN }).applied).toEqual({});
    expect(cleanTraits({ pluck: 140, wonder: 'x', tenderness: 33.4 })).toMatchObject({ pluck: 100, wonder: 50, tenderness: 33, mischief: 50 });
  });
});

describe('duoTitle', () => {
  const top = (id: keyof Traits, v: number): Traits => ({ ...flat(40), [id]: v });
  it('reaches all 25 titles, the same way round for both partners', () => {
    const seen = new Set<string>();
    for (const x of TRAIT_IDS) for (const y of TRAIT_IDS) for (const [va, vb] of [[80, 60], [60, 80], [70, 70]] as const) {
      const t = duoTitle(top(x, va), top(y, vb));
      expect(duoTitle(top(y, vb), top(x, va))).toEqual(t);
      expect(t.title && t.blurb).toBeTruthy();
      seen.add(t.id);
    }
    expect(seen.size).toBe(25);
    expect(Object.keys(DUO_TITLES).sort()).toEqual([...seen].sort());
  });
  it('breaks ties by the fixed order', () => {
    expect(topTrait(flat())).toBe('pluck');
    expect(topTrait({ ...flat(), wonder: 60, stillness: 60 })).toBe('wonder');
    expect(duoTitle(top('stillness', 70), top('wonder', 70)).id).toBe('wonder-over-stillness');
  });
});

describe('pronouns', () => {
  const T = '{name} tucked {their} stone away. {They} {float|floats} off.';
  it('fills every preset', () => {
    expect(pronounFill(T, otter('Kombu', 'she'))).toBe('Kombu tucked her stone away. She floats off.');
    expect(pronounFill(T, otter('Kombu', 'he'))).toBe('Kombu tucked his stone away. He floats off.');
    expect(pronounFill(T, otter('Kombu', 'they'))).toBe('Kombu tucked their stone away. They float off.');
    expect(pronounFill(T, otter('Kombu', 'name'))).toBe("Kombu tucked Kombu's stone away. Kombu floats off.");
  });
  it('fills custom words, capitals and every verb', () => {
    const o = { name: 'Dulse', pronouns: { subject: 'xe', object: 'xem', possessive: 'xyr' } };
    expect(pronounFill('{They} {are} {theirs} {themself}, {have} {do} {were}, wave{s} and splash{es}', o)).toBe('Xe is xyrs xemself, has does was, waves and splashes');
    expect(pronounFill('{They} {are}, {have}, {do}, {were}, wave{s}, splash{es}', otter('D', 'they'))).toBe('They are, have, do, were, wave, splash');
  });
  it('leaves what it does not know alone', () => {
    expect(pronounFill('{weather} and {a|b|c}', otter('D', 'he'))).toBe('{weather} and {a|b|c}');
  });
  it('fills several otters by key', () => {
    expect(pronounFillMany('{a.name} and {b.name}: {b.they} {b.do}, {c.name}', { a: otter('Miso', 'he'), b: otter('Nori', 'they') })).toBe('Miso and Nori: they do, {c.name}');
  });
  it('validates custom words and recognises presets', () => {
    expect(validPronouns({ subject: "th'ey", object: 'th-em', possessive: 'their' })).toBe(true);
    for (const bad of ['', 'two words', '1', 'abcdefghijklm', '<b>']) expect(validPronouns({ subject: bad, object: 'x', possessive: 'x' })).toBe(false);
    for (const p of PRONOUN_PRESETS) expect(presetOf(p.pronouns)).toBe(p.id);
    expect(presetOf({ subject: 'xe', object: 'xem', possessive: 'xyr' })).toBe('custom');
  });
});

describe('names and descriptions', () => {
  it('cleans names by code point', () => {
    expect(cleanName('  Pip \n Pip ')).toBe('Pip Pip');
    expect(cleanName('🦦'.repeat(16))).toBe('🦦'.repeat(16));
    expect(cleanName('🦦'.repeat(17))).toBeNull();
    expect(cleanName(' \t ')).toBeNull();
    for (const unseen of ['\u200B\u200B', '\u2060\u200D', '\u202E', '\u00AD', '\u3164', '\u2800', '\uFE0F']) expect(cleanName(unseen)).toBeNull();
    expect(cleanName('Ko\u0000m\u200Bbu\u202E')).toBe('Kombu');
    expect(cleanName('\u200DKombu\u200C')).toBe('Kombu');
    // Joiners that do something stay: a family, a Persian word.
    for (const real of ['👩‍👧', '❤️‍🔥', 'می‌روم', 'حسن', "O'Pip", '7']) expect(cleanName(real)).toBe(real);
    expect(validPronouns({ subject: '\u3164', object: 'xem', possessive: 'xyr' })).toBe(false);
    expect(new Set(NAMES).size).toBe(48);
    for (const n of NAMES) expect(cleanName(n)).toBe(n);
  });
  it('describes an otter and a pair', () => {
    expect(describeOtter(otter('Kombu', 'she'), 'float', 'happy', 'choppy')).toBe('Kombu, floating on her back, smiling. A bit of chop on the water today.');
    const a = { ...provisionalProfile('a', 0), name: 'Miso' };
    const b = { ...provisionalProfile('b', 0), name: 'Nori' };
    expect(describePair('raft-up', a, b)).toBe('Miso and Nori asleep, holding paws');
    expect(describePair('float', a, b, ['b'])).toContain("Nori's ring");
    expect(describePair('float', a, b, ['a', 'b'])).toContain('Two float rings');
    expect(describePair('float', a)).toContain('ready for your partner');
    expect(describePair('float')).toBe('A float ring, ready for your partner');
  });
  it('starts every otter near the middle', () => {
    for (let i = 0; i < 50; i++) {
      const t = initialTraits(`m${i}`, 'wonder');
      for (const id of TRAIT_IDS) expect(Math.abs(t[id] - (id === 'wonder' ? 60 : 50))).toBeLessThanOrEqual(3);
    }
  });
});
