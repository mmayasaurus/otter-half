import { afterEach, describe, expect, it, vi } from 'vitest';
import { allLines, COPY, FRAY_LINES, INVITES, LOADING_LINES, REWARD_HEADINGS, SEAL_COPY } from './copy';
import { cleanName, fmt, lintTemplate } from './fmt';

afterEach(() => vi.unstubAllEnvs());

describe('fmt', () => {
  it.each<[string, Record<string, string | number>, string]>([
    ['{hero} cashed {partner\'s} {mark} for {n|# point|# points} of untangling.', { hero: 'Mo', partner: 'Juniper', mark: 'Soaked', n: 24 }, "Mo cashed Juniper's Soaked for 24 points of untangling."],
    ['{n|# Step|# Steps}', { n: 1 }, '1 Step'],
    ['{n|# Step|# Steps}', { n: 0 }, '0 Steps'],
    ['{n|none|one|# of them}', { n: 0 }, 'none'],
    ['{n|none|one|# of them}', { n: 1 }, 'one'],
    ['{n|none|one|# of them}', { n: 7 }, '7 of them'],
    ['{n}', { n: 3.9 }, '3'],
    ["{partner's} boots", { partner: 'Tess' }, "Tess's boots"],
    ['a {{brace}} b', {}, 'a {brace} b'],
    ['hello {partner}', { partner: '{partner} {{x}}' }, 'hello {partner} {{x}}'],
    ['{partner} is here', { partner: '' }, 'Your partner is here'],
    ['with {partner}', { partner: '   ' }, 'with your partner'],
    ["{hero's} end", { hero: '\u0000' }, "Your Tender's end"],
    ['{who} waves', { who: '' }, 'Someone waves'],
    ['hi {partner}', { partner: 'a\nb\t c' }, 'hi a b c'],
  ])('%s', (template, values, out) => expect(fmt(template, values)).toBe(out));

  it('cuts a 60 character name to 24 with an ellipsis, by code points', () => {
    const out = fmt('{partner}', { partner: 'x'.repeat(60) });
    expect(out).toBe(`${'x'.repeat(23)}…`);
    expect(Array.from(cleanName('🦦'.repeat(60)))).toHaveLength(24);
    expect(fmt('{what}', { what: 'The Unposted Letter Office, Upstairs' }, { maxLen: 80 })).toBe('The Unposted Letter Office, Upstairs');
  });
  it('keeps joined emoji and Persian words whole, and drops joiners that join nothing', () => {
    const family = '👨‍👩‍👧';
    expect(cleanName(`Mo 👩‍🚀 ${family}`)).toBe(`Mo 👩‍🚀 ${family}`);
    expect(cleanName('می‌خواهم')).toBe('می‌خواهم');
    expect(cleanName('‍Mo‌ ‍ and\u200b Ju‍')).toBe('Mo and Ju');
    expect(cleanName('‍‌‍')).toBe('');
    expect(cleanName(`${'x'.repeat(22)}👋🏽${family}yz`)).toBe(`${'x'.repeat(22)}👋🏽…`);
    expect(cleanName(`a${'\u0302'.repeat(60)}`).length).toBeLessThanOrEqual(5);
  });
  it('ends a sentence once after a shortened name', () => {
    expect(fmt('Ask {hero}.', { hero: 'Bartholomew Quillfeather the Third' })).toBe('Ask Bartholomew Quillfeathe…');
    expect(fmt('Ask {hero}.', { hero: 'Mo' })).toBe('Ask Mo.');
  });
  it('isolates a right-to-left name', () => expect(fmt('{partner} waves', { partner: 'נועה' })).toBe('\u2068נועה\u2069 waves'));
  it('drops direction overrides and joins what is left', () => expect(cleanName('Mo\u202eeg')).toBe('Moeg'));
  it('throws in dev and shows an ellipsis in production', () => {
    expect(() => fmt('{who} waves', {})).toThrow(/no value for "who"/);
    expect(() => fmt('{n|one}', { n: 1 })).toThrow();
    expect(() => fmt('open {who', { who: 'x' })).toThrow();
    expect(() => fmt("{n's}", { n: 1 })).toThrow();
    vi.stubEnv('DEV', false);
    expect(fmt('{who} waves', {})).toBe('… waves');
  });
  it('takes a caller fallback', () => expect(fmt('{npc} nods', { npc: '' }, { fallback: { npc: 'the ferryman' } })).toBe('The ferryman nods'));
  it('does not read inherited keys', () => expect(() => fmt('{constructor}', {})).toThrow());
});

describe('lintTemplate', () => {
  it.each([
    ['Then they waved', 'L1'], ["{partner} hasn't sealed", 'L3'], ['You missed one', 'L2'], ['Last seen 3 hours ago', 'L3'],
    ['{n|one}', 'L4'], ['{odd}', 'L5'], ['So good!!', 'L6'], ['x'.repeat(161), 'L6'], ['{n|they|them}', 'L1'],
  ])('flags %s', (template, rule) => expect(lintTemplate(template, ['n', 'partner']).join('\n')).toContain(rule));
  it('leaves innocent words alone', () => {
    expect(lintTemplate('Mustard, a sheet of hermit paper and the theme of ghosts', [])).toEqual([]);
    expect(lintTemplate('{partner} waves', ['partner'])).toEqual([]);
  });
});

describe('copy.ts', () => {
  it('has every line the spec asks for', () => {
    expect([INVITES, FRAY_LINES, REWARD_HEADINGS, LOADING_LINES].map((l) => l.length)).toEqual([12, 8, 10, 16]);
    for (const list of [INVITES, FRAY_LINES, REWARD_HEADINGS, LOADING_LINES]) expect(new Set(list.map((l) => l.t)).size).toBe(list.length);
    for (const l of INVITES) expect(l.t.length).toBeLessThan(90);
    expect(Object.keys(SEAL_COPY)).toHaveLength(5);
  });
  it('passes the lint, every string with its own keys', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(150);
    expect(lines.flatMap((l) => lintTemplate(l.t, l.keys).map((m) => `${m} in "${l.t}"`))).toEqual([]);
  });
  it('declares no key that its template lacks', () => {
    for (const l of allLines()) for (const k of l.keys) expect(l.t, `${k} in "${l.t}"`).toMatch(new RegExp(`\\{${k}[}'|]`));
  });
  it('uses the exact words of the Steps sheet', () => {
    expect([COPY.stepsRule, COPY.stepsEach, COPY.stepsShared, COPY.stepsSide].map((l) => l.t).join(' ')).toBe(
      'A Step opens the next stop on the main path. Each of you gets 3 every morning and can keep up to {cap}. Anything you open while you are both here costs nothing. Everything off the main path is always free.',
    );
  });
});
