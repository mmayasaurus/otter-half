import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { checkCopy, closeEnough } from '@/kits/party-play-kit';
import { FACT_CATEGORIES } from '../logic/types';
import type { FactCard, FactCategory } from '../logic/types';
import { cards as categories } from './categories';
import { cards as animals } from './facts.animals';
import { cards as body } from './facts.body';
import { cards as food } from './facts.food';
import { cards as land } from './facts.land';
import { cards as names } from './facts.names';
import { cards as plants } from './facts.plants';
import { cards as sky } from './facts.sky';
import { cards as water } from './facts.water';
import { cards as words } from './facts.words';
import { FISHY_LINES } from './lines';
import { FACT_COUNTS } from './counts';
import { SOURCES } from './sources';
import { FOLLOW_UPS, HOW_FACTS, HOW_TAILS, TELL_TIPS, WRITE_TIPS } from './tips';

const PACKS: Record<FactCategory, FactCard[]> = { animals, words, land, water, plants, names, sky, body, food };
const ALL = FACT_CATEGORIES.flatMap((c) => PACKS[c]);
const len = (s: string): number => Array.from(s).length;
const wordsOf = (s: string): number => s.split(/[\s-]+/).length;
const vowel = (s: string): boolean => /^[aeiou]/i.test(s);
const filled = (c: FactCard, o: string): string => c.text.replace('____', o);
const BANNED = /\b(compatib\w*|fail\w*|lose[srn]?|losing|wrong\w*|streaks?|refused|overdue|still waiting on|should|must|soulmates?|love languages?|normal couples?|liars?|truth-tellers?)\b/i;
const DRINK = /\b(wines?|beers?|ales?|gin|rum|vodka|whisk(e)?y|cocktails?|champagne|cider|liqueur|pub|tipsy|drunk|hangover)\b/i;
/** One line per card with something to fix, so a broken row names itself. */
const report = <T extends { id: string }>(cards: T[], why: (c: T) => (string | false)[]): string[] =>
  cards.flatMap((c) => { const bad = why(c).filter(Boolean); return bad.length ? [`${c.id}: ${bad.join('; ')}`] : []; });

describe('Fishy Facts', () => {
  it('has the authored number of facts in every category', () => {
    for (const c of FACT_CATEGORIES) expect(PACKS[c].length, c).toBe(FACT_COUNTS[c]);
    expect(ALL.length).toBe(200);
    expect(new Set(ALL.map((c) => c.id)).size).toBe(200);
  });
  it('passes the deck kit lint', () => {
    expect(lintDeck(ALL, { textOf: (c) => c.text, maxLen: 140, maxHeat: 0, categories: [...FACT_CATEGORIES], require: ['category', 'mood', 'minutes'] }).filter((i) => i.level === 'error')).toEqual([]);
  });
  it('has one blank in every stem, never first, and an article that fits every option', () => {
    expect(report(ALL, (c) => {
      const options = [c.answer, ...c.decoys];
      const article = /\b(a|an) ____/i.exec(c.text)?.[1]?.toLowerCase();
      return [
        c.text.split('____').length !== 2 && 'blanks', c.text.startsWith('____') && 'blank first', len(c.text) > 140 && 'stem length',
        article === 'a' && options.some((o) => vowel(o) && !/^(uni|uvu|eu)/i.test(o)) && 'a before a vowel',
        article === 'an' && options.some((o) => !vowel(o)) && 'an before a consonant',
        c.text.toLowerCase().includes(c.answer.toLowerCase()) && 'the stem contains the answer',
      ];
    })).toEqual([]);
  });
  it('keeps the four options alike in size and different in meaning', () => {
    expect(report(ALL, (c) => {
      const n = len(c.answer);
      const options = [c.answer, ...c.decoys];
      return [
        (n > 24 || wordsOf(c.answer) > 3) && 'answer size',
        ...c.decoys.map((d) => (n > 3 || len(d) > 3) && c.kind !== 'number' && (len(d) < n * 0.6 || len(d) > n * 1.6) && `length of ${d}`),
        ...c.decoys.map((d) => Math.abs(wordsOf(d) - wordsOf(c.answer)) > 1 && `words of ${d}`),
        ...c.decoys.map((d) => closeEnough(d, c.answer, c.alts) && `${d} is the truth`),
        options.some((a, i) => options.some((b, j) => i < j && closeEnough(a, b))) && 'two options alike',
        c.kind === 'number' && options.some((o) => !/^\d+$/.test(o) && !/^[a-z]+$/.test(o)) && 'number shape',
        c.kind === 'number' && new Set(options.map((o) => /^\d/.test(o))).size > 1 && 'mixed numbers',
        c.style === 'lower' && options.some((o) => o !== o.toLowerCase()) && 'letter case',
        c.style === 'title' && options.some((o) => o[0] !== o[0]!.toUpperCase()) && 'letter case',
      ];
    })).toEqual([]);
  });
  it('pays every fact off with something new', () => {
    expect(report(ALL, (c) => [len(c.payoff) > 140 && 'length', !/[.!?]$/.test(c.payoff) && 'ending', c.payoff.toLowerCase() === filled(c, c.answer).toLowerCase() && 'repeats the stem'])).toEqual([]);
  });
  it('mixes easy, middling and sneaky facts', () => {
    const share = (d: number): number => (ALL.filter((c) => c.difficulty === d).length / ALL.length) * 100;
    expect(Math.abs(share(1) - 30), `easy ${share(1)}`).toBeLessThanOrEqual(10);
    expect(Math.abs(share(2) - 50), `middling ${share(2)}`).toBeLessThanOrEqual(10);
    expect(Math.abs(share(3) - 20), `sneaky ${share(3)}`).toBeLessThanOrEqual(10);
    expect(ALL.filter((c) => c.stability === 'slow').length).toBeLessThanOrEqual(20);
  });
  it('says for every fact where it was looked up, in two places at least', () => {
    expect(ALL.map((c) => Number(c.id.slice(4))).filter((n) => !SOURCES[n])).toEqual([]);
    for (const [n, s] of Object.entries(SOURCES)) {
      expect(Number.isNaN(Date.parse(s.verifiedOn)), n).toBe(false);
      expect(s.sourceNote.split(';').length, n).toBeGreaterThanOrEqual(2);
    }
  });
  it('tags the body facts and leaves alcohol out', () => {
    expect(body.every((c) => c.topics?.includes('body'))).toBe(true);
    expect(ALL.filter((c) => DRINK.test([c.text, c.answer, ...c.decoys, c.payoff].join(' '))).map((c) => c.id)).toEqual([]);
  });
});

describe('Tall Tails categories', () => {
  const COUNT = { before: 10, small: 8, lately: 8, eaten: 6, learned: 7, places: 7, oddities: 8, brushes: 6 };
  it('has sixty categories in eight groups', () => {
    expect(categories.map((c) => c.id)).toEqual(Array.from({ length: 60 }, (_, i) => `tlt-${String(i + 1).padStart(4, '0')}`));
    for (const [g, n] of Object.entries(COUNT)) expect(categories.filter((c) => c.category === g).length, g).toBe(n);
  });
  it('passes the deck kit lint', () => {
    expect(lintDeck(categories, { textOf: (c) => c.text, maxLen: 40, maxHeat: 0, categories: Object.keys(COUNT), require: ['category', 'mood', 'minutes'] }).filter((i) => i.level === 'error')).toEqual([]);
  });
  it('is made of short noun phrases with a dry nudge', () => {
    expect(report(categories, (c) => [len(c.text) > 40 && 'text', len(c.nudge) > 80 && 'nudge', /[?]/.test(c.text) && 'question', /[.!]$/.test(c.text) && 'sentence', BANNED.test(`${c.text} ${c.nudge}`) && 'word', DRINK.test(`${c.text} ${c.nudge}`) && 'drink', c.depth > 2 && 'depth'])).toEqual([]);
  });
});

describe('small banks', () => {
  it('has the asked number of lines at the asked length, all different', () => {
    for (const [name, bank, count, max] of [
      ['write tips', WRITE_TIPS, 8, 60], ['tell tips', TELL_TIPS, 8, 60], ['follow-ups', FOLLOW_UPS, 10, 80], ['how facts', HOW_FACTS, 4, 120], ['how tails', HOW_TAILS, 4, 120],
      ...Object.entries(FISHY_LINES).map(([k, v]) => [k, v, 8, 70] as const),
    ] as const) {
      expect(bank.length, name).toBe(count);
      expect(new Set(bank).size, name).toBe(count);
      expect(bank.filter((l) => len(l) > max), name).toEqual([]);
      expect(bank.filter((l) => BANNED.test(l) || checkCopy(l).length > 0), name).toEqual([]);
    }
  });
});
