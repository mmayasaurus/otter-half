import { describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import { END_MAX, END_MIN, TARGET_MAX, TARGET_MIN } from '../config';
import { packOf, pairDeck, seedDeck } from '../deck';
import { lintClue } from '../logic/clue';
import { echoKey } from '../logic/echo';
import { PAIR_CATEGORIES } from './card';
import {
  BAND_CAPTIONS, BUOY_FOLLOW_UPS, ECHO_CAPTIONS, ECHO_FOLLOW_UPS, GOOD_CLUES, HOW_IT_WORKS, bandCaption, buoyFollowUp, echoCaption,
} from './lines';
import { cards as everyday } from './pairs.everyday';
import { cards as takes } from './pairs.takes';
import { cards as us } from './pairs.us';
import { SEED_CATEGORIES, cards as seeds } from './seeds';
import { WARMUPS } from './warmups';

const PAIRS = [...everyday, ...takes, ...us];
const len = (s: string): number => Array.from(s).length;
/** Overview section 8, as whole words. */
const BANNED = /\b(compatib\w*|fail\w*|lose[srn]?|losing|wrong\w*|miss(ed|es)?|streaks?|refused|overdue|should|must|soulmates?|love languages?|normal couples?|winners?)\b|%/i;

describe('lines', () => {
  it('pass the deck kit lint without a single issue', () => {
    const issues = lintDeck(PAIRS, { textOf: (c) => `${c.left} ${c.right}`, maxHeat: 1, categories: [...PAIR_CATEGORIES], require: ['category', 'mood', 'minutes'] });
    expect(issues).toEqual([]);
  });
  it('have the authored size and stable ids', () => {
    const packs = [['swe', everyday, 60], ['swt', takes, 50], ['swu', us, 40]] as const;
    for (const [prefix, cards, count] of packs) {
      expect(cards.map((c) => c.id)).toEqual(Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(4, '0')}`));
    }
    expect(pairDeck.def.packs.map((p) => p.count)).toEqual([60, 50, 40]);
    for (const c of PAIRS) expect(pairDeck.def.packs.map((p) => p.id)).toContain(packOf(c.id));
  });
  it('carry a fence topic wherever they lean on one', () => {
    const hints: [RegExp, string][] = [[/\b(grand\w+|generations|mothers?|fathers?|in-laws?)\b/i, 'family'], [/\b(grave|funeral|ghosts?)\b/i, 'loss'],
      [/\b(paying|money|coins?|second-hand|salary|rent)\b/i, 'money'], [/\bbetrayal\b/i, 'conflict'], [/\b(wine|beer|pub|hangover)\b/i, 'alcohol']];
    const all = [...PAIRS.map((c) => ({ id: c.id, text: `${c.left} ${c.right}`, topics: c.topics })), ...seeds.map((c) => ({ id: c.id, text: c.word, topics: c.topics }))];
    const untagged = all.flatMap((c) => hints.flatMap(([re, topic]) => (re.test(c.text) && !(c.topics as string[] | undefined)?.includes(topic) ? [`${c.id} ${topic}`] : [])));
    expect(untagged).toEqual([]);
    expect(PAIRS.filter((c) => c.topics?.length).length).toBeGreaterThan(4);
  });
  it('hold two phrases of similar size that read the same from both sides', () => {
    const bad = PAIRS.flatMap((c) => {
      const [a, b] = [len(c.left), len(c.right)];
      const why = [
        Math.min(a, b) < END_MIN || Math.max(a, b) > END_MAX ? 'length' : '',
        Math.min(a, b) * 2 < Math.max(a, b) ? 'lopsided' : '', c.left === c.right ? 'same' : '',
        [c.left, c.right].some((e) => e.split(' ').length < 2 || e.split(' ').length > 6) ? 'two to six words' : '',
        [c.left, c.right].some((e) => /\b(me|you|my|your|mine|yours)\b/i.test(e)) ? 'pronoun' : '',
        [c.left, c.right].some((e) => /\d/.test(e)) ? 'digit' : '',
      ].filter(Boolean);
      return why.length ? [`${c.id}: ${why.join(', ')}`] : [];
    });
    expect(bad).toEqual([]);
  });
  it('never reuse an end', () => {
    const ends = PAIRS.flatMap((c) => [c.left.toLowerCase(), c.right.toLowerCase()]);
    expect(ends.filter((e, i) => ends.indexOf(e) !== i)).toEqual([]);
  });
  it('spread their categories', () => {
    for (const cat of PAIR_CATEGORIES) {
      const n = PAIRS.filter((c) => c.category === cat).length;
      expect(n, cat).toBeGreaterThan(0);
      expect(n, cat).toBeLessThanOrEqual(PAIRS.length * 0.2);
    }
  });
});

describe('seeds', () => {
  it('pass the deck kit lint without a single issue', () => {
    expect(lintDeck(seeds, { textOf: (c) => c.word, maxHeat: 0, categories: [...SEED_CATEGORIES], require: ['category', 'mood', 'minutes'] })).toEqual([]);
  });
  it('are 300 single lower-case words, 30 in each category', () => {
    expect(seeds).toHaveLength(300);
    expect(seedDeck.def.packs[0]!.count).toBe(300);
    expect(SEED_CATEGORIES).toHaveLength(10);
    for (const cat of SEED_CATEGORIES) expect(seeds.filter((c) => c.category === cat), cat).toHaveLength(30);
    expect(seeds.filter((c) => !/^[a-z]{3,10}$/.test(c.word)).map((c) => c.word)).toEqual([]);
  });
  it('never echo each other', () => {
    const keys = seeds.map((c) => echoKey(c.word));
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });
});

describe('warm-ups', () => {
  it('are sixty lines of the deck with clues that need no hint', () => {
    expect(WARMUPS).toHaveLength(60);
    expect(new Set(WARMUPS.map((w) => w.id)).size).toBe(60);
    expect(new Set(WARMUPS.map((w) => w.clue)).size).toBe(60);
    const known = new Map(PAIRS.map((c) => [`${c.left}|${c.right}`, c.category]));
    expect(WARMUPS.filter((w) => known.get(`${w.left}|${w.right}`) !== w.category).map((w) => w.id)).toEqual([]);
    expect(WARMUPS.flatMap((w) => lintClue(w.clue, w.left, w.right).map((i) => `${w.clue}: ${i.rule}`))).toEqual([]);
  });
  it('spread along the line', () => {
    for (const w of WARMUPS) { expect(w.pos).toBeGreaterThanOrEqual(TARGET_MIN); expect(w.pos).toBeLessThanOrEqual(TARGET_MAX); }
    const third = (from: number, to: number): number => WARMUPS.filter((w) => w.pos > from && w.pos <= to).length;
    for (const n of [third(0, 33), third(33, 66), third(66, 100)]) expect(n).toBeGreaterThanOrEqual(15);
  });
});

describe('captions and copy', () => {
  const captions = [...Object.values(BAND_CAPTIONS), ...Object.values(ECHO_CAPTIONS)];
  it('have the authored size and fit', () => {
    expect(captions.map((l) => l.length)).toEqual(Array(8).fill(4));
    expect(BUOY_FOLLOW_UPS).toHaveLength(8);
    expect(ECHO_FOLLOW_UPS).toHaveLength(6);
    expect(HOW_IT_WORKS).toHaveLength(6);
    expect(GOOD_CLUES).toHaveLength(4);
    const all = [...captions.flat(), ...BUOY_FOLLOW_UPS, ...ECHO_FOLLOW_UPS];
    expect(all.filter((t) => len(t) > 60)).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  });
  it('are the same on both phones', () => {
    expect(bandCaption('s', 2, 'wake')).toBe(bandCaption('s', 2, 'wake'));
    expect(BAND_CAPTIONS.wake).toContain(bandCaption('s', 2, 'wake'));
    expect(ECHO_CAPTIONS[0]).toContain(echoCaption('s', 1, 0));
    expect(BUOY_FOLLOW_UPS).toContain(buoyFollowUp('s', 4));
  });
  it('use no banned word anywhere', () => {
    const texts = [...PAIRS.flatMap((c) => [c.left, c.right]), ...seeds.map((c) => c.word), ...WARMUPS.map((w) => w.clue), ...captions.flat(),
      ...BUOY_FOLLOW_UPS, ...ECHO_FOLLOW_UPS, ...HOW_IT_WORKS, ...GOOD_CLUES];
    expect(texts.filter((t) => BANNED.test(t) || checkCopy(t).length > 0)).toEqual([]);
  });
});
